import { FINAL_LABEL_OPTIONS, isNormalPrediction, type ClinicalReview } from "../../types/study";

export function overrideOptions(prediction: string) {
  return FINAL_LABEL_OPTIONS.filter(label =>
    label !== prediction && !(isNormalPrediction(prediction) && isNormalPrediction(label))
  );
}

export function overrideDraft(prediction: string, review?: ClinicalReview | null) {
  const previous = review?.decision === "overridden" ? review.finalLabel : "";
  return {
    label: overrideOptions(prediction).find(label => label === previous) ?? "",
    note: review?.note ?? "",
  };
}

// Accept must never submit text from a cancelled override draft.
export function acceptedReview(saved?: ClinicalReview | null) {
  return { decision: "accepted" as const, note: saved?.note ?? "" };
}
