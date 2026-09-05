from fastapi import APIRouter, Depends, Query
from typing import Optional
from backend.models.schemas import ApplicationCreate, ApplicationUpdate
from backend.controllers.application_controller import ApplicationController
from backend.views.dependencies import get_current_user
from backend.utils.serializers import paginated_response

router = APIRouter()

@router.post("/api/applications/apply")
def apply_to_job(payload: ApplicationCreate, current_user: dict = Depends(get_current_user)):
    return ApplicationController.apply_to_job(payload.job_id, current_user)

@router.get("/api/applications/my-applications")
def get_my_applications(
    limit: int = Query(20, ge=1, le=100),
    cursor: Optional[str] = Query(None),
    current_user: dict = Depends(get_current_user)
):
    items, next_cursor = ApplicationController.get_my_applications(current_user, limit, cursor)
    return paginated_response(items, next_cursor)

@router.get("/api/applications/job-requests/{job_id}")
def get_job_requests(
    job_id: str,
    limit: int = Query(20, ge=1, le=100),
    cursor: Optional[str] = Query(None),
    current_user: dict = Depends(get_current_user)
):
    items, next_cursor = ApplicationController.get_job_requests(job_id, current_user, limit, cursor)
    return paginated_response(items, next_cursor)

@router.put("/api/applications/{app_id}/status")
def update_application_status(
    app_id: str, 
    payload: ApplicationUpdate, 
    current_user: dict = Depends(get_current_user)
):
    return ApplicationController.update_application_status(app_id, payload.status, current_user)
