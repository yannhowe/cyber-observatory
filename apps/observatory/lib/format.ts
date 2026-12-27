export function severityLabel(severity: string) {
  return severity || "unspecified";
}

export function formatDate(value: string) {
  if (!value) return "undated";
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}
