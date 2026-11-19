from fastapi import APIRouter

from app.config import settings

router = APIRouter()


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/version")
def version() -> dict[str, str]:
    return {
        "service": "springs-connect-backend",
        "version": "0.2.0",
        "env": settings.env,
        "fcm_configured": str(settings.fcm_configured).lower(),
    }