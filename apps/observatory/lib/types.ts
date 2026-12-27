export type SourceRef = {
  title: string;
  url: string;
  publisher: string;
};

export type TaxonomyRef = {
  type: string;
  id: string;
  label: string;
  mode?: string;
};

export type PostMortemRef = {
  title: string;
  url: string;
  publisher: string;
  summary: string;
};

export type CveEnrichment = {
  id: string;
  vendor: string;
  product: string;
  cvssScore: number | null;
  cvssVector: string;
  kevDate: string;
  epssScore: number | null;
  epssAsOf: string;
};

export type TechnicalDetails = {
  initialAccess: string;
  attackVector: string;
  malwareFamily: string;
  ransomwareGroup: string;
  exploitedCves: string[];
  cveEnrichment: CveEnrichment[];
  mitreTechniques: TaxonomyRef[];
  affectedSystems: string[];
  impactNotes: string;
  postMortems: PostMortemRef[];
};

export type GeoPoint = {
  market: string;
  lat: number | null;
  lon: number | null;
};

export type Citation = {
  locator: string;
  stance: string;
  predicate: string;
  value: string;
  title: string;
  url: string;
  publisher: string;
};

export type OrganisationRef = {
  id: string;
  name: string;
  sector: string;
};

export type Incident = {
  id: string;
  name: string;
  markets: string[];
  sectors: string[];
  eventTypes: string[];
  severity: string;
  confidence: string;
  occurredAt: string;
  summary: string;
  sources: SourceRef[];
  taxonomy: TaxonomyRef[];
  actors: string[];
  cves: string[];
  geo: GeoPoint[];
  status: string;
  severityRationale: string;
  organisations: OrganisationRef[];
  citations: Citation[];
  technicalDetails: TechnicalDetails;
};

export type Market = {
  code: string;
  name: string;
  incidentCount: number;
  severityBreakdown: {
    critical: number;
    high: number;
    medium: number;
    low: number;
    unspecified: number;
  };
  lat: number;
  lon: number;
};

export type GraphNode = {
  id: string;
  type: string;
  label: string;
  meta: Record<string, unknown>;
};

export type GraphEdge = {
  source: string;
  target: string;
  type: string;
  weight: number;
};

export type GraphData = {
  nodes: GraphNode[];
  edges: GraphEdge[];
};

export type TimelineBucket = {
  date: string;
  count: number;
  incidentIds: string[];
};

export type TimelineData = {
  granularity: string;
  buckets: TimelineBucket[];
};

export type ObservatoryMeta = {
  generatedAt: string;
  basePath: string;
  marketCount: number;
  incidentCount: number;
  schemaVersion: string;
  source: string;
  notes: string[];
};

export type ObservatoryData = {
  incidents: Incident[];
  markets: Market[];
  graph: GraphData;
  timeline: TimelineData;
  meta: ObservatoryMeta;
};

export type FilterState = {
  query: string;
  markets: string[];
  sectors: string[];
  eventTypes: string[];
  severities: string[];
  confidences: string[];
  from: string;
  to: string;
  asOf: string;
  playbackDate: string;
  industry: string[];
  location: string[];
};

export type VizSelection = {
  kind: "incident" | "market" | "node";
  id: string;
};

export type VizProps = {
  data: ObservatoryData;
  filters: FilterState;
  onSelect: (selection: VizSelection) => void;
  timeMs: number;
  playing: boolean;
};

export type PresetView = "overview" | "map" | "graph" | "explorer" | "brief";

export type Persona = "analyst" | "cloud-se" | "customer";

export type Baseline = "peer" | "global";

export type SessionState = {
  view: PresetView;
  persona: Persona;
  baseline: Baseline;
  filters: FilterState;
  incidentId: string;
};
