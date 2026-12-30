import LanguagePicker from "../../components/shared/LanguagePicker";
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  TextField,
  Button,
  Typography,
  IconButton,
  InputAdornment,
  Paper,
} from "@mui/material";
import { Visibility, VisibilityOff } from "@mui/icons-material";
import useLocalStorage from "../../hooks/useLocalStorage";
import { AuthProps } from "../../App";
import BrandLogo from "../../components/shared/BrandLogo";
import ColorModeToggle from "../../components/shared/ColorModeToggle";
import { APP_NAME } from "../../config/features";
import { messages } from "../../locales/messages";

const Login: React.FC<AuthProps & { locale: string }> = ({
  setIsAuthenticatedLS,
  setLocale,
  locale,
}) => {
  const [credentials, setCredentials] = useState({
    username: "",
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [, setStoredUserName] = useLocalStorage("username", "");
  const navigate = useNavigate();
  const strings = messages[locale] || messages.en;

  const adminAccount = {
    username: import.meta.env.VITE_ADMIN_USERNAME,
    password: import.meta.env.VITE_ADMIN_PASSWORD,
  };
  const userAccount = {
    username: import.meta.env.VITE_USER_USERNAME,
    password: import.meta.env.VITE_USER_PASSWORD,
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCredentials({ ...credentials, [e.target.name]: e.target.value });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (
      (credentials.username === adminAccount.username &&
        credentials.password === adminAccount.password) ||
      (credentials.username === userAccount.username &&
        credentials.password === userAccount.password)
    ) {
      setIsAuthenticatedLS(true);
      setStoredUserName(credentials.username);
      navigate("/");
    } else {
      alert(strings.auth_invalid);
    }
  };

  return (
    <Box
      sx={{
        flex: 1,
        minHeight: "100dvh",
        backgroundImage:
          "radial-gradient(ellipse at 20% 10%, #2563eb1c, transparent 60%), radial-gradient(ellipse at 90% 90%, #0d948823, transparent 55%)",
        width: "100%",
        bgcolor: "background.default",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
        px: 2,
        py: 8,
      }}
    >
      <Box sx={{ position: "absolute", top: 12, right: 16,display:"flex",alignItems:"center",gap:1 }}>
        <LanguagePicker locale={locale} setLocale={setLocale} />
        <ColorModeToggle locale={locale} />
      </Box>

      <Paper
        elevation={4}
        sx={{
          p: { xs: 3, sm: 5 },
          borderTop: "4px solid #0d9488",
          boxShadow: "0 18px 64px #0f172a20",
          width: "100%",
          maxWidth: 440,
          textAlign: "center",
          borderRadius: 2,
        }}
      >
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            mb: 2,
            gap: 1,
          }}
        >
          <BrandLogo
            size={72}
            showName={false}
            href={false}
            logoBackground="paper"
          />
          <Typography variant="h5" fontWeight={700} color="text.primary">
            {APP_NAME}
          </Typography>
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          {strings.login_subtitle}
        </Typography>
        <Button fullWidth variant="outlined" size="large" sx={{ mb: 2 }} onClick={() => navigate("/demo")}>
          {strings.demo_open}
        </Button>
        <form onSubmit={handleSubmit}>
          <TextField
            fullWidth
            label={strings.auth_user}
            name="username"
            variant="outlined"
            value={credentials.username}
            onChange={handleChange}
            sx={{ mb: 2 }}
          />
          <TextField
            fullWidth
            label={strings.auth_password}
            name="password"
            type={showPassword ? "text" : "password"}
            variant="outlined"
            value={credentials.password}
            onChange={handleChange}
            sx={{ mb: 2 }}
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton aria-label={showPassword ? strings.auth_hide : strings.auth_show} onClick={() => setShowPassword(!showPassword)}>
                    {showPassword ? <VisibilityOff /> : <Visibility />}
                  </IconButton>
                </InputAdornment>
              ),
            }}
          />
          <Button fullWidth variant="contained" type="submit" size="large">
            {strings.auth_login}
          </Button>
        </form>
      </Paper>
    </Box>
  );
};

export default Login;
