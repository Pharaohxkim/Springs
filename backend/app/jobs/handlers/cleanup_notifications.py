import logging

from app.db import get_client
from app.jobs.registry import register

logger = logging.getLogger("job.cleanup_notifications")


class CleanupNotificationsHandler:
    kind = "cleanup_notifications"

    async def run(self, ctx) -> dict:
        client = get_client()
        res = client.rpc("cleanup_old_notifications").execute()
        deleted = res.data if res.data is not None else 0
        logger.info("cleanup.deleted", extra={"count": deleted})
        return {"deleted": deleted}


register(CleanupNotificationsHandler())