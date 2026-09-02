from fastapi import APIRouter, Depends
from backend.models.schemas import UserManualRegister, UserManualLogin, OTPRequest, OTPVerify
from backend.controllers.auth_controller import AuthController
from backend.views.dependencies import get_current_user

router = APIRouter()

@router.post("/api/auth/google")
def google_signin(payload: dict):
    return AuthController.google_auth(payload)

@router.post("/api/auth/register")
def register_user(payload: UserManualRegister):
    return AuthController.register_manual(payload)

@router.post("/api/auth/login")
def login_user(payload: UserManualLogin):
    return AuthController.login_manual(payload)

@router.post("/api/auth/otp/send")
def send_otp_code(otp_req: OTPRequest, current_user: dict = Depends(get_current_user)):
    return AuthController.send_otp(otp_req, current_user["id"])

@router.post("/api/auth/otp/verify")
def verify_otp_code(otp_ver: OTPVerify, current_user: dict = Depends(get_current_user)):
    return AuthController.verify_otp(otp_ver, current_user["id"])
