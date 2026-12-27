export function dateToMs(value: string) {
  if (!value) return 0;
  return Date.parse(`${value}T00:00:00Z`);
}

export function msToDate(value: number) {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 10);
}

export function addDays(value: string, days: number) {
  const next = new Date(dateToMs(value) + days * 86_400_000);
  return next.toISOString().slice(0, 10);
}

export function clampDate(value: string, min: string, max: string) {
  if (!value) return max || min;
  if (min && value < min) return min;
  if (max && value > max) return max;
  return value;
}

export function eachDay(min: string, max: string) {
  if (!min || !max) return [];
  const days: string[] = [];
  let cursor = min;
  while (cursor <= max) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return days;
}
