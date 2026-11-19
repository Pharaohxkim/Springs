from typing import Any

from app.db import get_client


def claim_job(job_id: str) -> dict[str, Any] | None:
    """Atomically claim a queued job. Returns None if it isn't claimable."""
    client = get_client()
    res = client.rpc(
        "claim_job",
        {"p_job_id": job_id},
    ).execute()
    # claim_job RPC added in migration 0009b below (see note in docstring).
    return res.data[0] if res.data else None


def complete_job(job_id: str, result: dict[str, Any]) -> None:
    client = get_client()
    client.table("jobs").update(
        {
            "status": "done",
            "result": result,
            "completed_at": "now()",
        }
    ).eq("id", job_id).eq("status", "running").execute()


def fail_job(job_id: str, error: str, retry: bool, backoff_seconds: int = 0) -> None:
    client = get_client()
    if retry:
        client.rpc(
            "retry_job",
            {"p_job_id": job_id, "p_error": error, "p_backoff_seconds": backoff_seconds},
        ).execute()
    else:
        client.table("jobs").update(
            {
                "status": "failed",
                "error": error,
                "completed_at": "now()",
            }
        ).eq("id", job_id).execute()


def fetch_pending_job_ids(limit: int = 20) -> list[str]:
    """Poll for jobs that pg_notify may have missed (worker restart, etc.)."""
    client = get_client()
    res = (
        client.table("jobs")
        .select("id")
        .eq("status", "queued")
        .lte("next_attempt_at", "now()")
        .order("created_at", desc=False)
        .limit(limit)
        .execute()
    )
    return [row["id"] for row in (res.data or [])]