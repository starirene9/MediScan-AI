import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import { useIntl } from "react-intl";

import { Link } from "react-router-dom";
interface StatCardProps {
  to: string;
  icon: React.ReactNode;
  labelId: string;
  value: string | number;
  color?: string;
  compact?: boolean;
}

export default function StatCard({
  icon,
  to,
  labelId,
  value,
  color,
  compact = false,
}: StatCardProps) {
  const intl = useIntl();

  return (
    <Card
      component={Link}
      to={to}
      elevation={2}
      sx={{
        display: "block",
        textDecoration: "none",
        height: "100%",
        "&:hover": { borderColor: "primary.main", bgcolor: "action.hover" },
      }}
    >
      <CardContent
        sx={{
          textAlign: "left",
          position: "relative",
          px: { xs: 1.5, md: 2 },
          py: compact ? 1.25 : 3,
          "&:last-child": { pb: compact ? 1.25 : 3 },
        }}
      >
        <Typography
          gutterBottom
          sx={{
            color: "text.secondary",
            fontWeight: 550,
            minHeight: { sm: "3em", lg: "1.5em" },
            fontSize: compact ? 13 : 14,
            mb: 0.5,
          }}
        >
          {intl.formatMessage({ id: labelId })}
        </Typography>
        <Typography
          variant={compact ? "h5" : "h4"}
          sx={{
            fontWeight: "bold",
            color: "text.primary",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {value}
          <span
            style={{
              float: "right",
              color: color,
              display: "inline-flex",
              padding: 6,
              borderRadius: 10,
              background: "color-mix(in srgb, currentColor 10%, transparent)",
            }}
          >
            {icon}
          </span>
        </Typography>
      </CardContent>
    </Card>
  );
}
