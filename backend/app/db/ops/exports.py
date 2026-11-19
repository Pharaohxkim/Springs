from app.db import get_client


def record_export(
    job_id: str,
    user_id: str,
    format: str,
    scope: str,
    storage_path: str,
    size_bytes: int,
) -> None:
    client = get_client()
    client.table("document_exports").insert(
        {
            "job_id": job_id,
            "user_id": user_id,
            "format": format,
            "scope": scope,
            "storage_path": storage_path,
            "size_bytes": size_bytes,
        }
    ).execute()