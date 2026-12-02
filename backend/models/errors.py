class DuplicateKeyError(Exception):
    """Raised by insert_if_absent when a document with the same id already exists."""
