import { lazy, Suspense } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import { useIntl } from "react-intl";
import { useNav } from "../../context/NavContext";

const Dashboard = lazy(() => import("../../pages/dashboard/Dashboard"));
const StudiesWorklist = lazy(() => import("../../pages/studies/StudiesWorklist"));
const StudyDetail = lazy(() => import("../../pages/studies/StudyDetail"));
const XrayUpload = lazy(() => import("../../pages/upload/XrayUpload"));
const PageNotFound = lazy(() => import("./PageNotFound"));

const Main = () => {
  const intl = useIntl();
  const { isOpen } = useNav();
  const { pathname } = useLocation();
  const isFullHeightPage = pathname === "/" || pathname === "/studies";

  return (
    <main
      className={`transition-all duration-300 mt-20 p-3 flex-1 h-[calc(100vh-128px)] ${
        isFullHeightPage ? "overflow-hidden" : "overflow-y-auto"
      } ${isOpen ? "ml-44" : "ml-22"}`}
      style={{ backgroundColor: "var(--color-surface)" }}
    >
      <div className={isFullHeightPage ? "h-full min-h-0" : undefined}>
        <Suspense
          fallback={
            <div role="status" aria-live="polite">
              {intl.formatMessage({ id: "loading" })}
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/studies" element={<StudiesWorklist />} />
            <Route path="/studies/:id" element={<StudyDetail />} />
            <Route path="/upload" element={<XrayUpload />} />
            <Route path="*" element={<PageNotFound />} />
          </Routes>
        </Suspense>
      </div>
    </main>
  );
};

export default Main;
