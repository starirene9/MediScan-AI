import { lazy, Suspense } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import { useIntl } from "react-intl";
import { useNav } from "../../context/NavContext";

const Quality = lazy(()=>import("../../pages/Quality"));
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

  const isStudyDetail = pathname.startsWith("/studies/");

  return (
    <main
      className={`min-w-0 overflow-y-auto transition-[margin-left] duration-300 mt-16 p-3 flex-1 h-[calc(100vh-112px)] ${isOpen ? "ml-56" : "ml-22"}`}
      style={{
        backgroundColor: "var(--color-surface)",
        // Keep a gutter below the fixed header even when the viewer scrolls.
        borderTop: isStudyDetail
          ? "clamp(12px, 1.7vw, 24px) solid var(--color-surface)"
          : undefined,
      }}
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
            <Route path="/quality" element={<Quality />} />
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
