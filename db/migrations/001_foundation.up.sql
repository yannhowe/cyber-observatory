CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE app_settings (
  key text PRIMARY KEY,
  value text NOT NULL
);
INSERT INTO app_settings (key, value) VALUES
  ('environment', 'demo'),
  ('allow_demo', 'on'),
  ('metric_version', '1'),
  ('data_revision', '1');

CREATE TABLE markets (
  code char(2) PRIMARY KEY,
  name text NOT NULL,
  languages text[] NOT NULL,
  timezone text NOT NULL
);

CREATE TABLE sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  publisher text NOT NULL,
  canonical_domain text NOT NULL,
  feed_url text NOT NULL,
  method text NOT NULL CHECK (method IN ('rss','atom','json','html','api')),
  language text NOT NULL,
  rights text NOT NULL,
  approval text NOT NULL CHECK (approval IN ('pending','approved','rejected','unavailable')),
  schedule_minutes integer NOT NULL DEFAULT 360,
  health text NOT NULL DEFAULT 'unverified',
  last_success_at timestamptz,
  etag text,
  cursor text,
  notes text,
  is_demo boolean NOT NULL DEFAULT false,
  UNIQUE (canonical_domain, feed_url)
);

CREATE TABLE source_markets (
  source_id uuid NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
  market char(2) NOT NULL REFERENCES markets(code),
  PRIMARY KEY (source_id, market)
);

CREATE TABLE fetch_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid NOT NULL REFERENCES sources(id),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  http_status integer,
  cursor text,
  outcome text NOT NULL DEFAULT 'started',
  error_class text
);

CREATE TABLE articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid NOT NULL REFERENCES sources(id),
  canonical_url text NOT NULL,
  original_url text NOT NULL,
  title text NOT NULL,
  original_language text NOT NULL,
  published_at timestamptz,
  published_tz text,
  published_precision text NOT NULL DEFAULT 'day',
  fetched_at timestamptz NOT NULL DEFAULT now(),
  content_hash text NOT NULL,
  syndication_family text,
  source_role text NOT NULL DEFAULT 'report',
  is_demo boolean NOT NULL DEFAULT false,
  UNIQUE (canonical_url, content_hash)
);

CREATE TABLE incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  current_revision integer NOT NULL DEFAULT 1,
  publication_state text NOT NULL CHECK (publication_state IN ('draft','pending','published','withdrawn')),
  status text NOT NULL CHECK (status IN ('confirmed','corroborated','reported','claimed','disputed','retracted')),
  disclosed_on date,
  disclosed_precision text NOT NULL DEFAULT 'day',
  disclosed_tz text,
  attack_on date,
  discovered_on date,
  ingested_at timestamptz NOT NULL DEFAULT now(),
  event_types text[] NOT NULL DEFAULT '{}',
  severity_rationale text,
  summary text NOT NULL,
  is_demo boolean NOT NULL DEFAULT false,
  sensitivity_flags text[] NOT NULL DEFAULT '{}'
);

CREATE TABLE incident_versions (
  incident_id uuid NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  version integer NOT NULL,
  status text NOT NULL,
  publication_state text NOT NULL,
  summary text NOT NULL,
  revision_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (incident_id, version)
);

CREATE TABLE incident_articles (
  incident_id uuid NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  article_id uuid NOT NULL REFERENCES articles(id),
  PRIMARY KEY (incident_id, article_id)
);

CREATE TABLE incident_markets (
  incident_id uuid NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  market char(2) NOT NULL REFERENCES markets(code),
  material_impact boolean NOT NULL DEFAULT true,
  headquarters_only boolean NOT NULL DEFAULT false,
  PRIMARY KEY (incident_id, market)
);

CREATE TABLE assertions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  predicate text NOT NULL,
  value_text text,
  value_num numeric,
  unit text,
  mode text NOT NULL CHECK (mode IN ('observed','inferred','unknown')),
  status text NOT NULL DEFAULT 'active',
  valid_from timestamptz NOT NULL DEFAULT now(),
  valid_to timestamptz,
  reviewer text
);

CREATE TABLE evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assertion_id uuid NOT NULL REFERENCES assertions(id) ON DELETE CASCADE,
  article_id uuid NOT NULL REFERENCES articles(id),
  locator text NOT NULL,
  stance text NOT NULL CHECK (stance IN ('support','contradict')),
  language text NOT NULL
);

CREATE TABLE reviewer_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid REFERENCES incidents(id) ON DELETE CASCADE,
  body text NOT NULL,
  author text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL,
  idempotency_key text NOT NULL UNIQUE,
  payload jsonb NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','leased','succeeded','failed','dead')),
  lease_owner text,
  lease_expires_at timestamptz,
  attempt integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 5,
  available_at timestamptz NOT NULL DEFAULT now(),
  last_error text,
  dead_lettered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE usage_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid REFERENCES jobs(id),
  provider text NOT NULL,
  model text NOT NULL,
  reserved_usd numeric(12,6) NOT NULL,
  actual_usd numeric(12,6),
  status text NOT NULL CHECK (status IN ('reserved','reconciled','released','blocked')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor text NOT NULL,
  action text NOT NULL,
  subject text NOT NULL,
  reason text,
  prior jsonb,
  next jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX incidents_disclosed_status_idx ON incidents (disclosed_on, status, publication_state);
CREATE INDEX incident_markets_market_idx ON incident_markets (market, incident_id);
CREATE INDEX articles_canonical_idx ON articles (canonical_url);
CREATE INDEX evidence_assertion_idx ON evidence (assertion_id);
CREATE INDEX jobs_due_idx ON jobs (status, available_at);
CREATE INDEX assertions_incident_idx ON assertions (incident_id, predicate);

CREATE OR REPLACE FUNCTION demo_visible(flag boolean) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT CASE
    WHEN current_setting('sena.allow_demo', true) = 'on' THEN true
    ELSE NOT flag
  END
$$;

CREATE VIEW public_incidents AS
SELECT i.id, i.slug, i.current_revision, i.status, i.disclosed_on, i.disclosed_precision,
       i.disclosed_tz, i.attack_on, i.discovered_on, i.ingested_at, i.event_types,
       i.severity_rationale, i.summary, i.is_demo
FROM incidents i
WHERE i.publication_state = 'published'
  AND i.status <> 'retracted'
  AND demo_visible(i.is_demo);

CREATE VIEW public_incident_markets AS
SELECT m.incident_id, m.market, m.material_impact
FROM incident_markets m
JOIN public_incidents i ON i.id = m.incident_id
WHERE m.material_impact AND NOT m.headquarters_only;

CREATE VIEW public_articles AS
SELECT a.id, a.canonical_url, a.original_url, a.title, a.original_language,
       a.published_at, a.published_tz, a.published_precision, a.syndication_family, a.source_role
FROM articles a
WHERE demo_visible(a.is_demo)
  AND EXISTS (
    SELECT 1 FROM incident_articles ia
    JOIN public_incidents i ON i.id = ia.incident_id
    WHERE ia.article_id = a.id
  );

CREATE VIEW public_incident_articles AS
SELECT ia.incident_id, ia.article_id
FROM incident_articles ia
JOIN public_incidents i ON i.id = ia.incident_id
JOIN public_articles a ON a.id = ia.article_id;

CREATE VIEW public_assertions AS
SELECT s.id, s.incident_id, s.predicate, s.value_text, s.value_num, s.unit, s.mode, s.status
FROM assertions s
JOIN public_incidents i ON i.id = s.incident_id
WHERE s.status = 'active' AND s.valid_to IS NULL;

CREATE VIEW public_evidence AS
SELECT e.id, e.assertion_id, e.article_id, e.locator, e.stance, e.language
FROM evidence e
JOIN public_assertions s ON s.id = e.assertion_id;

CREATE OR REPLACE FUNCTION scoped_incident_ids(
  p_from date,
  p_to date,
  p_markets text[] DEFAULT NULL,
  p_statuses text[] DEFAULT NULL,
  p_sectors text[] DEFAULT NULL,
  p_orgs text[] DEFAULT NULL,
  p_event_types text[] DEFAULT NULL,
  p_vectors text[] DEFAULT NULL,
  p_modes text[] DEFAULT NULL,
  p_actors text[] DEFAULT NULL,
  p_cloud text[] DEFAULT NULL,
  p_products text[] DEFAULT NULL,
  p_cves text[] DEFAULT NULL,
  p_techniques text[] DEFAULT NULL,
  p_date_basis text DEFAULT 'disclosure'
) RETURNS TABLE(id uuid)
LANGUAGE plpgsql STABLE AS $$
BEGIN
  RETURN QUERY
  SELECT i.id
  FROM public_incidents i
  WHERE (
      CASE WHEN p_date_basis = 'attack' THEN i.attack_on
           WHEN p_date_basis = 'discovery' THEN i.discovered_on
           ELSE i.disclosed_on END
    ) >= p_from
    AND (
      CASE WHEN p_date_basis = 'attack' THEN i.attack_on
           WHEN p_date_basis = 'discovery' THEN i.discovered_on
           ELSE i.disclosed_on END
    ) < p_to
    AND (p_statuses IS NULL OR i.status = ANY(p_statuses))
    AND (p_event_types IS NULL OR i.event_types && p_event_types)
    AND (p_markets IS NULL OR EXISTS (
      SELECT 1 FROM public_incident_markets m
      WHERE m.incident_id = i.id AND m.market = ANY(p_markets)
    ))
    AND (p_vectors IS NULL OR EXISTS (
      SELECT 1 FROM public_assertions s
      WHERE s.incident_id = i.id AND s.predicate = 'initial_access'
        AND s.value_text = ANY(p_vectors)
        AND (p_modes IS NULL OR s.mode = ANY(p_modes))
    ))
    AND (p_modes IS NULL OR p_vectors IS NOT NULL OR EXISTS (
      SELECT 1 FROM public_assertions s
      WHERE s.incident_id = i.id AND s.mode = ANY(p_modes)
    ) OR NOT EXISTS (
      SELECT 1 FROM public_assertions s WHERE s.incident_id = i.id
    ));
END
$$;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
GRANT SELECT ON public_incidents, public_incident_markets, public_articles,
  public_incident_articles, public_assertions, public_evidence, markets, app_settings
  TO sena_public;
GRANT EXECUTE ON FUNCTION scoped_incident_ids(date, date, text[], text[], text[], text[], text[], text[], text[], text[], text[], text[], text[], text[], text) TO sena_public, sena_reviewer, sena_reporting;
GRANT EXECUTE ON FUNCTION demo_visible(boolean) TO sena_public, sena_collector, sena_reviewer, sena_reporting;

GRANT SELECT, INSERT, UPDATE ON sources, source_markets, fetch_runs, articles, jobs, fetch_runs TO sena_collector;
GRANT SELECT ON markets TO sena_collector;
GRANT SELECT, INSERT, UPDATE ON incidents, incident_versions, incident_articles, incident_markets,
  assertions, evidence, reviewer_notes, jobs, usage_ledger, audit_events, articles, sources
  TO sena_reviewer;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO sena_reviewer;
GRANT SELECT, INSERT, UPDATE ON jobs, usage_ledger TO sena_reporting;
GRANT SELECT ON public_incidents, public_incident_markets, public_assertions, markets TO sena_reporting;
