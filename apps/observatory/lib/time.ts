export function dateToMs(value: string) {
  if (!value) return 0;
  return Date.parse(`${value}T00:00:00Z`);
}

export function msToDate(value: number) {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 10);
}

function clampDate(value: string, min: string, max: string) {
  if (!value) return max || min;
  if (min && value < min) return min;
  if (max && value > max) return max;
  return value;
}

export type DateWindowChange = "from" | "to" | "both";

export function clampDateWindow(
  from: string,
  to: string,
  min: string,
  max: string,
  changed: DateWindowChange = "both",
) {
  let start = clampDate(from || min, min, max);
  let end = clampDate(to || max, min, max);
  if (start > end) {
    if (changed === "from") start = end;
    else if (changed === "to") end = start;
    else end = start;
  }
  return { from: start, to: end };
}

export function persistWindowBound(value: string, bound: string) {
  if (!value || value === bound) return "";
  return value;
}
