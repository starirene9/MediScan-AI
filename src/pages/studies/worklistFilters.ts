import {
  effectiveFindingLabel,
  isNormalPrediction,
  type Study,
} from "../../types/study";

export function filterStudies(
  studies: Study[],
  term: string,
  status: string,
  days: number,
  byScore: boolean,
  now = new Date(),
) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - days + 1);
  const query = term.trim().toLowerCase();
  const rows = studies.filter((s) => {
    if (days && Date.parse(s.uploadedAt) < start.getTime()) return false;
    if (status === "abnormal" && isNormalPrediction(effectiveFindingLabel(s)))
      return false;
    if (
      status &&
      status !== "abnormal" &&
      (s.review?.decision ?? "pending") !== status
    )
      return false;
    return [
      s.patientName,
      s.id,
      s.prediction.label,
      effectiveFindingLabel(s),
    ].some((value) =>
      value.toLowerCase().replace(/_/g, " ").includes(query.replace(/_/g, " ")),
    );
  });
  return byScore
    ? rows.sort((a, b) => b.prediction.confidence - a.prediction.confidence)
    : rows;
}
