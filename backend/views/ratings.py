from fastapi import APIRouter, Depends
from backend.models.schemas import RatingCreate
from backend.controllers.rating_controller import RatingController
from backend.views.dependencies import get_current_user

router = APIRouter()

@router.post("/api/ratings/submit")
def submit_rating(rating_data: RatingCreate, current_user: dict = Depends(get_current_user)):
    return RatingController.submit_rating(rating_data, current_user)
