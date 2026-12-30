"""Offline, repeatable comparison against the rule-based transcription baseline."""

import json
from collections import Counter
from pathlib import Path

from app.services import documentation as docs
from app.services import report_service as reports
from pydantic import Field

EXAMPLES = {
    "A": ["Mild RLL opacity", "No pleural effusion or PTX", "Heart size normal"],
    "B": ["No PTX", "Small left pleural effusion", "Mild LLL atelectasis"],
    "C": ["No focal consolidation", "No pleural effusion", "No PTX"],
}


class Outline(reports.Strict):
    findings: list[str] = Field(min_length=1, max_length=32)
    impression: list[str] = Field(max_length=32)


def verified(raw, expected):
    plan = Outline.model_validate_json(raw)
    findings = [docs.clean(v) for v in plan.findings]
    impression = [docs.clean(v) for v in plan.impression]
    if Counter(findings) != Counter(expected) or Counter(impression) != Counter(
        docs.positives(expected)
    ):
        raise ValueError("Mismatch with source notes")
    return reports.Sections(
        findings=docs.render(findings),
        impression=docs.render(impression) or docs.EMPTY,
        limitations=docs.LIMIT,
    )


def measure():
    raw = json.loads(
        (
            Path(__file__).resolve().parents[1] / "tests/fixtures/clinical-notes.json"
        ).read_text()
    )
    rows = []
    for case, lines in EXAMPLES.items():
        notes = "\n".join(lines)
        facts = docs.extract(notes)
        draft = verified(raw[case], facts)
        baseline = docs.generate(notes)["original"]
        rows.append(
            {
                "case": case,
                "source_observations": len(facts),
                "output_observations": len(docs.extract(draft.findings)),
                "issues": docs.difference(notes, draft),
                "matches_rule_baseline": draft.model_dump() == baseline,
            }
        )
    return rows


if __name__ == "__main__":
    print(json.dumps(measure(), indent=2))
