from datetime import datetime
from fastapi import HTTPException
from backend.models.db import db
from backend.models.schemas import RatingCreate

class RatingController:
    @staticmethod
    def submit_rating(rating_data: RatingCreate, current_user: dict) -> dict:
        job = db.find_one("jobs", {"id": rating_data.job_id})
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")

        if rating_data.role not in ["employee", "employer"]:
            raise HTTPException(status_code=400, detail="Invalid rating role")

        target_user = db.find_one("users", {"id": rating_data.target_user_id})
        if not target_user:
            raise HTTPException(status_code=404, detail="Target user not found")

        # Determine the employee's ID in this application
        employee_id = rating_data.target_user_id if rating_data.role == "employee" else current_user["id"]

        # Check if application exists and is accepted - exact-key query on the GSI
        # (job_id + employee_id). The old version loaded up to 1000 applications and missed
        # the record entirely if a job had more than that.
        job_apps, _ = db.query_by_index(
            "applications", "applications-by-job", "job_id", rating_data.job_id,
            range_field="employee_id", range_value=employee_id, limit=1
        )
        app_record = job_apps[0] if job_apps else None
        if not app_record:
            raise HTTPException(status_code=400, detail="No application found for this job and user combination")

        if app_record.get("status") != "accepted":
            raise HTTPException(status_code=400, detail="You can only submit a rating for accepted applications")

        # Check if already rated
        if rating_data.role == "employee" and app_record.get("employer_rated"):
            raise HTTPException(status_code=400, detail="You have already submitted a rating for this applicant.")
        elif rating_data.role == "employer" and app_record.get("employee_rated"):
            raise HTTPException(status_code=400, detail="You have already rated this employer.")

        # Save rating record
        db.insert("ratings", {
            "job_id": rating_data.job_id,
            "source_user_id": current_user["id"],
            "target_user_id": rating_data.target_user_id,
            "role": rating_data.role,
            "rating": int(rating_data.rating),
            "review": rating_data.review or "",
            "timestamp": datetime.utcnow().isoformat()
        })

        # Mark rating flag in application
        if rating_data.role == "employee":
            db.update_one("applications", {"id": app_record["id"]}, {"employer_rated": True})
        else:
            db.update_one("applications", {"id": app_record["id"]}, {"employee_rated": True})

        # Recalculate target user's ratings average - indexed query scoped to just this
        # user's ratings instead of scanning every rating ever submitted by anyone.
        target_ratings, _ = db.query_by_index(
            "ratings", "ratings-by-target", "target_user_id", rating_data.target_user_id,
            sort_field="timestamp", limit=1000
        )
        all_ratings = [r for r in target_ratings if r["role"] == rating_data.role]

        ratings_count = len(all_ratings)
        avg_rating = sum(r["rating"] for r in all_ratings) / ratings_count if ratings_count > 0 else 5.0

        if rating_data.role == "employee":
            db.update_one("users", {"id": rating_data.target_user_id}, {
                "rating_as_employee": float(avg_rating),
                "ratings_count_employee": int(ratings_count)
            })
        else:
            db.update_one("users", {"id": rating_data.target_user_id}, {
                "rating_as_employer": float(avg_rating),
                "ratings_count_employer": int(ratings_count)
            })

        return {
            "message": "Rating submitted successfully",
            "new_average": avg_rating,
            "ratings_count": ratings_count
        }
