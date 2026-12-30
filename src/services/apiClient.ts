import { uploadName } from "../utils/uploadPolicy";
import { Study } from "../types/study";
import type { GradCamMeta } from "../types/study";

const ANALYZE_TIMEOUT_MS = 4 * 60 * 1000;

export class AnalysisRequestError extends Error {
  readonly code: "timeout" | "network";

  constructor(code: "timeout" | "network", message?: string) {
    super(message ?? code);
    this.name = "AnalysisRequestError";
    this.code = code;
  }
}

export interface HealthPayload {
  status: string;
  app: string;
  modelReady: boolean;
  demoMode: boolean;
}

export class HttpError extends Error {
  constructor(readonly status: number, message: string, readonly retryAfter?: number) {
    super(message);
  }
}

// Only idempotent reads are retried. The deadline includes reading the response body.
async function read<T>(path: string): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      return await request<T>(path, { signal: controller.signal });
    } catch (error) {
      const transient = controller.signal.aborted || error instanceof TypeError ||
        (error instanceof HttpError && [408, 500, 502, 503, 504].includes(error.status));
      if (attempt >= 1 || !transient) {
        if (controller.signal.aborted) throw new Error("read_timeout");
        throw error;
      }
    } finally {
      clearTimeout(timer);
    }
    await new Promise(resolve => setTimeout(resolve, 350));
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init);
  if (!response.ok) {
    let detail = response.statusText;
    try {
      const body = await response.json();
      detail = body.detail ?? JSON.stringify(body);
    } catch {
      // ignore parse errors
    }
    const wait = Number(response.headers?.get("Retry-After"));
    throw new HttpError(response.status,
      typeof detail === "string" ? detail : `Request failed (${response.status})`,
      Number.isSafeInteger(wait) && wait > 0 ? wait : undefined
    );
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}

export async function requestWithTimeout<T>(
  path: string,
  init: RequestInit,
  timeoutMs: number
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await request<T>(path, { ...init, signal: controller.signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new AnalysisRequestError("timeout");
    }
    if (error instanceof TypeError) {
      throw new AnalysisRequestError("network", error.message);
    }
    throw error;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export async function fetchHealth(): Promise<HealthPayload> {
  return read<HealthPayload>("/api/health");
}

function normalizeStudy(raw: Study): Study {
  return {
    ...raw,
    uploadedAt:
      typeof raw.uploadedAt === "string"
        ? raw.uploadedAt
        : new Date(raw.uploadedAt as unknown as string).toISOString(),
    review: raw.review
      ? {
          ...raw.review,
          reviewedAt:
            typeof raw.review.reviewedAt === "string"
              ? raw.review.reviewedAt
              : new Date(
                  raw.review.reviewedAt as unknown as string
                ).toISOString(),
        }
      : raw.review ?? null,
  };
}

export async function fetchStudies(): Promise<Study[]> {
  const studies = await read<Study[]>("/api/studies");
  return studies.map(normalizeStudy);
}

export async function fetchStudy(id: string): Promise<Study> {
  return normalizeStudy(await read<Study>(`/api/studies/${id}`));
}

export async function createStudy(payload: {
  patientId?: string | null;
  patientName: string;
  age: number;
  gender: string;
  modality: string;
  status: Study["status"];
  prediction: Study["prediction"];
  imageUrl: string;
  gradCamUrl: string | null;
  notes: string;
}): Promise<Study> {
  return normalizeStudy(
    await request<Study>("/api/studies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        patientId: payload.patientId ?? null,
        patientName: payload.patientName,
        age: payload.age,
        gender: payload.gender,
        modality: payload.modality,
        status: payload.status,
        prediction: payload.prediction,
        imageUrl: payload.imageUrl,
        gradCamUrl: payload.gradCamUrl,
        notes: payload.notes,
      }),
    })
  );
}

export async function patchStudy(
  id: string,
  payload: {
    notes?: string;
    status?: Study["status"];
    patientName?: string;
    age?: number;
    gender?: string;
    modality?: string;
  }
): Promise<Study> {
  return normalizeStudy(
    await request<Study>(`/api/studies/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
  );
}

export async function deleteStudy(id: string): Promise<void> {
  await request<void>(`/api/studies/${id}`, { method: "DELETE" });
}

export async function submitStudyReview(
  id: string,
  payload: {
    decision: "accepted" | "overridden";
    reason?: string;
    finalLabel?: string;
    note?: string;
  }
): Promise<Study> {
  return normalizeStudy(
    await request<Study>(`/api/studies/${id}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
  );
}

export interface AnalyzeApiResponse {
  prediction: Study["prediction"];
  imageUrl: string;
  gradCamUrl: string | null;
  gradCamMeta: GradCamMeta | null;
  study: Study | null;
}

export async function analyzeXray(params: {
  file: File;
  patientName?: string;
  notes?: string;
  saveToWorklist?: boolean;
}): Promise<AnalyzeApiResponse> {
  const form = new FormData();
  form.append("file", params.file, uploadName(params.file));
  form.append("patientName", params.patientName || "Unknown Patient");
  form.append("notes", params.notes || "");
  form.append("saveToWorklist", params.saveToWorklist ? "true" : "false");

  const result = await requestWithTimeout<AnalyzeApiResponse>(
    "/api/studies/analyze",
    {
      method: "POST",
      body: form,
    },
    ANALYZE_TIMEOUT_MS
  );

  return {
    ...result,
    study: result.study ? normalizeStudy(result.study) : null,
  };
}

export interface DashboardStatsPayload {
  stats: {
    totalStudies: number;
    pendingReview: number;
    abnormalCount: number;
    avgConfidence: number;
    overrideRate: number;
    reviewedCount: number;
    timestamp: string;
  };
  findingDistribution: { label: string; count: number }[];
}

export async function fetchDashboardStatsApi(): Promise<DashboardStatsPayload> {
  const data = await read<DashboardStatsPayload>("/api/dashboard/stats");
  return {
    ...data,
    stats: {
      ...data.stats,
      timestamp:
        typeof data.stats.timestamp === "string"
          ? data.stats.timestamp
          : new Date(data.stats.timestamp).toISOString(),
    },
  };
}

export interface StudyTrendPoint {
  date: string;
  formattedDate: string;
  totalStudies: number;
  abnormalCount: number;
}

export async function fetchStudyTrendsApi(
  days = 30
): Promise<StudyTrendPoint[]> {
  return read<StudyTrendPoint[]>(`/api/dashboard/trends?days=${days}`);
}

export interface ChatApiMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface ChatApiResponse {
  message: ChatApiMessage;
  model: string;
  studyId: string | null;
}

export async function sendClinicalChat(params: {
  messages: ChatApiMessage[];
  studyId?: string | null;
}): Promise<ChatApiResponse> {
  return requestWithTimeout<ChatApiResponse>(
    "/api/chat",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: params.messages,
        studyId: params.studyId ?? null,
      }),
    },
    60_000
  );
}
