import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Avatar from "@mui/material/Avatar";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import { IconButton } from "@mui/material";
import useLocalStorage from "../../hooks/useLocalStorage";
import { AuthProps } from "../../App";
import Language from "@mui/icons-material/Language";
import BrandLogo from "../shared/BrandLogo";

import ColorModeToggle from "../shared/ColorModeToggle";
import { languageCodes } from "../../utils";
import { useIntl } from "react-intl";

interface HeaderProps extends AuthProps {
  setLocale: (lang: string) => void;
}

const Header: React.FC<HeaderProps> = ({ setIsAuthenticatedLS, setLocale }) => {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);
  const [storedUserName] = useLocalStorage("username", "Guest");
  const intl = useIntl();
  const navigate = useNavigate();
  const initials =
    storedUserName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word: string) => word[0])
      .join("")
      .toUpperCase() || "?";
  const handleOpenMenu = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleCloseMenu = () => setAnchorEl(null);

  const handleLogout = () => {
    setIsAuthenticatedLS(false);
    localStorage.removeItem("isLoggedIn");
    localStorage.removeItem("username");
    localStorage.removeItem("locale");
    navigate("/login");
  };

  const handleLanguageChange = (lang: string) => {
    setLocale(lang);
    localStorage.setItem("locale", lang);
  };

  return (
    <header
      className="text-white fixed w-full top-0 h-16 flex items-center justify-between px-6"
      style={{ backgroundColor: "var(--color-shell)" }}
    >
      <div className="flex items-center gap-6">
        <BrandLogo size={36} nameVariant="h6" />
      </div>
      <div className="flex items-center gap-3">
        <label className="flex items-center gap-1">
          <Language
            sx={{ display: { xs: "none", sm: "block" }, fontSize: 19 }}
          />
          <select
            className="rounded-lg px-1 h-11 text-sm font-semibold"
            aria-label={intl.formatMessage({ id: "language" })}
            value={intl.locale}
            onChange={(e) => handleLanguageChange(e.target.value)}
          >
            {languageCodes.map((code) => (
              <option className="bg-white text-black" key={code} value={code}>
                {code === "ko"
                  ? "한국어"
                  : code === "es"
                    ? "Español"
                    : "English"}
              </option>
            ))}
          </select>
        </label>
        <ColorModeToggle locale={intl.locale} iconColor="var(--color-white)" />
        <IconButton
          onClick={handleOpenMenu}
          aria-label={storedUserName}
          aria-haspopup="menu"
          aria-expanded={open}
        >
          <Avatar
            sx={{
              width: 32,
              height: 32,
              fontSize: 14,
              fontWeight: 700,
              bgcolor: "#99f6e4",
              color: "#134e4a",
            }}
          >
            {initials}
          </Avatar>
        </IconButton>
        <Menu anchorEl={anchorEl} open={open} onClose={handleCloseMenu}>
          <MenuItem sx={{ pointerEvents: "none" }}>
            {intl.formatMessage({ id: "welcome" }, { name: storedUserName })}
          </MenuItem>
          <MenuItem onClick={handleLogout}>
            {intl.formatMessage({ id: "logout" })}
          </MenuItem>
        </Menu>
      </div>
    </header>
  );
};

export default Header;
