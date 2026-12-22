import LoadError from "../../components/shared/LoadError";
import { useState } from "react";
import { ToggleButton, ToggleButtonGroup } from "@mui/material";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { Box, Paper, Typography, useTheme } from "@mui/material";
import { fetchStudyTrends } from "../../features/dashboard/study-trends-slice";
import { AppDispatch } from "../../store/store";
import { LinearProgress } from "@mui/material";
import { useDispatch, useSelector } from "react-redux";
import { useIntl } from "react-intl";
import { RootState } from "../../store/store";

const StudyTrendChart = () => {
  const [days, setDays] = useState(7);
  const intl = useIntl();
  const theme = useTheme();
  const tickFill = theme.palette.text.secondary;
  const gridStroke = theme.palette.divider;
  const dispatch = useDispatch<AppDispatch>();
  const { trends, error, loading } = useSelector(
    (state: RootState) => state.studyTrends,
  );

  if (loading) return <LinearProgress />;
  if (error) {
    return (
      <Paper sx={{ p: 2, height: "100%" }}>
        <LoadError error={error} retry={() => dispatch(fetchStudyTrends())} />
      </Paper>
    );
  }

  return (
    <Paper
      sx={{
        p: 1.5,
        height: "100%",
        display: "flex",
        flexDirection: "column",
        minHeight: 0,
      }}
    >
      <Box
        display="flex"
        justifyContent="space-between"
        alignItems="center"
        flexWrap="wrap"
        mb={1}
      >
        <Typography
          variant="subtitle1"
          sx={{ mb: 1, color: "var(--color-navy)", flexShrink: 0 }}
        >
          {intl.formatMessage({ id: "study_trend_chart" })}
        </Typography>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={days}
          onChange={(_, n) => {
            if (n) setDays(n);
          }}
          aria-label={intl.formatMessage({ id: "period" })}
        >
          {[7, 30, 90].map((n) => (
            <ToggleButton
              key={n}
              value={n}
              sx={{ fontSize: 12, px: 1, py: 0.5 }}
            >
              {intl.formatMessage({ id: "filter_days" }, { days: n })}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Box>
      <Box sx={{ flex: 1, minHeight: 0, width: "100%" }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={trends.slice(-days)}
            margin={{ top: 5, right: 16, left: 0, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
            <XAxis
              dataKey="formattedDate"
              tick={{ fontSize: 12, fill: tickFill }}
              stroke={gridStroke}
            />
            <YAxis
              width={28}
              allowDecimals={false}
              tick={{ fontSize: 12, fill: tickFill }}
              stroke={gridStroke}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: theme.palette.background.paper,
                borderColor: theme.palette.divider,
                color: theme.palette.text.primary,
              }}
            />
            <Legend
              formatter={(name) => (
                <span style={{ color: theme.palette.text.primary }}>
                  {name}
                </span>
              )}
              wrapperStyle={{
                fontSize: 12,
                color: theme.palette.text.secondary,
              }}
            />
            <Line
              type="monotone"
              dataKey="totalStudies"
              stroke="var(--color-azure)"
              strokeWidth={2}
              dot={days === 7}
              name={intl.formatMessage({ id: "studies_analyzed" })}
            />
            <Line
              type="monotone"
              dataKey="abnormalCount"
              stroke={theme.palette.mode === "dark" ? "#fb7185" : "#be123c"}
              strokeWidth={2}
              dot={days === 7}
              name={intl.formatMessage({ id: "abnormal_findings" })}
            />
          </LineChart>
        </ResponsiveContainer>
      </Box>
    </Paper>
  );
};

export default StudyTrendChart;
