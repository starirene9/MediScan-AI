import { Link } from "react-router-dom";
import {
  FolderOutlined,
  HourglassEmpty,
  Insights,
  FactCheckOutlined,
  Timeline,
} from "@mui/icons-material";
import { fetchStudiesData } from "../../features/studies/studies-slice";
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  Box,
  Skeleton,
  Button,
  Paper,
  ListItemButton,
  Chip,
  Typography,
} from "@mui/material";
import { useIntl } from "react-intl";
import { AppDispatch, RootState } from "../../store/store";
import { fetchDashboardStats } from "../../features/dashboard/dashboard-stats-slice";
import { fetchStudyTrends } from "../../features/dashboard/study-trends-slice";
import StatCard from "../../components/shared/StatCard";
import StudyTrendChart from "./StudyTrendChart";
import FindingDistribution from "./FindingDistribution";

const Dashboard = () => {
  const intl = useIntl();
  const dispatch = useDispatch<AppDispatch>();
  const { stats, loading, error } = useSelector(
    (state: RootState) => state.dashboardStats,
  );

  const records = useSelector((state: RootState) => state.studies);
  const recent = Object.values(records.studies)
    .sort((a, b) => Date.parse(b.uploadedAt) - Date.parse(a.uploadedAt))
    .slice(0, 3);
  const msg = (id: string) => intl.formatMessage({ id });
  useEffect(() => {
    dispatch(fetchStudiesData());
    dispatch(fetchDashboardStats());
    dispatch(fetchStudyTrends());
  }, [dispatch]);

  return (
    <Box
      sx={{
        minHeight: "100%",
        display: "flex",
        flexDirection: "column",
        gap: 1.5,
      }}
    >
      <Typography variant="h6" sx={{ color: "var(--color-navy)" }}>
        {intl.formatMessage({ id: "dashboard_title" })}
      </Typography>

      {error && (
        <Typography color="error" variant="body2" sx={{ flexShrink: 0 }}>
          {error}
        </Typography>
      )}

      <Box
        sx={{
          display: "grid",
          "& > :last-child": { gridColumn: { xs: "1 / -1", sm: "auto" } },
          gridTemplateColumns: {
            xs: "repeat(2, minmax(0, 1fr))",
            sm: "repeat(5, minmax(0, 1fr))",
          },
          gap: 1.5,
          flexShrink: 0,
        }}
      >
        {loading
          ? Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} variant="rounded" height={92} />
            ))
          : !error && (
              <>
                <StatCard
                  icon={<FolderOutlined fontSize="small" />}
                  labelId="stat_total_studies"
                  value={stats.totalStudies}
                  compact
                />
                <StatCard
                  icon={<HourglassEmpty fontSize="small" />}
                  labelId="stat_pending_review"
                  value={stats.pendingReview}
                  color="#D97706"
                  compact
                />
                <StatCard
                  icon={<Insights fontSize="small" />}
                  labelId="stat_abnormal"
                  value={stats.abnormalCount}
                  color="#e45367"
                  compact
                />
                <StatCard
                  icon={<FactCheckOutlined fontSize="small" />}
                  labelId="stat_override_rate"
                  value={`${Math.round((stats.overrideRate ?? 0) * 100)}%`}
                  color="var(--color-azure)"
                  compact
                />
                <StatCard
                  icon={<Timeline fontSize="small" />}
                  labelId="stat_avg_confidence"
                  value={`${Math.round(stats.avgConfidence * 100)}%`}
                  compact
                />
              </>
            )}
      </Box>

      <Box
        sx={{
          display: "flex",
          flexDirection: { xs: "column", md: "row" },
          gap: 1.5,
          flex: "1 0 auto",
          minHeight: 340,
        }}
      >
        <Box
          sx={{
            flex: { xs: "1 0 310px", md: "1 1 58%" },
            minWidth: 0,
            minHeight: 310,
          }}
        >
          <StudyTrendChart />
        </Box>
        <Box
          sx={{
            flex: { xs: "1 0 340px", md: "1 1 38%" },
            minWidth: 0,
            minHeight: 310,
          }}
        >
          <FindingDistribution />
        </Box>
      </Box>
      <Paper sx={{ p: 1.5 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center">
          <Typography variant="subtitle1" fontWeight={700}>
            {msg("recent")}
          </Typography>
          <Button component={Link} to="/studies">
            {msg("all_studies")}
          </Button>
        </Box>
        {records.loading ? (
          <Skeleton height={64} />
        ) : records.error ? (
          <Typography role="alert">{records.error}</Typography>
        ) : recent.length === 0 ? (
          <Typography>{msg("no_studies_found")}</Typography>
        ) : (
          recent.map((study) => (
            <ListItemButton
              key={study.id}
              component={Link}
              to={"/studies/" + encodeURIComponent(study.id)}
              sx={{
                display: "grid",
                gridTemplateColumns: {
                  xs: "1fr auto",
                  sm: "minmax(0,1fr) 1fr auto",
                },
                gap: 1,
                borderTop: 1,
                borderColor: "divider",
                px: 1,
                py: 1.25,
              }}
            >
              <Box minWidth={0}>
                <Typography fontWeight={600} noWrap>
                  {study.patientName}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {study.id} ·{" "}
                  {intl.formatDate(study.uploadedAt, {
                    month: "short",
                    day: "numeric",
                  })}
                </Typography>
              </Box>
              <Typography
                variant="body2"
                sx={{
                  gridRow: { xs: 2, sm: 1 },
                  gridColumn: { xs: "1 / -1", sm: 2 },
                }}
              >
                AI · {study.prediction.label.replace(/_/g, " ")} (
                {Math.round(study.prediction.confidence * 100)}%)
              </Typography>
              <Chip
                size="small"
                variant="outlined"
                color={study.review ? "success" : "warning"}
                label={
                  study.review?.decision === "overridden"
                    ? intl.formatMessage(
                        { id: "review_badge_overridden" },
                        { label: study.review.finalLabel },
                      )
                    : msg(
                        study.review
                          ? "review_badge_accepted"
                          : "review_badge_pending",
                      )
                }
                sx={{ maxWidth: { xs: 145, sm: 210 } }}
              />
            </ListItemButton>
          ))
        )}
      </Paper>
    </Box>
  );
};

export default Dashboard;
