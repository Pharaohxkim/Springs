"""Small helpers for storage operations the worker performs directly."""
from pathlib import Path
from app.db import get_client
from app.config import settings


def upload_bytes(
    path: str,
    data: bytes,
    content_type: str,
    upsert: bool = True,
) -> None:
    client = get_client()
    client.storage.from_(settings.storage_bucket).upload(
        path=path,
        file=data,
        file_options={"content-type": content_type, "upsert": "true" if upsert else "false"},
    )


def upload_file(
    path: str,
    local_path: str,
    content_type: str,
    upsert: bool = True,
) -> None:
    upload_bytes(path, Path(local_path).read_bytes(), content_type, upsert)


def download_bytes(path: str) -> bytes:
    client = get_client()
    return client.storage.from_(settings.storage_bucket).download(path)