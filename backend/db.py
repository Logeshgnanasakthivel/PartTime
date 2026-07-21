import os

# Check environment toggles for serverless or local execution
USE_DYNAMODB = os.getenv("USE_DYNAMODB", "false").lower() == "true"
IS_LAMBDA = "AWS_LAMBDA_FUNCTION_NAME" in os.environ

# Always use Amazon DynamoDB for real-time cloud data
from backend.dynamodb_db import DynamoDBDatabase
db = DynamoDBDatabase()
print("Database Initialized: Amazon DynamoDB (Real-time Cloud Mode)")
