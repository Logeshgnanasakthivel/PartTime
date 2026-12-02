from datetime import datetime
from typing import Optional
from fastapi import HTTPException
from backend.models.db import db
from backend.models.errors import DuplicateKeyError
from backend.models.application_status import ApplicationStatus, application_id, can_transition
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
            
        # Applications created before deterministic ids have random ids, so look for those with
        # a single exact-key query on the GSI (job_id + employee_id) - no longer loads every
        # application for the job.
        existing, _ = db.query_by_index(
            "applications", "applications-by-job", "job_id", job_id,
            range_field="employee_id", range_value=current_user["id"], limit=1
        )
        if existing:
            raise HTTPException(status_code=400, detail="You have already applied to this job")

        # The deterministic id + conditional insert closes the race where two quick taps
        # both pass the check above and create two applications.
        try:
            app_id = db.insert_if_absent("applications", {
                "id": application_id(job_id, current_user["id"]),
                "job_id": job_id,
                "employee_id": current_user["id"],
                "status": ApplicationStatus.PENDING.value,
                "employee_rated": False,
                "employer_rated": False,
                "created_at": datetime.utcnow().isoformat()
            })
        except DuplicateKeyError:
            raise HTTPException(status_code=400, detail="You have already applied to this job")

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
            
        current_status = app.get("status")
        if not can_transition(current_status, status):
            raise HTTPException(
                status_code=409,
                detail=f"This application is already {current_status} and can't be changed to {status}."
            )

        # Conditional write: only succeeds if the status is still what we just read, so an
        # accept and a reject clicked at the same time can't both win.
        if not db.update_if("applications", app_id, {"status": current_status}, {"status": status}):
            raise HTTPException(
                status_code=409,
                detail="This application was just updated by another request. Please refresh."
            )
        return {"message": f"Application status updated to {status}"}
