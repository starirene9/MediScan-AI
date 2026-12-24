"""Shared report schemas and deterministic legacy score summaries."""

from datetime import datetime, timezone
from typing import Literal
from uuid import uuid4

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.ml.pathologies import NIH14_PATHOLOGIES


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class Signal(Strict):
    name: str
    score: float = Field(ge=0, le=1)
    positive: bool
    threshold: float | None = Field(default=None, ge=0, le=1)

    @model_validator(mode="after")
    def known(self):
        if self.name not in NIH14_PATHOLOGIES:
            raise ValueError("Unknown finding")
        # The pipeline rounds scores to four decimals after thresholding.
        if self.threshold is not None and abs(self.score - self.threshold) > 0.000051:
            if self.positive != (self.score >= self.threshold):
                raise ValueError("Inconsistent flag")
        return self


class Evidence(Strict):
    findings: list[Signal] = Field(min_length=1, max_length=14)

    @model_validator(mode="after")
    def unique(self):
        if len({f.name for f in self.findings}) != len(self.findings):
            raise ValueError("Duplicate finding")
        return self


class Sections(Strict):
    findings: str = Field(min_length=1, max_length=2400)
    impression: str = Field(min_length=1, max_length=1200)
    limitations: str = Field(min_length=1, max_length=1200)


class Draft(Strict):
    original: Sections
    source: Literal["template"] = "template"
    reason: Literal["no_flags"] | None = None
    createdAt: str
    id: str


LIMIT = "Based only on model scores. Scores are not disease probabilities. Independent image review is required."


def generate(evidence: Evidence) -> Draft:
    facts = [
        f"{f.name.replace('_', ' ')} ({f.score * 100:.2f}%)"
        for f in sorted(evidence.findings, key=lambda x: -x.score)
        if f.positive
    ]
    meta = dict(id=uuid4().hex, createdAt=datetime.now(timezone.utc).isoformat())
    if not facts:
        return Draft(
            **meta,
            source="template",
            reason="no_flags",
            original=Sections(
                findings="No flags were present in the supplied model scores.",
                impression="Unflagged findings do not rule out disease.",
                limitations=LIMIT,
            ),
        )
    return Draft(
        **meta,
        source="template",
        original=Sections(
            findings="The model flagged " + "; ".join(facts) + ".",
            impression="Review the flagged findings against the original image.",
            limitations=LIMIT,
        ),
    )
