DROP VIEW IF EXISTS public_reports;
DROP VIEW IF EXISTS public_translations;
DROP VIEW IF EXISTS public_incident_versions;
DROP VIEW IF EXISTS public_incident_cves;
DROP VIEW IF EXISTS public_incident_terms;
DROP VIEW IF EXISTS public_organisations;
DROP VIEW IF EXISTS public_evidence;
DROP VIEW IF EXISTS public_assertions;
DROP VIEW IF EXISTS public_incident_articles;
DROP VIEW IF EXISTS public_articles;
DROP VIEW IF EXISTS public_incident_markets;
DROP VIEW IF EXISTS public_incidents;
DROP TABLE IF EXISTS public_code_redirects;
DROP INDEX IF EXISTS reports_public_code_uidx;
DROP INDEX IF EXISTS articles_public_code_uidx;
DROP INDEX IF EXISTS incidents_public_code_uidx;
ALTER TABLE reports DROP COLUMN IF EXISTS public_code;
ALTER TABLE articles DROP COLUMN IF EXISTS public_code;
ALTER TABLE incidents DROP COLUMN IF EXISTS public_code;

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

CREATE VIEW public_organisations AS
SELECT o.id, o.slug, o.name, o.headquarters_market, o.sector
FROM organisations o
WHERE demo_visible(o.is_demo)
  AND EXISTS (
    SELECT 1 FROM incident_organisations io
    JOIN public_incidents i ON i.id = io.incident_id
    WHERE io.organisation_id = o.id
  );

CREATE VIEW public_incident_terms AS
SELECT t.incident_id, t.term_id, t.mode, t.assertion_id
FROM incident_terms t
JOIN public_incidents i ON i.id = t.incident_id;

CREATE VIEW public_incident_cves AS
SELECT c.incident_id, c.cve_id, c.regional_evidence
FROM incident_cves c
JOIN public_incidents i ON i.id = c.incident_id;

CREATE VIEW public_incident_versions AS
SELECT v.incident_id, v.version, v.status, v.summary, v.revision_reason, v.created_at
FROM incident_versions v
JOIN public_incidents i ON i.id = v.incident_id;

CREATE VIEW public_translations AS
SELECT t.incident_id, t.revision, t.locale, t.model_version, t.body, t.status
FROM translations t
JOIN public_incidents i ON i.id = t.incident_id
WHERE t.status = 'ready' AND t.revision = i.current_revision;

GRANT SELECT ON public_incidents, public_incident_markets, public_articles,
  public_incident_articles, public_assertions, public_evidence TO sena_public;
GRANT SELECT ON public_organisations, public_incident_terms, public_incident_cves TO sena_public;
GRANT SELECT ON public_incident_versions, public_translations TO sena_public;
GRANT SELECT ON public_incidents, public_incident_markets, public_assertions, markets TO sena_reporting;
