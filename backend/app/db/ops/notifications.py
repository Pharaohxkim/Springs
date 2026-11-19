from typing import Any

from app.db import get_client


def fetch_notification(notification_id: str) -> dict[str, Any] | None:
    client = get_client()
    res = (
        client.table("notifications")
        .select("id, user_id, kind, title, body, action_url")
        .eq("id", notification_id)
        .single()
        .execute()
    )
    return res.data or None