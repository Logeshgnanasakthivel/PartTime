from fastapi import APIRouter, Depends, Query, Response
from typing import Optional
from backend.models.schemas import JobPost
from backend.controllers.job_controller import JobController
from backend.views.dependencies import get_current_user
from backend.utils.serializers import paginated_response

router = APIRouter()

@router.post("/api/jobs/post")
def post_job(job_data: JobPost, current_user: dict = Depends(get_current_user)):
    return JobController.post_job(job_data, current_user)

@router.get("/api/jobs/my-posts")
def get_my_posts(
    limit: int = Query(20, ge=1, le=100),
    cursor: Optional[str] = Query(None),
    current_user: dict = Depends(get_current_user)
):
    items, next_cursor = JobController.get_my_posts(current_user, limit, cursor)
    return paginated_response(items, next_cursor)

@router.get("/api/jobs/all")
def get_all_jobs(
    response: Response,
    category: Optional[str] = Query(None),
    location: Optional[str] = Query(None),
    limit: int = Query(20, ge=1, le=100),
    cursor: Optional[str] = Query(None),
):
    # Public route, no authentication dependency required. Cache-Control keeps the CDN
    # in front of this endpoint aligned with the same freshness window as its cache policy.
    response.headers["Cache-Control"] = "public, max-age=45"
    items, next_cursor = JobController.get_all_jobs(category, location, limit, cursor)
    return paginated_response(items, next_cursor)
