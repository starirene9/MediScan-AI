import { IconButton, Tooltip } from "@mui/material";
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined";
import LightModeOutlinedIcon from "@mui/icons-material/LightModeOutlined";
import { messages } from "../../locales/messages";
import { useColorMode } from "../../context/ColorModeContext";

interface ColorModeToggleProps {
  locale: string;
  iconColor?: string;
}

const ColorModeToggle = ({ iconColor, locale }: ColorModeToggleProps) => {
  const strings = messages[locale] || messages.en;
  const { mode, toggleColorMode } = useColorMode();
  const isDark = mode === "dark";

  return (
    <Tooltip title={isDark ? strings.dark_mode_on : strings.dark_mode_off}>
      <IconButton
        onClick={toggleColorMode}
        aria-label={strings.dark_mode}
        aria-pressed={isDark}
        sx={iconColor ? { color: iconColor } : undefined}
      >
        {isDark ? <DarkModeOutlinedIcon /> : <LightModeOutlinedIcon />}
      </IconButton>
    </Tooltip>
  );
};

export default ColorModeToggle;
