from datetime import datetime, timezone

from sqlalchemy import DateTime, Float, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


class StudyEntity(Base):
    __tablename__ = "studies"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)
    patient_id: Mapped[str] = mapped_column(String(32))
    patient_name: Mapped[str] = mapped_column(String(120))
    age: Mapped[int] = mapped_column(Integer)
    gender: Mapped[str] = mapped_column(String(32))
    modality: Mapped[str] = mapped_column(String(64))
    uploaded_at: Mapped[datetime] = mapped_column(DateTime)
    status: Mapped[str] = mapped_column(String(32))
    prediction_label: Mapped[str] = mapped_column(String(64))
    prediction_confidence: Mapped[float] = mapped_column(Float)
    # JSON list of {name, score, positive} for NIH multi-label results
    prediction_findings: Mapped[str] = mapped_column(Text, default="[]")
    prediction_mode: Mapped[str] = mapped_column(String(32), default="nih14")
    image_url: Mapped[str] = mapped_column(String(255))
    grad_cam_url: Mapped[str | None] = mapped_column(String(255), nullable=True)
    notes: Mapped[str] = mapped_column(Text, default="")
    # Clinical review (human-in-the-loop). AI prediction fields stay unchanged.
    review_decision: Mapped[str | None] = mapped_column(String(32), nullable=True)
    final_label: Mapped[str | None] = mapped_column(String(64), nullable=True)
    review_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    reports: Mapped[str | None] = mapped_column(Text, nullable=True)
    override_reason: Mapped[str | None] = mapped_column(String(32), nullable=True)


class QualityEvent(Base):
    __tablename__ = "quality_events"
    id: Mapped[int] = mapped_column(primary_key=True)
    at: Mapped[datetime] = mapped_column(DateTime,default=lambda: datetime.now(timezone.utc).replace(tzinfo=None))
    study: Mapped[str | None] = mapped_column(String(32),index=True)
    kind: Mapped[str] = mapped_column(String(48))
    detail: Mapped[str] = mapped_column(String(64), default="")
    status: Mapped[int] = mapped_column(default=200)
    ms: Mapped[int] = mapped_column(default=0)
    model: Mapped[str] = mapped_column(String(120),default="")
