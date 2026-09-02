import os

# Select database backend based on environment variable for local development
# Set USE_JSON_DB=1 to force the file-based JSONDatabase for local runs / tests
from backend.models.dynamodb_db import DynamoDBDatabase
from backend.models.json_db import JSONDatabase

_use_json = str(os.getenv("USE_JSON_DB", "0")).lower() in ("1", "true", "yes")
if _use_json:
	db = JSONDatabase()
	print("Database Initialized: JSON file-based (Local Dev Mode)")
else:
	try:
		db = DynamoDBDatabase()
		print("Database Initialized: Amazon DynamoDB (Real-time Cloud Mode)")
	except Exception as _e:
		# Fallback to JSON DB if DynamoDB cannot be initialized (e.g., no AWS creds)
		print(f"DynamoDB initialization failed: {_e}. Falling back to JSONDatabase.")
		db = JSONDatabase()
		print("Database Initialized: JSON file-based (Fallback Mode)")
