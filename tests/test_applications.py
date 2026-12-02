import os
import tempfile
import threading
import unittest
from unittest.mock import patch

from fastapi import HTTPException
from pydantic import ValidationError

from backend.models.json_db import JSONDatabase
from backend.models.errors import DuplicateKeyError
from backend.models.schemas import ApplicationUpdate
from backend.models.application_status import can_transition
from backend.controllers import application_controller, rating_controller
from backend.controllers.application_controller import ApplicationController


EMPLOYER = {"id": "emp-1"}
WORKER = {
    "id": "worker-1", "name": "W", "address": "A", "education": "E", "age": 20,
    "phone_verified": True,
}


class ApplicationFlowTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.db = JSONDatabase(data_dir=self.tmp.name)
        self.db.insert("jobs", {"id": "job-1", "employer_id": EMPLOYER["id"], "status": "open"})
        self.patches = [
            patch.object(application_controller, "db", self.db),
            patch.object(rating_controller, "db", self.db),
        ]
        for p in self.patches:
            p.start()

    def tearDown(self):
        for p in self.patches:
            p.stop()
        self.tmp.cleanup()

    def _apply(self):
        return ApplicationController.apply_to_job("job-1", WORKER)["application_id"]

    # --- duplicate applications -------------------------------------------------------

    def test_second_application_is_rejected(self):
        self._apply()
        with self.assertRaises(HTTPException) as ctx:
            self._apply()
        self.assertEqual(ctx.exception.status_code, 400)
        self.assertEqual(len(self.db.find_all("applications")), 1)

    def test_concurrent_applications_create_only_one(self):
        errors = []

        def worker():
            try:
                self._apply()
            except HTTPException as e:
                errors.append(e.status_code)

        threads = [threading.Thread(target=worker) for _ in range(10)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()
        self.assertEqual(len(self.db.find_all("applications")), 1)
        self.assertEqual(errors, [400] * 9)

    def test_legacy_random_id_application_still_blocks_reapply(self):
        self.db.insert("applications", {
            "id": "legacy-uuid", "job_id": "job-1", "employee_id": WORKER["id"], "status": "pending",
        })
        with self.assertRaises(HTTPException):
            self._apply()

    def test_insert_if_absent_raises_on_duplicate(self):
        self.db.insert_if_absent("x", {"id": "a"})
        with self.assertRaises(DuplicateKeyError):
            self.db.insert_if_absent("x", {"id": "a"})

    # --- status state machine ---------------------------------------------------------

    def test_employer_can_accept_pending(self):
        app_id = self._apply()
        ApplicationController.update_application_status(app_id, "accepted", EMPLOYER)
        self.assertEqual(self.db.find_one("applications", {"id": app_id})["status"], "accepted")

    def test_decision_is_final(self):
        app_id = self._apply()
        ApplicationController.update_application_status(app_id, "accepted", EMPLOYER)
        with self.assertRaises(HTTPException) as ctx:
            ApplicationController.update_application_status(app_id, "rejected", EMPLOYER)
        self.assertEqual(ctx.exception.status_code, 409)
        self.assertEqual(self.db.find_one("applications", {"id": app_id})["status"], "accepted")

    def test_only_job_owner_can_change_status(self):
        app_id = self._apply()
        with self.assertRaises(HTTPException) as ctx:
            ApplicationController.update_application_status(app_id, "accepted", WORKER)
        self.assertEqual(ctx.exception.status_code, 403)

    def test_invalid_status_value_rejected_by_schema(self):
        for bad in ("hired", "pending", "open", ""):
            with self.assertRaises(ValidationError):
                ApplicationUpdate(status=bad)

    def test_transition_table(self):
        self.assertTrue(can_transition("pending", "accepted"))
        self.assertTrue(can_transition("pending", "rejected"))
        self.assertFalse(can_transition("accepted", "rejected"))
        self.assertFalse(can_transition("rejected", "accepted"))
        self.assertFalse(can_transition("pending", "bogus"))

    def test_update_if_fails_when_state_changed(self):
        app_id = self._apply()
        self.assertTrue(self.db.update_if("applications", app_id, {"status": "pending"}, {"status": "accepted"}))
        self.assertFalse(self.db.update_if("applications", app_id, {"status": "pending"}, {"status": "rejected"}))


class DatabaseSelectionTests(unittest.TestCase):
    def test_dynamodb_failure_does_not_fall_back_to_json(self):
        import importlib
        import backend.models.db as db_module
        import backend.models.dynamodb_db as dyn

        with patch.dict(os.environ, {"USE_JSON_DB": "0"}), \
                patch.object(dyn, "DynamoDBDatabase", side_effect=Exception("no creds")):
            with self.assertRaises(RuntimeError):
                importlib.reload(db_module)
        # Restore the module for any later tests.
        importlib.reload(db_module)


if __name__ == "__main__":
    unittest.main()
