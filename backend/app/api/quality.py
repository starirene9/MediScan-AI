"""Minimal operational events. Do not persist request bodies, filenames or exception text."""

import logging
from collections import Counter
from time import monotonic
from fastapi import APIRouter, Depends
from starlette.concurrency import run_in_threadpool
from app.config import settings
from app.db.database import SessionLocal, get_db
from app.models.entities import StudyEntity, QualityEvent
from app.services.study_service import ALLOWED_FINAL_LABELS

router = APIRouter()
paths = {
    "/api/studies/analyze": "Analysis",
    "/api/chat/tools": "Tool",
    "/api/chat": "Chat",
    "/api/studies/image-preview": "Image preview",
    "/api/studies/dicom-preview": "DICOM preview",
}


def record(event):
    try:
        with SessionLocal() as db:
            db.add(event)
            db.commit()
    except Exception:
        logging.warning("Operational event unavailable")


async def monitor(request, call_next):
    path = request.url.path
    if request.method != "POST" or not path.startswith("/api/"):
        return await call_next(request)
    start = monotonic()
    status = 500
    try:
        response = await call_next(request)
        status = response.status_code
        return response
    finally:
        kind = paths.get(path)
        if kind or status == 429:
            detail = getattr(
                request.state, "format", getattr(request.state, "tool", "")
            )
            await run_in_threadpool(
                record,
                QualityEvent(
                    kind=kind or "Other request",
                    detail=detail,
                    status=status,
                    ms=round(1000 * (monotonic() - start)),
                    model=settings.inference_model_name if kind == "Analysis" else "",
                ),
            )


@router.get("/api/quality")
def quality(db=Depends(get_db)):
    events = db.query(QualityEvent).order_by(QualityEvent.id.desc()).limit(1000).all()
    analyses = [e for e in events if e.kind == "Analysis"]
    ok = [e for e in analyses if 200 <= e.status < 300]
    studies = db.query(
        StudyEntity.review_decision,
        StudyEntity.override_reason,
        StudyEntity.prediction_label,
    ).all()
    overrides = [s for s in studies if s.review_decision == "overridden"]
    return dict(
        window=len(events),
        total=len(analyses),
        success=len(ok),
        avgMs=round(sum(e.ms for e in ok) / len(ok)) if ok else None,
        limits=sum(e.status == 429 for e in events),
        model=settings.inference_model_name,
        decisions=Counter(s.review_decision or "pending" for s in studies),
        reasons=Counter(s.override_reason or "Unspecified" for s in overrides),
        findings=Counter(
            s.prediction_label
            if s.prediction_label in ALLOWED_FINAL_LABELS
            else "Other"
            for s in overrides
        ),
        tools=Counter(e.detail for e in events if e.kind == "Tool" and e.detail),
        failures=Counter(
            (e.detail or e.kind) + " · " + str(e.status)
            for e in events
            if e.status >= 400
        ),
        volume=Counter(e.at.date().isoformat() for e in analyses),
        recent=[
            dict(
                time=e.at.isoformat() + "Z",
                study=e.study,
                kind=e.kind,
                detail=e.detail,
                status=e.status,
                ms=e.ms,
                model=e.model,
            )
            for e in events[:50]
        ],
    )
