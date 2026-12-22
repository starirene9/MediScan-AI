// @vitest-environment jsdom
import { afterEach, it, expect, vi } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  renderHook,
  act,
} from "@testing-library/react";
import { IntlProvider } from "react-intl";
import { messages } from "../../locales/messages";
import { NIH14_LABELS } from "../../types/study";
import { useAnalysisProgress } from "../../hooks/useAnalysisProgress";
import PredictionPanel from "./PredictionPanel";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("keeps lower-ranked flagged scores visible and expands all scores", () => {
  const findings = NIH14_LABELS.map((name, i) => ({
    name,
    score: 0.9 - i / 20,
    positive: i === 8 || i === 10,
  }));
  render(
    <IntlProvider locale="en" messages={messages.en}>
      <PredictionPanel
        prediction={{
          label: findings[8].name,
          confidence: findings[8].score,
          findings,
        }}
      />
    </IntlProvider>,
  );
  expect(screen.getAllByRole("progressbar")).toHaveLength(6);
  fireEvent.click(screen.getByRole("button", { name: "Show all 14 scores" }));
  expect(screen.getAllByRole("progressbar")).toHaveLength(15);
  fireEvent.click(screen.getByRole("button", { name: "Show fewer" }));
  expect(screen.getAllByRole("progressbar")).toHaveLength(6);
});

it("does not invent a Grad-CAM generation phase based on elapsed time", () => {
  vi.useFakeTimers();
  const { result, rerender } = renderHook(
    (active: boolean) => useAnalysisProgress(active, true),
    { initialProps: true },
  );
  act(() => vi.advanceTimersByTime(15000));
  expect(result.current.phaseMessageId).toBe("analyzing");
  expect(result.current.elapsedSeconds).toBe(15);
  act(() => vi.advanceTimersByTime(31000));
  expect(result.current.phaseMessageId).toBe("analyze_phase_long_running");
  rerender(false);
  expect(result.current.elapsedSeconds).toBe(0);
});
