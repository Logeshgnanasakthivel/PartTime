from fastapi import APIRouter, Depends, Query
from typing import Optional
from backend.models.schemas import JobPost
from backend.controllers.job_controller import JobController
from backend.views.dependencies import get_current_user

router = APIRouter()

@router.post("/api/jobs/post")
def post_job(job_data: JobPost, current_user: dict = Depends(get_current_user)):
    return JobController.post_job(job_data, current_user)

@router.get("/api/jobs/my-posts")
def get_my_posts(current_user: dict = Depends(get_current_user)):
    return JobController.get_my_posts(current_user)

@router.get("/api/jobs/all")
def get_all_jobs(
    category: Optional[str] = Query(None),
    location: Optional[str] = Query(None)
):
    # Public route, no authentication dependency required
    return JobController.get_all_jobs(category, location)
