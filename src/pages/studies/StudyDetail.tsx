import ReportPanel from "../../components/shared/ReportPanel";
import LoadError from "../../components/shared/LoadError";
import { useEffect, useState } from "react";
import {
  Box,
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
import { useNavigate, useParams } from "react-router-dom";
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

const StudyDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const intl = useIntl();
  const dispatch = useDispatch<AppDispatch>();
  const { studies, loading, mutating, error } = useSelector((state: RootState) => state.studies);
  const study = id ? studies[id] : null;
  const [notes, setNotes] = useState("");
  const [notesError, setNotesError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const { startListening, stopListening } = useSpeechToText((text) =>
    setNotes((prev) => prev + text)
  );

  useEffect(() => {
    dispatch(fetchStudiesData());
  }, [dispatch]);

  useEffect(() => {
    if (id) dispatch(selectStudy(id));
  }, [id, dispatch]);

  useEffect(() => {
    if (study) setNotes(study.notes);
  }, [study]);

  const handleSaveNotes = async () => {
    if (!study) return;
    setNotesError(null);
    try {
      await dispatch(saveStudyNotes({ id: study.id, notes })).unwrap();
      dispatch(selectStudy(study.id));
      navigate("/studies");
    } catch (err) {
      setNotesError(
        err instanceof Error
          ? err.message
          : intl.formatMessage({ id: "save_notes_failed" })
      );
    }
  };

  const handleReview = async (payload: {
    decision: "accepted" | "overridden";
    finalLabel?: string;
    note?: string;
  }) => {
    if (!study) return;
    await dispatch(
      submitClinicalReview({
        id: study.id,
        decision: payload.decision,
        finalLabel: payload.finalLabel,
        note: payload.note,
      })
    ).unwrap();
    dispatch(selectStudy(study.id));
    navigate("/studies");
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

  if (!study && error) return <LoadError error={error} retry={() => dispatch(fetchStudiesData())} />;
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
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2, minHeight: "100%" }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
        <IconButton onClick={() => navigate("/studies")}>
          <ArrowBackIcon />
        </IconButton>
        <Typography variant="h6" sx={{ color: "var(--color-navy)" }}>
          {intl.formatMessage({ id: "study_detail" })} — {id}
        </Typography>
        {study?.patientId && (
          <Button sx={{ ml: "auto" }} variant="outlined" onClick={() => navigate("/upload", { state: { followUpId: study.id } })}>
            {intl.formatMessage({ id: "assistant_followup" })}
          </Button>
        )}
      </Box>

      {study && <StudyMetadataBar study={study} />}

      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, flex: 1 }}>
        <Paper sx={{ flex: "1 1 360px", p: 2, minWidth: 0 }}>
          <Typography variant="subtitle1" sx={{ mb: 1, color: "var(--color-navy)" }}>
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

        <Box sx={{ flex: "1 1 360px", display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="subtitle1" sx={{ mb: 2, color: "var(--color-navy)" }}>
              {intl.formatMessage({ id: "ai_prediction" })}
            </Typography>
            <PredictionPanel key={id}
              prediction={study?.prediction ?? null}
              loading={loading && !study}
            />
          </Paper>

          {study && (
            <Paper sx={{ p: 2 }}>
              <ClinicalReviewPanel
                study={study}
                submitting={mutating}
                allowChange
                onSubmit={handleReview}
              />
            </Paper>
          )}

          <Paper sx={{ p: 2, flex: 1, position: "relative" }}>
            <Typography variant="subtitle1" sx={{ mb: 1, color: "var(--color-navy)" }}>
              {intl.formatMessage({ id: "radiologist_notes" })}
            </Typography>
            <TextField
              multiline
              rows={6}
              fullWidth
              inputProps={{"aria-label":intl.formatMessage({id:"radiologist_notes"})}}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={intl.formatMessage({ id: "notes_placeholder" })}
            />
            {notesError && (
              <Typography variant="body2" color="error" sx={{ mt: 1 }}>
                {notesError}
              </Typography>
            )}
            <Box sx={{ display: "flex", justifyContent: "space-between", mt: 1 }}>
              <Tooltip title={listening ? "Stop" : "Voice input"}>
                <IconButton onClick={toggleMic}>
                  {listening ? (
                    <StopIcon color="error" />
                  ) : (
                    <MicIcon color="primary" />
                  )}
                </IconButton>
              </Tooltip>
              <Button variant="outlined" size="small" onClick={handleSaveNotes}>
                {intl.formatMessage({ id: "save_notes" })}
              </Button>
            </Box>
          </Paper>
          {study && <ReportPanel notes={notes} key={study.id} studyId={study.id} prediction={study.prediction} />}
        </Box>
      </Box>
    </Box>
  );
};

export default StudyDetail;
