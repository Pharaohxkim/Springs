from typing import Any

from app.db import get_client


def fetch_push_tokens_for_user(user_id: str) -> list[dict[str, Any]]:
    client = get_client()
    res = (
        client.table("user_devices")
        .select("device_id, push_token, push_platform")
        .eq("user_id", user_id)
        .is_("revoked_at", "null")
        .not_.is_("push_token", "null")
        .execute()
    )
    return res.data or []


def clear_push_token(device_id: str) -> None:
    client = get_client()
    client.rpc("clear_push_token", {"p_device_id": device_id}).execute()