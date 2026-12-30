import { useState } from "react";
import InfoOutlined from "@mui/icons-material/InfoOutlined";
import {
  Tooltip,
  IconButton,
  Button,
  Skeleton,
  Alert,
  Box,
  LinearProgress,
  Stack,
  Typography,
  Chip,
} from "@mui/material";
import { useIntl } from "react-intl";
import { PathologyFinding, Prediction } from "../../types/study";

interface PredictionPanelProps {
  prediction: Prediction | null;
  loading?: boolean;
  loadingMessageId?: string;
  loadingHintId?: string;
  elapsedSeconds?: number;
}

const findingLabelId = (name: string) =>
  `finding_${name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;

// Display aid only. The original server decision is authoritative.
function thresholdGap(item: PathologyFinding) {
  if (item.threshold == null) return null;
  const gap = Math.round((item.score - item.threshold) * 10000) / 100;
  return Math.abs(gap) <= 5 ? gap : null;
}
const FindingRow = ({ finding }: { finding: PathologyFinding }) => {
  const intl = useIntl();
  const percent = finding.score * 100;
  const gap = thresholdGap(finding);
  const name = intl.formatMessage({
    id: findingLabelId(finding.name),
    defaultMessage: finding.name.replace(/_/g, " "),
  });

  return (
    <Box sx={{ mb: 1.25 }}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          mb: 0.5,
          gap: 1,
        }}
      >
        <Typography
          variant="body2"
          fontWeight={finding.positive ? 700 : 400}
          color={finding.positive ? "text.primary" : "text.secondary"}
        >
          {name}
          {finding.positive ? (
            <Chip
              component="span"
              label={intl.formatMessage({
                id: "finding_positive",
                defaultMessage: "positive",
              })}
              size="small"
              color="error"
              sx={{ ml: 1, height: 20, fontSize: 11 }}
            />
          ) : null}
        </Typography>
        <Typography
          variant="body2"
          color={finding.positive ? "error.main" : "text.secondary"}
          fontWeight={600}
          sx={{ flexShrink: 0 }}
        >
          {intl.formatNumber(finding.score, {
            style: "percent",
            maximumFractionDigits: 2,
          })}
        </Typography>
      </Box>
      {finding.threshold != null && (
        <Typography component="div" variant="caption" color="text.secondary">
          {intl.formatMessage(
            { id: "score_cutoff" },
            {
              cutoff: intl.formatNumber(finding.threshold, {
                style: "percent",
                maximumFractionDigits: 2,
              }),
            },
          )}
          {gap != null && (
            <Box
              component="span"
              sx={{ ml: 1, fontWeight: 700, color: "warning.main" }}
            >
              {intl.formatMessage(
                { id: "near_cutoff" },
                {
                  gap: intl.formatNumber(gap, {
                    signDisplay: "exceptZero",
                    maximumFractionDigits: 2,
                  }),
                },
              )}
            </Box>
          )}
        </Typography>
      )}
      <LinearProgress
        aria-label={name}
        variant="determinate"
        value={percent}
        color={finding.positive ? "warning" : "primary"}
        sx={{ height: 6, borderRadius: 4, opacity: finding.positive ? 1 : 0.4 }}
      />
    </Box>
  );
};

const PredictionPanel = ({
  prediction,
  loading,
  loadingMessageId = "analyzing",
  loadingHintId,
  elapsedSeconds = 0,
}: PredictionPanelProps) => {
  const intl = useIntl();

  const [expanded, setExpanded] = useState(false);
  if (loading) {
    return (
      <Stack role="status" spacing={1.5}>
        <LinearProgress aria-label={intl.formatMessage({ id: "analyzing" })} />
        <Skeleton variant="rounded" height={78} />
        <Skeleton />
        <Skeleton width="80%" />
        <Typography variant="body2" fontWeight={600} color="text.primary">
          {intl.formatMessage({ id: loadingMessageId })}
        </Typography>
        {loadingHintId ? (
          <Typography variant="body2" color="text.secondary">
            {intl.formatMessage({ id: loadingHintId })}
          </Typography>
        ) : null}
        <Typography variant="caption" color="text.secondary">
          {intl.formatMessage({ id: "analyze_keep_page_open" })}
        </Typography>
        {elapsedSeconds > 0 ? (
          <Typography variant="caption" color="text.secondary">
            {intl.formatMessage(
              { id: "analyze_elapsed" },
              { seconds: elapsedSeconds },
            )}
          </Typography>
        ) : null}
      </Stack>
    );
  }

  if (!prediction) {
    return (
      <Typography color="textSecondary">
        {intl.formatMessage({ id: "no_prediction" })}
      </Typography>
    );
  }

  const findings = [...(prediction.findings ?? [])].sort(
    (a, b) => b.score - a.score,
  );
  const preview = findings.filter(
    (item, i) => i < 3 || item.positive || item.name === prediction.label,
  );
  const positiveCount = findings.filter((f) => f.positive).length;

  return (
    <Box>
      <Alert
        severity="warning"
        variant="outlined"
        sx={{ mb: 2, py: 0.5, alignItems: "center" }}
      >
        <Typography variant="body2" fontWeight={600}>
          {intl.formatMessage({ id: "clinical_disclaimer" })}
        </Typography>
      </Alert>

      <Box
        sx={{
          p: 2,
          bgcolor: "action.hover",
          borderRadius: 1.5,
          mb: 2,
          borderLeft: "4px solid #0d9488",
        }}
      >
        <Box display="flex" alignItems="center" gap={1} flexWrap="wrap">
          <Typography variant="overline">
            {intl.formatMessage({ id: "primary_finding" })}
          </Typography>
          <Tooltip
            title={intl.formatMessage({ id: "score_info" })}
            enterTouchDelay={0}
          >
            <IconButton
              size="small"
              aria-label={intl.formatMessage({ id: "score_info" })}
            >
              <InfoOutlined fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
        <Box
          display="flex"
          justifyContent="space-between"
          gap={1}
          flexWrap="wrap"
        >
          <Typography variant="h6" sx={{ overflowWrap: "anywhere" }}>
            {prediction.label.replace(/_/g, " ")}
          </Typography>
          <Typography variant="h6">
            {intl.formatNumber(prediction.confidence, {
              style: "percent",
              maximumFractionDigits: 2,
            })}
          </Typography>
        </Box>
        <LinearProgress
          aria-label={intl.formatMessage({ id: "primary_finding" })}
          variant="determinate"
          value={prediction.confidence * 100}
          sx={{ my: 1, height: 7, borderRadius: 2 }}
        />
        <Typography variant="caption" color="text.secondary">
          {intl.formatMessage({ id: "score_info" })}
          {findings.length === 14 && " · DenseNet-121 · NIH-14"}
        </Typography>
      </Box>
      <Typography variant="body2" color="textSecondary" sx={{ mb: 1.5 }}>
        {intl.formatMessage(
          { id: "nih14_scores_title" },
          { positive: positiveCount, total: findings.length || 14 },
        )}
      </Typography>

      {findings.some((f) => thresholdGap(f) != null) && (
        <Typography
          component="p"
          variant="caption"
          color="text.secondary"
          sx={{ mb: 1 }}
        >
          {intl.formatMessage({ id: "cutoff_help" })}
        </Typography>
      )}
      {findings.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          {intl.formatMessage({ id: "no_nih_scores" })}
        </Typography>
      ) : (
        <Stack spacing={0}>
          {(expanded ? findings : preview).map((finding) => (
            <FindingRow key={finding.name} finding={finding} />
          ))}
          {preview.length < findings.length && (
            <Button
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {intl.formatMessage(
                { id: expanded ? "fewer_scores" : "more_scores" },
                { count: findings.length },
              )}
            </Button>
          )}
        </Stack>
      )}
    </Box>
  );
};

export default PredictionPanel;
