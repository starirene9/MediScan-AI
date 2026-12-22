import { Alert, Button } from "@mui/material";
import { useIntl } from "react-intl";

export default function LoadError({
  error,
  retry,
}: {
  error: string;
  retry: () => void;
}) {
  const intl = useIntl();
  const message =
    error === "read_timeout" || error === "read_failed"
      ? intl.formatMessage({ id: error })
      : error;
  return (
    <Alert
      severity="error"
      sx={{ flexShrink: 0, alignItems: "center" }}
      action={
        <Button color="inherit" size="small" onClick={retry}>
          {intl.formatMessage({ id: "retry" })}
        </Button>
      }
    >
      {message}
    </Alert>
  );
}
