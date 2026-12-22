"""Local demo only: accept pre-scrubbed, native single-frame chest radiographs."""
from io import BytesIO
import json
from pathlib import Path

import numpy as np
import pydicom
from fastapi import HTTPException, UploadFile
from PIL import Image
from pydicom.uid import ExplicitVRLittleEndian, ImplicitVRLittleEndian

LIMIT = 32 * 1024 * 1024


def is_dicom(file: UploadFile) -> bool:
    return (file.filename or "").lower().endswith(".dcm") or file.content_type == "application/dicom"


def require(ok, message):
    if not ok:
        raise HTTPException(422, message)


def first(value):
    return float(value[0] if isinstance(value, pydicom.multival.MultiValue) else value)


def decode(file: UploadFile):
    if file.size is not None and file.size > LIMIT:
        raise HTTPException(413, "DICOM exceeds 32 MiB.")
    content = file.file.read(LIMIT + 1)
    if len(content) > LIMIT:
        raise HTTPException(413, "DICOM exceeds 32 MiB.")
    try:
        reader = BytesIO(content)
        native = (ExplicitVRLittleEndian, ImplicitVRLittleEndian)
        require(pydicom.filereader.read_preamble(reader, force=False) is not None, "Missing DICOM header.")
        # Inspect the file meta before reading a possibly deflated dataset.
        import struct
        group, tag, vr, length, size = struct.unpack("<HH2sHI", reader.read(12))
        require((group, tag, vr, length) == (2, 0, b"UL", 4) and size <= 65536, "Invalid DICOM file meta.")
        meta = pydicom.filereader.read_dataset(reader, False, True, bytelength=size)
        require(meta.TransferSyntaxUID in native, "Use uncompressed little-endian DICOM.")
        reader.seek(0)
        ds = pydicom.dcmread(reader, specific_tags=[
            "Modality", "BodyPartExamined", "ViewPosition", "BurnedInAnnotation",
            "Rows", "Columns", "BitsAllocated", "BitsStored", "HighBit", "PixelRepresentation",
            "PixelData", "NumberOfFrames", "SamplesPerPixel", "PhotometricInterpretation",
            "WindowWidth", "WindowCenter", "PixelSpacing", "RescaleSlope", "RescaleIntercept",
            "VOILUTFunction", "ModalityLUTSequence", "VOILUTSequence", "PresentationIntentType",
        ])
        require(ds.file_meta.TransferSyntaxUID in native, "Unsupported transfer syntax.")
        require(ds.Modality in ("DX", "CR") and str(ds.get("BodyPartExamined","")).upper() in ("CHEST","THORAX")
                and ds.get("ViewPosition","") in ("AP","PA"), "Only frontal AP/PA chest CR or DX with chest and view tags is supported.")
        require(ds.get("BurnedInAnnotation") == "NO", "Use a de-identified file marked BurnedInAnnotation=NO.")
        require(ds.get("PresentationIntentType") != "FOR PROCESSING" and not ("ModalityLUTSequence" in ds or "VOILUTSequence" in ds)
                and ds.get("VOILUTFunction","LINEAR") == "LINEAR", "Only presentation images with linear windowing are supported.")
        photo = ds.PhotometricInterpretation
        require(int(ds.get("NumberOfFrames",1)) == 1 and ds.SamplesPerPixel == 1
                and photo in ("MONOCHROME1","MONOCHROME2"), "Single-frame grayscale images only.")
        h, w = ds.Rows, ds.Columns
        require(1 <= h <= 4096 and 1 <= w <= 4096 and h*w <= 12000000 and ds.BitsAllocated in (8,16)
                and 1 <= ds.BitsStored <= ds.BitsAllocated and ds.HighBit == ds.BitsStored-1
                and ds.PixelRepresentation in (0,1), "Unsupported image size or pixel format.")
        size = h*w*(ds.BitsAllocated//8)
        require(len(ds.PixelData) == size + size%2, "Pixel data length mismatch.")
        pixels = ds.pixel_array
        slope, intercept = float(ds.get("RescaleSlope",1)), float(ds.get("RescaleIntercept",0))
        require(0 < slope <= 1e6 and abs(intercept) <= 1e9, "Invalid rescale.")
        lo, hi = int(pixels.min()), int(pixels.max())
        span = (hi-lo)*slope
        width = first(ds.get("WindowWidth",span+1))
        center = first(ds.get("WindowCenter",lo*slope+intercept+(span+1)/2))
        require(1 <= width <= 1e12 and abs(center) <= 1e12, "Invalid window.")
        spacing = [round(float(x),5) for x in ds.PixelSpacing] if "PixelSpacing" in ds else None
        require(spacing is None or (len(spacing)==2 and all(0<x<=100 for x in spacing)), "Invalid spacing.")
        # Store unsigned samples offset by the minimum. No source DICOM tags or UIDs.
        samples = (pixels.astype(np.int32)-lo).astype("<u2")
        data = dict(rows=h, cols=w, modality=str(ds.Modality), view=str(ds.ViewPosition),
                    photo=str(photo), spacing=spacing, bits=ds.BitsStored, width=width, center=center,
                    slope=slope, offset=lo*slope+intercept, span=span)
        gray = samples.astype(np.float64)*slope + data['offset'] - (center-0.5)
        if width == 1:
            gray = (gray > 0).astype(np.uint8)*255
        else:
            gray /= width-1
            gray += 0.5
            np.clip(gray,0,1,out=gray)
            gray = (gray*255+0.5).astype(np.uint8)
        if photo == "MONOCHROME1":
            gray = 255-gray
        return Image.fromarray(gray), samples, data
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(422, "Invalid or unsupported DICOM file.") from exc


def save(file: UploadFile, path: Path):
    image, samples, data = decode(file)
    image.save(path, format="PNG")
    samples.tofile(path.with_suffix(".bin"))
    path.with_suffix(".json").write_text(json.dumps(data, allow_nan=False))
