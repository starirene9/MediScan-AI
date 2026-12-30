import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  IconButton,
  LinearProgress,
  Link,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {
  ArrowBack,
  ChevronRight,
  Send,
  CompareArrows,
  FactCheckOutlined,
  AnalyticsOutlined,
  Adjust,
  QueryStats,
} from "@mui/icons-material";
import { findingText } from "../../locales/display";
import { useIntl } from "react-intl";
import { HttpError, requestWithTimeout } from "../../services/apiClient";

const labels = {
  simulation: [
    "Simulation only. These samples do not show a real follow-up.",
    "모의 비교입니다. 실제 환자의 추적 영상이 아닙니다.",
    "Simulación. Estas imágenes no representan un seguimiento real.",
  ],
  summary: ["Summarize findings", "소견 요약", "Resumir hallazgos"],
  thresholds: [
    "Review near-threshold scores",
    "임계값 근접 점수",
    "Puntuaciones cercanas al umbral",
  ],
  previous: [
    "Compare previous study",
    "이전 검사 비교",
    "Comparar estudio anterior",
  ],
  notes: [
    "Check saved notes",
    "저장된 메모 대조",
    "Contrastar notas guardadas",
  ],
  evaluation: [
    "Model performance & limits",
    "모델 성능과 한계",
    "Rendimiento y límites",
  ],
  unsupported: [
    "Choose one of the supported lookups below.",
    "지원하는 조회 항목을 선택하세요.",
    "Elige una consulta disponible.",
  ],
  select: [
    "Select a study in the worklist to unlock study tools.",
    "검사 목록에서 검사를 선택하세요.",
    "Selecciona un estudio en la lista.",
  ],
  start: [
    "For clinical reviewers. These tools read saved study data without calling an LLM.",
    "의료진의 영상 검토를 돕는 도구입니다. 버튼을 누르면 LLM 호출 없이 저장된 검사 정보를 조회합니다.",
    "Para la revisión clínica. Estas herramientas consultan datos guardados sin llamar al modelo de lenguaje.",
  ],
  ask: [
    "Ask about this study",
    "이 검사에 대해 질문",
    "Preguntar sobre el estudio",
  ],
  route: [
    "Typed questions go to Groq for tool selection. Use synthetic data only.",
    "입력한 질문은 도구 선택을 위해 Groq로 전송됩니다. 합성 데이터만 사용하세요.",
    "Las preguntas escritas se envían a Groq. Usa solo datos sintéticos.",
  ],
  back: ["All tools", "전체 도구", "Herramientas"],
  source: ["Source", "출처", "Fuente"],
  current: ["Saved study", "저장된 검사", "Estudio guardado"],
  primary: ["Model label", "대표 소견", "Etiqueta del modelo"],
  reviewer: ["Reviewed label", "검토 결과", "Revisión"],
  flags: ["Flagged scores", "표시된 소견", "Resultados marcados"],
  legacy: [
    "Only the primary label was saved. No individual finding scores available.",
    "대표 소견만 저장되어 세부 점수가 없습니다.",
    "Solo se guardó la etiqueta principal.",
  ],
  near: [
    "Within ±5 percentage points of the stored cutoff. This gap does not measure clinical certainty.",
    "저장된 임계값 ±5%p 이내입니다. 임상적 확신도를 의미하지 않습니다.",
    "A ±5 puntos del umbral. No mide la certeza clínica.",
  ],
  far: [
    "No recorded scores within ±5 pp of their thresholds.",
    "임계값 ±5%p 이내인 점수가 없습니다.",
    "Ninguna puntuación a ±5 puntos del umbral.",
  ],
  missing: [
    "No saved thresholds. Run a new analysis to capture cutoffs.",
    "저장된 임계값이 없습니다. 새 분석에서 확인하세요.",
    "No hay umbrales guardados. Ejecuta otro análisis.",
  ],
  cutoff: ["Cutoff", "임계값", "Umbral"],
  no_prior: [
    "No earlier study with the same patient ID and modality.",
    "동일 환자 ID와 검사 유형에 해당하는 이전 검사가 없습니다.",
    "No hay un estudio previo de la misma modalidad para este ID.",
  ],
  incompatible: [
    "No comparable scores. The saved labels or classification modes differ.",
    "비교 가능한 점수가 없거나 분류 방식이 다릅니다.",
    "No hay puntuaciones comparables.",
  ],
  comparison: [
    "Previous → current. Score changes do not establish clinical progression. Acquisition conditions and model versions may differ.",
    "이전 → 현재. 점수 차이는 병의 경과를 의미하지 않습니다. 촬영 조건과 모델 버전이 다를 수 있습니다.",
    "Anterior → actual. Los cambios no demuestran progresión clínica. La adquisición y el modelo pueden variar.",
  ],
  no_notes: [
    "No saved notes for this study.",
    "저장된 메모가 없습니다.",
    "No hay notas guardadas.",
  ],
  manual: [
    "No directly comparable terms. Review the saved notes manually.",
    "직접 대조할 수 있는 용어가 없습니다. 메모를 확인하세요.",
    "Sin términos comparables. Revisa las notas.",
  ],
  note_check: [
    "Location and severity are not compared. Unmentioned findings are not negatives. Verify each difference.",
    "위치와 중증도는 비교하지 않습니다. 언급하지 않은 소견을 음성으로 처리하지 않습니다.",
    "No se comparan ubicación ni gravedad. Una omisión no implica ausencia.",
  ],
  difference: ["Check difference", "차이 검토", "Revisar diferencia"],
  flagged: ["Flagged", "표시됨", "Marcado"],
  unflagged: ["Unflagged", "미표시", "No marcado"],
  skipped: ["Not compared", "비교 제외", "Sin comparar"],
  cohort: [
    "NIH adult test subset · 2,109 images · threshold 0.50",
    "NIH 성인 평가 2,109장 · 임계값 0.50",
    "NIH adultos · 2109 imágenes · umbral 0,50",
  ],
  limits: [
    "Agreement with dataset labels only. This subset cannot establish clinical accuracy. Pretraining overlap is possible.",
    "데이터셋 라벨과의 일치도입니다. 임상 정확도를 입증하지 않으며 사전 학습 데이터가 중복될 수 있습니다.",
    "Concordancia con etiquetas del conjunto. No demuestra precisión clínica. Puede haber solapamiento con el preentrenamiento.",
  ],
  sensitivity: ["Sensitivity", "민감도", "Sensibilidad"],
  specificity: ["Specificity", "특이도", "Especificidad"],
  error: [
    "Lookup unavailable. Try a suggested question.",
    "조회할 수 없습니다. 추천 항목을 선택하세요.",
    "Consulta no disponible. Elige otra opción.",
  ],
  rate: [
    "Request limit reached. Suggested lookups still work.",
    "요청 한도에 도달했습니다. 추천 항목은 계속 사용할 수 있습니다.",
    "Límite alcanzado. Usa las consultas sugeridas.",
  ],
};
const actions = [
  "summary",
  "thresholds",
  "previous",
  "notes",
  "evaluation",
] as const;
const icons = [
  AnalyticsOutlined,
  Adjust,
  CompareArrows,
  FactCheckOutlined,
  QueryStats,
];
type Action = (typeof actions)[number];
interface Metric {
  tp: number;
  fn: number;
  fp: number;
  tn: number;
  positives: number;
}
interface Result {
  action: Action | "unsupported";
  state: keyof typeof labels;
  label?: string;
  review?: string;
  simulated?: boolean;
  priorId?: string;
  priorDate?: string;
  skipped?: number;
  metrics?: Record<string, Metric>;
  rows?: {
    name: string;
    value: string;
    delta?: number;
    cutoff?: string;
    note?: string;
    flag?: boolean;
    difference?: boolean;
  }[];
}
const percent = (a: number, b: number) =>
  b ? ((100 * a) / b).toFixed(1) + "%" : "—";
export default function StudyTools({ studyId }: { studyId?: string }) {
  const intl = useIntl();
  const {locale} = intl;
  const t = (key: keyof typeof labels) =>
    labels[key][locale === "ko" ? 1 : locale === "es" ? 2 : 0];
  const [result, setResult] = useState<Result>();
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [finding, setFinding] = useState("Pneumonia");
  async function lookup(action: Action | "auto") {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const answer = await requestWithTimeout<Result>(
        "/api/chat/tools",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            studyId,
            action,
            question: action === "auto" ? question.trim() : undefined,
          }),
        },
        24000,
      );
      if (answer.action === "unsupported") {
        setError(t("unsupported"));
        return;
      }
      if (answer.metrics) {
        const normalized = question.toLowerCase().replace(/_/g, " ");
        const match = Object.keys(answer.metrics).find(
          (key) =>
            action === "auto" &&
            normalized.includes(key.toLowerCase().replace(/_/g, " ")),
        );
        setFinding(match ?? "Pneumonia");
      }
      setResult(answer);
      setQuestion("");
    } catch (e) {
      setError(
        e instanceof HttpError && e.status === 429 ? t("rate") + (e.retryAfter ? " ("+e.retryAfter+"s)" : "") : t("error"),
      );
    } finally {
      setBusy(false);
    }
  }
  const m = result?.metrics?.[finding];
  return (
    <Box
      sx={{
        minHeight: 0,
        overflowY: "auto",
        p: 1.75,
        flex: 1,
        bgcolor: "background.default",
        overflowWrap: "anywhere",
      }}
      key={result?.action ?? "menu"}
    >
      <Stack spacing={1.25}>
        {!result ? (
          <>
            <Typography variant="body2" color="text.secondary">
              {t(studyId ? "start" : "select")}
            </Typography>
            {actions.map((action, i) => {
              const Icon = icons[i];
              return (
                <Button
                  key={action}
                  disabled={busy || (!studyId && action !== "evaluation")}
                  variant="outlined"
                  startIcon={<Icon />}
                  endIcon={<ChevronRight />}
                  sx={{
                    px: 1.5,
                    py: 1.25,
                    bgcolor: "background.paper",
                    borderColor: "divider",
                    justifyContent: "flex-start",
                    textTransform: "none",
                    textAlign: "left",
                    minHeight: 45,
                    "& .MuiButton-endIcon": { ml: "auto" },
                  }}
                  onClick={() => lookup(action)}
                >
                  {t(action)}
                </Button>
              );
            })}
            {busy && <LinearProgress />}
            {error && <Alert severity="warning">{error}</Alert>}
            {studyId && (
              <>
                <Divider />
                <Box
                  component="form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (question.trim()) void lookup("auto");
                  }}
                  sx={{ display: "flex", gap: 0.5 }}
                >
                  <TextField
                    size="small"
                    fullWidth
                    label={t("ask")}
                    inputProps={{ maxLength: 400 }}
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                  />
                  <IconButton
                    type="submit"
                    color="primary"
                    aria-label={t("ask")}
                    disabled={busy || !question.trim()}
                  >
                    <Send />
                  </IconButton>
                </Box>
                <Typography variant="caption" color="text.secondary">
                  {t("route")}
                </Typography>
              </>
            )}
          </>
        ) : (
          <>
            <Button
              startIcon={<ArrowBack />}
              size="small"
              sx={{ alignSelf: "flex-start" }}
              onClick={() => setResult(undefined)}
            >
              {t("back")}
            </Button>
            <Typography variant="subtitle1" fontWeight={700}>
              {t(result.action)}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {t("source")} ·{" "}
              {result.metrics ? (
                <Link
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://github.com/starirene9/MediScan-AI/blob/157e4121a79d5a92341767e651143f890f725c98/docs/eval/phase28/adult/adult.csv"
                >
                  Phase 2.8 · NIH · DenseNet-121
                </Link>
              ) : (
                <>
                  {t("current")} {studyId}
                  {result.priorId && (
                    <>
                      {" "}
                      ·{" "}
                      <Link
                        href={"/studies/" + encodeURIComponent(result.priorId)}
                      >
                        {result.priorId}
                      </Link>{" "}
                      ({result.priorDate?.slice(0, 10)})
                    </>
                  )}
                </>
              )}
            </Typography>
            {result.simulated && (
              <Alert severity="info">{t("simulation")}</Alert>
            )}
            {result.label && (
              <Box>
                <Typography variant="body2">
                  {t("primary")} · <b>{findingText(intl,result.label)}</b>
                </Typography>
                {result.review && (
                  <Typography variant="body2">
                    {t("reviewer")} · {findingText(intl,result.review)}
                  </Typography>
                )}
              </Box>
            )}
            {result.metrics && m ? (
              <>
                <Typography variant="body2">{t("cohort")}</Typography>
                <TextField
                  select
                  size="small"
                  value={finding}
                  onChange={(e) => setFinding(e.target.value)}
                >
                  {Object.keys(result.metrics).map((key) => (
                    <MenuItem value={key} key={key}>
                      {findingText(intl,key)}
                    </MenuItem>
                  ))}
                </TextField>
                {(
                  [
                    [t("sensitivity"), m.tp, m.positives],
                    [t("specificity"), m.tn, m.tn + m.fp],
                  ] as const
                ).map(([name, a, b]) => (
                  <Box
                    key={name}
                    sx={{
                      p: 1.5,
                      bgcolor: "background.paper",
                      borderRadius: 2,
                    }}
                  >
                    <Typography variant="body2">
                      {name} · {a} / {b}
                    </Typography>
                    <Typography fontWeight={700} variant="h6" color="primary">
                      {percent(a, b)}
                    </Typography>
                  </Box>
                ))}
                <Typography variant="body2">{t("limits")}</Typography>
              </>
            ) : (
              <Typography variant="body2" color="text.secondary">
                {result.state === "summary"
                  ? t("flags") + " · " + result.rows?.length
                  : t(result.state)}
              </Typography>
            )}
            {!!result.skipped && (
              <Typography variant="caption">
                {t("skipped")} · {result.skipped}
              </Typography>
            )}
            {result.rows?.map((r, i) => (
              <Box
                key={i}
                sx={{
                  p: 1.25,
                  borderRadius: 2,
                  bgcolor: "background.paper",
                  border: 1,
                  borderColor: "divider",
                }}
              >
                <Typography fontWeight={700} variant="body2">
                  {findingText(intl,r.name)}
                </Typography>
                {r.note && <Typography variant="body2">“{r.note}”</Typography>}
                <Typography variant="body2">
                  {r.value}
                  {r.cutoff && " · " + t("cutoff") + " " + r.cutoff}
                  {r.flag != null &&
                    " · " + t(r.flag ? "flagged" : "unflagged")}
                </Typography>
                {r.delta != null && (
                  <Typography
                    variant="caption"
                    color="primary"
                    fontWeight={700}
                  >
                    {r.delta > 0 ? "+" : ""}
                    {r.delta.toFixed(2)} pp
                  </Typography>
                )}
                {r.difference && (
                  <Chip
                    size="small"
                    color="warning"
                    label={t("difference")}
                    sx={{ mt: 0.5 }}
                  />
                )}
              </Box>
            ))}
          </>
        )}
      </Stack>
    </Box>
  );
}
