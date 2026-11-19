from typing import Protocol
import contextvars

from app.render.models import DocumentModel


class JobContext(Protocol):
    job_id: str
    user_id: str
    kind: str
    params: dict
    attempts: int
    max_attempts: int


class JobHandler(Protocol):
    kind: str

    async def run(self, ctx: JobContext) -> dict:
        """Return the job result. Raise on failure; the worker handles retries."""
        ...


_REGISTRY: dict[str, JobHandler] = {}


def register(handler: JobHandler) -> None:
    _REGISTRY[handler.kind] = handler


def get_handler(kind: str) -> JobHandler | None:
    return _REGISTRY.get(kind)


def all_kinds() -> list[str]:
    return list(_REGISTRY.keys())


# Convenience accessor for the current trace ID (propagated from logs).
import contextvars  # noqa: E402  re-export for handler convenience
from app.middleware import current_trace_id  # noqa: E402  (circular-safe)

__all__ = [
    "JobContext",
    "JobHandler",
    "register",
    "get_handler",
    "all_kinds",
    "DocumentModel",
    "current_trace_id",
    "contextvars",
]