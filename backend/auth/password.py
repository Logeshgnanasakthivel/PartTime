import hashlib
import bcrypt


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), hashed.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def verify_legacy_sha256_password(password: str, hashed: str) -> bool:
    # Accounts created before the bcrypt migration stored an unsalted SHA-256 hex digest.
    # This lets those existing accounts log in one more time so login_manual can
    # transparently upgrade them to bcrypt, instead of locking them out.
    return hashlib.sha256(password.encode("utf-8")).hexdigest() == hashed


def hash_secret(code: str) -> str:
    return bcrypt.hashpw(code.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_secret(code: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(code.encode("utf-8"), hashed.encode("utf-8"))
    except (ValueError, TypeError):
        return False
