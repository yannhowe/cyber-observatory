CREATE TABLE organisations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  headquarters_market char(2) REFERENCES markets(code),
  sector text,
  is_demo boolean NOT NULL DEFAULT false
);

CREATE TABLE organisation_aliases (
  organisation_id uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  alias text NOT NULL,
  locale text NOT NULL,
  PRIMARY KEY (organisation_id, alias, locale)
);

CREATE TABLE incident_organisations (
  incident_id uuid NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  organisation_id uuid NOT NULL REFERENCES organisations(id),
  role text NOT NULL DEFAULT 'victim',
  PRIMARY KEY (incident_id, organisation_id)
);

CREATE TABLE entities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('actor','campaign','product','technology','category','technique')),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  claim_only boolean NOT NULL DEFAULT false
);

CREATE TABLE edges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_id uuid NOT NULL REFERENCES entities(id),
  to_id uuid NOT NULL REFERENCES entities(id),
  relation text NOT NULL,
  assertion_id uuid REFERENCES assertions(id),
  status text NOT NULL DEFAULT 'published',
  version integer NOT NULL DEFAULT 1
);

CREATE TABLE frameworks (
  id text PRIMARY KEY,
  scheme text NOT NULL,
  release text NOT NULL,
  usage_terms text NOT NULL,
  pinned_at date NOT NULL
);

CREATE TABLE terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  framework_id text NOT NULL REFERENCES frameworks(id),
  external_id text NOT NULL,
  name text NOT NULL,
  tactic text,
  deprecated boolean NOT NULL DEFAULT false,
  canonical_url text NOT NULL,
  UNIQUE (framework_id, external_id)
);

CREATE TABLE mappings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  technique_term_id uuid NOT NULL REFERENCES terms(id),
  capability text NOT NULL,
  category text NOT NULL,
  function text NOT NULL,
  rationale text NOT NULL,
  limitations text NOT NULL,
  reviewer text NOT NULL,
  provenance text NOT NULL
);

CREATE TABLE incident_terms (
  incident_id uuid NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  term_id uuid NOT NULL REFERENCES terms(id),
  mode text NOT NULL CHECK (mode IN ('observed','inferred','unknown')),
  assertion_id uuid REFERENCES assertions(id),
  PRIMARY KEY (incident_id, term_id, mode)
);

CREATE TABLE vulnerabilities (
  cve_id text PRIMARY KEY,
  cwe text,
  vendor text,
  product text,
  advisory_url text,
  cvss_version text,
  cvss_vector text,
  cvss_score numeric,
  kev_date date,
  is_demo boolean NOT NULL DEFAULT false
);

CREATE TABLE score_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cve_id text NOT NULL REFERENCES vulnerabilities(cve_id),
  kind text NOT NULL CHECK (kind IN ('cvss','epss')),
  as_of date NOT NULL,
  score numeric,
  vector text,
  UNIQUE (cve_id, kind, as_of)
);

CREATE TABLE incident_cves (
  incident_id uuid NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  cve_id text NOT NULL REFERENCES vulnerabilities(cve_id),
  regional_evidence boolean NOT NULL DEFAULT false,
  PRIMARY KEY (incident_id, cve_id)
);

CREATE TABLE reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES incidents(id),
  decision text NOT NULL,
  actor text NOT NULL,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE merges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_incident_id uuid NOT NULL REFERENCES incidents(id),
  target_incident_id uuid NOT NULL REFERENCES incidents(id),
  redirect_slug text NOT NULL,
  undo jsonb NOT NULL,
  active boolean NOT NULL DEFAULT true,
  actor text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  status text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  reason text
);

CREATE TABLE reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL,
  period_start date NOT NULL,
  period_end date NOT NULL,
  market char(2),
  status text NOT NULL CHECK (status IN ('draft','published','corrected')),
  title text NOT NULL,
  body text NOT NULL,
  published_at timestamptz
);

CREATE TABLE snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid REFERENCES reports(id),
  filter_json jsonb NOT NULL,
  metric_version text NOT NULL,
  as_of timestamptz NOT NULL DEFAULT now(),
  counts jsonb NOT NULL
);

CREATE TABLE snapshot_members (
  snapshot_id uuid NOT NULL REFERENCES snapshots(id) ON DELETE CASCADE,
  incident_id uuid NOT NULL REFERENCES incidents(id),
  revision integer NOT NULL,
  PRIMARY KEY (snapshot_id, incident_id)
);

CREATE TABLE translations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  revision integer NOT NULL,
  locale text NOT NULL,
  model_version text NOT NULL,
  input_hash text NOT NULL,
  body text NOT NULL,
  status text NOT NULL CHECK (status IN ('ready','stale','unavailable')),
  UNIQUE (incident_id, revision, locale, model_version)
);

CREATE TABLE backfill_windows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  market char(2) NOT NULL REFERENCES markets(code),
  month date NOT NULL,
  state text NOT NULL CHECK (state IN ('attempted','partial','unavailable','reviewed','pending')),
  notes text,
  UNIQUE (market, month)
);

CREATE TABLE outbox_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL,
  payload jsonb NOT NULL,
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE discovery_candidates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  url text NOT NULL,
  market char(2) REFERENCES markets(code),
  status text NOT NULL DEFAULT 'pending',
  notes text
);

CREATE TABLE issue_sink (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fingerprint text NOT NULL UNIQUE,
  title text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX edges_from_idx ON edges (from_id);
CREATE INDEX edges_to_idx ON edges (to_id);
CREATE INDEX incident_terms_term_idx ON incident_terms (term_id, incident_id);
CREATE INDEX org_alias_idx ON organisation_aliases (alias);

CREATE VIEW public_organisations AS
SELECT o.id, o.slug, o.name, o.headquarters_market, o.sector
FROM organisations o
WHERE demo_visible(o.is_demo)
  AND EXISTS (
    SELECT 1 FROM incident_organisations io
    JOIN public_incidents i ON i.id = io.incident_id
    WHERE io.organisation_id = o.id
  );

CREATE VIEW public_entities AS
SELECT id, kind, slug, name, claim_only FROM entities;

CREATE VIEW public_edges AS
SELECT e.id, e.from_id, e.to_id, e.relation, e.assertion_id, e.version
FROM edges e
WHERE e.status = 'published';

CREATE VIEW public_mappings AS
SELECT id, technique_term_id, capability, category, function, rationale, limitations, provenance
FROM mappings;

CREATE VIEW public_incident_terms AS
SELECT t.incident_id, t.term_id, t.mode, t.assertion_id
FROM incident_terms t
JOIN public_incidents i ON i.id = t.incident_id;

CREATE VIEW public_vulnerabilities AS
SELECT cve_id, cwe, vendor, product, advisory_url, cvss_version, cvss_vector, cvss_score, kev_date
FROM vulnerabilities
WHERE demo_visible(is_demo);

CREATE VIEW public_incident_cves AS
SELECT c.incident_id, c.cve_id, c.regional_evidence
FROM incident_cves c
JOIN public_incidents i ON i.id = c.incident_id;

GRANT SELECT ON public_organisations, public_entities, public_edges, public_mappings,
  public_incident_terms, public_vulnerabilities, public_incident_cves, terms, frameworks,
  score_history, organisation_aliases, incident_organisations, reports, snapshots, snapshot_members
  TO sena_public;
GRANT SELECT, INSERT, UPDATE ON organisations, organisation_aliases, incident_organisations,
  entities, edges, frameworks, terms, mappings, incident_terms, vulnerabilities, score_history,
  incident_cves, reviews, merges, status_history, reports, snapshots, snapshot_members,
  translations, backfill_windows, outbox_events, discovery_candidates, issue_sink
  TO sena_reviewer;
GRANT SELECT, INSERT, UPDATE ON reports, snapshots, snapshot_members, translations, outbox_events, jobs
  TO sena_reporting;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO sena_reviewer;
