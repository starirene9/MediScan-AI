/** Shared app chrome dimensions (header h-16, footer h-12, nav w-56 / w-22). */
export const LAYOUT = {
  headerHeight: "4rem",
  footerHeight: "3rem",
  footerHeightPx: 48,
  /** Matches Tailwind `w-56` / `ml-56` when the side nav is expanded. */
  navWidthOpen: "14rem",
  /** Matches Tailwind `w-22` / `ml-22` when the side nav is collapsed. */
  navWidthClosed: "5.5rem",
} as const;
