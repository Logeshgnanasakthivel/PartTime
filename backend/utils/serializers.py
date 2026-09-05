_SENSITIVE_USER_FIELDS = {
    "password_hash",
    "otp_code",
    "otp_code_hash",
    "otp_expires_at",
    "otp_attempts",
}


def sanitize_user(user: dict) -> dict:
    if user is None:
        return None
    return {k: v for k, v in user.items() if k not in _SENSITIVE_USER_FIELDS}


def paginated_response(items: list, next_cursor) -> dict:
    return {"items": items, "next_cursor": next_cursor}
