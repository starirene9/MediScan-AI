import { describe, expect, it } from "vitest";
import { acceptedReview, overrideDraft, overrideOptions } from "./reviewDraft";

describe("clinical review", () => {
  it("accepts with only the persisted note after a cancelled edit", () => {
    const saved = {decision: "overridden" as const, finalLabel: "Mass", note: "kept", reviewedAt: "2026-01-01"};
    const draft = overrideDraft("Normal", saved);
    draft.note = "discarded";
    expect(acceptedReview(saved)).toEqual({decision: "accepted", note: "kept"});
    expect(acceptedReview().note).toBe("");
  });
  it.each(["Normal", "No Finding", "Mass"])("starts without a proposed override for %s", prediction => {
    expect(overrideDraft(prediction)).toEqual({ label: "", note: "" });
    expect(overrideOptions(prediction)).not.toContain(prediction);
  });
  it("excludes equivalent normal labels", () => {
    expect(overrideOptions("No Finding")).not.toContain("Normal");
  });
  it("restores the saved decision and note when reopening an override", () => {
    const review = {decision: "overridden" as const, finalLabel: "Mass", note: "saved", reviewedAt: "2026-01-01"};
    expect(overrideDraft("Normal", review)).toEqual({label: "Mass", note: "saved"});
    expect(overrideDraft("Mass", review).label).toBe("");
  });
});
