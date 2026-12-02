import os
import uuid
import boto3
from boto3.dynamodb.conditions import Attr, Key
from decimal import Decimal
from typing import Dict, List, Any, Optional, Tuple

from botocore.exceptions import ClientError

from backend.models.errors import DuplicateKeyError
from backend.models.pagination import encode_cursor, decode_cursor

# AWS DynamoDB Resource Setup
region = os.getenv("AWS_REGION", "us-east-1")
dynamodb = boto3.resource("dynamodb", region_name=region)

# Conversion Helpers
def float_to_decimal(obj: Any) -> Any:
    if isinstance(obj, float):
        return Decimal(str(obj))
    if isinstance(obj, dict):
        return {k: float_to_decimal(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [float_to_decimal(x) for x in obj]
    return obj

def decimal_to_float(obj: Any) -> Any:
    if isinstance(obj, Decimal):
        if obj % 1 == 0:
            return int(obj)
        return float(obj)
    if isinstance(obj, dict):
        return {k: decimal_to_float(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [decimal_to_float(x) for x in obj]
    return obj

class DynamoDBDatabase:
    """
    A DynamoDB document database manager mapping collections
    to individual tables (users, jobs, applications, chats, ratings).
    """
    def _get_table(self, collection: str):
        return dynamodb.Table(collection)

    def insert(self, collection: str, document: Dict[str, Any]) -> str:
        table = self._get_table(collection)
        doc_copy = dict(document)
        if "id" not in doc_copy or not doc_copy["id"]:
            doc_copy["id"] = str(uuid.uuid4())
        
        # Convert float to decimal for boto3 support
        dynamo_item = float_to_decimal(doc_copy)
        table.put_item(Item=dynamo_item)
        return doc_copy["id"]

    def insert_if_absent(self, collection: str, document: Dict[str, Any]) -> str:
        """
        Atomically insert a document whose id is chosen by the caller, failing if that id is
        already taken. DynamoDB evaluates the condition and the write as one operation, so two
        concurrent requests can never both succeed (unlike a read-then-insert check).
        """
        if not document.get("id"):
            raise ValueError("insert_if_absent requires a caller-chosen 'id'")
        table = self._get_table(collection)
        try:
            table.put_item(
                Item=float_to_decimal(dict(document)),
                ConditionExpression="attribute_not_exists(id)",
            )
        except ClientError as e:
            if e.response.get("Error", {}).get("Code") == "ConditionalCheckFailedException":
                raise DuplicateKeyError(document["id"]) from e
            raise
        return document["id"]

    def update_if(
        self,
        collection: str,
        doc_id: str,
        expected: Dict[str, Any],
        update_data: Dict[str, Any],
    ) -> bool:
        """
        Update a document only if its current fields equal `expected`, atomically.
        Returns False (and writes nothing) when the document is missing or has changed.
        """
        table = self._get_table(collection)
        names, values, sets, conds = {}, {}, [], ["attribute_exists(id)"]
        for i, (k, v) in enumerate(float_to_decimal(update_data).items()):
            names[f"#u{i}"] = k
            values[f":u{i}"] = v
            sets.append(f"#u{i} = :u{i}")
        for i, (k, v) in enumerate(float_to_decimal(expected).items()):
            names[f"#c{i}"] = k
            values[f":c{i}"] = v
            conds.append(f"#c{i} = :c{i}")
        try:
            table.update_item(
                Key={"id": doc_id},
                UpdateExpression="SET " + ", ".join(sets),
                ConditionExpression=" AND ".join(conds),
                ExpressionAttributeNames=names,
                ExpressionAttributeValues=values,
            )
        except ClientError as e:
            if e.response.get("Error", {}).get("Code") == "ConditionalCheckFailedException":
                return False
            raise
        return True

    def find_all(self, collection: str, query: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
        table = self._get_table(collection)
        
        if not query:
            items = table.scan().get("Items", [])
            return [decimal_to_float(item) for item in items]
        
        # Build filter expressions
        filter_expr = None
        for key, val in query.items():
            cond = Attr(key).eq(float_to_decimal(val))
            filter_expr = cond if filter_expr is None else filter_expr & cond
            
        if filter_expr:
            items = table.scan(FilterExpression=filter_expr).get("Items", [])
        else:
            items = table.scan().get("Items", [])
            
        return [decimal_to_float(item) for item in items]

    def find_one(self, collection: str, query: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        # Optimize key get if query is solely by primary key 'id'
        if "id" in query and len(query) == 1:
            table = self._get_table(collection)
            resp = table.get_item(Key={"id": query["id"]})
            item = resp.get("Item")
            return decimal_to_float(item) if item else None
            
        results = self.find_all(collection, query)
        return results[0] if results else None

    def find_by_ids(self, collection: str, ids: List[str]) -> Dict[str, Dict[str, Any]]:
        unique_ids = list({i for i in ids if i})
        if not unique_ids:
            return {}

        table = self._get_table(collection)
        found: Dict[str, Dict[str, Any]] = {}

        for i in range(0, len(unique_ids), 100):
            chunk = unique_ids[i:i + 100]
            keys = [{"id": item_id} for item_id in chunk]
            request_items = {collection: {"Keys": keys}}

            while request_items:
                resp = dynamodb.batch_get_item(RequestItems=request_items)
                for item in resp.get("Responses", {}).get(collection, []):
                    item = decimal_to_float(item)
                    found[item["id"]] = item
                request_items = resp.get("UnprocessedKeys") or {}

        return found

    def query_by_index(
        self,
        collection: str,
        index_name: str,
        key_field: str,
        key_value: Any,
        sort_field: Optional[str] = None,
        limit: int = 20,
        cursor: Optional[str] = None,
        ascending: bool = False,
        range_field: Optional[str] = None,
        range_value: Any = None,
    ) -> Tuple[List[Dict[str, Any]], Optional[str]]:
        # range_field/range_value: optional exact match on the index's sort key, turning a
        # "load every item for this key, then filter in Python" into a single-item lookup.
        table = self._get_table(collection)
        key_cond = Key(key_field).eq(float_to_decimal(key_value))
        if range_field is not None:
            key_cond = key_cond & Key(range_field).eq(float_to_decimal(range_value))
        kwargs = {
            "IndexName": index_name,
            "KeyConditionExpression": key_cond,
            "Limit": limit,
            "ScanIndexForward": ascending,
        }
        start_key = decode_cursor(cursor)
        if start_key:
            kwargs["ExclusiveStartKey"] = start_key

        resp = table.query(**kwargs)
        items = [decimal_to_float(item) for item in resp.get("Items", [])]
        last_key = resp.get("LastEvaluatedKey")
        next_cursor = encode_cursor(last_key) if last_key else None
        return items, next_cursor

    def scan_page(
        self,
        collection: str,
        filter_query: Optional[Dict[str, Any]] = None,
        limit: int = 20,
        cursor: Optional[str] = None,
    ) -> Tuple[List[Dict[str, Any]], Optional[str]]:
        table = self._get_table(collection)
        kwargs = {"Limit": limit}

        if filter_query:
            filter_expr = None
            for key, val in filter_query.items():
                cond = Attr(key).eq(float_to_decimal(val))
                filter_expr = cond if filter_expr is None else filter_expr & cond
            kwargs["FilterExpression"] = filter_expr

        start_key = decode_cursor(cursor)
        if start_key:
            kwargs["ExclusiveStartKey"] = start_key

        resp = table.scan(**kwargs)
        items = [decimal_to_float(item) for item in resp.get("Items", [])]
        last_key = resp.get("LastEvaluatedKey")
        next_cursor = encode_cursor(last_key) if last_key else None
        return items, next_cursor

    def update_one(self, collection: str, query: Dict[str, Any], update_data: Dict[str, Any]) -> bool:
        doc = self.find_one(collection, query)
        if not doc:
            return False
            
        table = self._get_table(collection)
        
        # Convert update items
        converted_update = float_to_decimal(update_data)
        
        # Build update expression
        update_expr = "SET " + ", ".join(f"#{k} = :{k}" for k in converted_update.keys())
        expr_names = {f"#{k}": k for k in converted_update.keys()}
        expr_values = {f":{k}": v for k, v in converted_update.items()}
        
        table.update_item(
            Key={"id": doc["id"]},
            UpdateExpression=update_expr,
            ExpressionAttributeNames=expr_names,
            ExpressionAttributeValues=expr_values
        )
        return True

    def delete_one(self, collection: str, query: Dict[str, Any]) -> bool:
        doc = self.find_one(collection, query)
        if not doc:
            return False
        
        table = self._get_table(collection)
        table.delete_item(Key={"id": doc["id"]})
        return True
