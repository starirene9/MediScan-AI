from io import BytesIO
from fastapi.responses import Response
from starlette.concurrency import run_in_threadpool
from app.services import dicom_service, raster_service
from fastapi import Request, APIRouter, Depends, File, Form, UploadFile
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.models.schemas import (
    AnalyzeResponse,
    Study,
    StudyCreate,
    StudyReviewRequest,
    StudyUpdate,
)
from app.services import demo_service, inference_service, storage_service, study_service

router = APIRouter(prefix="/api/studies", tags=["studies"])


@router.post("/dicom-preview", dependencies=[Depends(demo_service.limit_writes)])
def preview_dicom(file: UploadFile = File(...)):
    image, _, _ = dicom_service.decode(file)
    raster_service.validate_pixels(image)
    return _preview(image)


@router.post("/image-preview", dependencies=[Depends(demo_service.limit_writes)])
def preview_image(file: UploadFile = File(...)):
    return _preview(raster_service.decode(file))


def _preview(image):
    image.thumbnail((1024, 1024))
    buffer = BytesIO()
    image.save(buffer, format="PNG")
    return Response(buffer.getvalue(), media_type="image/png", headers={"Cache-Control": "no-store"})


@router.get("", response_model=list[Study])
def list_studies(db: Session = Depends(get_db)) -> list[Study]:
    return study_service.list_studies(db)


@router.post(
    "/analyze",
    response_model=AnalyzeResponse,
    dependencies=[Depends(demo_service.limit_writes)],
)
async def analyze_study(
    request: Request,
    file: UploadFile = File(...),
    patientName: str = Form("Unknown Patient"),
    notes: str = Form(""),
    saveToWorklist: bool = Form(False),
    db: Session = Depends(get_db),
) -> AnalyzeResponse:
    suffix=(file.filename or "").rsplit(".",1)[-1].lower()
    request.state.format={"dcm":"DICOM","dicom":"DICOM","jpg":"JPEG","jpeg":"JPEG","png":"PNG"}.get(suffix,"Other")
    # 1) Save upload to disk; API returns URL for the frontend
    image_url = await run_in_threadpool(storage_service.save_upload, file)

    # 2) Resolve URL → local path and run CNN inference on the saved file
    image_path = storage_service.resolve_upload_path(image_url)
    grad_cam_url = None
    completed = False
    try:
        prediction = await inference_service.predict(image_path)

        # Phase 1–2 Grad-CAM: heatmap + focus badge meta for abnormal labels.
        grad_cam_url, grad_cam_meta = await inference_service.generate_gradcam_url(
            image_path, prediction
        )

        study = None
        if saveToWorklist:
            study = study_service.create_study(
                db,
                StudyCreate(
                    patientName=patientName,
                    notes=notes,
                    prediction=prediction,
                    imageUrl=image_url,
                    gradCamUrl=grad_cam_url,
                    status="Pending",
                ),
            )

        response = AnalyzeResponse(
            prediction=prediction,
            imageUrl=image_url,
            gradCamUrl=grad_cam_url,
            gradCamMeta=grad_cam_meta,
            study=study,
        )
        completed = True
        return response
    finally:
        if not completed:
            storage_service.remove_upload(image_path)
            if grad_cam_url:
                storage_service.remove_upload(storage_service.resolve_upload_path(grad_cam_url))


@router.get("/{study_id}", response_model=Study)
def get_study(study_id: str, db: Session = Depends(get_db)) -> Study:
    return study_service.get_study(db, study_id)


@router.post(
    "",
    response_model=Study,
    status_code=201,
    dependencies=[Depends(demo_service.limit_writes)],
)
def create_study(payload: StudyCreate, db: Session = Depends(get_db)) -> Study:
    return study_service.create_study(db, payload)


@router.post(
    "/{study_id}/review",
    response_model=Study,
    dependencies=[Depends(demo_service.limit_writes)],
)
def review_study(
    study_id: str, payload: StudyReviewRequest, db: Session = Depends(get_db)
) -> Study:
    return study_service.review_study(db, study_id, payload)


@router.patch(
    "/{study_id}",
    response_model=Study,
    dependencies=[Depends(demo_service.limit_writes)],
)
def update_study(
    study_id: str, payload: StudyUpdate, db: Session = Depends(get_db)
) -> Study:
    if payload.model_fields_set - {"notes"}:
        demo_service.block_in_demo("Editing patient details")
    return study_service.update_study(db, study_id, payload)


@router.delete("/{study_id}", status_code=204)
def delete_study(study_id: str, db: Session = Depends(get_db)) -> None:
    demo_service.block_in_demo("Deleting studies")
    study_service.delete_study(db, study_id)
