import hashlib
import unittest

from backend.auth.password import hash_password, verify_password, verify_legacy_sha256_password


class PasswordHashingTests(unittest.TestCase):
    def test_round_trip_verifies_correct_password(self):
        hashed = hash_password("correct horse battery staple")
        self.assertTrue(verify_password("correct horse battery staple", hashed))

    def test_wrong_password_is_rejected(self):
        hashed = hash_password("correct horse battery staple")
        self.assertFalse(verify_password("wrong password", hashed))

    def test_same_password_hashes_differently_each_time(self):
        first = hash_password("same-password")
        second = hash_password("same-password")
        self.assertNotEqual(first, second)
        self.assertTrue(verify_password("same-password", first))
        self.assertTrue(verify_password("same-password", second))

    def test_legacy_sha256_hash_still_verifies_for_pre_migration_accounts(self):
        legacy_hash = hashlib.sha256("old-password".encode()).hexdigest()
        self.assertTrue(verify_legacy_sha256_password("old-password", legacy_hash))
        self.assertFalse(verify_legacy_sha256_password("wrong-password", legacy_hash))
        # A bcrypt hash must never be misread as a legacy SHA-256 digest.
        self.assertFalse(verify_legacy_sha256_password("old-password", hash_password("old-password")))


if __name__ == "__main__":
    unittest.main()
