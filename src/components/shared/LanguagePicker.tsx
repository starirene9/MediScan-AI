import { Box } from "@mui/material";
import { messages } from "../../locales/messages";
import { languageCodes } from "../../utils";

export default function LanguagePicker({
  locale,
  setLocale,
}: {
  locale: string;
  setLocale: (value: string) => void;
}) {
  return (
    <Box
      component="select"
      aria-label={messages[locale].language}
      value={locale}
      onChange={(event: React.ChangeEvent<HTMLSelectElement>) =>
        setLocale(event.target.value)
      }
      sx={{
        bgcolor: "background.paper",
        color: "text.primary",
        fontSize: 14,
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        py: 1,
        px: 1,
        cursor: "pointer",
      }}
    >
      {languageCodes.map((code) => (
        <option key={code} lang={code} value={code}>
          {code === "ko" ? "한국어" : code === "es" ? "Español" : "English"}
        </option>
      ))}
    </Box>
  );
}
