import csv
import json
from pathlib import Path
from uuid import uuid4

import httpx
import pytest

from app.config import settings

URL = "/api/chat/tools"


def save(client, patient, score, notes="", mode="nih14", modality="Chest X-ray"):
    res = client.post(
        "/api/studies",
        json={
            "patientName": "Example",
            "patientId": patient,
            "modality": modality,
            "notes": notes,
            "imageUrl": "/placeholder-xray.svg",
            "prediction": {
                "label": "Pneumothorax",
                "confidence": score,
                "classificationMode": mode,
                "findings": [
                    {
                        "name": "Pneumothorax",
                        "score": score,
                        "threshold": 0.5,
                        "positive": score >= 0.5,
                    },
                    {
                        "name": "Mass",
                        "score": 0.45,
                        "threshold": 0.5,
                        "positive": False,
                    },
                    {"name": "Effusion", "score": 0.51, "positive": True},
                ],
            },
        },
    )
    assert res.status_code == 201
    return res.json()["id"]


def tool(client, action, study=None):
    res = client.post(URL, json={"studyId": study, "action": action})
    assert res.status_code == 200
    return res.json()


def test_thresholds_and_summary(client):
    sid = save(client, uuid4().hex, 0.5162)
    before = client.get("/api/studies/" + sid).json()
    assert [f["name"] for f in tool(client, "summary", sid)["rows"]] == [
        "Pneumothorax",
        "Effusion",
    ]
    result = tool(client, "thresholds", sid)
    assert [r["delta"] for r in result["rows"]] == [1.62, -5]
    assert result["skipped"] == 1
    assert client.get("/api/studies/" + sid).json() == before


def test_previous_is_same_patient_and_modality_only(client):
    pid = uuid4().hex
    prior = save(client, pid, 0.39)
    save(client, uuid4().hex, 0.8)
    save(client, pid, 0.84, modality="Other")
    current = save(client, pid, 0.57)
    save(client, pid, 0.95)
    assert tool(client, "previous", prior)["state"] == "no_prior"
    result = tool(client, "previous", current)
    assert result["priorId"] == prior
    assert result["rows"][0]["delta"] == 18
    assert pid not in str(result)
    assert (
        tool(client, "previous", save(client, pid, 0.5, mode="grouped"))["state"]
        == "incompatible"
    )


@pytest.mark.parametrize(
    "notes,state,expected",
    [
        ("", "no_notes", []),
        ("uncertain; check prior", "manual", []),
        ("No PTX", "note_check", [True]),
        ("No PTX or pleural effusion", "note_check", [True, True]),
        ("Small left pleural effusion", "note_check", [False]),
        ("Mild RLL opacity", "manual", []),
        ("Mass", "note_check", [True]),
    ],
)
def test_notes(client, notes, state, expected):
    result = tool(client, "notes", save(client, uuid4().hex, 0.55, notes))
    assert result["state"] == state
    assert [r["difference"] for r in result.get("rows", [])] == expected


def test_evaluation_matches_all_archived_labels(client):
    metrics = tool(client, "evaluation")["metrics"]
    path = Path(__file__).resolve().parents[2] / "docs/eval/phase28/adult/adult.csv"
    with path.open() as stream:
        expected = {
            r["label"]: {
                k: int(r[k]) for k in ("tp", "tn", "fp", "fn", "n", "positives")
            }
            for r in csv.DictReader(stream)
            if r["cohort"] == "test"
            and r["setting"] == "before"
            and r["threshold"] == "0.5"
        }
    assert len(metrics) == 14 and metrics == expected


def test_unknown_and_missing_study(client):
    assert tool(client, "thresholds")["state"] == "select"
    assert (
        client.post(URL, json={"action": "summary", "studyId": "missing"}).status_code
        == 404
    )
    for payload in [
        {"action": "delete"},
        {"action": "auto"},
        {"action": "previous", "patientId": "p"},
        {"action": "notes", "question": "hi"},
    ]:
        assert client.post(URL, json=payload).status_code == 422


@pytest.mark.parametrize(
    "name,args,status",
    [
        ("thresholds", "{}", 200),
        ("change", "{}", 502),
        ("summary", '{"studyId":"S002"}', 502),
        ("notes", "not json", 502),
    ],
)
def test_routing_never_exposes_context_or_accepts_model_ids(
    client, monkeypatch, name, args, status
):
    sid = save(client, uuid4().hex, 0.52, "PRIVATE")
    monkeypatch.setattr(settings, "groq_api_key", "test")
    requests = []

    async def fake(self, url, **kwargs):
        body = kwargs["json"]
        requests.append(body)
        assert sid not in str(body) and "PRIVATE" not in str(body)
        return httpx.Response(
            200,
            request=httpx.Request("POST", url),
            json={
                "choices": [
                    {
                        "message": {
                            "tool_calls": [
                                {
                                    "type": "function",
                                    "function": {"name": name, "arguments": args},
                                }
                            ]
                        }
                    }
                ]
            },
        )

    monkeypatch.setattr(httpx.AsyncClient, "post", fake)
    payload = {
        "action": "auto",
        "studyId": sid,
        "question": "Show near-threshold scores",
    }
    res = client.post(URL, json=payload)
    assert res.status_code == status
    if status == 200:
        assert res.json()["state"] == "near"
    assert (
        client.post(URL, json={**payload, "question": "Check S002"}).json()["state"]
        == "unsupported"
    )
    assert len(requests) == 1
