import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Avatar from "@mui/material/Avatar";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import { IconButton } from "@mui/material";
import useLocalStorage from "../../hooks/useLocalStorage";
import { AuthProps } from "../../App";
import userImage from "../../assets/user.png";
import DigitalClock from "../shared/DigitalClock";
import BrandLogo from "../shared/BrandLogo";
import VariantButtonGroup from "../shared/ButtonGroup";
import ColorModeToggle from "../shared/ColorModeToggle";
import { languageButtons, languageCodes } from "../../utils";
import { useIntl } from "react-intl";

interface HeaderProps extends AuthProps {
  setLocale: (lang: string) => void;
}

const Header: React.FC<HeaderProps> = ({ setIsAuthenticatedLS, setLocale }) => {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);
  const [storedUserName] = useLocalStorage("username", "Guest");
  const intl = useIntl();
  const [language, setLanguage] = useState(intl.locale);
  const navigate = useNavigate();

  useEffect(() => {
    setLanguage(intl.locale);
  }, [intl.locale]);

  const buttonStyles = languageCodes.map((code) => ({
    backgroundColor:
      language === code ? "#2563eb" : "var(--color-light-silver)",
    color: language === code ? "#fff" : "var(--color-navy)",
    "&:hover": { backgroundColor: "#1d4ed8", color: "#fff" },
  }));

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
    setLanguage(lang);
    setLocale(lang);
    localStorage.setItem("locale", lang);
  };

  const onClickHandlers = languageCodes.map(
    (code) => () => handleLanguageChange(code),
  );

  return (
    <header
      className="p-4 text-white fixed w-full top-0 h-20 flex items-center justify-between px-6"
      style={{ backgroundColor: "var(--color-shell)" }}
    >
      <div className="flex items-center gap-6">
        <BrandLogo size={44} nameVariant="h5" />
        <div className="hidden xl:block">
          <DigitalClock />
        </div>
      </div>
      <div className="flex items-center gap-8">
        <select
          className="sm:hidden rounded-lg border border-white/40 px-2 h-11 text-base"
          aria-label={intl.formatMessage({ id: "language" })}
          value={language}
          onChange={(event) => handleLanguageChange(event.target.value)}
        >
          {languageCodes.map((code, i) => (
            <option key={code} value={code} className="bg-white text-black">
              {languageButtons[i]}
            </option>
          ))}
        </select>
        <div className="hidden sm:block">
          <VariantButtonGroup
            buttonStyles={buttonStyles}
            buttons={languageButtons}
            onClickHandlers={onClickHandlers}
            variant="text"
            size="small"
          />
        </div>
        <ColorModeToggle locale={intl.locale} iconColor="var(--color-white)" />
        <IconButton onClick={handleOpenMenu}>
          <Avatar
            alt={storedUserName}
            src={userImage}
            sx={{
              width: { xs: 32, sm: 48 },
              height: { xs: 32, sm: 48 },
              border: "1px solid gray",
            }}
          />
        </IconButton>
        <Menu
          anchorEl={anchorEl}
          open={open}
          onClose={handleCloseMenu}
          onMouseLeave={handleCloseMenu}
        >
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
