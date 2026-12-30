from pathlib import Path
from tempfile import TemporaryFile
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from app.db.database import SessionLocal
from fastapi import APIRouter, HTTPException

from app.config import settings
from app.models.schemas import HealthResponse
from app.services import inference_service

router = APIRouter(tags=["health"])


@router.get("/api/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        app=settings.app_name,
        modelReady=inference_service.is_model_ready(),
        demoMode=settings.demo_mode,
    )


@router.get("/api/ready")
def ready():
    if settings.private_workspace and len(settings.workspace_password.strip()) < 16:
        raise HTTPException(503, "Workspace unavailable")
    try:
        with SessionLocal() as db:
            db.execute(text("SELECT override_reason FROM studies LIMIT 1"))
            db.execute(text("SELECT id FROM quality_events LIMIT 1"))
        with TemporaryFile(dir=settings.upload_dir) as probe:
            probe.write(b"ok")
        if (
            settings.serve_frontend
            and not (Path(settings.static_dir) / "index.html").is_file()
        ):
            raise OSError
    except (OSError, SQLAlchemyError):
        raise HTTPException(503, "Workspace unavailable") from None
    return {"status": "ready", "modelReady": inference_service.is_model_ready()}
