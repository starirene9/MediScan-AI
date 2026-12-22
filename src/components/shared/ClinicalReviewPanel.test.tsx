// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { IntlProvider } from "react-intl";
import { messages } from "../../locales/messages";
import type { ClinicalReview, Study } from "../../types/study";
import ClinicalReviewPanel from "./ClinicalReviewPanel";

afterEach(() => {
  cleanup();
});

function syntheticStudy(review: ClinicalReview | null = null): Study {
  return {
    id: "study-synthetic",
    patientId: "patient-synthetic",
    patientName: "Synthetic Patient",
    age: 42,
    gender: "F",
    modality: "CR",
    uploadedAt: "2026-01-01T00:00:00.000Z",
    status: review ? "Reviewed" : "Pending",
    prediction: { label: "Normal", confidence: 0.9 },
    imageUrl: "synthetic-image",
    gradCamUrl: null,
    notes: "",
    review,
  };
}

const savedOverride: ClinicalReview = {
  decision: "overridden",
  finalLabel: "Mass",
  note: "kept",
  reviewedAt: "2026-01-01T12:00:00.000Z",
};

function renderPanel(
  study: Study,
  onSubmit: (payload: {
    decision: "accepted" | "overridden";
    finalLabel?: string;
    note?: string;
  }) => Promise<void> | void,
  allowChange = false,
) {
  render(
    <IntlProvider locale="en" messages={messages.en}>
      <ClinicalReviewPanel study={study} allowChange={allowChange} onSubmit={onSubmit} />
    </IntlProvider>,
  );
}

function chooseFinalLabel(label: string) {
  fireEvent.mouseDown(screen.getByRole("combobox", { name: /Final label/ }));
  fireEvent.click(screen.getByRole("option", { name: label }));
}

function noteField() {
  const field = screen.getByLabelText("Review note");
  if (!(field instanceof HTMLTextAreaElement)) {
    throw new Error("Review note is not a textarea");
  }
  return field;
}

describe("ClinicalReviewPanel", () => {
  it("disables save on a new override until a different label is chosen", () => {
    const onSubmit = vi.fn();
    renderPanel(syntheticStudy(), onSubmit);

    fireEvent.click(screen.getByRole("button", { name: "Override label" }));

    const save = screen.getByRole("button", { name: "Save override" });
    expect(save instanceof HTMLButtonElement && save.disabled).toBe(true);
    expect(noteField().value).toBe("");
    fireEvent.click(save);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits the persisted note when an override is cancelled and then accepted", async () => {
    const onSubmit = vi.fn();
    renderPanel(syntheticStudy(savedOverride), onSubmit, true);

    fireEvent.click(screen.getByRole("button", { name: "Change review" }));
    fireEvent.click(screen.getByRole("button", { name: "Override label" }));
    chooseFinalLabel("Nodule");
    fireEvent.change(noteField(), { target: { value: "discarded" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.click(screen.getByRole("button", { name: "Accept AI result" }));
    await act(async () => {
      await Promise.resolve();
    });

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({ decision: "accepted", note: "kept" });
  });

  it("reopens a saved override with its label and note", () => {
    renderPanel(syntheticStudy(savedOverride), vi.fn(), true);

    fireEvent.click(screen.getByRole("button", { name: "Change review" }));
    fireEvent.click(screen.getByRole("button", { name: "Override label" }));

    expect(screen.getByRole("combobox", { name: /Final label/ }).textContent?.trim()).toBe("Mass");
    expect(noteField().value).toBe("kept");
  });

  it("keeps the override draft when save is rejected", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error("save failed"));
    renderPanel(syntheticStudy(), onSubmit);

    fireEvent.click(screen.getByRole("button", { name: "Override label" }));
    chooseFinalLabel("Nodule");
    fireEvent.change(noteField(), { target: { value: "  keep draft  " } });
    fireEvent.click(screen.getByRole("button", { name: "Save override" }));

    expect(await screen.findByText("save failed")).toBeTruthy();
    expect(onSubmit).toHaveBeenCalledWith({
      decision: "overridden",
      finalLabel: "Nodule",
      note: "keep draft",
    });
    expect(screen.queryByRole("button", { name: "Accept AI result" })).toBeNull();
    expect(screen.getByRole("combobox", { name: /Final label/ }).textContent?.trim()).toBe("Nodule");
    expect(noteField().value).toBe("  keep draft  ");
  });
});
