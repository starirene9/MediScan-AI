import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile, status
from PIL import Image

from app.config import settings
from app.services import dicom_service, raster_service

def ensure_upload_dir() -> Path:
    path = Path(settings.upload_dir)
    path.mkdir(parents=True, exist_ok=True)
    return path


def ensure_gradcam_dir() -> Path:
    path = ensure_upload_dir() / "gradcam"
    path.mkdir(parents=True, exist_ok=True)
    return path


def remove_upload(path: Path) -> None:
    """Only called with server-generated paths owned by the current request."""
    path.unlink(missing_ok=True)
    if path.name.endswith(".dcm.png"):
        for suffix in (".bin", ".json"):
            path.with_suffix(suffix).unlink(missing_ok=True)


def save_upload(file: UploadFile) -> str:
    dicom = dicom_service.is_dicom(file)
    filename = uuid.uuid4().hex + (".dcm.png" if dicom else ".png")
    path = ensure_upload_dir() / filename
    try:
        if dicom:
            dicom_service.save(file, path)
        else:
            raster_service.decode(file).save(path, format="PNG")
    except Exception:
        remove_upload(path)
        raise
    return f"/uploads/{filename}"


def save_gradcam_image(image: Image.Image, *, suffix: str = ".png") -> str:
    """Persist a Grad-CAM RGBA heatmap under /uploads/gradcam/ and return its URL."""
    dest_dir = ensure_gradcam_dir()
    filename = f"{uuid.uuid4().hex}{suffix}"
    dest = dest_dir / filename
    try:
        image.save(dest, format="PNG")
    except Exception:
        dest.unlink(missing_ok=True)
        raise
    return f"/uploads/gradcam/{filename}"


def resolve_upload_path(image_url: str) -> Path:
    """Convert API URL `/uploads/abc.png` → disk path for CNN inference."""
    prefix = "/uploads/"
    if not image_url.startswith(prefix):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image URL for inference.",
        )
    return ensure_upload_dir() / image_url.removeprefix(prefix)
