from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.config import settings
from app.db.database import Base
from app.db.seed import seed_studies
from app.models.entities import StudyEntity
from app.models.schemas import StudyReviewRequest
from app.services.study_service import review_study


def test_startup_preserves_local_review_but_demo_can_reset(monkeypatch):
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        monkeypatch.setattr(settings, "demo_mode", False)
        seed_studies(db)
        saved = review_study(db, "S006", StudyReviewRequest(
            decision="overridden", finalLabel="Effusion", note="Example"
        ))
        seed_studies(db)
        row = db.get(StudyEntity, "S006")
        assert row.review_decision == "overridden"
        assert row.final_label == "Effusion" and row.review_note == "Example"
        assert row.reviewed_at == saved.review.reviewedAt
        assert row.status == "Reviewed" and row.prediction_label == "Normal"
        monkeypatch.setattr(settings, "demo_mode", True)
        seed_studies(db)
        assert row.review_decision is None and row.status == "Pending"
