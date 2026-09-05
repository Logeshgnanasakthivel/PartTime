import base64
import json
from typing import Any, Optional


def encode_cursor(data: Any) -> str:
    return base64.urlsafe_b64encode(json.dumps(data).encode("utf-8")).decode("ascii")


def decode_cursor(cursor: Optional[str]) -> Any:
    if not cursor:
        return None
    return json.loads(base64.urlsafe_b64decode(cursor.encode("ascii")).decode("utf-8"))
