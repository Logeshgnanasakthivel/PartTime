import os
import random
import urllib.request
import json
import boto3
import logging
from datetime import datetime, timedelta, timezone
from fastapi import FastAPI, HTTPException, Header, Depends
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from typing import Optional, List, Dict, Any

import hashlib
from mangum import Mangum
from backend.db import db
from backend.models import (
    UserRegister, UserProfileUpdate, OTPRequest, OTPVerify,
    JobPost, JobResponse, ApplicationCreate, ApplicationUpdate,
    ChatMessageCreate, RatingCreate, UserManualRegister, UserManualLogin
)

# Configure Backend Log File
logging.basicConfig(
    filename="backend.log",
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("flexiwork")
logger.info("FlexiWork Backend API Initialized")

app = FastAPI(title="Part-Time Job Portal API")

# Enable CORS for local development flexibility
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Helper function to get current user from header
def get_current_user(x_user_id: Optional[str] = Header(None)):
    if not x_user_id:
        raise HTTPException(status_code=401, detail="X-User-ID header is missing")
    user = db.find_one("users", {"id": x_user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user

# Helper function to recalculate and update user rating
def update_user_rating(user_id: str, role: str):
    ratings = db.find_all("ratings", {"target_user_id": user_id, "role": role})
    if not ratings:
        return
    
    total = sum(r["rating"] for r in ratings)
    count = len(ratings)
    avg_rating = round(total / count, 1)
    
    if role == "employee":
        db.update_one("users", {"id": user_id}, {
            "rating_as_employee": avg_rating,
            "ratings_count_employee": count
        })
    else:
        db.update_one("users", {"id": user_id}, {
            "rating_as_employer": avg_rating,
            "ratings_count_employer": count
        })

# --- Authentication & Verification Routes ---

@app.post("/api/auth/google")
def google_auth(payload: Dict[str, Any]):
    email = payload.get("email")
    name = payload.get("name", "User")
    pic = payload.get("profile_picture")
    credential = payload.get("credential")

    if credential:
        # Secure token verification using Google API
        try:
            url = f"https://oauth2.googleapis.com/tokeninfo?id_token={credential}"
            with urllib.request.urlopen(url) as response:
                token_info = json.loads(response.read().decode())
                email = token_info.get("email")
                name = token_info.get("name", email.split("@")[0] if email else "User")
                pic = token_info.get("picture")
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Invalid Google credential: {str(e)}")

    if not email:
        raise HTTPException(status_code=400, detail="Email is required for authentication")

    # Check if user already exists
    user = db.find_one("users", {"email": email})
    if not user:
        # Create a new user profile with defaults
        user_id = db.insert("users", {
            "name": name,
            "email": email,
            "profile_picture": pic,
            "phone": "",
            "phone_verified": False,
            "otp_code": "",
            "otp_expires_at": None,
            "address": "",
            "education": "",
            "age": 0,
            "gender": "",
            "college_name": "",
            "is_student": False,
            "student_id_card": "",
            "role": "employee", # default role
            "rating_as_employee": 5.0,
            "ratings_count_employee": 0,
            "rating_as_employer": 5.0,
            "ratings_count_employer": 0
        })
        user = db.find_one("users", {"id": user_id})
    return user

def hash_password(password: str) -> str:
    return hashlib.sha256(password.encode()).hexdigest()

@app.post("/api/auth/register")
def register_manual(payload: UserManualRegister):
    email = payload.email.lower().strip()
    # Check if user already exists
    existing_user = db.find_one("users", {"email": email})
    if existing_user:
        raise HTTPException(status_code=400, detail="An account with this email already exists.")
        
    hashed = hash_password(payload.password)
    
    user_id = db.insert("users", {
        "name": payload.name.strip(),
        "email": email,
        "password_hash": hashed,
        "profile_picture": "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=80",
        "phone": "",
        "phone_verified": False,
        "otp_code": "",
        "address": "",
        "education": "",
        "age": 0,
        "gender": "",
        "college_name": "",
        "is_student": False,
        "student_id_card": "",
        "role": "employee", # default role
        "rating_as_employee": 5.0,
        "ratings_count_employee": 0,
        "rating_as_employer": 5.0,
        "ratings_count_employer": 0
    })
    
    return db.find_one("users", {"id": user_id})

@app.post("/api/auth/login")
def login_manual(payload: UserManualLogin):
    email = payload.email.lower().strip()
    user = db.find_one("users", {"email": email})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password.")
        
    # Check password
    hashed = hash_password(payload.password)
    if user.get("password_hash") != hashed:
        raise HTTPException(status_code=401, detail="Invalid email or password.")
        
    return user


@app.post("/api/auth/otp/send")
def send_otp(otp_req: OTPRequest, x_user_id: Optional[str] = Header(None)):
    otp_code = str(random.randint(100000, 999999))
    phone = otp_req.phone.strip()

    # Format phone number to E.164 format (e.g. +91XXXXXXXXXX)
    if not phone.startswith("+"):
        if len(phone) == 10:
            phone = f"+91{phone}"
        else:
            phone = f"+{phone}"

    if not x_user_id:
        raise HTTPException(status_code=401, detail="X-User-ID header is missing")

    expires_at = (datetime.now(timezone.utc) + timedelta(minutes=5)).timestamp()

    db.update_one("users", {"id": x_user_id}, {
        "phone": phone,
        "otp_code": otp_code,
        "otp_expires_at": expires_at,
        "phone_verified": False,
    })

    # Send a real SMS OTP using AWS SNS
    try:
        sns = boto3.client("sns", region_name=os.getenv("AWS_REGION", "us-east-1"))
        sns.publish(
            PhoneNumber=phone,
            Message=f"Your FlexiWork verification OTP is: {otp_code}"
        )
        print(f"AWS SNS SMS successfully sent to {phone}")
    except Exception as e:
        print(f"AWS SNS SMS sending failed: {str(e)}")

    return {"message": "OTP sent successfully", "code": otp_code}

@app.post("/api/auth/otp/verify")
def verify_otp(otp_ver: OTPVerify, x_user_id: Optional[str] = Header(None)):
    if not x_user_id:
        raise HTTPException(status_code=401, detail="X-User-ID header is missing")

    user = db.find_one("users", {"id": x_user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    stored_code = user.get("otp_code", "")
    expires_at = user.get("otp_expires_at")
    now = datetime.now(timezone.utc).timestamp()

    if not stored_code or not expires_at or now > float(expires_at):
        raise HTTPException(status_code=400, detail="OTP has expired or was not generated")

    if str(otp_ver.code).strip() != str(stored_code).strip():
        raise HTTPException(status_code=400, detail="Invalid OTP code")

    db.update_one("users", {"id": x_user_id}, {
        "phone": otp_ver.phone,
        "phone_verified": True,
        "otp_code": "",
        "otp_expires_at": None,
    })

    updated_user = db.find_one("users", {"id": x_user_id})
    return {"message": "Phone verified successfully", "user": updated_user}

# --- Profile Routes ---

@app.get("/api/profile/me")
def get_my_profile(current_user: dict = Depends(get_current_user)):
    return current_user

@app.get("/api/profile/user/{user_id}")
def get_user_public_profile(user_id: str, current_user: dict = Depends(get_current_user)):
    target_user = db.find_one("users", {"id": user_id})
    if not target_user:
        raise HTTPException(status_code=404, detail="User profile not found")
    logger.info(f"User profile viewed: {user_id} by {current_user['id']}")
    return {
        "id": target_user.get("id"),
        "name": target_user.get("name"),
        "email": target_user.get("email"),
        "profile_picture": target_user.get("profile_picture"),
        "phone": target_user.get("phone"),
        "address": target_user.get("address"),
        "education": target_user.get("education"),
        "age": target_user.get("age"),
        "gender": target_user.get("gender"),
        "college_name": target_user.get("college_name"),
        "is_student": target_user.get("is_student"),
        "role": target_user.get("role"),
        "rating_as_employee": target_user.get("rating_as_employee", 5.0),
        "rating_as_employer": target_user.get("rating_as_employer", 5.0)
    }

@app.put("/api/profile/update")
def update_profile(profile_data: UserProfileUpdate, current_user: dict = Depends(get_current_user)):
    update_dict = {
        "phone": profile_data.phone,
        "address": profile_data.address,
        "education": profile_data.education,
        "age": profile_data.age,
        "gender": profile_data.gender,
        "college_name": profile_data.college_name or "",
        "is_student": profile_data.is_student,
    }
    if profile_data.student_id_card:
        update_dict["student_id_card"] = profile_data.student_id_card
    if profile_data.profile_picture:
        update_dict["profile_picture"] = profile_data.profile_picture
        
    db.update_one("users", {"id": current_user["id"]}, update_dict)
    return db.find_one("users", {"id": current_user["id"]})

def check_profile_complete(user: dict):
    # Check for name, address, education, and valid age
    name = user.get("name")
    address = user.get("address")
    education = user.get("education")
    age = user.get("age")
    
    if not name or not address or not education or not age or int(age) < 16:
        raise HTTPException(
            status_code=400,
            detail="Profile details (Name, Age >= 16, Highest Qualification, and Address) must be complete to use this feature."
        )

@app.post("/api/profile/start-hiring")
def start_hiring(current_user: dict = Depends(get_current_user)):
    check_profile_complete(current_user)
    # Toggle or ensure the role allows hiring
    db.update_one("users", {"id": current_user["id"]}, {"role": "both"})
    return {"message": "You are now in hiring mode", "role": "both"}

# --- Job Routes ---

@app.post("/api/jobs/post")
def post_job(job_data: JobPost, current_user: dict = Depends(get_current_user)):
    check_profile_complete(current_user)
    job_id = db.insert("jobs", {
        "employer_id": current_user["id"],
        "title": job_data.title,
        "category": job_data.category,
        "description": job_data.description,
        "requirements": job_data.requirements,
        "payment": job_data.payment,
        "payment_type": job_data.payment_type,
        "address": job_data.address,
        "location": job_data.location,
        "company_name": job_data.company_name,
        "company_location": job_data.company_location,
        "contact": job_data.contact,
        "type_of_work": job_data.type_of_work,
        "status": "open",
        "created_at": datetime.utcnow().isoformat()
    })
    return {"message": "Job posted successfully", "job_id": job_id}

@app.get("/api/jobs/my-posts")
def get_my_posts(current_user: dict = Depends(get_current_user)):
    # Returns all jobs posted by this employer (both open and closed)
    return db.find_all("jobs", {"employer_id": current_user["id"]})

@app.get("/api/jobs/all")
def get_all_jobs(category: Optional[str] = None, location: Optional[str] = None):
    # Fetch all jobs
    jobs = db.find_all("jobs", {"status": "open"})
    
    # Enrich job details with employer information
    enriched_jobs = []
    for job in jobs:
        if category and job["category"].lower() != category.lower():
            continue
        if location and location.lower() not in job["location"].lower() and location.lower() not in job["address"].lower():
            continue
            
        employer = db.find_one("users", {"id": job["employer_id"]})
        if not employer:
            continue
            
        enriched_jobs.append({
            **job,
            "employer_name": employer["name"],
            "employer_rating": employer.get("rating_as_employer", 5.0),
            "employer_ratings_count": employer.get("ratings_count_employer", 0),
            "employer_picture": employer.get("profile_picture")
        })
    
    # Sort by creation date descending
    enriched_jobs.sort(key=lambda x: x["created_at"], reverse=True)
    return enriched_jobs

# --- Application Routes ---

@app.post("/api/applications/apply")
def apply_to_job(app_data: ApplicationCreate, current_user: dict = Depends(get_current_user)):
    check_profile_complete(current_user)
    # Check if job exists
    job = db.find_one("jobs", {"id": app_data.job_id})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
        
    # Check if already applied
    existing = db.find_one("applications", {
        "job_id": app_data.job_id,
        "employee_id": current_user["id"]
    })
    if existing:
        return {"message": "Already applied to this job", "application_id": existing["id"]}
        
    app_id = db.insert("applications", {
        "job_id": app_data.job_id,
        "employee_id": current_user["id"],
        "status": "pending",
        "applied_at": datetime.utcnow().isoformat(),
        "employer_rated": False,
        "employee_rated": False
    })
    return {"message": "Application submitted successfully", "application_id": app_id}

@app.get("/api/applications/my-applications")
def get_my_applications(current_user: dict = Depends(get_current_user)):
    apps = db.find_all("applications", {"employee_id": current_user["id"]})
    enriched_apps = []
    for app_record in apps:
        job = db.find_one("jobs", {"id": app_record["job_id"]})
        if not job:
            continue
        employer = db.find_one("users", {"id": job["employer_id"]})
        enriched_apps.append({
            "application": app_record,
            "job": job,
            "employer": {
                "name": employer["name"] if employer else "Unknown",
                "email": employer["email"] if employer else "",
                "phone": employer["phone"] if employer else "",
                "rating_as_employer": employer.get("rating_as_employer", 5.0) if employer else 5.0,
                "profile_picture": employer.get("profile_picture") if employer else None
            }
        })
    return enriched_apps

@app.get("/api/applications/job-requests/{job_id}")
def get_job_requests(job_id: str, current_user: dict = Depends(get_current_user)):
    # Verify current user is the owner of the job
    job = db.find_one("jobs", {"id": job_id})
    if not job or job["employer_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Not authorized to view requests for this job")
        
    apps = db.find_all("applications", {"job_id": job_id})
    enriched_apps = []
    for app_record in apps:
        employee = db.find_one("users", {"id": app_record["employee_id"]})
        if not employee:
            continue
        enriched_apps.append({
            "application": app_record,
            "employee": {
                "id": employee["id"],
                "name": employee["name"],
                "email": employee["email"],
                "phone": employee["phone"],
                "address": employee.get("address", ""),
                "education": employee.get("education", ""),
                "age": employee.get("age", 0),
                "gender": employee.get("gender", ""),
                "college_name": employee.get("college_name", ""),
                "is_student": employee.get("is_student", False),
                "student_id_card": employee.get("student_id_card", ""),
                "rating_as_employee": employee.get("rating_as_employee", 5.0),
                "ratings_count_employee": employee.get("ratings_count_employee", 0),
                "profile_picture": employee.get("profile_picture")
            }
        })
    return enriched_apps

@app.put("/api/applications/{app_id}/status")
def update_application_status(
    app_id: str, status_data: ApplicationUpdate, current_user: dict = Depends(get_current_user)
):
    app_record = db.find_one("applications", {"id": app_id})
    if not app_record:
        raise HTTPException(status_code=404, detail="Application not found")
        
    job = db.find_one("jobs", {"id": app_record["job_id"]})
    if not job or job["employer_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="Not authorized to update application status")
        
    db.update_one("applications", {"id": app_id}, {"status": status_data.status})
    return {"message": f"Application status updated to {status_data.status}"}

# --- Chat Routes ---

@app.post("/api/chats/send")
def send_chat_message(msg: ChatMessageCreate, current_user: dict = Depends(get_current_user)):
    msg_id = db.insert("chats", {
        "job_id": msg.job_id,
        "sender_id": current_user["id"],
        "receiver_id": msg.receiver_id,
        "content": msg.content,
        "image": msg.image or None,
        "timestamp": datetime.utcnow().isoformat(),
        "is_read": False
    })
    logger.info(f"Chat message sent from {current_user['id']} to {msg.receiver_id} for job {msg.job_id}")
    return {"message": "Message sent", "message_id": msg_id}

@app.get("/api/chats/messages")
def get_chat_messages(job_id: str, participant_id: str, current_user: dict = Depends(get_current_user)):
    # Get messages where current_user is sender and participant_id is receiver, or vice versa
    all_msgs = db.find_all("chats", {"job_id": job_id})
    chat_history = []
    for msg in all_msgs:
        is_between = (
            (msg["sender_id"] == current_user["id"] and msg["receiver_id"] == participant_id) or
            (msg["sender_id"] == participant_id and msg["receiver_id"] == current_user["id"])
        )
        if is_between:
            chat_history.append(msg)
            
    # Sort messages chronologically
    chat_history.sort(key=lambda x: x["timestamp"])
    return chat_history

@app.get("/api/chats/active")
def get_active_chats(current_user: dict = Depends(get_current_user)):
    # Finds all unique chats containing current user
    all_chats = db.find_all("chats")
    user_chats = []
    seen_conversations = set()
    
    # Filter messages involving current user
    for msg in all_chats:
        if msg["sender_id"] == current_user["id"] or msg["receiver_id"] == current_user["id"]:
            partner_id = msg["receiver_id"] if msg["sender_id"] == current_user["id"] else msg["sender_id"]
            job_id = msg["job_id"]
            
            conv_key = f"{job_id}:{partner_id}"
            if conv_key in seen_conversations:
                continue
                
            seen_conversations.add(conv_key)
            
            # Fetch partner user profile
            partner = db.find_one("users", {"id": partner_id})
            job = db.find_one("jobs", {"id": job_id})
            
            if not partner or not job:
                continue
                
            # Get latest message
            conversation_msgs = [
                m for m in all_chats 
                if m["job_id"] == job_id and (
                    (m["sender_id"] == current_user["id"] and m["receiver_id"] == partner_id) or
                    (m["sender_id"] == partner_id and m["receiver_id"] == current_user["id"])
                )
            ]
            conversation_msgs.sort(key=lambda x: x["timestamp"])
            latest_msg = conversation_msgs[-1] if conversation_msgs else None
            
            user_chats.append({
                "job_id": job_id,
                "job_title": job["title"],
                "partner_id": partner_id,
                "partner_name": partner["name"],
                "partner_picture": partner.get("profile_picture"),
                "latest_message": latest_msg["content"] if latest_msg else "",
                "latest_timestamp": latest_msg["timestamp"] if latest_msg else msg["timestamp"]
            })
            
    user_chats.sort(key=lambda x: x["latest_timestamp"], reverse=True)
    return user_chats

# --- Rating Routes ---

@app.post("/api/ratings/submit")
def submit_rating(rating_data: RatingCreate, current_user: dict = Depends(get_current_user)):
    # Determine the employee's ID in this application
    employee_id = rating_data.target_user_id if rating_data.role == "employee" else current_user["id"]

    # Check if application exists and is accepted
    app_record = db.find_one("applications", {"job_id": rating_data.job_id, "employee_id": employee_id})
    if not app_record:
        raise HTTPException(status_code=400, detail="No application found for this job and user combination")

    if app_record.get("status") != "accepted":
        raise HTTPException(status_code=400, detail="You can only rate after the application has been accepted")
        
    # Check rating eligibility and verify target
    target_user = db.find_one("users", {"id": rating_data.target_user_id})
    if not target_user:
        raise HTTPException(status_code=404, detail="Target user not found")
        
    # Save rating record
    db.insert("ratings", {
        "job_id": rating_data.job_id,
        "source_user_id": current_user["id"],
        "target_user_id": rating_data.target_user_id,
        "role": rating_data.role, # rating target's role
        "rating": rating_data.rating,
        "review": rating_data.review,
        "timestamp": datetime.utcnow().isoformat()
    })
    
    # Recalculate target user's ratings average
    update_user_rating(rating_data.target_user_id, rating_data.role)
    
    # Mark rating flag in application
    if rating_data.role == "employee":
        db.update_one("applications", {"job_id": rating_data.job_id, "employee_id": rating_data.target_user_id}, {
            "employer_rated": True
        })
    else:
        db.update_one("applications", {"job_id": rating_data.job_id, "employee_id": current_user["id"]}, {
            "employee_rated": True
        })
        
    return {"message": "Rating submitted successfully"}

# Serve Frontend files
frontend_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "frontend")
if os.path.exists(frontend_path):
    app.mount("/", StaticFiles(directory=frontend_path, html=True), name="frontend")

# AWS Lambda handler wrapper
handler = Mangum(app)
