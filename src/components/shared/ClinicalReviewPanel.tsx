import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
  Chip,
} from "@mui/material";
import { eventText } from "../../locales/display";
import { useIntl } from "react-intl";
import type { Study } from "../../types/study";
import { acceptedReview, overrideDraft, overrideOptions } from "./reviewDraft";

interface ClinicalReviewPanelProps {
  study: Study;
  submitting?: boolean;
  /** Allow changing an existing Accept/Override decision. */
  allowChange?: boolean;
  hideTitle?: boolean;
  onEditing?: (dirty: boolean) => void;
  onSubmit: (payload: {
    decision: "accepted" | "overridden";
    reason?: string;
    finalLabel?: string;
    note?: string;
  }) => Promise<void> | void;
}

const findingLabelId = (name: string) =>
  `finding_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;

const ClinicalReviewPanel = ({
  study,
  submitting = false,
  allowChange = false,
  hideTitle = false,
  onSubmit,
  onEditing,
}: ClinicalReviewPanelProps) => {
  const intl = useIntl();
  const [editing, setEditing] = useState(false);
  const [mode, setMode] = useState<"idle" | "override">("idle");
  const [finalLabel, setFinalLabel] = useState(study.prediction.label);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onEditing?.(mode === "override");
  }, [mode, onEditing]);
  const review = study.review;
  const options = overrideOptions(study.prediction.label);
  const canSave = options.some((label) => label === finalLabel);

  useEffect(() => {
    setEditing(false);
    setMode("idle");
    setReason(study.review?.reason ?? "");
    setNote(study.review?.note ?? "");
    setFinalLabel(study.prediction.label);
    setError(null);
  }, [
    study.id,
    study.review?.decision,
    study.review?.finalLabel,
    study.review?.note,
    study.review?.reason,
    study.prediction.label,
  ]);

  const handleAccept = async () => {
    setError(null);
    try {
      await onSubmit(acceptedReview(review));
      setEditing(false);
      setMode("idle");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : intl.formatMessage({ id: "review_failed" }),
      );
    }
  };

  const handleOverride = async () => {
    if (!canSave) {
      setError(intl.formatMessage({ id: "review_override_same_label" }));
      return;
    }
    setError(null);
    try {
      await onSubmit({
        decision: "overridden",
        finalLabel,
        ...(reason ? { reason } : {}),
        note: note.trim(),
      });
      setEditing(false);
      setMode("idle");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : intl.formatMessage({ id: "review_failed" }),
      );
    }
  };

  const showEditor = !review || editing;

  if (!showEditor && review) {
    const isOverride = review.decision === "overridden";
    return (
      <Box>
        {!hideTitle && (
          <Typography
            variant="subtitle1"
            sx={{ mb: 1.5, color: "var(--color-navy)" }}
          >
            {intl.formatMessage({ id: "clinical_review" })}
          </Typography>
        )}
        <Alert
          severity={isOverride ? "warning" : "success"}
          variant="outlined"
          sx={{ mb: 1.5 }}
        >
          <Stack spacing={0.5}>
            <Box
              sx={{
                display: "flex",
                flexWrap: "wrap",
                gap: 1,
                alignItems: "center",
              }}
            >
              <Chip
                size="small"
                color={isOverride ? "warning" : "success"}
                label={intl.formatMessage({
                  id: isOverride
                    ? "review_decision_overridden"
                    : "review_decision_accepted",
                })}
              />
              <Typography variant="body2">
                {intl.formatMessage({ id: "final_label" })}:{" "}
                <strong>
                  {intl.formatMessage({
                    id: findingLabelId(review.finalLabel),
                    defaultMessage: review.finalLabel.replace(/_/g, " "),
                  })}
                </strong>
              </Typography>
            </Box>
            {isOverride && review.reason && (
              <Chip label={eventText(intl, review.reason)} size="small" />
            )}
            {isOverride && (
              <Typography variant="body2" color="text.secondary">
                {intl.formatMessage(
                  { id: "review_override_summary" },
                  {
                    ai: intl.formatMessage({
                      id: findingLabelId(study.prediction.label),
                      defaultMessage: study.prediction.label.replace(/_/g, " "),
                    }),
                    final: intl.formatMessage({
                      id: findingLabelId(review.finalLabel),
                      defaultMessage: review.finalLabel.replace(/_/g, " "),
                    }),
                  },
                )}
              </Typography>
            )}
            {review.note ? (
              <Typography variant="body2" color="text.secondary">
                {review.note}
              </Typography>
            ) : null}
            <Typography variant="caption" color="text.secondary">
              {intl.formatMessage(
                { id: "reviewed_at" },
                {
                  date: intl.formatDate(new Date(review.reviewedAt), {
                    dateStyle: "medium",
                    timeStyle: "short",
                  }),
                },
              )}
            </Typography>
          </Stack>
        </Alert>
        <Typography
          variant="caption"
          color="text.secondary"
          display="block"
          sx={{ mb: allowChange ? 1 : 0 }}
        >
          {intl.formatMessage({ id: "review_ai_preserved" })}
        </Typography>
        {allowChange && (
          <Button
            size="small"
            variant="outlined"
            disabled={submitting}
            onClick={() => {
              setEditing(true);
              setMode("idle");
              setNote(review.note || "");
              setError(null);
            }}
          >
            {intl.formatMessage({ id: "review_change" })}
          </Button>
        )}
      </Box>
    );
  }

  return (
    <Box>
      {!hideTitle && (
        <Typography
          variant="subtitle1"
          sx={{ mb: 1, color: "var(--color-navy)" }}
        >
          {intl.formatMessage({ id: "clinical_review" })}
        </Typography>
      )}
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
        {intl.formatMessage({ id: "clinical_review_hint" })}
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 1.5 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {mode === "idle" ? (
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1}
          flexWrap="wrap"
        >
          <Button
            variant="contained"
            color="success"
            disabled={submitting}
            onClick={handleAccept}
          >
            {intl.formatMessage({ id: "review_accept" })}
          </Button>
          <Button
            variant="outlined"
            color="warning"
            disabled={submitting}
            onClick={() => {
              setMode("override");
              const draft = overrideDraft(study.prediction.label, review);
              setFinalLabel(draft.label);
              setNote(draft.note);
              setError(null);
            }}
          >
            {intl.formatMessage({ id: "review_override" })}
          </Button>
          {review && editing && (
            <Button
              variant="text"
              disabled={submitting}
              onClick={() => {
                setEditing(false);
                setMode("idle");
                setError(null);
              }}
            >
              {intl.formatMessage({ id: "cancel" })}
            </Button>
          )}
        </Stack>
      ) : (
        <Stack spacing={1.5}>
          <FormControl required disabled={submitting} fullWidth size="small">
            <InputLabel id="final-label-select">
              {intl.formatMessage({ id: "final_label" })}
            </InputLabel>
            <Select
              labelId="final-label-select"
              label={intl.formatMessage({ id: "final_label" })}
              value={finalLabel}
              onChange={(e) => setFinalLabel(e.target.value)}
            >
              {options.map((label) => (
                <MenuItem key={label} value={label}>
                  {intl.formatMessage({
                    id: findingLabelId(label),
                    defaultMessage: label.replace(/_/g, " "),
                  })}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          {study.id !== "demo" && (
            <TextField
              select
              size="small"
              disabled={submitting}
              label={intl.formatMessage({ id: "quality_reason" })}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            >
              <MenuItem value="">{eventText(intl, "Unspecified")}</MenuItem>
              {[
                "False positive",
                "Missed finding",
                "Incorrect classification",
                "Poor image quality",
                "Other",
              ].map((r) => (
                <MenuItem key={r} value={r}>
                  {eventText(intl, r)}
                </MenuItem>
              ))}
            </TextField>
          )}
          <TextField
            size="small"
            disabled={submitting}
            multiline
            minRows={2}
            fullWidth
            label={intl.formatMessage({ id: "review_note" })}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={intl.formatMessage({ id: "review_note_placeholder" })}
          />
          <Stack direction="row" spacing={1}>
            <Button
              variant="contained"
              color="warning"
              disabled={submitting || !canSave}
              onClick={handleOverride}
            >
              {intl.formatMessage({ id: "review_save_override" })}
            </Button>
            <Button
              variant="text"
              disabled={submitting}
              onClick={() => {
                setMode("idle");
                setError(null);
              }}
            >
              {intl.formatMessage({ id: "cancel" })}
            </Button>
          </Stack>
        </Stack>
      )}
    </Box>
  );
};

export default ClinicalReviewPanel;
