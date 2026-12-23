import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import {
  Component,
  type ReactNode,
  lazy,
  Suspense,
  useEffect,
  useState,
} from "react";
import { messages } from "./locales/messages";

import Login from "./pages/login/Login";
import useLocalStorage from "./hooks/useLocalStorage";
import { ColorModeProvider } from "./context/ColorModeProvider";

export interface AuthProps {
  isAuthenticatedLS?: boolean;
  setIsAuthenticatedLS: (auth: boolean) => void;
  setLocale: (locale: string) => void;
}

const Demo = lazy(() => import("./pages/demo/Demo"));
const Workspace = lazy(() => import("./components/ui/Workspace"));

// Avoid a blank screen if a new deployment removes an older route chunk.
class LoadBoundary extends Component<{ children: ReactNode; locale: string }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const strings = messages[this.props.locale] || messages.en;
    return (
      <main role="alert" style={{ padding: 32 }}>
        <p>{strings.page_load_error}</p>
        <button type="button" onClick={() => window.location.reload()}>
          {strings.retry}
        </button>
      </main>
    );
  }
}

function App() {
  const [isAuthenticatedLS, setIsAuthenticatedLS] = useLocalStorage(
    "isLoggedIn",
    false,
  );
  const [locale, setLocale] = useState<keyof typeof messages>(
    (localStorage.getItem("locale") as keyof typeof messages) || "en",
  );

  useEffect(() => {
    const handleBeforeUnload = () => {
      localStorage.removeItem("locale");
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem("locale", locale);
  }, [locale]);

  useEffect(() => {
    const checkAuth = () => {
      setIsAuthenticatedLS(!!localStorage.getItem("isLoggedIn"));
    };

    window.addEventListener("storage", checkAuth);

    return () => {
      window.removeEventListener("storage", checkAuth);
    };
  }, [setIsAuthenticatedLS]);

  const auth = { setIsAuthenticatedLS, setLocale };
  const strings = messages[locale] || messages.en;
  return (
    <ColorModeProvider>
      <Router>
        <LoadBoundary locale={locale}>
          <Suspense fallback={<div role="status">{strings.loading}</div>}>
            <Routes>
              <Route path="/demo" element={<Demo locale={locale} signedIn={!!isAuthenticatedLS} />} />
              <Route
                path="/login"
                element={
                  isAuthenticatedLS ? (
                    <Navigate to="/" replace />
                  ) : (
                    <Login locale={locale} {...auth} />
                  )
                }
              />
              <Route
                path="/*"
                element={
                  isAuthenticatedLS ? (
                    <Workspace locale={locale} {...auth} />
                  ) : (
                    <Navigate to="/login" replace />
                  )
                }
              />
            </Routes>
          </Suspense>
        </LoadBoundary>
      </Router>
    </ColorModeProvider>
  );
}

export default App;
