from app.config import settings


def test_latest_review_and_history(client):
    url = "/api/quality"
    before = client.get(url).json()["reasons"].get("Missed finding", 0)
    study = client.post(
        "/api/studies",
        json={
            "patientName": "Private name",
            "prediction": {"label": "Normal", "confidence": 0.7},
            "imageUrl": "/placeholder-xray.svg",
        },
    ).json()
    path = "/api/studies/" + study["id"] + "/review"
    payload = {
        "decision": "overridden",
        "finalLabel": "Mass",
        "reason": "Missed finding",
        "note": "Private narrative",
    }
    assert (
        client.post(path, json=payload).json()["review"]["reason"] == "Missed finding"
    )
    assert client.get(url).json()["reasons"]["Missed finding"] == before + 1
    assert (
        client.post(path, json={**payload, "reason": "Private narrative"}).status_code
        == 422
    )
    assert (
        client.post(path, json={"decision": "accepted"}).json()["review"]["reason"]
        is None
    )
    r = client.get(url)
    assert "Private" not in r.text
    assert r.json()["reasons"].get("Missed finding", 0) == before
    assert [e["kind"] for e in r.json()["recent"] if e["study"] == study["id"]] == [
        "Accepted",
        "Overridden",
        "Study saved",
    ]
    client.delete("/api/studies/" + study["id"])
    assert study["id"] not in client.get(url).text


def test_analysis_error_redaction(client):
    client.post(
        "/api/studies/analyze", files={"file": ("Private123.png", b"bad", "image/png")}
    )
    r = client.get("/api/quality")
    assert "Private123" not in r.text
    row = r.json()["recent"][0]
    assert row["detail"] == "PNG" and row["status"] >= 400 and row["model"]


def test_quality_limit(client, monkeypatch):
    monkeypatch.setattr(settings, "demo_mode", True)
    from app.services.demo_service import limiter

    limiter.reset()
    # Test the active limit after one offline attempt instead of using Groq.
    monkeypatch.setattr(settings, "demo_chat_limit", 1)
    for _ in range(2):
        r = client.post(
            "/api/chat/tools", json={"action": "auto", "question": "summary"}
        )
    assert r.status_code == 429 and int(r.headers["retry-after"]) > 0
    assert (
        client.post("/api/chat/tools", json={"action": "evaluation"}).status_code == 200
    )
    data = client.get("/api/quality").json()
    assert data["limits"] >= 1 and data["tools"]["Direct · evaluation"] >= 1
    limiter.reset()


def test_workspace_gate(client, monkeypatch):
    monkeypatch.setattr(settings, "private_workspace", True)
    monkeypatch.setattr(settings, "workspace_password", "")
    assert client.get("/api/ready").status_code == 503
    assert client.get("/api/studies").status_code == 503
    auth = ("reviewer", "synthetic-test-only")
    monkeypatch.setattr(settings, "workspace_password", auth[1])
    assert client.get("/api/ready").status_code == 200
    for path in ["/api/studies", "/uploads/example.png", "/api/quality", "/docs", "/"]:
        assert client.get(path).status_code == 401
    assert client.get("/api/quality", auth=("reviewer", "wrong")).status_code == 401
    assert (
        client.post(
            "/api/studies", auth=auth, headers={"Origin": "https://example.invalid"}
        ).status_code
        == 403
    )
    assert client.get("/api/quality", auth=auth).status_code == 200


def test_ready_and_cache(client, monkeypatch):
    assert client.get("/api/ready").status_code == 200
    monkeypatch.setattr(settings, "upload_dir", "/missing/mediscan-directory")
    r = client.get("/api/ready")
    assert r.status_code == 503 and "missing" not in r.text
    assert r.headers["cache-control"] == "no-store"


def test_activity_limit_preserves_older_analysis_counts(client):
    from app.db.database import SessionLocal
    from app.models.entities import QualityEvent

    with SessionLocal() as db:
        db.add_all(QualityEvent(kind="Analysis", ms=i) for i in range(51))
        db.commit()
    snapshot = client.get("/api/quality").json()
    assert [event["ms"] for event in snapshot["recent"]] == list(range(50, 0, -1))
    assert snapshot["total"] >= 51
