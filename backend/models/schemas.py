from pydantic import BaseModel, Field, EmailStr
from typing import Optional, List
from datetime import datetime
from typing import Literal

class UserBase(BaseModel):
    name: str
    email: EmailStr
    profile_picture: Optional[str] = None

class UserRegister(UserBase):
    pass

class UserManualRegister(BaseModel):
    name: str
    email: EmailStr
    password: str

class UserManualLogin(BaseModel):
    email: EmailStr
    password: str

class AccountDeleteRequest(BaseModel):
    password: Optional[str] = None

class UserProfileUpdate(BaseModel):
    phone: str
    address: str
    education: str
    age: int
    gender: str
    college_name: Optional[str] = None
    is_student: bool = False
    student_id_card: Optional[str] = None # Base64 encoded or placeholder
    profile_picture: Optional[str] = None

class OTPRequest(BaseModel):
    phone: str

class OTPVerify(BaseModel):
    phone: str
    code: str

class JobPost(BaseModel):
    title: str
    category: str # e.g. hotel, waiter, bakery, shopkeeper, medicals, events audio, stage setup, parcel deliver, food deliver, acting driver, cook, maid
    description: str
    requirements: str
    payment: float
    payment_type: str = "hourly" # hourly, daily, fixed
    address: str
    location: str # location/city name
    company_name: str
    company_location: str
    contact: str
    type_of_work: str = "On-site" # On-site, Remote, Hybrid

class JobResponse(JobPost):
    id: str
    employer_id: str
    employer_name: str
    employer_rating: float
    employer_ratings_count: int
    employer_picture: Optional[str] = None
    created_at: str
    status: str = "open"

class ApplicationCreate(BaseModel):
    job_id: str

class ApplicationUpdate(BaseModel):
    # Anything else is rejected with a 422 before reaching the controller.
    status: Literal["accepted", "rejected"]

class ChatMessageCreate(BaseModel):
    job_id: str
    receiver_id: str
    content: str
    image: Optional[str] = None

class RatingCreate(BaseModel):
    job_id: str
    target_user_id: str
    rating: int = Field(..., ge=1, le=5)
    review: Optional[str] = ""
    role: str # employee (rating an employee) or employer (rating an employer)
