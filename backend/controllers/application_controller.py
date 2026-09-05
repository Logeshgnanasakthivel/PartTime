from datetime import datetime
from typing import Optional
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
            
        existing_apps, _ = db.query_by_index(
            "applications", "applications-by-job", "job_id", job_id, limit=1000
        )
        if any(a["employee_id"] == current_user["id"] for a in existing_apps):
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
    def get_my_applications(current_user: dict, limit: int = 20, cursor: Optional[str] = None) -> tuple:
        apps, next_cursor = db.query_by_index(
            "applications", "applications-by-employee", "employee_id", current_user["id"],
            sort_field="created_at", limit=limit, cursor=cursor
        )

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
        return results, next_cursor

    @staticmethod
    def get_job_requests(job_id: str, current_user: dict, limit: int = 20, cursor: Optional[str] = None) -> tuple:
        job = db.find_one("jobs", {"id": job_id})
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")

        if job["employer_id"] != current_user["id"]:
            raise HTTPException(status_code=403, detail="You are not authorized to view applications for this job")

        apps, next_cursor = db.query_by_index(
            "applications", "applications-by-job", "job_id", job_id,
            sort_field="employee_id", limit=limit, cursor=cursor
        )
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
        # Natural order of the applications-by-job GSI (sorted by employee_id) - stays
        # consistent across pages, unlike re-sorting by created_at only within each page.
        return results, next_cursor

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
