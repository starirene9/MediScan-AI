import LanguagePicker from "../../components/shared/LanguagePicker";
import ReportPanel from "../../components/shared/ReportPanel";
import SwapHorizRounded from "@mui/icons-material/SwapHorizRounded";
import { HttpError, AnalysisRequestError } from "../../services/apiClient";
import { useEffect, useState } from "react";
import { IntlProvider } from "react-intl";
import {
  Alert,
  Box,
  Button,
  Container,
  Link,
  LinearProgress,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import BrandLogo from "../../components/shared/BrandLogo";
import ColorModeToggle from "../../components/shared/ColorModeToggle";
import PredictionPanel from "../../components/shared/PredictionPanel";
import ClinicalReviewPanel from "../../components/shared/ClinicalReviewPanel";
import ImageViewer from "../../components/shared/ImageViewer";
import { messages } from "../../locales/messages";
import {
  runAnalysis,
  type AnalysisResult,
} from "../../services/analysisService";
import type { ClinicalReview } from "../../types/study";

const examples:Record<string,string>={
  A:"Mild RLL opacity\nNo pleural effusion or PTX\nHeart size normal",
  B:"No PTX\nSmall left pleural effusion\nMild LLL atelectasis",
  C:"No focal consolidation\nNo pleural effusion\nNo PTX",
};
const formats = [
  {
    name: "DICOM",
    id: "A",
    file: "case-a.dcm",
    ext: "dcm",
    type: "application/dicom",
    detail: "JPG → DICOM",
    credit: "Edrada et al. (2020), Fig. 3",
    doi: "s41182-020-00203-0",
  },
  {
    name: "PNG",
    id: "B",
    file: "case-b.png",
    ext: "png",
    type: "image/png",
    detail: "479 × 481",
    credit: "Jin et al. (2020), Fig. 2a",
    doi: "s40779-020-0233-6",
  },
  {
    name: "JPEG",
    id: "C",
    file: "case-c.jpeg",
    ext: "jpeg",
    type: "image/jpeg",
    detail: "898 × 898",
    credit: "Millán-Oñate et al. (2020), Fig. 1",
    doi: "s12941-020-00358-y",
  },
] as const;

export default function Demo({
  locale,
  signedIn,
  setLocale,
}: {
  locale: string;
  signedIn: boolean;
  setLocale: (value: string) => void;
}) {
  const t = messages[locale] || messages.en;
  const [format, select] = useState<(typeof formats)[number]>(formats[0]);
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");
  const [result, setResult] = useState<AnalysisResult>();
  const [review, setReview] = useState<ClinicalReview>();
  const [errorKey, setErrorKey] = useState("analyze_failed");
  const [deadline, setDeadline] = useState(0);
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!deadline) return;
    const timer = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setSeconds(left);
      if (!left) setDeadline(0);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [deadline]);
  const busy = state === "busy";
  async function analyze() {
    setState("busy");
    try {
      const name = format.file;
      const response = await fetch("/samples/" + name, {
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error("Sample unavailable");
      const file = new File([await response.blob()], name, {
        type: format.type,
      });
      setResult(
        await runAnalysis({
          file,
          previewUrl: "",
          patientName: "Demo " + format.id,
        }),
      );
      setState("idle");
      window.scrollTo(0, 0);
    } catch (error) {
      if (error instanceof HttpError && error.status === 429) {
        const wait = error.retryAfter ?? 60;
        setSeconds(wait);
        setDeadline(Date.now() + wait * 1000);
        setErrorKey("demo_ready");
      } else {
        setErrorKey(
          error instanceof AnalysisRequestError && error.code === "timeout"
            ? "analyze_timeout"
            : "analyze_failed",
        );
      }
      setState("error");
    }
  }
  return (
    <IntlProvider locale={locale} messages={t}>
      <Container maxWidth="lg" sx={{ pb: 6 }}>
        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
          sx={{ flexWrap:"wrap", rowGap:1, py: 2, borderBottom: 1, borderColor: "divider" }}
        >
          <BrandLogo size={38} href={false} showName={false} />
          <Typography fontWeight={700} sx={{ flex: 1 }}>
            MediScan AI
          </Typography>
          <LanguagePicker locale={locale} setLocale={setLocale} />
          <ColorModeToggle locale={locale} />
          <Button href={signedIn ? "/upload" : "/login"}>{t.demo_exit}</Button>
        </Stack>
        <Box
          component="main"
          sx={{
            maxWidth: result ? 1120 : 900,
            mx: "auto",
            mt: { xs: 3, md: 6 },
          }}
        >
          <Typography variant="overline" color="primary" fontWeight={700}>
            0{review ? 3 : result ? 2 : 1} / 03 ·{" "}
            {review ? t.demo_done : result ? t.step_review : t.demo_choose}
          </Typography>
          <Typography component="h1" variant="h4" fontWeight={700}>
            {t.demo_title}
          </Typography>
          <Typography
            color="text.secondary"
            sx={{ mt: 1, mb: 3, maxWidth: 700 }}
          >
            {t.demo_note}
          </Typography>
          <Typography
            variant="caption"
            component="p"
            color="text.secondary"
            sx={{ mb: 2 }}
          >
            {t.demo_case} {format.id} ·{" "}
            <Link
              href={"https://doi.org/10.1186/" + format.doi}
              target="_blank"
              rel="noopener noreferrer"
            >
              {format.credit}
            </Link>{" "}
            ·{" "}
            <Link
              href="https://creativecommons.org/licenses/by/4.0/"
              target="_blank"
              rel="noopener noreferrer"
            >
              CC BY 4.0
            </Link>{" "}
            · {format.id === "A" ? t.demo_converted : t.demo_gray}
            {format.id === "B" && " · " + t.demo_arrow}
          </Typography>
          {result ? (
            <Stack spacing={2}>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                alignItems={{ xs: "stretch", sm: "center" }}
                spacing={1.5}
                justifyContent="space-between"
              >
                <Typography fontWeight={700}>
                  {t.demo_case} {format.id} · {format.name}
                </Typography>
                <Button
                  variant="contained"
                  startIcon={<SwapHorizRounded />}
                  sx={{ minHeight: 44, px: 2.5, fontWeight: 700 }}
                  onClick={() => {
                    setReview(undefined);
                    setResult(undefined);
                    window.scrollTo(0, 0);
                  }}
                >
                  {t.demo_again}
                </Button>
              </Stack>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "minmax(0,1fr)",
                    md: "minmax(0,1.35fr) minmax(0,1fr)",
                  },
                  gap: 2,
                }}
              >
                <Paper sx={{ p: 2, alignSelf: "start" }}>
                  <ImageViewer
                    imageUrl={result.imageUrl}
                    gradCamUrl={result.gradCamUrl}
                    gradCamMeta={result.gradCamMeta}
                  />
                </Paper>
                <Stack spacing={2}>
                  <Paper sx={{ p: 2 }}>
                    <PredictionPanel prediction={result.prediction} />
                  </Paper>
                  <ReportPanel prediction={result.prediction} example={examples[format.id]} />
                  <Paper sx={{ p: 2 }}>
                    {review && (
                      <Alert severity="success" sx={{ mb: 2 }}>
                        {t.demo_done}
                      </Alert>
                    )}
                    <ClinicalReviewPanel
                      allowChange
                      study={{
                        id: "demo",
                        patientId: "demo",
                        patientName: "Demo " + format.id,
                        age: 0,
                        gender: "",
                        modality: "DX",
                        uploadedAt: "",
                        status: review ? "Reviewed" : "Pending",
                        notes: "",
                        ...result,
                        review,
                      }}
                      onSubmit={({ decision, finalLabel, note }) =>
                        setReview({
                          decision,
                          finalLabel:
                            decision === "accepted"
                              ? result.prediction.label
                              : finalLabel || result.prediction.label,
                          note: note || "",
                          reviewedAt: new Date().toISOString(),
                        })
                      }
                    />
                  </Paper>
                </Stack>
              </Box>
            </Stack>
          ) : (
            <Paper
              variant="outlined"
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", sm: "1fr 1.25fr" },
                overflow: "hidden",
                borderRadius: 3,
              }}
            >
              <Box
                component="img"
                key={format.id}
                alt={t.demo_case + " " + format.id + " · " + format.name}
                src={`/samples/${format.ext}-preview.png`}
                sx={{
                  width: "100%",
                  height: { xs: 200, sm: 420 },
                  objectFit: "contain",
                  bgcolor: "#091827",
                }}
              />
              <Stack
                spacing={2}
                justifyContent="center"
                sx={{ p: { xs: 2, sm: 4 } }}
              >
                <Typography variant="h6">{t.demo_choose}</Typography>
                {formats.map((f) => (
                  <Button
                    key={f.ext}
                    disabled={busy}
                    aria-pressed={format === f}
                    variant="outlined"
                    onClick={() => {
                      select(f);
                      if (!seconds) setState("idle");
                    }}
                    sx={{
                      justifyContent: "space-between",
                      p: 1.5,
                      bgcolor: format === f ? "action.selected" : undefined,
                      borderColor: format === f ? "primary.main" : "divider",
                    }}
                  >
                    <span>
                      {t.demo_case} {f.id} · {f.name}
                    </span>
                    <Typography variant="caption">{f.detail}</Typography>
                  </Button>
                ))}
                {busy && <LinearProgress />}
                {state === "error" && (
                  <Alert
                    severity={errorKey === "demo_ready" ? "info" : "error"}
                  >
                    {seconds
                      ? t.demo_wait.replace("{seconds}", String(seconds))
                      : t[errorKey]}
                  </Alert>
                )}
                <Button
                  disabled={busy || seconds > 0}
                  variant="contained"
                  size="large"
                  onClick={analyze}
                >
                  {busy
                    ? t.analyze_phase_inference
                    : state === "error"
                      ? t.retry
                      : t.demo_run}
                </Button>
              </Stack>
            </Paper>
          )}
        </Box>
      </Container>
    </IntlProvider>
  );
}
