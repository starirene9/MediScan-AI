from app.services.inference_service import _build_findings


def test_thresholds_follow_inference_including_equality_and_fallback():
    findings = _build_findings(
        {"Mass": 0.7, "Effusion": 0.49999}, {"Mass": 0.7}, 0.5
    )
    by_name = {item.name: item for item in findings}
    assert by_name["Mass"].threshold == 0.7
    assert by_name["Mass"].positive
    assert by_name["Effusion"].threshold == 0.5
    # Rounding the displayed score must never change the flag.
    assert by_name["Effusion"].score == 0.5
    assert not by_name["Effusion"].positive
