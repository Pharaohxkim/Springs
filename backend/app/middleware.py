import contextvars
import uuid
from typing import Awaitable, Callable

from fastapi import Request, Response
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

from app.config import settings

trace_id_var: contextvars.ContextVar[str] = contextvars.ContextVar("trace_id", default="-")


class TraceMiddleware(BaseHTTPMiddleware):
    """Assigns a trace ID to every request and forwards it in the response header."""

    async def dispatch(
        self,
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        trace_id = request.headers.get("x-trace-id") or str(uuid.uuid4())
        token = trace_id_var.set(trace_id)
        try:
            response = await call_next(request)
            response.headers["x-trace-id"] = trace_id
            return response
        finally:
            trace_id_var.reset(token)


class InternalAuthMiddleware(BaseHTTPMiddleware):
    """Gates /internal/* and /jobs/* on the bearer token shared with Edge Functions."""

    PROTECTED_PREFIXES = ("/internal/", "/jobs/")

    async def dispatch(
        self,
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        if any(request.url.path.startswith(p) for p in self.PROTECTED_PREFIXES):
            token = request.headers.get("x-internal-token")
            if token != settings.internal_auth_token:
                return JSONResponse({"error": "unauthorized"}, status_code=401)
        return await call_next(request)


def current_trace_id() -> str:
    return trace_id_var.get()