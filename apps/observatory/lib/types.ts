export type SourceRef = {
  title: string;
  url: string;
  publisher: string;
  reportCode: string;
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
  reportCode: string;
};

export type OrganisationRef = {
  id: string;
  name: string;
  sector: string;
};

export type PublicCodeRedirect = {
  retiredCode: string;
  retiredSlug: string;
  kind: string;
  survivorId: string;
  survivorCode: string;
  survivorSlug: string;
  reason: string;
};

export type Incident = {
  id: string;
  incidentCode: string;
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
  controlCategories: string[];
  affectedIndividuals: number | null;
  affectedIndividualsNote: string;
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
  sourceCount: number;
  notes: string[];
  redirects: PublicCodeRedirect[];
};

export type CrawlSourceStatus = "active" | "partial" | "unavailable";

export type CrawlSourceCategory = "CERT" | "Regulator" | "News" | "Dataset" | "Aggregator";

export type CrawlSource = {
  id: string;
  name: string;
  market: string;
  category: CrawlSourceCategory;
  status: CrawlSourceStatus;
  url: string;
};

export type ObservatoryData = {
  incidents: Incident[];
  markets: Market[];
  graph: GraphData;
  timeline: TimelineData;
  sources: CrawlSource[];
  meta: ObservatoryMeta;
};

export type RegionScope = "jpac";

export type FilterState = {
  query: string;
  markets: string[];
  sectors: string[];
  eventTypes: string[];
  confidences: string[];
  from: string;
  to: string;
  asOf: string;
  playbackDate: string;
  industry: string[];
  location: string[];
  region: RegionScope;
  controlCategories: string[];
};

export type VizSelection =
  | { kind: "incident" | "market" | "node"; id: string }
  | { kind: "group"; title: string; subtitle?: string; incidentIds: string[]; slice?: string };

export type VizProps = {
  data: ObservatoryData;
  filters: FilterState;
  onSelect: (selection: VizSelection) => void;
  timeMs: number;
  playing: boolean;
};

export type PresetView = "spatial" | "analytics" | "graph" | "directory";

export type SpatialSurface = "both" | "globe" | "map";

export type StackMode = "country" | "industry";

export type BreakdownMode = "countries" | "industries" | "attack-types" | "control-categories" | "actors";

export type SankeyMode = "country-industry-event" | "actor-industry-country" | "country-industry-control";

export type GraphScope = "focused" | "top100" | "all";

export type DirectoryTab = "incidents" | "companies" | "adversaries" | "reports";

export type SortDirection = "asc" | "desc";

export type DrawerLens = "evidence" | "brief";

export type DrawerGroupKind = "company" | "adversary" | "sector" | "event";

export type SessionState = {
  view: PresetView;
  filters: FilterState;
  incidentId: string;
  spatial: SpatialSurface;
  stack: StackMode;
  sankey: SankeyMode;
  breakdown: BreakdownMode;
  unclassified: boolean;
  slice: string;
  sliceTitle: string;
  graph: GraphScope;
  node: string;
  graphQuery: string;
  graphTypes: string[];
  directoryTab: DirectoryTab;
  directoryQuery: string;
  directorySort: string;
  directoryDir: SortDirection;
  country: string;
  groupKind: DrawerGroupKind | "";
  groupKey: string;
  lens: DrawerLens;
};
