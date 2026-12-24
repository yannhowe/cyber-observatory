// Anomaly publication stays disabled until the owner accepts the methodology gates.
export const GATES = {
  enabled: false,
  minHistoryMonths: 6,
  minSample: 8,
  baseline: "trailing equivalent window",
  multipleComparison: "publish only the single largest market deviation after the gates pass",
};

export function evaluate(series) {
  if (!GATES.enabled) return { status: "disabled", reason: "owner has not enabled anomaly alerts" };
  if (series.length < GATES.minHistoryMonths) return { status: "insufficient", reason: "sparse series" };
  return { status: "ready" };
}
