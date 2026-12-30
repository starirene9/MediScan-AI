"""Read-only, study-scoped assistant tools. Only the server resolves study IDs."""

import json
import re
from pathlib import Path
from typing import Literal

import httpx
from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy.orm import Session

from app.config import settings
from app.models.entities import StudyEntity
from app.services import documentation, study_service

Action = Literal["summary", "thresholds", "previous", "notes", "evaluation", "auto"]
TOOLS = {
    "summary": "List flagged model findings and clinician review for the selected study.",
    "thresholds": "Show scores near the decision threshold or cutoff.",
    "previous": "Compare model scores with the previous study of the same patient.",
    "notes": "Check saved radiologist notes against model flags for discrepancies.",
    "evaluation": "Show offline model performance, limitations and validation metrics.",
    "unsupported": "Anything else, including diagnosis, treatment, changing records or selecting a different patient.",
}
DEFINITIONS = [
    {
        "type": "function",
        "function": {
            "name": name,
            "description": description,
            "parameters": {
                "type": "object",
                "properties": {},
                "additionalProperties": False,
            },
        },
    }
    for name, description in TOOLS.items()
]


class Lookup(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    action: Action
    studyId: str | None = Field(default=None, min_length=1, max_length=32)
    question: str | None = Field(default=None, min_length=1, max_length=400)

    @model_validator(mode="after")
    def valid_request(self):
        if (self.action == "auto") != bool(self.question):
            raise ValueError("Provide a question only for automatic selection")
        return self


async def choose(question: str):
    if not settings.groq_api_key.strip():
        raise HTTPException(503, "Tool routing is not configured")
    body = {
        "model": settings.groq_model,
        "messages": [
            {
                "role": "system",
                "content": "Choose exactly one read-only tool for this question. Never answer in prose. Never provide arguments. Use unsupported for unrelated, unsafe, or ambiguous tasks.",
            },
            {"role": "user", "content": question},
        ],
        "tools": DEFINITIONS,
        "tool_choice": "required",
        "temperature": 0,
        "max_tokens": 160,
    }
    if settings.groq_model.startswith("qwen/"):
        body["reasoning_effort"] = "none"
    try:
        async with httpx.AsyncClient(timeout=18) as client:
            res = await client.post(
                settings.groq_base_url.rstrip("/") + "/chat/completions",
                headers={"Authorization": "Bearer " + settings.groq_api_key.strip()},
                json=body,
            )
        if res.status_code == 429:
            raise HTTPException(429, "Rate limit reached")
        res.raise_for_status()
        calls = res.json()["choices"][0]["message"]["tool_calls"]
        if (
            not isinstance(calls, list)
            or len(calls) != 1
            or calls[0]["type"] != "function"
        ):
            raise ValueError
        fn = calls[0]["function"]
        if fn["name"] not in TOOLS or json.loads(fn["arguments"]) != {}:
            raise ValueError
        return fn["name"]
    except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError) as exc:
        raise HTTPException(
            502, "Tool selection failed. Choose a suggested question."
        ) from exc


def pct(score):
    return f"{score * 100:.2f}%"


def compare(db, study):
    if not study.patientId.strip():
        return {"state": "no_prior"}
    row = (
        db.query(StudyEntity)
        .filter(
            StudyEntity.patient_id == study.patientId,
            StudyEntity.uploaded_at < study.uploadedAt,
            StudyEntity.modality == study.modality,
        )
        .order_by(StudyEntity.uploaded_at.desc(), StudyEntity.id.desc())
        .first()
    )
    if row is None:
        return {"state": "no_prior"}
    old = study_service.get_study(db, row.id)
    result = {"priorId": old.id, "priorDate": old.uploadedAt.isoformat()}
    if study.patientId.startswith("SYNTHETIC-"):
        result["simulated"] = True
    prior = {f.name: f.score for f in old.prediction.findings}
    if old.prediction.classificationMode != study.prediction.classificationMode:
        return {**result, "state": "incompatible"}
    rows = [
        {
            "name": f.name,
            "value": f"{pct(prior[f.name])} → {pct(f.score)}",
            "delta": round((f.score - prior[f.name]) * 100, 2),
        }
        for f in study.prediction.findings
        if f.name in prior
    ]
    return {
        **result,
        "state": "comparison" if rows else "incompatible",
        "rows": sorted(rows, key=lambda r: -abs(r["delta"])),
    }


# Only exact, explicitly negated or affirmative concepts are comparable.
CONCEPTS = {
    "pneumothorax": "Pneumothorax",
    "pleural effusion": "Effusion",
    "atelectasis": "Atelectasis",
    "cardiomegaly": "Cardiomegaly",
    "consolidation": "Consolidation",
    "edema": "Edema",
    "nodule": "Nodule",
    "mass": "Mass",
}


def check_notes(study):
    if not study.notes.strip():
        return {"state": "no_notes"}
    observations = documentation.extract(study.notes)
    if not observations:
        return {"state": "manual"}
    flags = {f.name: f for f in study.prediction.findings}
    rows = []
    for item in observations:
        name = next(
            (
                n
                for term, n in CONCEPTS.items()
                if item == term or item.endswith(" " + term)
            ),
            None,
        )
        if name not in flags:
            continue
        f = flags[name]
        negated = item.startswith("no ")
        rows.append(
            {
                "name": name,
                "value": pct(f.score),
                "note": item,
                "flag": f.positive,
                "difference": f.positive == negated,
            }
        )
    return {
        "state": "note_check" if rows else "manual",
        "skipped": len(observations) - len(rows),
        "rows": rows,
    }


def lookup(db: Session, action: str, study_id: str | None):
    if action == "unsupported":
        return {"state": "unsupported"}
    if action == "evaluation":
        metrics = json.loads(Path(__file__).with_name("evaluation.json").read_text())
        return {"state": "evaluation", "metrics": metrics}
    if not study_id:
        return {"state": "select"}
    study = study_service.get_study(db, study_id)
    findings = study.prediction.findings
    if action == "previous":
        return compare(db, study)
    if action == "notes":
        return check_notes(study)
    if action == "summary":
        return {
            "state": "summary" if findings else "legacy",
            "label": study.prediction.label,
            "review": study.review.finalLabel if study.review else None,
            "rows": [
                {"name": f.name, "value": pct(f.score)} for f in findings if f.positive
            ],
        }
    if action == "thresholds":
        rows = []
        for f in findings:
            if f.threshold is None:
                continue
            gap = round((f.score - f.threshold) * 100, 2)
            if abs(gap) <= 5:
                rows.append(
                    {
                        "name": f.name,
                        "value": pct(f.score),
                        "cutoff": pct(f.threshold),
                        "delta": gap,
                    }
                )
        known = sum(f.threshold is not None for f in findings)
        return {
            "state": "near" if rows else "far" if known else "missing",
            "skipped": len(findings) - known,
            "rows": sorted(rows, key=lambda r: abs(r["delta"])),
        }
    raise HTTPException(422, "Unknown lookup")


async def answer(db: Session, payload: Lookup):
    action = payload.action
    if action == "auto":
        if re.search(r"\bS\d+\b", payload.question, re.I):
            return {"action": "unsupported", "state": "unsupported"}
        action = await choose(payload.question)
    return {"action": action, **lookup(db, action, payload.studyId)}
