import os
import secrets
import time
import boto3
from datetime import datetime, timedelta, timezone
from fastapi import HTTPException
from google.oauth2 import id_token as google_id_token
from google.auth.transport import requests as google_requests

from backend.config import GOOGLE_CLIENT_ID
from backend.models.db import db
from backend.models.schemas import UserManualRegister, UserManualLogin, OTPRequest, OTPVerify
from backend.auth.jwt_utils import create_access_token
from backend.auth.password import (
    hash_password,
    verify_password,
    verify_legacy_sha256_password,
    hash_secret,
    verify_secret,
)
from backend.utils.serializers import sanitize_user

MAX_OTP_ATTEMPTS = 5


class _CachedCertsRequest:
    """Wraps google_requests.Request to cache Google's public-certs response in memory.

    verify_oauth2_token otherwise re-fetches these certs over the network on every single call -
    a real ~100-300ms tax on every login, cold start or not - even though Google only rotates
    them every several hours. Reused across warm Lambda invocations since it's built once at
    module scope. (An earlier attempt used the `cachecontrol` library for this, but its
    __init__.py reads its own package metadata via importlib at import time, which the
    `slim: true` Lambda packaging setting strips out - broke the whole API in production.)
    """

    _TTL_SECONDS = 3600

    def __init__(self):
        self._inner = google_requests.Request()
        self._cache = {}  # url -> (response, fetched_at)

    def __call__(self, url, method="GET", body=None, headers=None, timeout=120, **kwargs):
        cacheable = method == "GET" and body is None
        if cacheable:
            cached = self._cache.get(url)
            if cached and (time.time() - cached[1]) < self._TTL_SECONDS:
                return cached[0]
        response = self._inner(url, method=method, body=body, headers=headers, timeout=timeout, **kwargs)
        if cacheable:
            self._cache[url] = (response, time.time())
        return response


_google_certs_request = _CachedCertsRequest()


def _find_user_by_email(email: str):
    # Indexed GSI query instead of a full table scan - the only table-wide lookup
    # on `users` that isn't already by primary key.
    matches, _ = db.query_by_index("users", "users-by-email", "email", email, limit=1)
    return matches[0] if matches else None


class AuthController:
    @staticmethod
    def google_auth(payload: dict) -> dict:
        credential = payload.get("credential")
        if not credential:
            raise HTTPException(status_code=400, detail="Google authentication credential is required")

        try:
            idinfo = google_id_token.verify_oauth2_token(
                credential, _google_certs_request, GOOGLE_CLIENT_ID
            )
        except ValueError as e:
            raise HTTPException(status_code=400, detail=f"Invalid Google credential: {str(e)}")

        email = idinfo.get("email")
        name = idinfo.get("name", email.split("@")[0] if email else "User")
        pic = idinfo.get("picture")

        if not email:
            raise HTTPException(status_code=400, detail="Email is required for authentication")

        user = _find_user_by_email(email)
        if not user:
            user_id = db.insert("users", {
                "name": name,
                "email": email,
                "profile_picture": pic,
                "phone": "",
                "phone_verified": False,
                "otp_code_hash": "",
                "otp_expires_at": None,
                "otp_attempts": 0,
                "address": "",
                "education": "",
                "age": 0,
                "gender": "",
                "college_name": "",
                "is_student": False,
                "student_id_card": "",
                "role": "employee",
                "rating_as_employee": 5.0,
                "ratings_count_employee": 0,
                "rating_as_employer": 5.0,
                "ratings_count_employer": 0
            })
            user = db.find_one("users", {"id": user_id})

        token = create_access_token(user["id"], user["email"])
        return {"token": token, "user": sanitize_user(user)}

    @staticmethod
    def register_manual(payload: UserManualRegister) -> dict:
        email = payload.email.lower().strip()
        existing_user = _find_user_by_email(email)
        if existing_user:
            raise HTTPException(status_code=400, detail="An account with this email already exists.")

        hashed = hash_password(payload.password)

        user_id = db.insert("users", {
            "name": payload.name.strip(),
            "email": email,
            "password_hash": hashed,
            "profile_picture": "",
            "phone": "",
            "phone_verified": False,
            "otp_code_hash": "",
            "otp_expires_at": None,
            "otp_attempts": 0,
            "address": "",
            "education": "",
            "age": 0,
            "gender": "",
            "college_name": "",
            "is_student": False,
            "student_id_card": "",
            "role": "employee",
            "rating_as_employee": 5.0,
            "ratings_count_employee": 0,
            "rating_as_employer": 5.0,
            "ratings_count_employer": 0
        })

        user = db.find_one("users", {"id": user_id})
        token = create_access_token(user["id"], user["email"])
        return {"token": token, "user": sanitize_user(user)}

    @staticmethod
    def login_manual(payload: UserManualLogin) -> dict:
        email = payload.email.lower().strip()
        user = _find_user_by_email(email)
        if not user:
            raise HTTPException(status_code=401, detail="Invalid email or password.")

        stored_hash = user.get("password_hash")
        if not stored_hash:
            raise HTTPException(status_code=401, detail="Invalid email or password.")

        if verify_password(payload.password, stored_hash):
            pass
        elif verify_legacy_sha256_password(payload.password, stored_hash):
            # Transparently upgrade accounts created before the bcrypt migration.
            stored_hash = hash_password(payload.password)
            db.update_one("users", {"id": user["id"]}, {"password_hash": stored_hash})
        else:
            raise HTTPException(status_code=401, detail="Invalid email or password.")

        token = create_access_token(user["id"], user["email"])
        return {"token": token, "user": sanitize_user(user)}

    @staticmethod
    def send_otp(otp_req: OTPRequest, x_user_id: str) -> dict:
        if not x_user_id:
            raise HTTPException(status_code=401, detail="Not authenticated")

        user = db.find_one("users", {"id": x_user_id})
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        otp_code = f"{secrets.randbelow(1000000):06d}"
        phone = otp_req.phone.strip()

        if not phone.startswith("+"):
            if len(phone) == 10:
                phone = f"+91{phone}"
            else:
                phone = f"+{phone}"

        try:
            sns = boto3.client("sns", region_name=os.getenv("AWS_REGION", "us-east-1"))
            sns.publish(
                PhoneNumber=phone,
                Message=f"Your FlexiWork verification OTP is: {otp_code}"
            )
        except Exception as e:
            raise HTTPException(status_code=502, detail="Failed to send verification SMS. Please try again.")

        expires_at = (datetime.now(timezone.utc) + timedelta(minutes=5)).timestamp()

        db.update_one("users", {"id": x_user_id}, {
            "phone": phone,
            "otp_code_hash": hash_secret(otp_code),
            "otp_expires_at": expires_at,
            "otp_attempts": 0,
            "phone_verified": False,
        })

        return {"message": "OTP sent successfully"}

    @staticmethod
    def verify_otp(otp_ver: OTPVerify, x_user_id: str) -> dict:
        if not x_user_id:
            raise HTTPException(status_code=401, detail="Not authenticated")

        user = db.find_one("users", {"id": x_user_id})
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        if user.get("otp_attempts", 0) >= MAX_OTP_ATTEMPTS:
            raise HTTPException(status_code=429, detail="Too many failed attempts. Please request a new code.")

        stored_hash = user.get("otp_code_hash", "")
        expires_at = user.get("otp_expires_at")
        now = datetime.now(timezone.utc).timestamp()

        if not stored_hash or not expires_at or now > float(expires_at):
            raise HTTPException(status_code=400, detail="OTP has expired or was not generated")

        if not verify_secret(str(otp_ver.code).strip(), stored_hash):
            db.update_one("users", {"id": x_user_id}, {"otp_attempts": user.get("otp_attempts", 0) + 1})
            raise HTTPException(status_code=400, detail="Invalid OTP code")

        db.update_one("users", {"id": x_user_id}, {
            "phone": otp_ver.phone,
            "phone_verified": True,
            "otp_code_hash": "",
            "otp_expires_at": None,
            "otp_attempts": 0,
        })

        updated_user = db.find_one("users", {"id": x_user_id})
        return {"message": "Phone verified successfully", "user": sanitize_user(updated_user)}
