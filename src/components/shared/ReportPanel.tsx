import { useEffect, useState } from "react";
import { useIntl } from "react-intl";
import {
  Alert,
  Checkbox,
  FormControlLabel,
  Box,
  Button,
  Chip,
  Divider,
  LinearProgress,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import { HttpError, requestWithTimeout } from "../../services/apiClient";
import type { Prediction } from "../../types/study";

type Sections = { findings: string; impression: string; limitations: string };
type Draft = {
  id: string;
  notes?: string;
  reviewExceptions?: string[];
  original: Sections;
  source: string;
  createdAt: string;
  reason: string | null;
  final?: Sections;
  reviewedAt?: string;
};
const fields = ["findings", "impression", "limitations"] as const;
const copy = {
  en: {
    exampleNote: "Synthetic notes · Independent of the image",
    mismatch: "Check against source notes",
    acknowledge: "I reviewed these differences",
    staleNote: "Notes changed. Regenerate before review.",
    reference: "Model reference · Excluded from draft",
    sourceNote: "Source notes",
    noteSize: "Enter 1–2,000 characters in Radiologist Notes.",
    manual:
      "Original wording retained. Edit the impression and review the source before approval.",

    title: "Clinical documentation",
    generate: "Generate structured report",
    edit: "Edit draft",
    cancel: "Cancel",
    save: "Apply changes",
    accept: "Mark reviewed",
    persist: "Save reviewed report",
    again: "Regenerate",
    compare: "Compare original",
    hide: "Hide original",
    original: "Original draft",
    done: "Reviewed",
    draft: "Draft",
    copy: "Copy",
    copied: "Copied",
    previous: "Review history",
    temporary:
      "Temporary review. To keep a report, generate it in a saved study.",
    kept: "Saved with this study. Do not enter personal information.",
    notice:
      "Rules structure English notes. Verify the draft against the source.",
    template: "Rule-based draft",
    legacy: "Earlier draft",
    error:
      "Could not complete this action. Reload to check the latest version.",
    wait: "Request limit reached. Try again later.",
    confirm: "Replace the current draft and discard its edits?",
    updated: "Edited",
    empty: "No finding scores available for this study.",
    load: "Reload",
    editing: "Review copy",
  },
  ko: {
    exampleNote: "합성 메모 · 영상과 무관",
    mismatch: "메모 일치 여부 확인 필요",
    acknowledge: "차이를 직접 확인했습니다",
    staleNote: "보고서 생성 후 메모가 변경되었습니다.",
    reference: "모델 참고 자료 · 보고서에 미포함",
    sourceNote: "검토 원문",
    noteSize: "메모를 2,000자 이내로 입력하세요.",
    manual: "원문을 유지했습니다. 판독 요약을 직접 작성하고 메모를 검토하세요.",

    title: "판독 문서 작성",
    generate: "구조화 보고서 생성",
    edit: "초안 수정",
    cancel: "취소",
    save: "수정 적용",
    accept: "검토 완료",
    persist: "검토본 저장",
    again: "다시 생성",
    compare: "원본 비교",
    hide: "원본 닫기",
    original: "생성 원본",
    done: "검토 완료",
    draft: "초안",
    copy: "복사",
    copied: "복사됨",
    previous: "검토 이력",
    temporary:
      "이 화면에서만 유지됩니다. 검토본을 보관하려면 저장된 검사에서 생성하세요.",
    kept: "검사에 저장됩니다. 개인 정보는 입력하지 마세요.",
    notice: "영문 메모를 규칙에 따라 정리합니다. 원문과 대조해 주세요.",
    template: "규칙 기반 초안",
    legacy: "이전 초안",
    error: "요청을 완료하지 못했습니다. 새로고침 후 최신 버전을 확인하세요.",
    wait: "요청 한도에 도달했습니다. 잠시 후 다시 시도하세요.",
    confirm: "수정 중인 초안을 버리고 다시 생성할까요?",
    updated: "수정됨",
    empty: "소견 점수가 없습니다.",
    load: "새로고침",
    editing: "검토본",
  },
  es: {
    exampleNote: "Notas sintéticas independientes de la imagen",
    mismatch: "Revisar diferencias",
    acknowledge: "He comprobado las diferencias",
    staleNote: "Las notas han cambiado. Regenera el borrador.",
    reference: "Referencia del modelo · Fuera del informe",
    sourceNote: "Notas de origen",
    noteSize: "Escribe entre 1 y 2000 caracteres.",
    manual: "Se conserva el original. Edita la impresión y revisa las notas.",

    title: "Documentación clínica",
    generate: "Generar informe",
    edit: "Editar",
    cancel: "Cancelar",
    save: "Aplicar cambios",
    accept: "Marcar como revisado",
    persist: "Guardar revisión",
    again: "Regenerar",
    compare: "Comparar original",
    hide: "Ocultar original",
    original: "Original",
    done: "Revisado",
    draft: "Borrador",
    copy: "Copiar",
    copied: "Copiado",
    previous: "Historial de revisión",
    temporary: "Temporal. Abre un estudio guardado para conservar la revisión.",
    kept: "Se guarda con el estudio. No incluyas datos personales.",
    notice: "Se aplican reglas a las notas en inglés. Revisa el borrador.",
    template: "Borrador basado en reglas",
    legacy: "Borrador anterior",
    error: "Error. Recarga para ver la última versión.",
    wait: "Límite alcanzado. Inténtalo más tarde.",
    confirm: "¿Descartar el borrador y generar otro?",
    updated: "Editado",
    empty: "No hay puntuaciones.",
    load: "Recargar",
    editing: "Revisión",
  },
};
function sectionText(s: Sections) {
  return fields.map((k) => k.toUpperCase() + "\n" + s[k]).join("\n\n");
}
export default function ReportPanel({
  prediction,
  studyId,
  notes,
  example,
  historyOnly = false,
  onDirty,
}: {
  prediction: Prediction;
  studyId?: string;
  notes?: string;
  example?: string;
  historyOnly?: boolean;
  onDirty?: (value: boolean) => void;
}) {
  const intl = useIntl();
  const { locale } = intl;
  const t = copy[locale as keyof typeof copy] || copy.en;
  const [records, setRecords] = useState<Draft[]>([]);
  const [version, setVersion] = useState<Sections>();
  const [editing, setEditing] = useState<Sections>();
  const [busy, setBusy] = useState(!!studyId);
  const [error, setError] = useState("");
  const [compare, setCompare] = useState(false);
  const [copied, setCopied] = useState(false);
  const [local, setLocal] = useState(example ?? "");
  const input = (notes ?? local).trim();
  const [issues, setIssues] = useState<string[]>([]);
  const [ack, setAck] = useState(false);
  useEffect(() => {
    onDirty?.(!!editing || !!version);
  }, [editing, version, onDirty]);
  const current = records[0];
  const stale = current?.notes !== undefined && input !== current.notes;
  const valid = input.length > 0 && input.length <= 2000;
  const flags = prediction.findings?.filter((f) => f.positive) ?? [];
  async function applyEdit() {
    if (!editing) return;
    setBusy(true);
    setError("");
    try {
      const warnings = current.notes
        ? await requestWithTimeout<string[]>(
            "/api/reports/check",
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ notes: current.notes, sections: editing }),
            },
            10000,
          )
        : [];
      setIssues(warnings);
      setAck(false);
      setVersion(editing);
      setEditing(undefined);
      setCopied(false);
    } catch {
      setError(t.error);
    } finally {
      setBusy(false);
    }
  }
  const text = current?.final ?? version ?? current?.original;
  const incomplete =
    current?.reason === "manual" &&
    text?.impression.trim() === current.original.impression;
  const path = "/api/reports/study/" + encodeURIComponent(studyId || "");
  useEffect(() => {
    if (!studyId) return;
    let active = true;
    requestWithTimeout<Draft[]>(path, {}, 10000)
      .then((data) => {
        if (active) {
          setRecords(data);
          setIssues(
            data[0]?.reviewExceptions ??
              (data[0]?.reason === "manual" ? ["manual"] : []),
          );
        }
      })
      .catch(() => {
        if (active) setError(t.error);
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [studyId, path, t.error]);
  const changed =
    !!current && sectionText(text) !== sectionText(current.original);
  async function submit(review = false) {
    if (!review && current && !current.final && !window.confirm(t.confirm))
      return;
    setBusy(true);
    setError("");
    setCopied(false);
    try {
      const post = {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      };
      let next: Draft[];
      if (studyId) {
        next = await requestWithTimeout<Draft[]>(
          review
            ? path + "/" + current.id + "/review?acknowledge=" + ack
            : path,
          { ...post, body: JSON.stringify(review ? text : { notes: input }) },
          30000,
        );
      } else if (review) {
        next = [
          { ...current, final: text, reviewedAt: new Date().toISOString() },
        ];
      } else {
        const draft = await requestWithTimeout<Draft>(
          "/api/reports/notes",
          { ...post, body: JSON.stringify({ notes: input }) },
          30000,
        );
        next = [draft];
      }
      setRecords(next);
      if (!review) {
        setIssues(next[0].reason === "manual" ? ["manual"] : []);
        setAck(false);
      }
      setCompare(false);
      setVersion(undefined);
    } catch (e) {
      setError(
        e instanceof HttpError && e.status === 429
          ? t.wait + (e.retryAfter ? " (" + e.retryAfter + "s)" : "")
          : t.error,
      );
    } finally {
      setBusy(false);
    }
  }
  async function copyText() {
    try {
      await navigator.clipboard.writeText(
        "MediScan AI · " +
          (current.final ? "Reviewed" : "Draft") +
          " · " +
          (current.source === "template" ? "Rule-based" : "Earlier draft") +
          " · Demo only\n\n" +
          sectionText(text),
      );
      setCopied(true);
    } catch {
      setError(t.error);
    }
  }
  if (historyOnly)
    return (
      <Paper sx={{ p: 2, overflowWrap: "anywhere" }}>
        <Typography variant="h6">{t.previous}</Typography>
        {error ||
          (busy
            ? intl.formatMessage({ id: "loading" })
            : !records.some((r) => r.final)
              ? intl.formatMessage({ id: "ui_empty" })
              : null)}
        {records
          .filter((r) => r.final)
          .map((r) => (
            <details key={r.id}>
              <summary>
                {new Date(r.reviewedAt!).toLocaleString(locale)}
              </summary>
              <Box sx={{ whiteSpace: "pre-wrap", fontSize: 14 }}>
                {r.notes && <p>{r.notes}</p>}
                {t.original +
                  "\n" +
                  sectionText(r.original) +
                  "\n\n" +
                  t.editing +
                  "\n" +
                  sectionText(r.final!)}
              </Box>
            </details>
          ))}
      </Paper>
    );
  return (
    <Paper
      component="section"
      aria-label={t.title}
      variant="outlined"
      sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3, overflowWrap: "anywhere" }}
    >
      <Stack spacing={1.5}>
        <Stack direction="row" alignItems="center" spacing={1}>
          <DescriptionOutlined color="primary" />
          <Typography variant="h6" sx={{ flex: 1, fontWeight: 700 }}>
            {t.title}
          </Typography>
          {current && (
            <Chip
              size="small"
              color={current.final ? "success" : "warning"}
              label={current.final ? t.done : changed ? t.updated : t.draft}
            />
          )}
        </Stack>
        <Typography variant="body2" color="text.secondary">
          {t.notice} {studyId ? t.kept : t.temporary}
        </Typography>
        {busy && <LinearProgress />}
        {error && (
          <Alert
            severity="error"
            action={
              studyId ? (
                <Button onClick={() => location.reload()}>{t.load}</Button>
              ) : undefined
            }
          >
            {error}
          </Alert>
        )}
        {notes === undefined && (
          <TextField
            label={t.exampleNote}
            multiline
            fullWidth
            minRows={3}
            value={local}
            disabled={busy}
            onChange={(e) => setLocal(e.target.value)}
            inputProps={{ maxLength: 2000 }}
          />
        )}
        {!valid && <Typography variant="caption">{t.noteSize}</Typography>}
        {stale && <Alert severity="warning">{t.staleNote}</Alert>}
        {!current && !busy && (
          <Button
            variant="contained"
            disabled={!valid || (!!studyId && !!error)}
            onClick={() => submit()}
          >
            {t.generate}
          </Button>
        )}
        {flags.length > 0 && (
          <details>
            <summary style={{ cursor: "pointer", fontSize: 13 }}>
              {t.reference} ({flags.length})
            </summary>
            {flags.map((f) => (
              <Typography key={f.name} variant="body2">
                {f.name.replace(/_/g, " ")} · {(f.score * 100).toFixed(2)}%
              </Typography>
            ))}
          </details>
        )}
        {current && (
          <>
            <Typography variant="caption" color="text.secondary">
              {current.source === "template" ? t.template : t.legacy} ·{" "}
              {new Date(current.createdAt).toLocaleString(locale)}
            </Typography>
            {current.notes && (
              <details open={stale || issues.length > 0}>
                <summary style={{ cursor: "pointer" }}>{t.sourceNote}</summary>
                <Typography sx={{ whiteSpace: "pre-wrap" }} variant="body2">
                  {current.notes}
                </Typography>
              </details>
            )}
            {issues.length > 0 && (
              <Alert severity="warning">
                {issues.includes("manual")
                  ? t.manual
                  : t.mismatch +
                    " · " +
                    issues.map((code) => code.replace(":", " — ")).join(", ")}
              </Alert>
            )}
            <Divider />
            {fields.map((k) => (
              <Box key={k}>
                <Typography variant="overline" color="primary" fontWeight={700}>
                  {k}
                </Typography>
                {compare && (
                  <Box
                    sx={{
                      p: 1.5,
                      bgcolor: "action.hover",
                      borderRadius: 1,
                      mb: 1,
                    }}
                  >
                    <Typography variant="caption">{t.original}</Typography>
                    <Typography variant="body2">
                      {current.original[k]}
                    </Typography>
                  </Box>
                )}
                {editing ? (
                  <TextField
                    multiline
                    fullWidth
                    size="small"
                    value={editing[k]}
                    inputProps={{
                      "aria-label": k,
                      maxLength: k === "findings" ? 2400 : 1200,
                    }}
                    onChange={(e) =>
                      setEditing({ ...editing, [k]: e.target.value })
                    }
                  />
                ) : (
                  <Typography
                    variant="body2"
                    sx={{ whiteSpace: "pre-wrap", lineHeight: 1.65 }}
                  >
                    {text[k]}
                  </Typography>
                )}
              </Box>
            ))}
            <Divider />
            {editing ? (
              <Stack direction="row" spacing={1}>
                <Button
                  variant="contained"
                  disabled={busy || fields.some((k) => !editing[k].trim())}
                  onClick={applyEdit}
                >
                  {t.save}
                </Button>
                <Button disabled={busy} onClick={() => setEditing(undefined)}>
                  {t.cancel}
                </Button>
              </Stack>
            ) : (
              <>
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
                  {!current.final && (
                    <Button disabled={busy} onClick={() => setEditing(text)}>
                      {t.edit}
                    </Button>
                  )}
                  {changed && (
                    <Button onClick={() => setCompare(!compare)}>
                      {compare ? t.hide : t.compare}
                    </Button>
                  )}
                  <Button
                    disabled={
                      busy ||
                      (!current.final &&
                        (incomplete || stale || (!!issues.length && !ack)))
                    }
                    onClick={copyText}
                  >
                    {copied ? t.copied : t.copy}
                  </Button>
                  <Button disabled={busy || !valid} onClick={() => submit()}>
                    {t.again}
                  </Button>
                </Box>
                {!current.final && !!issues.length && (
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={ack}
                        onChange={(e) => setAck(e.target.checked)}
                      />
                    }
                    label={t.acknowledge}
                  />
                )}
                {!current.final && (
                  <Button
                    variant="contained"
                    disabled={
                      busy || incomplete || stale || (!!issues.length && !ack)
                    }
                    onClick={() => submit(true)}
                  >
                    {studyId ? t.persist : t.accept}
                  </Button>
                )}
              </>
            )}
            {records.length > 1 && (
              <details>
                <summary>
                  {t.previous} ({records.length - 1})
                </summary>
                {records.slice(1).map((r) => (
                  <details key={r.id}>
                    <summary>
                      {new Date(r.reviewedAt!).toLocaleString(locale)}
                    </summary>
                    <Box sx={{ whiteSpace: "pre-wrap", fontSize: 14 }}>
                      {r.notes && <p>{r.notes}</p>}
                      {t.original +
                        "\n" +
                        sectionText(r.original) +
                        "\n\n" +
                        t.editing +
                        "\n" +
                        sectionText(r.final!)}
                    </Box>
                  </details>
                ))}
              </details>
            )}
          </>
        )}
      </Stack>
    </Paper>
  );
}
