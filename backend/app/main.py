from fastapi import FastAPI

from app.api import health, imports
from app.config import settings
from app.logging import configure_logging
from app.middleware import InternalAuthMiddleware, TraceMiddleware

configure_logging()

app = FastAPI(
    title="Springs Connect Backend",
    version="0.2.0",
    description="Compute plane: PDF/XLSX rendering, bulk imports, push fan-out.",
    docs_url="/docs" if settings.env != "production" else None,
    redoc_url=None,
)

app.add_middleware(TraceMiddleware)
app.add_middleware(InternalAuthMiddleware)

app.include_router(health.router, tags=["health"])
app.include_router(imports.router, prefix="/imports", tags=["imports"])


@app.get("/")
def root() -> dict[str, str]:
    return {
        "service": "springs-connect-backend",
        "version": "0.2.0",
        "env": settings.env,
    }