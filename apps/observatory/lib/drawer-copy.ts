/** Tokens longer than two characters, lowercased, for overlap checks. */
function tokens(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((token) => token.length > 2);
}

/**
 * Impact notes often restate the incident summary. Hide them when most of the
 * note tokens already appear in the summary so the drawer does not print the
 * same facts twice. Notes that add extra recorded facts stay visible.
 */
export function impactNotesCoveredBySummary(summary: string, notes: string) {
  const noteTokens = tokens(notes);
  if (!noteTokens.length) return true;
  const summaryTokens = new Set(tokens(summary));
  if (!summaryTokens.size) return false;
  const covered = noteTokens.filter((token) => summaryTokens.has(token)).length;
  return covered / noteTokens.length >= 0.85;
}

export function visibleImpactNotes(summary: string, notes: string | undefined) {
  const value = (notes || "").trim();
  if (!value) return "";
  return impactNotesCoveredBySummary(summary, value) ? "" : value;
}
