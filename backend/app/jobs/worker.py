"""
Job worker — long-lived process that:
  1. LISTENs on 'jobs:queued' and 'push:send' for realtime wakeups.
  2. Polls every 10s for queued jobs whose notify may have been missed
     (worker restart, network partition, etc.).
  3. Claims jobs atomically, dispatches to registered handlers, and manages
     retries (backoff) vs dead-letter.
  4. Gracefully drains in-flight jobs on SIGTERM.

Run: python -m app.jobs.worker
"""

import asyncio
import json
import logging
import os
import signal
from typing import Any

import asyncpg

from app.config import settings
from app.db.ops import jobs as jobs_ops
from app.jobs import handlers as _handlers  # noqa: F401  registers all handlers
from app.jobs.registry import get_handler
from app.logging import configure_logging
from app.middleware import trace_id_var


logger = logging.getLogger("worker")

POLL_INTERVAL_SECONDS = 10
MAX_CONCURRENT_JOBS = 4
BACKOFF_BASE_SECONDS = 30


class JobContext:
    def __init__(self, row: dict[str, Any]):
        self.job_id: str = row["id"]
        self.user_id: str = row["user_id"]
        self.kind: str = row["kind"]
        self.params: dict = row.get("params") or {}
        self.attempts: int = row["attempts"]
        self.max_attempts: int = row["max_attempts"]


async def run_job(job_id: str, semaphore: asyncio.Semaphore) -> None:
    async with semaphore:
        try:
            claimed = jobs_ops.claim_job(job_id)
            if not claimed:
                return

            ctx = JobContext(claimed)
            trace_id_var.set(f"job:{ctx.job_id}")
            logger.info(
                "job.start",
                extra={"job_id": ctx.job_id, "kind": ctx.kind, "attempt": ctx.attempts},
            )

            handler = get_handler(ctx.kind)
            if handler is None:
                logger.warning(
                    "job.no_handler", extra={"job_id": ctx.job_id, "kind": ctx.kind}
                )
                jobs_ops.fail_job(ctx.job_id, f"Unknown job kind: {ctx.kind}", retry=False)
                return

            try:
                result = await handler.run(ctx)
            except Exception as exc:
                logger.exception("job.error", extra={"job_id": ctx.job_id})
                backoff = BACKOFF_BASE_SECONDS * (2 ** (ctx.attempts - 1))
                retry = ctx.attempts < ctx.max_attempts
                jobs_ops.fail_job(ctx.job_id, str(exc), retry=retry, backoff_seconds=backoff)
                return

            jobs_ops.complete_job(ctx.job_id, result)
            logger.info("job.done", extra={"job_id": ctx.job_id, "kind": ctx.kind})
        except Exception:
            logger.exception("job.run_crash", extra={"job_id": job_id})


async def db_listener(
    conn: asyncpg.Connection,
    queue: asyncio.Queue[str],
) -> None:
    async def on_jobs(
        _conn: asyncpg.Connection, _pid: int, _channel: str, payload: str
    ) -> None:
        await queue.put(payload)

    async def on_push(
        _conn: asyncpg.Connection, _pid: int, _channel: str, payload: str
    ) -> None:
        # Push jobs are enqueued as jobs of kind 'send_push' — we translate.
        # Insert the row synchronously in the caller (not here) to keep this
        # simple; instead, treat the notification id as a hint to enqueue.
        # Actually: Phase I's trigger pg_notify's the notification ID directly.
        # We handle it inline — read the notification, enqueue a send_push job.
        import contextlib
        with contextlib.suppress(Exception):
            from app.jobs.handlers.send_push import enqueue_for_notification
            enqueue_for_notification(payload)

    await conn.add_listener("jobs:queued", on_jobs)
    await conn.add_listener("push:send", on_push)
    logger.info("worker.listening", extra={"channels": ["jobs:queued", "push:send"]})


async def poll_loop(queue: asyncio.Queue[str], stop_event: asyncio.Event) -> None:
    """Poll every N seconds for orphaned jobs the notify may have missed."""
    while not stop_event.is_set():
        try:
            await asyncio.wait_for(stop_event.wait(), timeout=POLL_INTERVAL_SECONDS)
            return
        except asyncio.TimeoutError:
            pass

        try:
            for job_id in jobs_ops.fetch_pending_job_ids(limit=20):
                await queue.put(job_id)
        except Exception:
            logger.exception("worker.poll_error")


async def main() -> None:
    configure_logging()
    logger.info("worker.start", extra={"env": settings.env})

    conn = await asyncpg.connect(settings.supabase_db_url)

    queue: asyncio.Queue[str] = asyncio.Queue()
    semaphore = asyncio.Semaphore(MAX_CONCURRENT_JOBS)
    stop_event = asyncio.Event()
    in_flight: set[asyncio.Task] = set()

    await db_listener(conn, queue)

    loop = asyncio.get_running_loop()
    for sig in (signal.SIGTERM, signal.SIGINT):
        with_signal = getattr(loop, "add_signal_handler", None)
        if with_signal:
            try:
                loop.add_signal_handler(sig, stop_event.set)
            except NotImplementedError:
                # Windows
                pass
        else:
            signal.signal(sig, lambda *_: stop_event.set())

    poll_task = asyncio.create_task(poll_loop(queue, stop_event))

    # Initial sweep on startup.
    for job_id in jobs_ops.fetch_pending_job_ids(limit=50):
        await queue.put(job_id)

    try:
        while not stop_event.is_set():
            try:
                job_id = await asyncio.wait_for(queue.get(), timeout=1.0)
            except asyncio.TimeoutError:
                continue
            task = asyncio.create_task(run_job(job_id, semaphore))
            in_flight.add(task)
            task.add_done_callback(in_flight.discard)

        logger.info("worker.draining", extra={"in_flight": len(in_flight)})
        if in_flight:
            await asyncio.wait(in_flight, timeout=30)
    finally:
        poll_task.cancel()
        await conn.close()
        logger.info("worker.stopped")


if __name__ == "__main__":
    asyncio.run(main())