import json
import logging

import httpx

from app.config import settings
from app.db.ops import devices as devices_ops
from app.db.ops import notifications as notifications_ops
from app.jobs.registry import register

logger = logging.getLogger("job.send_push")

_ACCESS_TOKEN: dict[str, str | None] = {"value": None}


def enqueue_for_notification(notification_id: str) -> None:
    """
    Called by the worker's push listener when a notification is created.
    Fans out synchronously (fast path) instead of round-tripping through
    another job row. Push is cheap (one HTTP call per device) and doesn't
    need the queue's durability.
    """
    notification = notifications_ops.fetch_notification(notification_id)
    if not notification:
        return
    tokens = devices_ops.fetch_push_tokens_for_user(notification["user_id"])
    if not tokens:
        return
    if not settings.fcm_configured:
        logger.info("push.skip", extra={"reason": "no_fcm_config"})
        return
    for device in tokens:
        _send_fcm(
            token=device["push_token"],
            title=notification["title"],
            body=notification["body"],
            data={"action_url": notification.get("action_url") or ""},
        )


class SendPushHandler:
    """Explicit send_push job — useful for bulk/targeted pushes from admin tools."""

    kind = "send_push"

    async def run(self, ctx) -> dict:
        params = ctx.params or {}
        notification_id = params.get("notification_id")
        if not notification_id:
            raise ValueError("send_push: missing notification_id")
        enqueue_for_notification(notification_id)
        return {"sent": True}


def _send_fcm(*, token: str, title: str, body: str | None, data: dict) -> None:
    try:
        access = _get_access_token()
        message = {
            "message": {
                "token": token,
                "notification": {"title": title, "body": body or ""},
                "data": {k: str(v) for k, v in data.items()},
            }
        }
        res = httpx.post(
            f"https://fcm.googleapis.com/v1/projects/{settings.fcm_project_id}/messages:send",
            headers={
                "Authorization": f"Bearer {access}",
                "Content-Type": "application/json",
            },
            content=json.dumps(message),
            timeout=10,
        )
        if res.status_code >= 400:
            logger.warning(
                "push.fcm_error", extra={"status": res.status_code, "body": res.text[:200]}
            )
    except Exception:
        logger.exception("push.fcm_exception")


def _get_access_token() -> str:
    """Google OAuth2 service-account flow — cached for 55 minutes."""
    if _ACCESS_TOKEN["value"]:
        return _ACCESS_TOKEN["value"]

    from google.auth.transport.requests import Request
    from google.oauth2 import service_account

    creds = service_account.Credentials.from_service_account_info(
        {
            "type": "service_account",
            "project_id": settings.fcm_project_id,
            "private_key": settings.fcm_private_key.replace("\\n", "\n"),
            "client_email": settings.fcm_client_email,
            "token_uri": "https://oauth2.googleapis.com/token",
        },
        scopes=["https://www.googleapis.com/auth/firebase.messaging"],
    )
    creds.refresh(Request())
    _ACCESS_TOKEN["value"] = creds.token
    return creds.token


register(SendPushHandler())