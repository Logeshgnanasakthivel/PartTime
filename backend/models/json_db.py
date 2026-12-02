import os
import json
import uuid
import threading
from typing import Dict, List, Any, Optional, Tuple

from backend.models.errors import DuplicateKeyError
from backend.models.pagination import encode_cursor, decode_cursor

DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "data")

class JSONDatabase:
    """
    A simple, file-based NoSQL-like document store.
    It manages collections as JSON files in a dedicated 'data' folder.
    """
    def __init__(self, data_dir: str = DATA_DIR):
        self.data_dir = data_dir
        os.makedirs(self.data_dir, exist_ok=True)
        self.lock = threading.Lock()
        self._cache: Dict[str, List[Dict[str, Any]]] = {}
        self._load_all()

    def _get_file_path(self, collection: str) -> str:
        return os.path.join(self.data_dir, f"{collection}.json")

    def _load_all(self):
        with self.lock:
            for file_name in os.listdir(self.data_dir):
                if file_name.endswith(".json"):
                    collection = file_name[:-5]
                    path = os.path.join(self.data_dir, file_name)
                    try:
                        with open(path, "r", encoding="utf-8") as f:
                            self._cache[collection] = json.load(f)
                    except (json.JSONDecodeError, IOError):
                        self._cache[collection] = []

    def _save_collection(self, collection: str):
        path = self._get_file_path(collection)
        data = self._cache.get(collection, [])
        with open(path, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=2, ensure_ascii=False)

    def _get_collection(self, collection: str) -> List[Dict[str, Any]]:
        if collection not in self._cache:
            path = self._get_file_path(collection)
            if os.path.exists(path):
                try:
                    with open(path, "r", encoding="utf-8") as f:
                        self._cache[collection] = json.load(f)
                except (json.JSONDecodeError, IOError):
                    self._cache[collection] = []
            else:
                self._cache[collection] = []
        return self._cache[collection]

    def insert(self, collection: str, document: Dict[str, Any]) -> str:
        with self.lock:
            coll_data = self._get_collection(collection)
            doc_copy = dict(document)
            if "id" not in doc_copy or not doc_copy["id"]:
                doc_copy["id"] = str(uuid.uuid4())
            coll_data.append(doc_copy)
            self._save_collection(collection)
            return doc_copy["id"]

    def insert_if_absent(self, collection: str, document: Dict[str, Any]) -> str:
        # Same contract as DynamoDBDatabase.insert_if_absent; the lock makes check+write atomic.
        if not document.get("id"):
            raise ValueError("insert_if_absent requires a caller-chosen 'id'")
        with self.lock:
            coll_data = self._get_collection(collection)
            if any(doc.get("id") == document["id"] for doc in coll_data):
                raise DuplicateKeyError(document["id"])
            coll_data.append(dict(document))
            self._save_collection(collection)
            return document["id"]

    def update_if(
        self,
        collection: str,
        doc_id: str,
        expected: Dict[str, Any],
        update_data: Dict[str, Any],
    ) -> bool:
        with self.lock:
            coll_data = self._get_collection(collection)
            doc = next((d for d in coll_data if d.get("id") == doc_id), None)
            if doc is None or any(doc.get(k) != v for k, v in expected.items()):
                return False
            doc.update(update_data)
            self._save_collection(collection)
            return True

    def find_all(self, collection: str, query: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
        with self.lock:
            coll_data = self._get_collection(collection)
            if not query:
                return [dict(doc) for doc in coll_data]
            
            results = []
            for doc in coll_data:
                match = True
                for key, val in query.items():
                    if doc.get(key) != val:
                        match = False
                        break
                if match:
                    results.append(dict(doc))
            return results

    def find_one(self, collection: str, query: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        results = self.find_all(collection, query)
        return results[0] if results else None

    def find_by_ids(self, collection: str, ids: List[str]) -> Dict[str, Dict[str, Any]]:
        id_set = set(ids)
        with self.lock:
            coll_data = self._get_collection(collection)
            return {doc["id"]: dict(doc) for doc in coll_data if doc.get("id") in id_set}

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
        # index_name is a DynamoDB-only concept - the JSON store just filters the flat
        # list in memory, but sorts by the same field the real GSI would use as its sort
        # key so pagination order matches what DynamoDB would return.
        with self.lock:
            coll_data = self._get_collection(collection)
            matches = [
                dict(doc) for doc in coll_data
                if doc.get(key_field) == key_value
                and (range_field is None or doc.get(range_field) == range_value)
            ]

        if sort_field:
            matches.sort(key=lambda d: d.get(sort_field, ""), reverse=not ascending)

        offset = (decode_cursor(cursor) or {}).get("offset", 0)
        page = matches[offset:offset + limit]
        next_offset = offset + limit
        next_cursor = encode_cursor({"offset": next_offset}) if next_offset < len(matches) else None
        return page, next_cursor

    def scan_page(
        self,
        collection: str,
        filter_query: Optional[Dict[str, Any]] = None,
        limit: int = 20,
        cursor: Optional[str] = None,
    ) -> Tuple[List[Dict[str, Any]], Optional[str]]:
        with self.lock:
            coll_data = self._get_collection(collection)
            if filter_query:
                matches = [
                    dict(doc) for doc in coll_data
                    if all(doc.get(k) == v for k, v in filter_query.items())
                ]
            else:
                matches = [dict(doc) for doc in coll_data]

        offset = (decode_cursor(cursor) or {}).get("offset", 0)
        page = matches[offset:offset + limit]
        next_offset = offset + limit
        next_cursor = encode_cursor({"offset": next_offset}) if next_offset < len(matches) else None
        return page, next_cursor

    def update_one(self, collection: str, query: Dict[str, Any], update_data: Dict[str, Any]) -> bool:
        with self.lock:
            coll_data = self._get_collection(collection)
            updated = False
            for doc in coll_data:
                match = True
                for key, val in query.items():
                    if doc.get(key) != val:
                        match = False
                        break
                if match:
                    # Update fields in-place
                    for k, v in update_data.items():
                        doc[k] = v
                    updated = True
                    break
            if updated:
                self._save_collection(collection)
            return updated

    def delete_one(self, collection: str, query: Dict[str, Any]) -> bool:
        with self.lock:
            coll_data = self._get_collection(collection)
            idx_to_remove = -1
            for idx, doc in enumerate(coll_data):
                match = True
                for key, val in query.items():
                    if doc.get(key) != val:
                        match = False
                        break
                if match:
                    idx_to_remove = idx
                    break
            if idx_to_remove != -1:
                coll_data.pop(idx_to_remove)
                self._save_collection(collection)
                return True
            return False
