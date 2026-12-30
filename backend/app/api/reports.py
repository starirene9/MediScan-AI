import json
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.entities import StudyEntity, QualityEvent
from app.services import demo_service, study_service
from app.services import documentation as docs
from app.services import report_service as reports

router = APIRouter(prefix="/api/reports", tags=["reports"])


@router.post("/draft", dependencies=[Depends(demo_service.limit_reports)])
def preview(payload: reports.Evidence) -> reports.Draft:
    return reports.generate(payload)


@router.post("/notes", dependencies=[Depends(demo_service.limit_reports)])
def note_preview(payload: docs.Notes):
    return docs.generate(payload.notes)


@router.post("/check")
def check(payload: docs.Check):
    return docs.difference(payload.notes, payload.sections)


def study_row(db, study_id):
    row = db.get(StudyEntity, study_id)
    if not row:
        raise HTTPException(404, "Study not found")
    return row


def update(db, row, data):
    # Prevent a stale browser tab from overwriting another review.
    query = db.query(StudyEntity).filter(
        StudyEntity.id == row.id, StudyEntity.reports == row.reports
    )
    if not query.update(
        {StudyEntity.reports: json.dumps(data)}, synchronize_session=False
    ):
        db.rollback()
        raise HTTPException(409, "Report changed. Reload the study.")
    db.add(QualityEvent(study=row.id,kind="Report reviewed" if "final" in data[0] else "Report drafted"))
    db.commit()


@router.get("/study/{study_id}")
def history(study_id: str, db: Session = Depends(get_db)):
    return json.loads(study_row(db, study_id).reports or "[]")


@router.post("/study/{study_id}", dependencies=[Depends(demo_service.limit_reports)])
def draft(
    study_id: str, payload: docs.Notes | None = None, db: Session = Depends(get_db)
):
    row = study_row(db, study_id)
    records = json.loads(row.reports or "[]")
    if payload:
        draft = docs.generate(payload.notes)
    else:
        findings = study_service.get_study(db, study_id).prediction.findings
        try:
            evidence = reports.Evidence(findings=[f.model_dump() for f in findings])
        except ValueError:
            raise HTTPException(422, "No supported finding scores")
        draft = (reports.generate(evidence)).model_dump()
    # A new generation replaces the pending draft, never a reviewed version.
    records = [draft] + [r for r in records if "final" in r]
    update(db, row, records)
    return records


@router.post(
    "/study/{study_id}/{draft_id}/review",
    dependencies=[Depends(demo_service.limit_writes)],
)
def review(
    study_id: str,
    draft_id: str,
    body: reports.Sections,
    acknowledge: bool = False,
    db: Session = Depends(get_db),
):
    row = study_row(db, study_id)
    records = json.loads(row.reports or "[]")
    if not records or records[0]["id"] != draft_id or "final" in records[0]:
        raise HTTPException(409, "Draft changed. Reload the study.")
    if any(not value.strip() for value in body.model_dump().values()):
        raise HTTPException(422, "Empty section")
    if "notes" in records[0]:
        if (
            records[0].get("reason") == "manual"
            and body.impression.strip() == docs.UNVERIFIED
        ):
            raise HTTPException(422, "Manual impression required")
        issues = docs.difference(records[0]["notes"], body)
        if issues and not acknowledge:
            raise HTTPException(409, "Review source discrepancies first")
        records[0]["reviewExceptions"] = issues
    records[0].update(
        final=body.model_dump(), reviewedAt=datetime.now(timezone.utc).isoformat()
    )
    update(db, row, records)
    return records
