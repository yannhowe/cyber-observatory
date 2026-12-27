export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function present(value: string | null | undefined): string {
  return value?.trim() ? value.trim() : "";
}

export function joinPresent(values: Array<string | null | undefined>, sep = ", "): string {
  return values.map((value) => present(value)).filter(Boolean).join(sep);
}
