-- Permanent public codes. UUIDs remain the primary keys.
ALTER TABLE incidents ADD COLUMN IF NOT EXISTS public_code text;
ALTER TABLE articles ADD COLUMN IF NOT EXISTS public_code text;
ALTER TABLE reports ADD COLUMN IF NOT EXISTS public_code text;

CREATE UNIQUE INDEX IF NOT EXISTS incidents_public_code_uidx
  ON incidents (public_code) WHERE public_code IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS articles_public_code_uidx
  ON articles (public_code) WHERE public_code IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS reports_public_code_uidx
  ON reports (public_code) WHERE public_code IS NOT NULL;

CREATE TABLE IF NOT EXISTS public_code_redirects (
  retired_code text PRIMARY KEY,
  retired_slug text NOT NULL UNIQUE,
  kind text NOT NULL CHECK (kind IN ('incident', 'article', 'report')),
  survivor_id uuid NOT NULL,
  survivor_code text NOT NULL,
  survivor_slug text NOT NULL,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE VIEW public_incidents AS
SELECT i.id, i.slug, i.current_revision, i.status, i.disclosed_on, i.disclosed_precision,
       i.disclosed_tz, i.attack_on, i.discovered_on, i.ingested_at, i.event_types,
       i.severity_rationale, i.summary, i.is_demo, i.public_code
FROM incidents i
WHERE i.publication_state = 'published'
  AND i.status <> 'retracted'
  AND demo_visible(i.is_demo);

CREATE OR REPLACE VIEW public_articles AS
SELECT a.id, a.canonical_url, a.original_url, a.title, a.original_language,
       a.published_at, a.published_tz, a.published_precision, a.syndication_family, a.source_role,
       a.public_code
FROM articles a
WHERE demo_visible(a.is_demo)
  AND EXISTS (
    SELECT 1 FROM incident_articles ia
    JOIN public_incidents i ON i.id = ia.incident_id
    WHERE ia.article_id = a.id
  );

CREATE OR REPLACE VIEW public_reports AS
SELECT r.id, r.kind, r.period_start, r.period_end, r.market, r.status, r.title, r.body,
       r.published_at, r.public_code
FROM reports r
WHERE r.status IN ('published', 'corrected');

GRANT SELECT ON public_incidents, public_articles, public_reports, public_code_redirects TO sena_public;
GRANT SELECT ON public_code_redirects TO sena_reviewer, sena_reporting;
