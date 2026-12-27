export const CONTROL_CATEGORIES = [
  { id: "cloud-cspm", label: "Cloud / CSPM" },
  { id: "endpoint-edr", label: "Endpoint / EDR" },
  { id: "network", label: "Network" },
  { id: "application", label: "Application" },
  { id: "identity-iam", label: "Identity / IAM" },
  { id: "third-party", label: "Third-Party / Supply Chain" },
] as const;

export const UNCLASSIFIED_CONTROL = "unclassified";

export function controlCategoryLabel(id: string) {
  if (!id || id === UNCLASSIFIED_CONTROL) return "Unclassified";
  return CONTROL_CATEGORIES.find((row) => row.id === id)?.label ?? id;
}

export function incidentControlCategories(categories: string[] | undefined) {
  return (categories ?? []).filter(Boolean);
}
