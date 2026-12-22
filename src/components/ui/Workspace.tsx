import { IntlProvider } from "react-intl";
import { messages } from "../../locales/messages";
import { Provider } from "react-redux";
import { store } from "../../store/store";
import { NavProvider } from "../../context/NavProvider";
import Header from "./Header";
import Nav from "./Nav";
import Footer from "./Footer";
import Main from "./Main";
import type { AuthProps } from "../../App";

export default function Workspace({
  setIsAuthenticatedLS,
  setLocale,
  locale,
}: AuthProps & { locale: string }) {
  return (
    <IntlProvider locale={locale} messages={messages[locale] || messages.en}>
      <Provider store={store}>
        <NavProvider>
          <div className="ms-workspace flex flex-col min-h-dvh">
            <Header
              setIsAuthenticatedLS={setIsAuthenticatedLS}
              setLocale={setLocale}
            />
            <div className="flex flex-1">
              <Nav />
              <Main />
            </div>
            <Footer />
          </div>
        </NavProvider>
      </Provider>
    </IntlProvider>
  );
}
