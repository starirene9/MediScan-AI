from io import BytesIO
from pathlib import Path

import numpy as np
import pytest
from PIL import Image
from pydicom.dataset import FileDataset, FileMetaDataset
from pydicom.uid import ExplicitVRLittleEndian, DigitalXRayImageStorageForPresentation, generate_uid
from fastapi import UploadFile
from app.services import dicom_service, inference_service, storage_service
from app.ml import gradcam


def sample(array=None, **changes):
    meta = FileMetaDataset()
    meta.TransferSyntaxUID = ExplicitVRLittleEndian
    meta.MediaStorageSOPClassUID = DigitalXRayImageStorageForPresentation
    meta.MediaStorageSOPInstanceUID = generate_uid()
    ds = FileDataset(None, {}, file_meta=meta, preamble=bytes(128))
    ds.SOPClassUID, ds.SOPInstanceUID = meta.MediaStorageSOPClassUID, meta.MediaStorageSOPInstanceUID
    ds.PatientName = "SYNTHETIC^REDACT"
    ds.PatientID = "PRIVATE_SAMPLE"
    ds.StudyDate = "20240101"
    ds.Modality, ds.BodyPartExamined, ds.ViewPosition = "DX", "CHEST", "PA"
    ds.BurnedInAnnotation = "NO"
    ds.SamplesPerPixel = 1
    ds.PhotometricInterpretation = "MONOCHROME2"
    ds.BitsAllocated, ds.BitsStored, ds.HighBit, ds.PixelRepresentation = 16, 12, 11, 0
    ds.PixelSpacing = [0.2,0.2]
    if array is None:
        array = np.array([[0,2048],[1024,4095]], dtype="<u2")
    ds.Rows, ds.Columns = array.shape
    ds.PixelData = array.tobytes()
    for key, value in changes.items():
        setattr(ds, key, value)
    buf = BytesIO()
    ds.save_as(buf, enforce_file_format=True)
    return buf.getvalue()


def upload(**changes):
    return UploadFile(BytesIO(sample(**changes)), filename="fixture.dcm")


def test_polarity_and_rescale():
    for mode, values in [("MONOCHROME2",[0,128,64,255]),("MONOCHROME1",[255,127,191,0])]:
        img, _, _ = dicom_service.decode(upload(PhotometricInterpretation=mode))
        assert np.asarray(img).flatten().tolist() == values
    img, _, _ = dicom_service.decode(upload(WindowWidth=1,WindowCenter=1,RescaleIntercept=-1024))
    assert np.asarray(img).flatten().tolist() == [0,255,0,255]


@pytest.mark.parametrize("change", [dict(Modality="CT"),dict(ViewPosition="LAT"),dict(NumberOfFrames=2),
    dict(BurnedInAnnotation="YES"),dict(BurnedInAnnotation=""),dict(WindowWidth=0),dict(BodyPartExamined="HAND")])
def test_reject(client, change):
    response = client.post("/api/studies/dicom-preview", files={"file":("x.dcm",sample(**change))})
    assert response.status_code == 422


def test_preview(client):
    endpoint = "/api/studies/dicom-preview"
    assert client.post(endpoint,files={"file":("x.dcm",b"bad")}).status_code == 422
    resp = client.post(endpoint,files={"file":("x.dcm",sample())})
    assert resp.status_code == 200 and Image.open(BytesIO(resp.content)).size == (2,2)


def test_saved_derivatives(client):
    path = storage_service.resolve_upload_path(storage_service.save_upload(upload()))
    for item in [path,path.with_suffix(".json"),path.with_suffix(".bin")]:
        for token in [b"SYNTHETIC",b"PRIVATE_SAMPLE",b"20240101"]:
            assert token not in item.read_bytes()
    assert np.fromfile(path.with_suffix(".bin"),dtype="<u2").tolist() == [0,2048,1024,4095]
    tensor = inference_service.preprocess(path)
    assert tuple(tensor.shape) == (1,1,224,224)
    assert tensor.isfinite().all()


def test_crop_alignment(monkeypatch,tmp_path):
    path = tmp_path/"test.png"
    Image.new("L",(120,81)).save(path)
    monkeypatch.setattr(gradcam,"compute_cam",lambda *args: np.ones((10,10)))
    out = gradcam.generate_gradcam_image(None,None,path,"Mass")
    assert out.image.getbbox() == (20,0,101,81)


@pytest.mark.parametrize("fmt", ["JPEG","PNG","WEBP","GIF","DICOM"])
def test_analyze_save_and_review(client,monkeypatch,fmt):
    from app.models.schemas import Prediction
    async def predict(path):
        assert inference_service.preprocess(path).shape == (1,1,224,224)
        return Prediction(label="Normal",confidence=0.7)
    monkeypatch.setattr(inference_service,"predict",predict)
    if fmt == "DICOM":
        data, name, mime = sample(), "image.dcm", "application/octet-stream"
    else:
        buf = BytesIO()
        Image.linear_gradient("L").resize((64, 80)).save(buf, format=fmt)
        data, name, mime = buf.getvalue(), "image."+fmt.lower(), "image/"+fmt.lower()
    res = client.post("/api/studies/analyze",files={"file":(name,data,mime)},data={"saveToWorklist":"true","patientName":"Example"})
    assert res.status_code == 200
    study = res.json()["study"]
    assert client.get(study["imageUrl"]).status_code == 200
    if fmt == "DICOM":
        assert client.get(study["imageUrl"][:-4]+".json").json()["view"]=="PA"
        assert len(client.get(study["imageUrl"][:-4]+".bin").content)==8
    endpoint = "/api/studies/"+study["id"]
    assert client.post(endpoint+"/review",json={"decision":"overridden","finalLabel":"Nodule","note":"example"}).status_code==200
    record = client.get(endpoint).json()
    assert record["prediction"]["label"]=="Normal" and record["review"]["finalLabel"]=="Nodule"
    assert client.patch(endpoint,json={"notes":"saved"}).json()["notes"]=="saved"


def test_dicom_as_png_is_not_persisted(client):
    result = client.post("/api/studies/analyze", files={"file":("example.png",sample(),"image/png")})
    assert result.status_code==422
