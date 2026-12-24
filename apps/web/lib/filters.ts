export const MARKETS = ["SG","MY","TH","ID","PH","VN","TW","HK","KR","JP","AU","NZ","KH"] as const;

export type Filters = {
  from: string;
  to: string;
  dateBasis: string;
  markets: string[];
  sector: string[];
  organisation: string[];
  eventType: string[];
  vector: string[];
  verification: string[];
  evidenceMode: string[];
  actor: string[];
  cloud: string[];
  product: string[];
  cve: string[];
  technique: string[];
  granularity: string;
  members: string[];
};

const KEYS = ["market","sector","organisation","eventType","vector","verification","evidenceMode","actor","cloud","product","cve","technique"] as const;

function list(value: string | string[] | undefined) {
  if (!value) return [];
  const raw = Array.isArray(value) ? value.join(",") : value;
  return raw.split(",").map((part) => part.trim()).filter(Boolean).slice(0, 40);
}

export function parseFilters(params: Record<string, string | string[] | undefined>): Filters {
  return {
    from: typeof params.from === "string" ? params.from : "2026-01-01",
    to: typeof params.to === "string" ? params.to : "2027-01-01",
    dateBasis: typeof params.dateBasis === "string" ? params.dateBasis : "disclosure",
    markets: list(params.market).filter((m) => (MARKETS as readonly string[]).includes(m)),
    sector: list(params.sector),
    organisation: list(params.organisation),
    eventType: list(params.eventType),
    vector: list(params.vector),
    verification: list(params.verification),
    evidenceMode: list(params.evidenceMode),
    actor: list(params.actor),
    cloud: list(params.cloud),
    product: list(params.product),
    cve: list(params.cve),
    technique: list(params.technique),
    granularity: params.granularity === "day" ? "day" : "month",
    members: list(params.member),
  };
}

export function inactiveFilters(filters: Filters) {
  const notes: string[] = [];
  if (filters.sector.length) notes.push("Sector filters apply only where a published organisation sector is recorded.");
  if (filters.actor.length) notes.push("Actor filters include assessed links only; claims stay separate.");
  if (filters.cloud.length) notes.push("Cloud filters require an evidenced cloud assertion.");
  if (filters.members.length) notes.push("Chart selection limits the table to the records behind that mark.");
  return notes;
}

export function toQuery(filters: Filters) {
  const q = new URLSearchParams();
  q.set("from", filters.from);
  q.set("to", filters.to);
  q.set("dateBasis", filters.dateBasis);
  q.set("granularity", filters.granularity);
  const map: Record<string, string[]> = {
    market: filters.markets,
    sector: filters.sector,
    organisation: filters.organisation,
    eventType: filters.eventType,
    vector: filters.vector,
    verification: filters.verification,
    evidenceMode: filters.evidenceMode,
    actor: filters.actor,
    cloud: filters.cloud,
    product: filters.product,
    cve: filters.cve,
    technique: filters.technique,
  };
  for (const key of KEYS) {
    const values = map[key === "market" ? "market" : key];
    if (values?.length) q.set(key, values.join(","));
  }
  if (filters.members.length) q.set("member", filters.members.join(","));
  return q.toString();
}

export function drillHref(filters: Filters, members: string[], extra: Record<string, string> = {}) {
  const next = { ...filters, members };
  const query = toQuery(next);
  const params = new URLSearchParams(query);
  for (const [key, value] of Object.entries(extra)) params.set(key, value);
  return `/incidents?${params.toString()}`;
}
