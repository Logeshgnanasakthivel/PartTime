from fastapi import APIRouter, Depends
from backend.models.schemas import AccountDeleteRequest, UserProfileUpdate
from backend.controllers.profile_controller import ProfileController
from backend.views.dependencies import get_current_user

router = APIRouter()

@router.get("/api/profile/me")
def get_my_profile(current_user: dict = Depends(get_current_user)):
    return ProfileController.get_my_profile(current_user)

@router.get("/api/profile/user/{user_id}")
def get_public_profile(user_id: str, current_user: dict = Depends(get_current_user)):
    return ProfileController.get_public_profile(user_id, current_user)

@router.put("/api/profile/update")
def update_profile(profile_data: UserProfileUpdate, current_user: dict = Depends(get_current_user)):
    return ProfileController.update_profile(profile_data, current_user)

@router.post("/api/profile/start-hiring")
def start_hiring(current_user: dict = Depends(get_current_user)):
    return ProfileController.start_hiring(current_user)

@router.delete("/api/profile/me")
def delete_account(payload: AccountDeleteRequest, current_user: dict = Depends(get_current_user)):
    return ProfileController.delete_account(payload, current_user)
