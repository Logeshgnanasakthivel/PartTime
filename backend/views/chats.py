from fastapi import APIRouter, Depends, Query
from backend.models.schemas import ChatMessageCreate
from backend.controllers.chat_controller import ChatController
from backend.views.dependencies import get_current_user

router = APIRouter()

@router.post("/api/chats/send")
def send_chat_message(msg: ChatMessageCreate, current_user: dict = Depends(get_current_user)):
    return ChatController.send_chat_message(msg, current_user)

@router.get("/api/chats/messages")
def get_chat_messages(
    job_id: str = Query(...),
    participant_id: str = Query(...),
    current_user: dict = Depends(get_current_user)
):
    return ChatController.get_chat_messages(job_id, participant_id, current_user)

@router.get("/api/chats/active")
def get_active_chats(current_user: dict = Depends(get_current_user)):
    return ChatController.get_active_chats(current_user)
