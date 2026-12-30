from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

StudyStatus = Literal["Pending", "Reviewed", "Abnormal", "Normal"]
ReviewDecision = Literal["accepted", "overridden"]

# Summary label is free-form: NIH pathology name or "Normal".
FindingLabel = str


class PathologyFinding(BaseModel):
    """One NIH ChestX-ray14 pathology score."""

    name: str
    score: float = Field(ge=0, le=1)
    positive: bool = False
    threshold: float | None = Field(default=None, ge=0, le=1)


class Prediction(BaseModel):
    label: FindingLabel
    confidence: float = Field(ge=0, le=1)
    findings: list[PathologyFinding] = Field(default_factory=list)
    classificationMode: str = "nih14"


class ClinicalReview(BaseModel):
    """Human review of the AI prediction (kept separate from AI output)."""

    decision: ReviewDecision
    finalLabel: FindingLabel
    note: str = ""
    reason: Literal["False positive","Missed finding","Incorrect classification","Poor image quality","Other"] | None = None
    reviewedAt: datetime


class Study(BaseModel):
    """Matches the frontend Study type in src/types/study.ts."""

    id: str
    patientId: str
    patientName: str
    age: int
    gender: str
    modality: str
    uploadedAt: datetime
    status: StudyStatus
    prediction: Prediction
    imageUrl: str
    gradCamUrl: str | None = None
    notes: str = ""
    review: ClinicalReview | None = None

    model_config = {"from_attributes": True}


class StudyCreate(BaseModel):
    patientId: str | None = None
    patientName: str
    age: int = 0
    gender: str = "Unknown"
    modality: str = "Chest X-ray"
    status: StudyStatus = "Pending"
    prediction: Prediction
    imageUrl: str
    gradCamUrl: str | None = None
    notes: str = ""


class StudyUpdate(BaseModel):
    notes: str | None = None
    status: StudyStatus | None = None
    patientName: str | None = None
    age: int | None = None
    gender: str | None = None
    modality: str | None = None


class StudyReviewRequest(BaseModel):
    decision: ReviewDecision
    finalLabel: FindingLabel | None = None
    note: str = ""
    reason: Literal["False positive","Missed finding","Incorrect classification","Poor image quality","Other"] | None = None


class GradCamMeta(BaseModel):
    """Where the model focused for the summary finding (overlay badge)."""

    finding: str
    confidence: float = Field(ge=0, le=1)
    centroid: dict[str, float]  # {"x": 0–1, "y": 0–1}, top-left origin


class AnalyzeResponse(BaseModel):
    prediction: Prediction
    imageUrl: str
    gradCamUrl: str | None = None
    gradCamMeta: GradCamMeta | None = None
    study: Study | None = None


class DashboardStats(BaseModel):
    totalStudies: int
    pendingReview: int
    abnormalCount: int
    avgConfidence: float
    overrideRate: float = 0.0
    reviewedCount: int = 0
    timestamp: datetime


class FindingDistribution(BaseModel):
    label: FindingLabel
    count: int


class DashboardStatsResponse(BaseModel):
    """Matches frontend fetchDashboardStats payload."""

    stats: DashboardStats
    findingDistribution: list[FindingDistribution]


class StudyTrendPoint(BaseModel):
    date: str
    formattedDate: str
    totalStudies: int
    abnormalCount: int


class HealthResponse(BaseModel):
    status: str
    app: str
    # No default: FastAPI's response-model serialization may exclude default-valued
    # fields (e.g. `false`). Make this required so `false` is still returned.
    modelReady: bool
    demoMode: bool


class InferenceSettingsResponse(BaseModel):
    classificationMode: str
    pathologyThreshold: float
    pathologyThresholds: dict[str, float]
    pathologies: list[str]
    groupMap: dict[str, str]


ChatRole = Literal["system", "user", "assistant"]


class ChatMessage(BaseModel):
    role: ChatRole
    content: str = Field(min_length=1, max_length=8000)


class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=40)
    studyId: str | None = None


class ChatResponse(BaseModel):
    message: ChatMessage
    model: str
    studyId: str | None = None
