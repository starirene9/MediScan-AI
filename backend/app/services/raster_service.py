"""Decode only supported still images. Display and inference use the same gray PNG."""
from io import BytesIO
from pathlib import Path

import numpy as np
from fastapi import HTTPException, UploadFile
from PIL import Image, ImageOps

from app.services.dicom_service import LIMIT

FORMATS = {
    "JPEG": ("image/jpeg", {".jpg", ".jpeg", ".jfif"}),
    "PNG": ("image/png", {".png"}),
    "WEBP": ("image/webp", {".webp"}),
    "GIF": ("image/gif", {".gif"}),
}
BAD_FILE = "Unreadable image. Choose a complete JPEG, PNG, static GIF or WebP file."
FLAT = "No grayscale contrast in the analysis area. Choose another image."


def validate_pixels(image: Image.Image) -> None:
    # The network takes a square center crop. Contrast only in the margins is insufficient.
    w, h = image.size
    side = min(w, h)
    x, y = w // 2 - side // 2, h // 2 - side // 2
    low, high = image.crop((x, y, x + side, y + side)).getextrema()
    if low == high:
        raise HTTPException(422, FLAT)


def _gray(image: Image.Image) -> Image.Image:
    oriented = ImageOps.exif_transpose(image)
    if oriented.mode.startswith("I;16") or oriented.mode == "I":
        # Scale the observed range (including 10/12-bit data in a 16-bit container).
        values = np.asarray(oriented, dtype=np.float32)
        low, high = values.min(), values.max()
        if low == high:
            raise HTTPException(422, FLAT)
        scaled = np.rint((values - low) * (255.0 / (high - low)))
        return Image.fromarray(scaled.astype(np.uint8))
    if "A" in oriented.getbands() or "transparency" in oriented.info:
        rgba = oriented.convert("RGBA")
        oriented = Image.new("RGB", rgba.size, "black")
        oriented.paste(rgba, mask=rgba.getchannel("A"))
    # Construct a fresh image without source EXIF, comments, text or ICC payloads.
    return Image.frombytes("L", oriented.size, oriented.convert("L").tobytes())


def decode(file: UploadFile) -> Image.Image:
    if file.size is not None and file.size > LIMIT:
        raise HTTPException(413, "Maximum file size is 32 MiB.")
    raw = file.file.read(LIMIT + 1)
    if len(raw) > LIMIT:
        raise HTTPException(413, "Maximum file size is 32 MiB.")
    if not raw or raw[128:132] == b"DICM":
        raise HTTPException(422, "Empty or mislabeled file. Use .dcm for DICOM.")
    mime = (file.content_type or "").lower()
    ext = Path(file.filename or "").suffix.lower()
    if mime not in {spec[0] for spec in FORMATS.values()}:
        raise HTTPException(415, "Choose JPEG, PNG, static GIF, WebP or DICOM.")
    try:
        with Image.open(BytesIO(raw), formats=list(FORMATS)) as header:
            expected, extensions = FORMATS[header.format]
            if mime != expected or ext not in extensions:
                raise HTTPException(422, "Image contents, extension and file type must match.")
            if max(header.size) > 4096 or header.width * header.height > 12_000_000:
                raise HTTPException(413, "Maximum 4096 pixels per side and 12 megapixels.")
            if header.format == "PNG" and raw[24] == 16 and raw[25] != 0:
                raise HTTPException(422, "Use grayscale for 16-bit PNG images.")
            header.verify()
        with Image.open(BytesIO(raw), formats=list(FORMATS)) as source:
            if getattr(source, "is_animated", False) or getattr(source, "n_frames", 1) != 1:
                raise HTTPException(422, "Animated images are unsupported. Choose a single frame.")
            source.load()
            result = _gray(source)
    except HTTPException:
        raise
    except Image.DecompressionBombError as exc:
        raise HTTPException(413, "Image dimensions exceed the pixel limit.") from exc
    except Exception as exc:
        # Individual Pillow codecs raise different exception types for truncated streams.
        raise HTTPException(422, BAD_FILE) from exc
    validate_pixels(result)
    return result
