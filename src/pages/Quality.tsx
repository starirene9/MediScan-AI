import { useIntl } from "react-intl";
import { eventText, findingText } from "../locales/display";
import { Fragment, useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Tooltip,
  LinearProgress,
  Paper,
  Stack,
  Typography,
  TextField,
  MenuItem,
} from "@mui/material";
import CheckCircle from "@mui/icons-material/CheckCircle";
import WarningAmber from "@mui/icons-material/WarningAmber";
import ErrorOutline from "@mui/icons-material/ErrorOutline";
import Refresh from "@mui/icons-material/Refresh";
import { Link } from "react-router-dom";
import { requestWithTimeout } from "../services/apiClient";

type Counts = Record<string, number>;
type QualityData = {
  window: number;
  total: number;
  success: number;
  avgMs: number | null;
  limits: number;
  model: string;
  decisions: Counts;
  reasons: Counts;
  findings: Counts;
  tools: Counts;
  failures: Counts;
  volume: Counts;
  recent: {
    time: string;
    study: string | null;
    kind: string;
    detail: string;
    status: number;
    ms: number;
    model: string;
  }[];
};
function Bars({
  title,
  data,
  dates = false,
}: {
  title: string;
  data: Counts;
  dates?: boolean;
}) {
  const intl = useIntl();
  const display = (value: string) =>
    dates
      ? intl.formatDate(value + "T00:00:00Z", {
          timeZone: "UTC",
          year: "numeric",
          month: "short",
          day: "numeric",
        })
      : title === "quality_findings"
        ? findingText(intl, value)
        : eventText(intl, value);
  const [days, setDays] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const start = new Date(Date.now() - Math.max(0, days - 1) * 86400000)
    .toISOString()
    .slice(0, 10);
  const rows = Object.entries(data)
    .filter(([date]) => !dates || !days || date >= start)
    .sort(([a, x], [b, y]) => (dates ? b.localeCompare(a) : y - x));
  const peak = Math.max(1, ...rows.map((r) => r[1]));
  const total = rows.reduce((sum, r) => sum + r[1], 0);
  const decisions = title === "quality_decisions";
  const colors: Record<string, string> = {
    accepted: "#0d9488",
    pending: "#64748b",
    overridden: "#d97706",
  };
  const ring = rows
    .map(([k, v], i) => {
      const from = rows.slice(0, i).reduce((sum, r) => sum + r[1], 0);
      return (
        colors[k] +
        " " +
        (from * 100) / total +
        "% " +
        ((from + v) * 100) / total +
        "%"
      );
    })
    .join(",");
  const points = rows.slice().reverse();
  const x = (i: number) =>
    points.length === 1 ? 150 : 8 + (i * 284) / (points.length - 1);
  const y = (v: number) => 71 - (62 * v) / peak;
  const t = (id: string) => intl.formatMessage({ id: "ui_" + id });

  return (
    <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3, minWidth: 0 }}>
      <Typography component="h2" fontWeight={700} mb={2}>
        {intl.formatMessage({ id: title })}
      </Typography>
      {dates && (
        <TextField
          size="small"
          fullWidth
          label={t("days")}
          select
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
        >
          {["all", "today", "week", "month"].map((key, i) => (
            <MenuItem key={key} value={[0, 1, 7, 30][i]}>
              {t(key)}
            </MenuItem>
          ))}
        </TextField>
      )}
      {dates && !!rows.length && (
        <svg viewBox="0 0 300 80" width="100%" aria-hidden="true">
          <path d="M8 72 H292" stroke="currentColor" opacity=".2" />
          {points.map(([date, v], i) => (
            <line
              key={date}
              x1={x(i)}
              x2={x(i)}
              y1="72"
              y2={y(v)}
              stroke="#3985de"
              strokeWidth={Math.min(28, 190 / points.length)}
              strokeLinecap="butt"
            >
              <title>
                {display(date)} · {v}
              </title>
            </line>
          ))}
        </svg>
      )}
      {decisions && total > 0 && (
        <Box
          aria-hidden
          sx={{
            width: 100,
            height: 100,
            borderRadius: "50%",
            background: "conic-gradient(" + ring + ")",
            mx: "auto",
            mb: 1.5,
            display: "grid",
            placeItems: "center",
          }}
        >
          <Box
            sx={{
              width: 73,
              height: 73,
              borderRadius: "50%",
              bgcolor: "background.paper",
              display: "grid",
              placeItems: "center",
              fontWeight: 700,
              fontSize: 24,
            }}
          >
            {total}
          </Box>
        </Box>
      )}
      <Stack spacing={1.4} mt={1}>
        {!rows.length &&
          (title === "quality_failures" ? (
            <Alert severity="success" role="status">
              {t("healthy")}
            </Alert>
          ) : (
            <Typography variant="body2" color="text.secondary">
              {intl.formatMessage({ id: "quality_empty" })}
            </Typography>
          ))}
        {rows
          .slice(0, expanded ? rows.length : dates ? 2 : 5)
          .map(([label, count], index) => (
            <Box key={label}>
              <Stack direction="row" justifyContent="space-between" gap={1}>
                <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
                  {decisions && (
                    <span style={{ color: colors[label] }}>● </span>
                  )}
                  {title === "quality_tools" && <b>{index + 1}. </b>}
                  {display(label)}
                </Typography>
                <strong>
                  {intl.formatNumber(count)}
                  {title === "quality_reasons" && total > 0
                    ? " · " +
                      intl.formatNumber(count / total, { style: "percent" })
                    : ""}
                </strong>
              </Stack>
              {!dates && !decisions && title !== "quality_tools" && (
                <LinearProgress
                  aria-label={display(label)}
                  variant="determinate"
                  value={(100 * count) / peak}
                  sx={{ borderRadius: 2, height: 6, mt: 0.5 }}
                  color={title === "quality_failures" ? "warning" : "primary"}
                />
              )}
            </Box>
          ))}
        {rows.length > (dates ? 2 : 5) && (
          <Button
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? "−" : "+"} {intl.formatMessage({ id: title })} (
            {rows.length})
          </Button>
        )}
      </Stack>
    </Paper>
  );
}
const statuses = ["all", "success", "warning", "error"] as const;
type Activity = QualityData["recent"][number];
function severity(event: Activity) {
  // Study history entries are committed actions, not HTTP response records.
  if (event.study || (event.status >= 200 && event.status < 300))
    return "success";
  return event.status >= 500 ? "error" : "warning";
}
const statusLabels: Record<number, string> = {
  400: "bad",
  422: "input",
  429: "limited",
  500: "server",
  503: "unavailable",
};
function ActivityBadge({ event }: { event: Activity }) {
  const intl = useIntl();
  const [open, setOpen] = useState(false);
  const level = severity(event);
  const name = event.study ? level : (statusLabels[event.status] ?? level);
  const label = intl.formatMessage({ id: "activity_" + name });
  const Icon = {
    success: CheckCircle,
    warning: WarningAmber,
    error: ErrorOutline,
  }[level];
  const props = { label, color: level, icon: <Icon />, size: "small" } as const;
  if (event.study) return <Chip {...props} />;
  return (
    <Tooltip
      describeChild
      placement="top"
      title={"HTTP " + event.status}
      open={open}
      onOpen={() => setOpen(true)}
      onClose={() => setOpen(false)}
      disableTouchListener
    >
      <Chip
        {...props}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
      />
    </Tooltip>
  );
}
export default function Quality() {
  const intl = useIntl();
  const t = (name: string, values?: Record<string, string | number>) =>
    intl.formatMessage({ id: "quality_" + name }, values);
  const [data, setData] = useState<QualityData>();
  const [busy, setBusy] = useState(true),
    [error, setError] = useState(false);
  const [status, setStatus] = useState<(typeof statuses)[number]>("all");
  const [filter, setFilter] = useState("");
  useEffect(() => {
    if (!busy) return;
    let active = true;
    requestWithTimeout<QualityData>("/api/quality", {}, 12000)
      .then((d) => {
        if (active) {
          setData(d);
          setFilter((current) =>
            d.recent.slice(0, 50).some((e) => e.study === current)
              ? current
              : "",
          );
          setError(false);
        }
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [busy]);
  const d = data;
  const recent = data?.recent.slice(0, 50) ?? [];
  const byStudy = recent.filter((e) => !filter || e.study === filter);
  const visible = byStudy.filter(
    (e) => status === "all" || severity(e) === status,
  );
  const grid = {
    display: "grid",
    gap: 2,
    gridTemplateColumns: {
      xs: "minmax(0,1fr)",
      sm: "repeat(2,minmax(0,1fr))",
      lg: "repeat(3,minmax(0,1fr))",
    },
  };
  return (
    <Stack
      spacing={2}
      sx={{ maxWidth: 1320, mx: "auto", p: { xs: 0.5, md: 2 }, pb: 8 }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        flexWrap="wrap"
      >
        <Typography variant="h5" component="h1" fontWeight={750}>
          {t("title")}
        </Typography>
        <Button
          onClick={() => setBusy(true)}
          disabled={busy}
          startIcon={<Refresh />}
        >
          {t("refresh")}
        </Button>
      </Stack>
      {busy && <LinearProgress />}
      {error && <Alert severity="warning">{t("error")}</Alert>}
      {d && (
        <>
          <Typography variant="body2" color="text.secondary">
            {t("audience")} · {t("window", { count: d.window, model: d.model })}
          </Typography>
          <Box
            sx={{
              ...grid,
              gridTemplateColumns: {
                xs: "repeat(2,minmax(0,1fr))",
                lg: "repeat(4,minmax(0,1fr))",
              },
            }}
          >
            {[
              [t("total"), d.total, t("received")],
              [
                t("success"),
                d.total
                  ? intl.formatNumber(d.success / d.total, {
                      style: "percent",
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })
                  : "—",
                t("completed", { count: d.success }),
              ],
              [
                t("latency"),
                d.avgMs === null
                  ? "—"
                  : intl.formatNumber(d.avgMs / 1000, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }) + (intl.locale === "ko" ? "초" : " s"),
                t("ok"),
              ],
              [t("limits"), d.limits, t("http")],
            ].map(([title, val, sub]) => (
              <Paper
                key={title}
                variant="outlined"
                sx={{
                  p: 2,
                  borderRadius: 3,
                  borderTop: "3px solid",
                  borderTopColor: "primary.main",
                }}
              >
                <Typography variant="body2">{title}</Typography>
                <Typography variant="h5" fontWeight={750} my={0.5}>
                  {typeof val === "number" ? intl.formatNumber(val) : val}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {sub}
                </Typography>
              </Paper>
            ))}
          </Box>
          <Typography variant="body2">{t("note")}</Typography>
          <Box sx={grid}>
            <Bars title="quality_decisions" data={d.decisions} />
            <Bars title="quality_findings" data={d.findings} />
            <Bars title="quality_reasons" data={d.reasons} />
            <Bars title="quality_volume" dates data={d.volume} />
            <Bars title="quality_tools" data={d.tools} />
            <Bars title="quality_failures" data={d.failures} />
          </Box>
          <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 3 }}>
            <Stack
              direction="row"
              flexWrap="wrap"
              alignItems="center"
              justifyContent="space-between"
              gap={2}
            >
              <Typography fontWeight={700} component="h2">
                {t("activity")}
              </Typography>
              <TextField
                select
                size="small"
                label={t("study")}
                sx={{ minWidth: 165 }}
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <MenuItem value="">{t("all")}</MenuItem>
                {Array.from(
                  new Set(recent.map((e) => e.study).filter(Boolean)),
                ).map((id) => (
                  <MenuItem key={id} value={id!}>
                    {id}
                  </MenuItem>
                ))}
              </TextField>
            </Stack>
            <Stack
              direction="row"
              flexWrap="wrap"
              gap={1}
              my={2}
              role="group"
              aria-label={intl.formatMessage({ id: "activity_group" })}
            >
              {statuses.map((value) => {
                const count =
                  value === "all"
                    ? byStudy.length
                    : byStudy.filter((e) => severity(e) === value).length;
                return (
                  <Chip
                    key={value}
                    aria-pressed={value === status}
                    onClick={() => setStatus(value)}
                    variant={value === status ? "filled" : "outlined"}
                    color={value === status ? "primary" : "default"}
                    label={
                      intl.formatMessage({ id: "activity_" + value }) +
                      " · " +
                      count
                    }
                  />
                );
              })}
            </Stack>
            {!visible.length && (
              <Typography role="status">
                {recent.length
                  ? intl.formatMessage({ id: "activity_none" })
                  : t("none")}
              </Typography>
            )}
            {!!visible.length && (
              <Box
                role="table"
                aria-label={t("activity")}
                className="activity-log"
              >
                <Box role="row" className="log-heading">
                  {["time", "activity", "details", "status", "duration"].map(
                    (field) => (
                      <span key={field} role="columnheader">
                        {intl.formatMessage({ id: "ui_" + field })}
                      </span>
                    ),
                  )}
                </Box>
                {visible.map((e, i) => {
                  const time = new Date(e.time);
                  const day = time.toLocaleDateString(intl.locale, {
                    dateStyle: "medium",
                  });
                  return (
                    <Fragment key={e.time + "-" + i}>
                      {(!i ||
                        time.toDateString() !==
                          new Date(visible[i - 1].time).toDateString()) && (
                        <Box
                          role="row"
                          sx={{
                            bgcolor: "action.hover",
                            px: 1,
                            py: 1,
                            fontSize: 13,
                            fontWeight: 700,
                          }}
                        >
                          <span role="cell" aria-colspan={5}>
                            {day}
                          </span>
                        </Box>
                      )}
                      <Box role="row" className="log-entry">
                        <time role="cell" dateTime={e.time}>
                          {time.toLocaleTimeString(intl.locale, {
                            hour12: false,
                          })}
                        </time>
                        <Box role="cell">
                          <details>
                            <summary>{eventText(intl, e.kind)}</summary>
                            <Typography variant="caption" component="div">
                              {time.toLocaleString(intl.locale)}
                              <br />
                              {e.study || "HTTP " + e.status}
                              {e.model && (
                                <>
                                  <br />
                                  {e.model}
                                </>
                              )}
                            </Typography>
                          </details>
                        </Box>
                        <Box role="cell">
                          {e.study && (
                            <Link
                              style={{ textDecoration: "underline" }}
                              to={"/studies/" + encodeURIComponent(e.study)}
                            >
                              {e.study}
                            </Link>
                          )}{" "}
                          {eventText(intl, e.detail) ||
                            (!e.study ? e.model || "—" : "")}
                        </Box>
                        <Box role="cell">
                          <ActivityBadge event={e} />
                        </Box>
                        <Box role="cell">
                          {!e.study ? intl.formatNumber(e.ms) + " ms" : "—"}
                        </Box>
                      </Box>
                    </Fragment>
                  );
                })}
              </Box>
            )}
          </Paper>
        </>
      )}
    </Stack>
  );
}
