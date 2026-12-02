import os

# Select the database backend from the environment.
#
# USE_JSON_DB=1 explicitly opts into the file-based JSONDatabase (local dev / tests).
# Otherwise DynamoDB is used, and if it cannot be initialised we FAIL FAST instead of
# silently falling back to JSON files: on Lambda that fallback would write users' data to
# the ephemeral container filesystem, where it is invisible to other instances and lost on
# the next cold start - a data-loss bug that would look like "random missing records".
from backend.models.errors import DuplicateKeyError  # noqa: F401  (re-exported for callers)

_use_json = str(os.getenv("USE_JSON_DB", "0")).lower() in ("1", "true", "yes")
if _use_json:
	from backend.models.json_db import JSONDatabase

	db = JSONDatabase()
	print("Database Initialized: JSON file-based (Local Dev Mode)")
else:
	from backend.models.dynamodb_db import DynamoDBDatabase

	try:
		db = DynamoDBDatabase()
	except Exception as _e:
		raise RuntimeError(
			"DynamoDB initialization failed. Fix the AWS configuration, or set USE_JSON_DB=1 "
			"to use the local JSON database for development."
		) from _e
	print("Database Initialized: Amazon DynamoDB (Real-time Cloud Mode)")
