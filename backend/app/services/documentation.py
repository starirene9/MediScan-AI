"""Rule-based transcription of supported radiology notes."""

import re
from collections import Counter
from datetime import datetime, timezone
from uuid import uuid4

from pydantic import Field, field_validator

from app.services import report_service as reports

LIMIT = "Transcribed from notes only. No image interpretation or model predictions included."
EMPTY = "No separate impression provided."
UNVERIFIED = "Manual impression required."
LOBES = {
    "rll": "right lower lobe",
    "lll": "left lower lobe",
    "rul": "right upper lobe",
    "lul": "left upper lobe",
    "rml": "right middle lobe",
    "ptx": "pneumothorax",
}
TERM = re.compile(
    r"(?:(?:mild|moderate|severe|small|large|trace) )?(?:(?:right|left|bilateral)(?: (?:upper|lower|middle) (?:lobe|lung))? )?(?:opacity|atelectasis|pleural effusion|pneumothorax|focal consolidation|consolidation|cardiomegaly|edema|nodule|mass)"
)
NORMAL = {"heart size normal", "cardiomediastinal silhouette within normal limits"}


class Notes(reports.Strict):
    notes: str = Field(min_length=1, max_length=2000)

    @field_validator("notes")
    @classmethod
    def nonempty(cls, value):
        if not value.strip():
            raise ValueError("Enter observations")
        return value.strip()


def clean(line):
    text = " ".join(line.lower().strip().rstrip(".").split())
    text = re.sub(r"\b(?:rll|lll|rul|lul|rml|ptx)\b", lambda m: LOBES[m[0]], text)
    return re.sub(r"\bwnl\b", "within normal limits", text)


def extract(notes):
    observations = []
    for line in re.split(r"[;\n]+|\.(?=\s|$)", notes):
        line = clean(line)
        if not line:
            continue
        if line in NORMAL:
            observations.append(line)
            continue
        neg = line.startswith("no ")
        for part in line[3:].split(" or ") if neg else [line]:
            if not TERM.fullmatch(part):
                return None
            observations.append(("no " if neg else "") + part)
    if (
        not observations
        or len(observations) > 32
        or len(set(observations)) != len(observations)
    ):
        return None
    # Never promote a contradictory positive clause into an impression.
    for item in observations:
        if item.startswith("no ") and any(
            candidate == item[3:] or candidate.endswith(" " + item[3:])
            for candidate in positives(observations)
        ):
            return None
    return observations


def positives(items):
    return [x for x in items if not x.startswith("no ") and x not in NORMAL]


def render(items):
    return " ".join(x.capitalize() + "." for x in items)


def generate(notes):
    facts = extract(notes)
    result = dict(
        id=uuid4().hex,
        createdAt=datetime.now(timezone.utc).isoformat(),
        notes=notes,
        source="template",
        reason=None,
    )
    if not facts or len(render(facts)) > 2400 or len(render(positives(facts))) > 1200:
        return dict(
            result,
            reason="manual",
            original=dict(findings=notes, impression=UNVERIFIED, limitations=LIMIT),
        )
    sections = reports.Sections(
        findings=render(facts),
        impression=render(positives(facts)) or EMPTY,
        limitations=LIMIT,
    )
    return dict(result, original=sections.model_dump())


class Check(Notes):
    sections: reports.Sections


def difference(notes, sections):
    """Fail closed for unsupported language; never silently approve free prose."""
    expected = extract(notes)
    if not expected:
        return ["manual"]
    issues = []
    for part, source in [("findings", expected), ("impression", positives(expected))]:
        actual = getattr(sections, part)
        target = render(source) or EMPTY
        if actual == target:
            continue
        got = extract(actual)
        if not got:
            issues.append(part + ":unverified")
            continue
        missing = list((Counter(source) - Counter(got)).elements())
        extra = list((Counter(got) - Counter(source)).elements())
        for fact in missing:
            opposite = fact[3:] if fact.startswith("no ") else "no " + fact
            if opposite in extra:
                issues.append(part + ":negation")
            elif (
                re.search(r"\b(left|right)\b", fact)
                and re.sub(
                    r"\b(left|right)\b",
                    lambda m: "right" if m[0] == "left" else "left",
                    fact,
                )
                in extra
            ):
                issues.append(part + ":laterality")
            elif any(
                re.sub(r"^(mild|severe|moderate|large|small|trace) ", "", fact)
                == re.sub(r"^(mild|severe|moderate|large|small|trace) ", "", v)
                for v in extra
            ):
                issues.append(part + ":severity")
            else:
                issues.append(part + ":omission")
        if extra:
            issues.append(part + ":addition")
    if sections.limitations != LIMIT:
        issues.append("limitations:changed")
    return list(dict.fromkeys(issues))
