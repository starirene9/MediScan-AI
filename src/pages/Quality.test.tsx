// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { requestWithTimeout } from "../services/apiClient";
import { IntlProvider } from "react-intl";
import { messages } from "../locales/messages";
import Quality from "./Quality";

vi.mock("../services/apiClient", () => ({ requestWithTimeout: vi.fn() }));
const load = vi.mocked(requestWithTimeout);
const empty = {
  window: 0,
  total: 0,
  success: 0,
  avgMs: null,
  limits: 0,
  model: "test",
  decisions: {},
  findings: {},
  reasons: {},
  volume: {},
  tools: {},
  failures: {},
  recent: [],
};
const mount = (locale = "en") =>
  render(
    <MemoryRouter>
      <IntlProvider locale={locale} messages={messages[locale]}>
        <Quality />
      </IntlProvider>
    </MemoryRouter>,
  );
afterEach(() => {
  cleanup();
  load.mockReset();
});

it("does not claim perfect performance without observations", async () => {
  load.mockResolvedValue(empty);
  mount();
  await screen.findByText("Success rate");
  expect(screen.getAllByText("—")).toHaveLength(2);
  expect(screen.queryByText("100.0%")).toBeNull();
});

it("uses the request denominator and preserves the last snapshot on refresh failure", async () => {
  load
    .mockResolvedValueOnce({
      ...empty,
      total: 4,
      success: 3,
      avgMs: 1250,
      decisions: { accepted: 9 },
    })
    .mockRejectedValueOnce(new Error("offline"));
  mount();
  await screen.findByText("75.0%");
  expect(screen.getByText("1.25 s")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
  await screen.findByText(/Could not refresh/);
  expect(screen.getByText("75.0%")).toBeTruthy();
  expect(load).toHaveBeenCalledTimes(2);
});

it.each([
  ["ko", "침윤", "영상 품질 저하", "직접 선택 · 소견 요약"],
  ["es", "Infiltración", "Baja calidad de imagen", "Directa · Resumen"],
])(
  "localizes %s metrics without changing API keys",
  async (locale, label, reason, tool) => {
    load.mockResolvedValue({
      ...empty,
      findings: { Infiltration: 1 },
      reasons: { "Poor image quality": 1 },
      tools: { "Direct · summary": 1 },
    });
    mount(locale);
    expect(await screen.findByText(label)).toBeTruthy();
    expect(screen.getByText(reason)).toBeTruthy();
    expect(screen.getByText(tool)).toBeTruthy();
  },
);

it("shows only the newest 50 events even with an older API", async () => {
  const recent = Array.from({ length: 60 }, (_, i) => ({
    time: "2026-01-01T00:00:00Z",
    study: "S" + i,
    kind: "Accepted",
    detail: "",
  }));
  load.mockResolvedValue({ ...empty, recent });
  mount("ko");
  await screen.findByText("활동 기록 · 최근 50건");
  expect(screen.getAllByRole("link")).toHaveLength(50);
  expect(screen.getByText("S49")).toBeTruthy();
  expect(screen.queryByText("S50")).toBeNull();
});

it("filters status within a study and exposes response codes only on demand", async () => {
  const recent = [200, 400, 422, 429, 500, 503, 201].map((status, i) => ({
    time: "2026-01-01T00:00:00Z",
    status,
    study: i === 6 ? "S1" : null,
    kind: "Analysis",
    detail: "",
    ms: 10,
  }));
  load.mockResolvedValue({ ...empty, recent });
  mount();
  const success = await screen.findByRole("button", { name: "Success" });
  expect(screen.queryByText("HTTP 200")).toBeNull();
  fireEvent.click(success);
  expect(await screen.findByRole("tooltip")).toBeTruthy();
  expect(screen.getByText("HTTP 200")).toBeTruthy();
  fireEvent.click(screen.getByText("Warning · 3"));
  for (const text of ["Invalid request", "Invalid input", "Rate limited"])
    expect(screen.getByText(text)).toBeTruthy();
  expect(screen.queryByText("Server error")).toBeNull();
  fireEvent.click(screen.getByText("Error · 2"));
  expect(screen.getByText("Server error")).toBeTruthy();
  expect(screen.getByText("Service unavailable")).toBeTruthy();
  fireEvent.mouseDown(screen.getByRole("combobox", { name: "Study" }));
  fireEvent.click(await screen.findByRole("option", { name: "S1" }));
  expect(screen.getByText("No events match these filters.")).toBeTruthy();
  fireEvent.click(screen.getByText("Success · 1"));
  expect(screen.getByRole("link", { name: "S1" })).toBeTruthy();
});

it("restricts the day chart without dropping saved decisions", async () => {
  load.mockResolvedValue({
    ...empty,
    volume: { "2001-01-01": 12 },
    decisions: { pending: 3 },
  });
  mount();
  fireEvent.mouseDown(
    await screen.findByRole("combobox", { name: "Period (UTC)" }),
  );
  fireEvent.click(await screen.findByRole("option", { name: "Today" }));
  expect(screen.queryByText("12")).toBeNull();
  expect(screen.getByText("Pending")).toBeTruthy();
});
