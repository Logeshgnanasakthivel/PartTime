import unittest
from unittest.mock import patch

from fastapi import HTTPException

from backend.models.schemas import OTPRequest, OTPVerify
from backend.controllers.auth_controller import AuthController
from backend.auth.password import verify_secret, hash_secret


class OTPFlowTests(unittest.TestCase):
    def setUp(self):
        self.user = {
            "id": "user-123",
            "phone": "",
            "phone_verified": False,
            "otp_code_hash": "",
            "otp_expires_at": None,
            "otp_attempts": 0,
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
        self.patcher = patch("backend.controllers.auth_controller.db", self.stub_db)
        self.patcher.start()
        self.addCleanup(self.patcher.stop)

        self.user_id = "user-123"

    def test_send_otp_stores_hashed_code_and_expiry_without_leaking_code(self):
        with patch("backend.controllers.auth_controller.boto3.client") as mock_client:
            mock_client.return_value.publish.return_value = {}
            result = AuthController.send_otp(OTPRequest(phone="9999999999"), self.user_id)

        self.assertEqual(result, {"message": "OTP sent successfully"})
        self.assertNotIn("code", result)
        self.assertTrue(self.stub_db.user["otp_code_hash"])
        self.assertIsNotNone(self.stub_db.user["otp_expires_at"])
        self.assertEqual(self.stub_db.user["otp_attempts"], 0)

    def test_send_otp_raises_502_when_sms_delivery_fails(self):
        with patch("backend.controllers.auth_controller.boto3.client") as mock_client:
            mock_client.return_value.publish.side_effect = Exception("SNS down")
            with self.assertRaises(HTTPException) as exc:
                AuthController.send_otp(OTPRequest(phone="9999999999"), self.user_id)

        self.assertEqual(exc.exception.status_code, 502)
        # No OTP state should be persisted if the SMS never went out.
        self.assertEqual(self.stub_db.user["otp_code_hash"], "")

    def test_verify_otp_rejects_wrong_code(self):
        self.stub_db.user["otp_code_hash"] = hash_secret("123456")
        self.stub_db.user["otp_expires_at"] = 9999999999

        with self.assertRaises(HTTPException) as exc:
            AuthController.verify_otp(OTPVerify(phone="9999999999", code="000000"), self.user_id)

        self.assertEqual(exc.exception.status_code, 400)
        self.assertFalse(self.stub_db.user["phone_verified"])
        self.assertEqual(self.stub_db.user["otp_attempts"], 1)

    def test_verify_otp_accepts_correct_code(self):
        self.stub_db.user["otp_code_hash"] = hash_secret("654321")
        self.stub_db.user["otp_expires_at"] = 9999999999

        result = AuthController.verify_otp(OTPVerify(phone="9999999999", code="654321"), self.user_id)

        self.assertEqual(result["message"], "Phone verified successfully")
        self.assertTrue(self.stub_db.user["phone_verified"])
        self.assertEqual(self.stub_db.user["otp_code_hash"], "")
        self.assertNotIn("otp_code_hash", result["user"])

    def test_verify_otp_blocks_after_too_many_attempts(self):
        self.stub_db.user["otp_code_hash"] = hash_secret("123456")
        self.stub_db.user["otp_expires_at"] = 9999999999
        self.stub_db.user["otp_attempts"] = 5

        with self.assertRaises(HTTPException) as exc:
            AuthController.verify_otp(OTPVerify(phone="9999999999", code="123456"), self.user_id)

        self.assertEqual(exc.exception.status_code, 429)


if __name__ == "__main__":
    unittest.main()
