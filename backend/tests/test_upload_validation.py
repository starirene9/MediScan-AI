from io import BytesIO

import numpy as np
import pytest
from fastapi import HTTPException, UploadFile
from PIL import Image
from app.services import storage_service, inference_service, raster_service, study_service
from app.models.schemas import Prediction


def encode(im, fmt="PNG", **kw):
    stream = BytesIO()
    im.save(stream, format=fmt, **kw)
    return stream.getvalue()


def image():
    return Image.linear_gradient("L").resize((64, 80))


def files():
    return {f for f in storage_service.ensure_upload_dir().rglob("*") if f.is_file()}


def check_rejected(client, name, data, mime, code):
    before = files()
    for route in ["image-preview", "analyze"]:
        res = client.post("/api/studies/" + route, files={"file": (name, data, mime)})
        assert res.status_code == code, res.text
        assert files() == before


@pytest.mark.parametrize("fmt", ["JPEG", "PNG", "GIF", "WEBP"])
@pytest.mark.parametrize("length", [0, 12])
def test_corrupt(client, fmt, length):
    check_rejected(client, "bad." + fmt.lower(), encode(image(), fmt)[:length], "image/" + fmt.lower(), 422)


@pytest.mark.parametrize("fmt", ["PNG", "GIF", "WEBP"])
def test_multiple_frames(client, fmt):
    data = encode(image(), fmt, save_all=True, append_images=[image().rotate(180)], duration=100)
    check_rejected(client, "anim." + fmt.lower(), data, "image/" + fmt.lower(), 422)


def test_mismatch_and_invalid(client):
    jpg = encode(image(), "JPEG")
    check_rejected(client, "x.png", jpg, "image/png", 422)
    check_rejected(client, "x.png", jpg, "image/jpeg", 422)
    check_rejected(client, "x.jpg", jpg, "image/png", 422)
    check_rejected(client, "x.pdf", b"%PDF", "application/pdf", 415)
    check_rejected(client, "x.png", encode(Image.new("L", (80,80), 127)), "image/png", 422)


def test_limits(client, monkeypatch):
    for size in [(4097,10), (4000,3100)]:
        check_rejected(client, "x.png", encode(Image.new("L", size)), "image/png", 413)
    monkeypatch.setattr(raster_service, "LIMIT", 20)
    check_rejected(client, "x.png", encode(image()), "image/png", 413)


def test_16bit(client):
    vals = np.arange(4096, dtype=np.uint16).reshape(64,64)+1000
    raw = encode(Image.fromarray(vals))
    response = client.post("/api/studies/image-preview",files={"file":("x.png",raw,"image/png")})
    assert response.status_code == 200
    im = Image.open(BytesIO(response.content))
    assert im.getextrema() == (0,255)
    assert np.unique(np.asarray(im)).size == 256


def test_rotate_and_scrub(client):
    meta = Image.Exif()
    meta[274], meta[315] = 6, "PRIVATE_ARTIST"
    raw = encode(image(),"JPEG",exif=meta)
    path = storage_service.resolve_upload_path(storage_service.save_upload(
        UploadFile(BytesIO(raw),filename="test.jpg", headers={"content-type":"image/jpeg"})))
    with Image.open(path) as im:
        assert im.size == (80,64)
        assert not im.getexif() and im.format == "PNG"
        assert b"PRIVATE_ARTIST" not in path.read_bytes()
        assert im.getpixel((0,0)) > im.getpixel((79,0))


@pytest.mark.parametrize("stage", ["predict","heatmap","persist"])
def test_cleanup(client, monkeypatch, stage):
    before = files()
    async def predict(path):
        if stage=="predict":
            raise HTTPException(503,"simulated inference failure")
        return Prediction(label="Nodule", confidence=0.8)
    async def cam(*args):
        if stage=="heatmap":
            raise HTTPException(503,"simulated heatmap failure")
        return storage_service.save_gradcam_image(image()), None
    def persist(*args):
        raise HTTPException(503,"simulated database failure")
    monkeypatch.setattr(inference_service,"predict",predict)
    monkeypatch.setattr(inference_service,"generate_gradcam_url",cam)
    monkeypatch.setattr(study_service,"create_study",persist)
    r=client.post("/api/studies/analyze", files={"file":("x.png",encode(image()),"image/png")},data={"saveToWorklist":"true"})
    assert r.status_code==503 and files()==before
