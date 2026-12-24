// @vitest-environment jsdom
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, it, expect, vi } from "vitest";
import { IntlProvider } from "react-intl";
import ReportPanel from "./ReportPanel";

const findings = [{ name: "Mass", positive: true, score: 0.6, threshold: 0.5 }];
const original = {
  findings: "The model flagged Mass (60.00%).",
  impression: "Verify the finding.",
  limitations: "Independent review required.",
};
const draft = {
  id: "a",
  original,
  source: "template",
  createdAt: "2026-01-01T00:00:00Z",
};
function panel(saved = false) {
  render(
    <IntlProvider locale="en">
      <ReportPanel
        notes="Mild RLL opacity"
        studyId={saved ? "S001" : undefined}
        prediction={{ label: "Mass", confidence: 0.6, findings }}
      />
    </IntlProvider>,
  );
}
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("sends only notes to the app server and keeps temporary edits out of the API", async () => {
  const api = vi.fn().mockResolvedValue(Response.json(draft));
  vi.stubGlobal("fetch", api);
  panel();
  fireEvent.click(screen.getByText("Generate structured report"));
  fireEvent.click(await screen.findByText("Edit draft"));
  const box = screen.getByRole("textbox", { name: "impression" });
  fireEvent.change(box, { target: { value: "  " } });
  expect(screen.getByText("Apply changes").closest("button")?.disabled).toBe(
    true,
  );
  fireEvent.change(box, { target: { value: "Reviewer amendment" } });
  fireEvent.click(screen.getByText("Apply changes"));
  fireEvent.click(await screen.findByText("Compare original"));
  expect(screen.getByText(original.impression)).toBeTruthy();
  fireEvent.click(screen.getByText("Mark reviewed"));
  expect(screen.getByText("Reviewed")).toBeTruthy();
  expect(screen.getByText("Reviewer amendment")).toBeTruthy();
  expect(api).toHaveBeenCalledTimes(1);
  expect(JSON.parse(api.mock.calls[0][1].body)).toEqual({
    notes: "Mild RLL opacity",
  });
});

it("identifies local rules and preserves unsupported notes for review", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        Response.json({ ...draft, source: "template", reason: "manual" }),
      ),
  );
  panel();
  fireEvent.click(screen.getByText("Generate structured report"));
  expect(await screen.findByText(/Original wording retained/)).toBeTruthy();
  expect(screen.getByText(/^Rule-based draft ·/)).toBeTruthy();
});

it("reopens the reviewed copy without regenerating", async () => {
  const api = vi
    .fn()
    .mockResolvedValue(
      Response.json([
        { ...draft, final: { ...original, impression: "Saved edit" } },
      ]),
    );
  vi.stubGlobal("fetch", api);
  panel(true);
  expect(await screen.findByText("Saved edit")).toBeTruthy();
  expect(screen.queryByText("Edit draft")).toBeNull();
  expect(api).toHaveBeenCalledTimes(1);
});

it("blocks review if notes changed after generation", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(Response.json({ ...draft, notes: "No PTX" })),
  );
  render(
    <IntlProvider locale="en">
      <ReportPanel
        example="No PTX"
        prediction={{ label: "Mass", confidence: 0.6, findings }}
      />
    </IntlProvider>,
  );
  fireEvent.click(screen.getByText("Generate structured report"));
  await screen.findByText("Mark reviewed");
  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: "Mild LLL opacity" },
  });
  expect(screen.getByText("Mark reviewed").closest("button")?.disabled).toBe(
    true,
  );
  expect(screen.getByText(/Notes changed/)).toBeTruthy();
});
