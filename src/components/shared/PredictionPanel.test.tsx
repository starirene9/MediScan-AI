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

it("uses the actual cutoff and server flag without inventing legacy thresholds", () => {
  render(
    <IntlProvider locale="en" messages={messages.en}>
      <PredictionPanel
        prediction={{
          label: "Mass",
          confidence: 0.7,
          findings: [
            { name: "Mass", score: 0.7, positive: true, threshold: 0.7 },
            { name: "Effusion", score: 0.5, positive: false, threshold: 0.5 },
            { name: "Nodule", score: 0.49, positive: false },
          ],
        }}
      />
    </IntlProvider>,
  );
  expect(screen.getByText("Model threshold 70%")).toBeTruthy();
  expect(screen.getAllByText(/Model threshold/)).toHaveLength(2);
  expect(screen.getAllByText("Flagged")).toHaveLength(1);
});

it("shows a signed threshold gap on both sides, without guessing a legacy cutoff", () => {
  render(
    <IntlProvider locale="en" messages={messages.en}>
      <PredictionPanel
        prediction={{
          label: "Mass",
          confidence: 0.5162,
          findings: [
            { name: "Mass", positive: true, score: 0.5162, threshold: 0.5 },
            { name: "Nodule", positive: false, score: 0.45, threshold: 0.5 },
            { name: "Effusion", positive: true, score: 0.5 },
          ],
        }}
      />
    </IntlProvider>,
  );
  expect(screen.getByText(/Near threshold · \+1.62 pp/)).toBeTruthy();
  expect(screen.getByText(/Near threshold · -5 pp/)).toBeTruthy();
  expect(screen.getAllByText(/Near threshold/)).toHaveLength(2);
});
