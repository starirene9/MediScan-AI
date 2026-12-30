from hashlib import sha256
from io import BytesIO
from pathlib import Path

import pytest
from fastapi import UploadFile
from PIL import Image
from starlette.datastructures import Headers

from app.services import dicom_service, raster_service


@pytest.mark.parametrize(
    "name,mime,digest",
    [
        (
            "case-a.dcm",
            "application/dicom",
            "a6e49c82485005c7c353b30ec3b36a8ba5b5fcd3d4fc15501bb4b994a05a145d",
        ),
        (
            "case-b.png",
            "image/png",
            "0da84c97c87fdcce18c72228f83538f64f2e4fbc0fdd91f1215f4b7d601a86a8",
        ),
        (
            "case-c.jpeg",
            "image/jpeg",
            "9c3265ddb06c63eebebc573e65cc6c48431595053d160e369a4c6393a9a156c6",
        ),
    ],
)
def test_demo_preview_matches_analysis_pixels(name, mime, digest):
    samples = Path(__file__).resolve().parents[2] / "public" / "samples"
    if not samples.exists():
        pytest.skip("Frontend assets not included in backend-only build")
    source = samples / name
    assert sha256(source.read_bytes()).hexdigest() == digest
    upload = UploadFile(
        BytesIO(source.read_bytes()),
        filename=name,
        headers=Headers({"content-type": mime}),
    )
    decoded = (
        dicom_service.decode(upload)[0]
        if name.endswith(".dcm")
        else raster_service.decode(upload)
    )
    with Image.open(samples / f"{source.suffix[1:]}-preview.png") as preview:
        assert decoded.size == preview.size
        assert decoded.tobytes() == preview.tobytes()
