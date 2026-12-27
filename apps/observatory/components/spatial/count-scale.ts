export type CountStep = {
  min: number;
  max: number | null;
  label: string;
  dark: string;
  light: string;
};

export const COUNT_STEPS: CountStep[] = [
  { min: 0, max: 0, label: "0", dark: "#31443c", light: "#d5ddd6" },
  { min: 1, max: 9, label: "1–9", dark: "#6f8b72", light: "#8eaa90" },
  { min: 10, max: 39, label: "10–39", dark: "#c4a15a", light: "#c9a24a" },
  { min: 40, max: 99, label: "40–99", dark: "#d0893b", light: "#c4782e" },
  { min: 100, max: null, label: "100+", dark: "#d06a52", light: "#c25540" },
];

export function countStepFor(count: number): CountStep {
  const value = Number.isFinite(count) ? Math.max(0, count) : 0;
  return (
    COUNT_STEPS.find((step) => value >= step.min && (step.max == null || value <= step.max)) ?? COUNT_STEPS[0]
  );
}

export function countStepColor(count: number, theme: "dark" | "light"): string {
  const step = countStepFor(count);
  return theme === "light" ? step.light : step.dark;
}

export function countFillExpression(theme: "dark" | "light"): any[] {
  const color = (step: CountStep) => (theme === "light" ? step.light : step.dark);
  return [
    "step",
    ["coalesce", ["get", "incidentCount"], 0],
    color(COUNT_STEPS[0]),
    1,
    color(COUNT_STEPS[1]),
    10,
    color(COUNT_STEPS[2]),
    40,
    color(COUNT_STEPS[3]),
    100,
    color(COUNT_STEPS[4]),
  ];
}
