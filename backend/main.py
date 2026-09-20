import os
import logging
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from mangum import Mangum

from backend.config import CORS_ALLOWED_ORIGINS

# Import sub-routers
from backend.views.auth import router as auth_router
from backend.views.profile import router as profile_router
from backend.views.jobs import router as jobs_router
from backend.views.applications import router as applications_router
from backend.views.chats import router as chats_router
from backend.views.ratings import router as ratings_router

# Configure Backend Log File
logging.basicConfig(
    filename="backend.log",
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("flexiwork")
logger.info("FlexiWork Unified Gateway API Initialized")

app = FastAPI(title="FlexiWork Unified API Gateway")

# Enable CORS for local development flexibility
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/api/health")
def health_check():
    """
    Cheap, dependency-free endpoint.

    The frontend pings this on page load so the Lambda cold start, the TLS handshake and the
    CORS preflight are all paid for while the user is still reading the sign-in form, instead of
    on their first real action (sign up / send OTP), which made those feel slow.
    """
    return {"status": "ok"}

# Include all sub-routers
app.include_router(auth_router)
app.include_router(profile_router)
app.include_router(jobs_router)
app.include_router(applications_router)
app.include_router(chats_router)
app.include_router(ratings_router)

# Serve Frontend files if running locally
frontend_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "frontend")
if os.path.exists(frontend_path):
    app.mount("/", StaticFiles(directory=frontend_path, html=True), name="frontend")

_asgi_handler = Mangum(app)

def handler(event, context):
    # A scheduled EventBridge ping (see infra/keep_warm.py) invokes the Lambda directly with
    # this marker instead of a real API Gateway event, purely to keep an execution environment
    # alive so real requests never pay the ~1.5s cold-start Init Duration. Short-circuiting here,
    # before Mangum, avoids having to hand-craft a fake API Gateway v2 event that Mangum accepts.
    if event.get("source") == "flexiwork.keep-warm":
        return {"warm": True}
    return _asgi_handler(event, context)
