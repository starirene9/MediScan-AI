import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  Label,
} from "recharts";
import { Box, Paper, Typography, useTheme } from "@mui/material";
import { useSelector } from "react-redux";
import { useIntl } from "react-intl";
import { RootState } from "../../store/store";
import { getFindingColor } from "../../utils";

const FindingDistribution = () => {
  const intl = useIntl();
  const theme = useTheme();
  const { findingDistribution, error } = useSelector(
    (state: RootState) => state.dashboardStats,
  );

  if (error) {
    return (
      <Paper sx={{ p: 2, height: "100%", minHeight: 280 }}>
        <Typography color="error">{error}</Typography>
      </Paper>
    );
  }

  const data = findingDistribution
    .filter((item) => item.count > 0)
    .map((item) => ({
      ...item,
      name: intl.formatMessage({
        id: `finding_${item.label.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`,
        defaultMessage: item.label.replace(/_/g, " "),
      }),
    }));

  const total = data.reduce((sum, item) => sum + item.count, 0);

  return (
    <Paper
      sx={{
        p: 1.5,
        height: "100%",
        minHeight: 280,
        display: "flex",
        flexDirection: "column",
        overflow: "visible",
      }}
    >
      <Typography
        variant="subtitle1"
        sx={{ mb: 1, color: "var(--color-navy)", flexShrink: 0 }}
      >
        {intl.formatMessage({ id: "finding_distribution" })}
      </Typography>
      <Box
        sx={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          gap: 1,
          flexWrap: "wrap",
        }}
      >
        <Box sx={{ flex: "1 1 140px", height: 185, minWidth: 0 }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="count"
                innerRadius="64%"
                outerRadius="94%"
                paddingAngle={2}
                isAnimationActive={false}
              >
                <Label
                  position="center"
                  value={total}
                  style={{
                    fontSize: 24,
                    fontWeight: 700,
                    fill: theme.palette.text.primary,
                  }}
                />
                {data.map((entry) => (
                  <Cell key={entry.label} fill={getFindingColor(entry.label)} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: theme.palette.background.paper,
                  borderColor: theme.palette.divider,
                  color: theme.palette.text.primary,
                }}
                formatter={(value: number, _name, item) => [
                  value,
                  item.payload?.name ?? item.name,
                ]}
              />
            </PieChart>
          </ResponsiveContainer>
        </Box>
        <Box
          sx={{ flex: "1 1 164px", maxHeight: 200, overflowY: "auto", pr: 0.5 }}
        >
          {data.map((item) => (
            <Box
              key={item.label}
              sx={{ display: "flex", alignItems: "center", gap: 1, py: 0.5 }}
            >
              <Box
                sx={{
                  width: 9,
                  height: 9,
                  borderRadius: "50%",
                  bgcolor: getFindingColor(item.label),
                  flexShrink: 0,
                }}
              />
              <Typography
                variant="body2"
                sx={{ flex: 1, overflowWrap: "anywhere" }}
              >
                {item.name}
              </Typography>
              <Typography variant="body2" fontWeight={600}>
                {Math.round((item.count * 100) / total)}%
              </Typography>
            </Box>
          ))}
          {!total && !error && (
            <Typography variant="body2">
              {intl.formatMessage({ id: "no_studies_found" })}
            </Typography>
          )}
        </Box>
      </Box>
    </Paper>
  );
};

export default FindingDistribution;
