import os

USE_JSON_DB = str(os.getenv("USE_JSON_DB", "0")).lower() in ("1", "true", "yes")

JWT_ALGORITHM = "HS256"
JWT_EXPIRY_DAYS = int(os.getenv("JWT_EXPIRY_DAYS", "14"))

JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")
if not JWT_SECRET_KEY:
    if USE_JSON_DB:
        JWT_SECRET_KEY = "insecure-dev-only-secret-do-not-use-in-prod"
        print("WARNING: JWT_SECRET_KEY not set - using an insecure local-dev default. Set it before deploying.")
    else:
        raise RuntimeError(
            "JWT_SECRET_KEY environment variable is required outside local dev (USE_JSON_DB=1)."
        )

GOOGLE_CLIENT_ID = os.getenv(
    "GOOGLE_CLIENT_ID",
    "629331608437-obqki643lgm3188nf98e62a3khpqhfap.apps.googleusercontent.com",
)

CORS_ALLOWED_ORIGINS = [
    o.strip()
    for o in os.getenv(
        "CORS_ALLOWED_ORIGINS",
        "https://d1l3x4tnb5khjz.cloudfront.net,http://localhost:3000,"
        "http://localhost:5173,https://spdu92bpx7.execute-api.us-east-1.amazonaws.com",
    ).split(",")
    if o.strip()
]
