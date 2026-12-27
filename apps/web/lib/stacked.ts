export type StackMode = "country" | "industry";

export type StackIncident = {
  id: string;
  slug: string;
  month: string;
  markets: string[];
  sectors: string[];
};

export type StackedSeries = {
  months: string[];
  categories: string[];
  values: Record<string, number[]>;
  members: Record<string, string[][]>;
};

const OTHER = "Other";
const UNSPECIFIED = "Unspecified";
const MULTIPLE = "Multiple";
const TOP_N = 8;

export function monthKeys(from: string, to: string) {
  const start = from.slice(0, 7);
  const end = to.slice(0, 7);
  if (!start || !end || start > end) return [];
  const keys: string[] = [];
  let year = Number(start.slice(0, 4));
  let month = Number(start.slice(5, 7));
  const endYear = Number(end.slice(0, 4));
  const endMonth = Number(end.slice(5, 7));
  while (year < endYear || (year === endYear && month <= endMonth)) {
    keys.push(`${year}-${String(month).padStart(2, "0")}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return keys;
}

function categoryFor(incident: StackIncident, mode: StackMode) {
  if (mode === "country") {
    const markets = [...new Set(incident.markets.filter(Boolean))];
    if (!markets.length) return UNSPECIFIED;
    if (markets.length > 1) return MULTIPLE;
    return markets[0];
  }
  return incident.sectors.find(Boolean) || UNSPECIFIED;
}

export function monthlyStacked(incidents: StackIncident[], mode: StackMode, from: string, to: string): StackedSeries {
  const months = monthKeys(from, to);
  const totals = new Map<string, number>();
  const assigned = incidents.map((incident) => {
    const category = categoryFor(incident, mode);
    totals.set(category, (totals.get(category) ?? 0) + 1);
    return { incident, category };
  });
  const ranked = [...totals.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([key]) => key);
  const named = ranked.filter((key) => key !== UNSPECIFIED && key !== MULTIPLE);
  const keep = new Set(named.slice(0, TOP_N));
  if (ranked.includes(MULTIPLE) && keep.size < TOP_N) keep.add(MULTIPLE);
  if (ranked.includes(UNSPECIFIED) && keep.size < TOP_N) keep.add(UNSPECIFIED);
  const categories = [
    ...named.filter((key) => keep.has(key)),
    ...(keep.has(MULTIPLE) ? [MULTIPLE] : []),
    ...(keep.has(UNSPECIFIED) ? [UNSPECIFIED] : []),
  ];
  if (ranked.some((key) => !keep.has(key))) categories.push(OTHER);

  const values: Record<string, number[]> = {};
  const members: Record<string, string[][]> = {};
  for (const category of categories) {
    values[category] = months.map(() => 0);
    members[category] = months.map(() => []);
  }
  const monthIndex = new Map(months.map((month, index) => [month, index]));
  for (const row of assigned) {
    const index = monthIndex.get(row.incident.month);
    if (index == null) continue;
    const key = keep.has(row.category) ? row.category : OTHER;
    values[key][index] += 1;
    members[key][index].push(row.incident.slug);
  }
  return { months, categories, values, members };
}
