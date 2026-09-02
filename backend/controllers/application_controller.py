from datetime import datetime
from fastapi import HTTPException
from backend.models.db import db
from backend.controllers.profile_controller import ProfileController
from backend.utils.serializers import sanitize_user

class ApplicationController:
    @staticmethod
    def apply_to_job(job_id: str, current_user: dict) -> dict:
        ProfileController.check_profile_complete(current_user)
        
        if not current_user.get("phone_verified"):
            raise HTTPException(
                status_code=400,
                detail="Mobile number verification is required before applying to jobs."
            )
            
        job = db.find_one("jobs", {"id": job_id})
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")
        if job.get("status") != "open":
            raise HTTPException(status_code=400, detail="This job is no longer open for applications")
            
        if job["employer_id"] == current_user["id"]:
            raise HTTPException(status_code=400, detail="You cannot apply to your own job post")
            
        existing = db.find_one("applications", {"job_id": job_id, "employee_id": current_user["id"]})
        if existing:
            raise HTTPException(status_code=400, detail="You have already applied to this job")
            
        app_id = db.insert("applications", {
            "job_id": job_id,
            "employee_id": current_user["id"],
            "status": "pending",
            "employee_rated": False,
            "employer_rated": False,
            "created_at": datetime.utcnow().isoformat()
        })
        
        return {"message": "Application submitted successfully", "application_id": app_id}

    @staticmethod
    def get_my_applications(current_user: dict) -> list:
        apps = db.find_all("applications", {"employee_id": current_user["id"]})

        jobs = db.find_by_ids("jobs", [app["job_id"] for app in apps])
        employer_ids = {job["employer_id"] for job in jobs.values()}
        employers = db.find_by_ids("users", list(employer_ids))

        results = []
        for app in apps:
            job = jobs.get(app["job_id"])
            if not job:
                continue
            employer = employers.get(job["employer_id"])
            if not employer:
                continue

            results.append({
                "application": app,
                "job": job,
                "employer": sanitize_user(employer)
            })
        results.sort(key=lambda x: x["application"].get("created_at", ""), reverse=True)
        return results

    @staticmethod
    def get_job_requests(job_id: str, current_user: dict) -> list:
        job = db.find_one("jobs", {"id": job_id})
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")

        if job["employer_id"] != current_user["id"]:
            raise HTTPException(status_code=403, detail="You are not authorized to view applications for this job")

        apps = db.find_all("applications", {"job_id": job_id})
        employees = db.find_by_ids("users", [app["employee_id"] for app in apps])

        results = []
        for app in apps:
            employee = employees.get(app["employee_id"])
            if not employee:
                continue

            results.append({
                "application": app,
                "employee": sanitize_user(employee)
            })
        results.sort(key=lambda x: x["application"].get("created_at", ""), reverse=True)
        return results

    @staticmethod
    def update_application_status(app_id: str, status: str, current_user: dict) -> dict:
        app = db.find_one("applications", {"id": app_id})
        if not app:
            raise HTTPException(status_code=404, detail="Application record not found")
            
        job = db.find_one("jobs", {"id": app["job_id"]})
        if not job:
            raise HTTPException(status_code=404, detail="Associated job not found")
            
        if job["employer_id"] != current_user["id"]:
            raise HTTPException(status_code=403, detail="Only the employer can update application status")
            
        db.update_one("applications", {"id": app_id}, {"status": status})
        return {"message": f"Application status updated to {status}"}
