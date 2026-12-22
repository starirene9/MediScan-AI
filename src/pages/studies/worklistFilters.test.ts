import { it, expect } from "vitest";
import { filterStudies } from "./worklistFilters";
import type { Study } from "../../types/study";
const base: Study = {
  id: "A",
  patientId: "1",
  patientName: "Demo",
  age: 22,
  gender: "Unknown",
  modality: "DX",
  uploadedAt: "2026-12-16T00:00:00",
  status: "Pending",
  prediction: { label: "Pleural_Thickening", confidence: 0.5 },
  imageUrl: "",
  gradCamUrl: null,
  notes: "",
};
const reviewed: Study = {
  ...base,
  id: "B",
  uploadedAt: "2026-12-15T23:59:00",
  prediction: { label: "Mass", confidence: 0.9 },
  review: {
    decision: "overridden",
    finalLabel: "Normal",
    note: "",
    reviewedAt: "2026-12-17",
  },
};
const rows = [base, reviewed];
const query = (status = "", term = "", days = 0, score = false) =>
  filterStudies(
    rows,
    term,
    status,
    days,
    score,
    new Date(2026, 11, 22, 14),
  ).map((row) => row.id);
it("uses final labels for abnormal totals", () =>
  expect(query("abnormal")).toEqual(["A"]));
it("matches override status and final label together", () =>
  expect(query("overridden", "normal")).toEqual(["B"]));
it("matches multiword labels", () =>
  expect(query("pending", "pleural thickening")).toEqual(["A"]));
it("includes the first day of the period", () =>
  expect(query("", "", 7)).toEqual(["A"]));
it("sorts without mutating input", () => {
  expect(query("", "", 0, true)).toEqual(["B", "A"]);
  expect(query()).toEqual(["A", "B"]);
});
