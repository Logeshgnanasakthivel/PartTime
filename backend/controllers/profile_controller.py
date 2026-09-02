from fastapi import HTTPException
from backend.models.db import db
from backend.models.schemas import UserProfileUpdate
from backend.utils.serializers import sanitize_user

class ProfileController:
    @staticmethod
    def check_profile_complete(user: dict):
        name = user.get("name")
        address = user.get("address")
        education = user.get("education")
        age = user.get("age")
        
        if not name or not address or not education or not age or int(age) < 16:
            raise HTTPException(
                status_code=400,
                detail="Profile details (Name, Age >= 16, Highest Qualification, and Address) must be complete to use this feature."
            )

    @classmethod
    def get_my_profile(cls, current_user: dict) -> dict:
        return sanitize_user(current_user)

    @classmethod
    def get_public_profile(cls, user_id: str, current_user: dict) -> dict:
        target_user = db.find_one("users", {"id": user_id})
        if not target_user:
            raise HTTPException(status_code=404, detail="User profile not found")

        return {
            "id": target_user.get("id"),
            "name": target_user.get("name"),
            "profile_picture": target_user.get("profile_picture"),
            "education": target_user.get("education"),
            "college_name": target_user.get("college_name"),
            "is_student": target_user.get("is_student"),
            "role": target_user.get("role"),
            "rating_as_employee": target_user.get("rating_as_employee", 5.0),
            "ratings_count_employee": target_user.get("ratings_count_employee", 0),
            "rating_as_employer": target_user.get("rating_as_employer", 5.0),
            "ratings_count_employer": target_user.get("ratings_count_employer", 0)
        }

    @classmethod
    def update_profile(cls, profile_data: UserProfileUpdate, current_user: dict) -> dict:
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
        return sanitize_user(db.find_one("users", {"id": current_user["id"]}))

    @classmethod
    def start_hiring(cls, current_user: dict) -> dict:
        cls.check_profile_complete(current_user)
        db.update_one("users", {"id": current_user["id"]}, {"role": "both"})
        return {"message": "You are now in hiring mode", "role": "both"}
