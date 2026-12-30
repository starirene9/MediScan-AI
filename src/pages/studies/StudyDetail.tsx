import ReportPanel from "../../components/shared/ReportPanel";
import LoadError from "../../components/shared/LoadError";
import { useEffect, useState, useRef } from "react";
import {
  Box,
  Tabs,
  Tab,
  Checkbox,
  FormControlLabel,
  Button,
  IconButton,
  LinearProgress,
  Paper,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import MicIcon from "@mui/icons-material/Mic";
import StopIcon from "@mui/icons-material/Stop";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams, useBlocker } from "react-router-dom";
import { useIntl } from "react-intl";
import { AppDispatch, RootState } from "../../store/store";
import {
  fetchStudiesData,
  saveStudyNotes,
  selectStudy,
  submitClinicalReview,
} from "../../features/studies/studies-slice";
import ImageViewer from "../../components/shared/ImageViewer";
import PredictionPanel from "../../components/shared/PredictionPanel";
import ClinicalReviewPanel from "../../components/shared/ClinicalReviewPanel";
import StudyMetadataBar from "../../components/shared/StudyMetadataBar";
import useSpeechToText from "../../hooks/useSpeechToText";

const StudyDetail = () => <StudyWorkspace key={useParams().id} />;
const StudyWorkspace = () => {
  const [tab, setTab] = useState(0);
  const [advance, setAdvance] = useState(false);
  const [reportDirty, setReportDirty] = useState(false);
  const [reviewDirty, setReviewDirty] = useState(false);
  const leaving = useRef(false);
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const intl = useIntl();
  const dispatch = useDispatch<AppDispatch>();
  const { studies, loading, mutating, error } = useSelector(
    (state: RootState) => state.studies,
  );
  const study = id ? studies[id] : null;
  const [notes, setNotes] = useState("");
  const [notesError, setNotesError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const { startListening, stopListening } = useSpeechToText((text) =>
    setNotes((prev) => prev + text),
  );

  useEffect(() => {
    dispatch(fetchStudiesData());
  }, [dispatch]);

  useEffect(() => {
    if (id) dispatch(selectStudy(id));
  }, [id, dispatch]);

  const savedNotes = study?.notes;
  useEffect(() => {
    setNotes(savedNotes ?? "");
  }, [savedNotes]);
  const dirty = reportDirty || reviewDirty || notes !== (savedNotes ?? "");
  const msg = (id: string) => intl.formatMessage({ id });
  const blocker = useBlocker(() => dirty && !leaving.current);
  useEffect(() => {
    if (blocker.state === "blocked") {
      if (window.confirm(intl.formatMessage({ id: "ui_discard" })))
        blocker.proceed();
      else blocker.reset();
    }
  }, [blocker, intl]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const list = Object.values(studies).sort(
    (a, b) => Date.parse(b.uploadedAt) - Date.parse(a.uploadedAt),
  );
  const pos = list.findIndex((s) => s.id === id);
  const nextPending = [...list.slice(pos + 1), ...list.slice(0, pos)].find(
    (s) => !s.review,
  );
  const go = (key: string) => navigate("/studies/" + encodeURIComponent(key));
  useEffect(() => {
    document.querySelector("main")?.scrollTo?.(0, 0);
  }, [id]);

  const handleSaveNotes = async () => {
    if (!study) return;
    setNotesError(null);
    try {
      await dispatch(saveStudyNotes({ id: study.id, notes })).unwrap();
      dispatch(selectStudy(study.id));
      if (!reportDirty && !reviewDirty) {
        leaving.current = true;
        navigate("/studies");
      }
    } catch (err) {
      setNotesError(
        err instanceof Error
          ? err.message
          : intl.formatMessage({ id: "save_notes_failed" }),
      );
    }
  };

  const handleReview = async (payload: {
    decision: "accepted" | "overridden";
    reason?: string;
    finalLabel?: string;
    note?: string;
  }) => {
    if (!study) return;
    await dispatch(
      submitClinicalReview({
        id: study.id,
        decision: payload.decision,
        reason: payload.reason,
        finalLabel: payload.finalLabel,
        note: payload.note,
      }),
    ).unwrap();
    dispatch(selectStudy(study.id));
    if (!reportDirty && notes === savedNotes) {
      leaving.current = true;
      if (advance && nextPending) go(nextPending.id);
      else navigate("/studies");
    }
  };

  const toggleMic = () => {
    if (listening) {
      stopListening();
      setListening(false);
    } else {
      const started = startListening();
      if (started) setListening(true);
    }
  };

  if (!study && error)
    return (
      <LoadError error={error} retry={() => dispatch(fetchStudiesData())} />
    );
  if (loading && !study) {
    return <LinearProgress />;
  }

  if (!study && !loading) {
    return (
      <Box sx={{ textAlign: "center", mt: 4 }}>
        <Typography color="error" gutterBottom>
          {intl.formatMessage({ id: "study_not_found" })}
        </Typography>
        <Button onClick={() => navigate("/studies")}>
          {intl.formatMessage({ id: "back_to_worklist" })}
        </Button>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 2,
        minHeight: "100%",
      }}
    >
      <Box
        sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}
      >
        <IconButton
          aria-label={msg("back_to_worklist")}
          onClick={() => navigate("/studies")}
        >
          <ArrowBackIcon />
        </IconButton>
        <Typography variant="h6" sx={{ color: "var(--color-navy)" }}>
          {intl.formatMessage({ id: "study_detail" })} — {id}
        </Typography>
        {study?.patientId && (
          <Button
            sx={{ ml: "auto" }}
            variant="outlined"
            onClick={() =>
              navigate("/upload", { state: { followUpId: study.id } })
            }
          >
            {intl.formatMessage({ id: "assistant_followup" })}
          </Button>
        )}
      </Box>

      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
        <Button
          disabled={!list[pos - 1] || mutating}
          onClick={() => go(list[pos - 1].id)}
        >
          ‹ {msg("ui_prev")}
        </Button>
        <Button
          disabled={!list[pos + 1] || mutating}
          onClick={() => go(list[pos + 1].id)}
        >
          {msg("ui_next")} ›
        </Button>
        <Button
          variant="contained"
          sx={{ ml: "auto" }}
          onClick={() =>
            window.dispatchEvent(new Event("open-study-assistant"))
          }
        >
          {msg("medical_chatbot")}
        </Button>
      </Box>
      {study && <StudyMetadataBar study={study} />}

      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-start",
          gap: 2,
          flex: 1,
        }}
      >
        <Paper
          sx={{
            flex: "1 1 360px",
            "@media(min-width:1024px)": { position: "sticky" },
            top: 0,
            maxHeight: { md: "calc(100dvh - 155px)" },
            overflowY: "auto",
            p: 2,
            minWidth: 0,
          }}
        >
          <Typography
            variant="subtitle1"
            sx={{ mb: 1, color: "var(--color-navy)" }}
          >
            {intl.formatMessage({ id: "xray_image" })}
          </Typography>
          <ImageViewer
            studyId={study?.id}
            imageUrl={study?.imageUrl ?? null}
            gradCamUrl={study?.gradCamUrl}
            gradCamMeta={
              study?.gradCamUrl && study.prediction
                ? {
                    finding: study.prediction.label,
                    confidence: study.prediction.confidence,
                  }
                : null
            }
          />
        </Paper>

        <Box
          sx={{
            flex: "1 1 360px",
            display: "flex",
            flexDirection: "column",
            gap: 2,
            minWidth: 0,
          }}
        >
          <Tabs
            value={tab}
            variant="fullWidth"
            aria-label={msg("study_detail")}
            onChange={(_, v) => {
              if (listening) toggleMic();
              setTab(v);
            }}
          >
            {["findings", "review", "report", "history"].map((k) => (
              <Tab
                key={k}
                sx={{
                  minWidth: 0,
                  px: 0.5,
                  fontSize: { xs: 12, sm: 14 },
                  textTransform: "none",
                  overflowWrap: "anywhere",
                }}
                label={msg("ui_" + k)}
              />
            ))}
          </Tabs>
          <Paper hidden={tab !== 0} sx={{ p: 2 }}>
            <Typography
              variant="subtitle1"
              sx={{ mb: 2, color: "var(--color-navy)" }}
            >
              {intl.formatMessage({ id: "ai_prediction" })}
            </Typography>
            <PredictionPanel
              key={id}
              prediction={study?.prediction ?? null}
              loading={loading && !study}
            />
          </Paper>

          {study && (
            <Paper hidden={tab !== 1} sx={{ p: 2 }}>
              {nextPending && (
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={advance}
                      onChange={(_, v) => setAdvance(v)}
                    />
                  }
                  label={msg("ui_advance")}
                />
              )}
              <ClinicalReviewPanel
                study={study}
                submitting={mutating}
                allowChange
                onEditing={setReviewDirty}
                onSubmit={handleReview}
              />
            </Paper>
          )}

          <Paper
            hidden={tab !== 2}
            sx={{ p: 2, flex: 1, position: "relative" }}
          >
            <Typography
              variant="subtitle1"
              sx={{ mb: 1, color: "var(--color-navy)" }}
            >
              {intl.formatMessage({ id: "radiologist_notes" })}
            </Typography>
            <TextField
              multiline
              rows={6}
              fullWidth
              inputProps={{
                "aria-label": intl.formatMessage({ id: "radiologist_notes" }),
              }}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={intl.formatMessage({ id: "notes_placeholder" })}
            />
            {notesError && (
              <Typography variant="body2" color="error" sx={{ mt: 1 }}>
                {notesError}
              </Typography>
            )}
            <Box
              sx={{ display: "flex", justifyContent: "space-between", mt: 1 }}
            >
              <Tooltip title={listening ? "Stop" : "Voice input"}>
                <IconButton onClick={toggleMic}>
                  {listening ? (
                    <StopIcon color="error" />
                  ) : (
                    <MicIcon color="primary" />
                  )}
                </IconButton>
              </Tooltip>
              <Button
                variant="outlined"
                size="small"
                disabled={mutating}
                onClick={handleSaveNotes}
              >
                {intl.formatMessage({ id: "save_notes" })}
              </Button>
            </Box>
          </Paper>
          {study && (
            <div hidden={tab < 2}>
              <ReportPanel
                historyOnly={tab === 3}
                onDirty={setReportDirty}
                notes={notes}
                key={study.id}
                studyId={study.id}
                prediction={study.prediction}
              />
            </div>
          )}
        </Box>
      </Box>
    </Box>
  );
};

export default StudyDetail;
