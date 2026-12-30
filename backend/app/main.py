import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api import quality, chat, dashboard, health, inference, reports, studies
from app.config import settings
from app.access import access
from app.db.database import Base, SessionLocal, engine
from app.db.migrate import ensure_schema
from app.db.seed import seed_studies
from app.frontend import register_frontend
from app.models import entities  # noqa: F401  — register SQLAlchemy models
from app.services import demo_service, inference_service
from app.services.storage_service import ensure_upload_dir


@asynccontextmanager
async def lifespan(_app: FastAPI):
    ensure_upload_dir()
    Base.metadata.create_all(bind=engine)
    ensure_schema(engine)
    db = SessionLocal()
    try:
        seed_studies(db)
    finally:
        db.close()
    if settings.warmup_model_on_startup:
        asyncio.create_task(asyncio.to_thread(inference_service.warmup_model))
    reset_task = None
    if settings.demo_mode and settings.demo_reset_interval_minutes > 0:
        reset_task = asyncio.create_task(
            demo_service.run_periodic_reset(settings.demo_reset_interval_minutes)
        )
    yield
    if reset_task is not None:
        reset_task.cancel()


app = FastAPI(title=settings.app_name, version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[] if settings.private_workspace else settings.cors_origin_list,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.middleware("http")(quality.monitor)
app.middleware("http")(access)
app.include_router(quality.router)
app.include_router(health.router)
app.include_router(studies.router)
app.include_router(dashboard.router)
app.include_router(inference.router)
app.include_router(chat.router)
app.include_router(reports.router)
app.mount("/uploads", StaticFiles(directory=settings.upload_dir), name="uploads")
register_frontend(app)
