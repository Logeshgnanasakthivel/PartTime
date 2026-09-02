import time
import unittest

import jwt

from backend.auth.jwt_utils import create_access_token, decode_access_token
from backend.config import JWT_SECRET_KEY, JWT_ALGORITHM


class JWTAuthTests(unittest.TestCase):
    def test_round_trip_contains_expected_claims(self):
        token = create_access_token("user-123", "person@example.com")
        payload = decode_access_token(token)

        self.assertEqual(payload["sub"], "user-123")
        self.assertEqual(payload["email"], "person@example.com")
        self.assertIn("exp", payload)
        self.assertIn("iat", payload)

    def test_expired_token_is_rejected(self):
        expired_payload = {
            "sub": "user-123",
            "email": "person@example.com",
            "iat": int(time.time()) - 100,
            "exp": int(time.time()) - 1,
        }
        expired_token = jwt.encode(expired_payload, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)

        with self.assertRaises(jwt.PyJWTError):
            decode_access_token(expired_token)

    def test_tampered_token_is_rejected(self):
        # A token signed with a different key must never verify against JWT_SECRET_KEY -
        # this is what actually stops a forged token from being accepted.
        forged_payload = {"sub": "user-123", "email": "person@example.com"}
        forged_token = jwt.encode(forged_payload, "a-completely-different-secret", algorithm=JWT_ALGORITHM)

        with self.assertRaises(jwt.PyJWTError):
            decode_access_token(forged_token)


if __name__ == "__main__":
    unittest.main()
