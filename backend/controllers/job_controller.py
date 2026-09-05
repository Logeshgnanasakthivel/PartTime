from datetime import datetime
from typing import Optional, List, Tuple
from backend.models.db import db
from backend.models.schemas import JobPost
from backend.controllers.profile_controller import ProfileController

class JobController:
    @staticmethod
    def post_job(job_data: JobPost, current_user: dict) -> dict:
        ProfileController.check_profile_complete(current_user)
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

    @staticmethod
    def get_my_posts(current_user: dict, limit: int = 20, cursor: Optional[str] = None) -> Tuple[List[dict], Optional[str]]:
        return db.query_by_index(
            "jobs", "jobs-by-employer", "employer_id", current_user["id"],
            sort_field="created_at", limit=limit, cursor=cursor
        )

    @staticmethod
    def get_all_jobs(
        category: Optional[str] = None,
        location: Optional[str] = None,
        limit: int = 20,
        cursor: Optional[str] = None,
    ) -> Tuple[List[dict], Optional[str]]:
        # Category/location filtering can't be expressed as a DynamoDB key condition
        # (location is a substring match), so "browse all open jobs" stays a paginated
        # scan rather than an indexed query - a page may contain fewer than `limit`
        # results after filtering; the client just requests the next cursor to continue.
        jobs, next_cursor = db.scan_page("jobs", {"status": "open"}, limit=limit, cursor=cursor)

        filtered_jobs = []
        for job in jobs:
            if category and job.get("category", "").lower() != category.lower():
                continue
            if location:
                loc_lower = location.lower()
                job_loc = job.get("location", "").lower()
                job_addr = job.get("address", "").lower()
                if loc_lower not in job_loc and loc_lower not in job_addr:
                    continue
            filtered_jobs.append(job)

        employer_ids = {job["employer_id"] for job in filtered_jobs}
        employers = db.find_by_ids("users", list(employer_ids))

        enriched_jobs = []
        for job in filtered_jobs:
            employer = employers.get(job["employer_id"])
            if not employer:
                continue

            enriched_jobs.append({
                **job,
                "employer_name": employer["name"],
                "employer_rating": employer.get("rating_as_employer", 5.0),
                "employer_ratings_count": employer.get("ratings_count_employer", 0),
                "employer_picture": employer.get("profile_picture")
            })

        enriched_jobs.sort(key=lambda x: x.get("created_at", ""), reverse=True)
        return enriched_jobs, next_cursor
