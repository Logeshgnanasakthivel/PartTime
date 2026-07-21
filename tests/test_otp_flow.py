import unittest
from unittest.mock import patch

from fastapi import HTTPException

from backend.main import OTPRequest, OTPVerify, send_otp, verify_otp


class OTPFlowTests(unittest.TestCase):
    def setUp(self):
        self.user = {
            "id": "user-123",
            "phone": "",
            "phone_verified": False,
            "otp_code": "",
            "otp_expires_at": None,
        }

        class StubDB:
            def __init__(self, user):
                self.user = user
                self.updated = None

            def find_one(self, collection, query):
                if collection == "users" and query.get("id") == self.user["id"]:
                    return self.user
                return None

            def update_one(self, collection, query, update_data):
                if collection == "users" and query.get("id") == self.user["id"]:
                    self.user.update(update_data)
                    self.updated = update_data
                    return True
                return False

        self.stub_db = StubDB(self.user)
        self.patcher = patch("backend.main.db", self.stub_db)
        self.patcher.start()
        self.addCleanup(self.patcher.stop)

        self.user_id = "user-123"

    def test_send_otp_stores_code_and_expiry(self):
        with patch("backend.main.boto3.client") as mock_client:
            mock_client.return_value.publish.return_value = {}
            result = send_otp(OTPRequest(phone="9999999999"), x_user_id=self.user_id)

        self.assertEqual(result["message"], "OTP sent successfully")
        self.assertEqual(len(result["code"]), 6)
        self.assertEqual(self.stub_db.user["otp_code"], result["code"])
        self.assertIsNotNone(self.stub_db.user["otp_expires_at"])

    def test_verify_otp_rejects_wrong_code(self):
        self.stub_db.user["otp_code"] = "123456"
        self.stub_db.user["otp_expires_at"] = 9999999999

        with self.assertRaises(HTTPException) as exc:
            verify_otp(OTPVerify(phone="9999999999", code="000000"), x_user_id=self.user_id)

        self.assertEqual(exc.exception.status_code, 400)
        self.assertFalse(self.stub_db.user["phone_verified"])


if __name__ == "__main__":
    unittest.main()
