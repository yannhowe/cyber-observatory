CREATE VIEW public_incident_versions AS
SELECT v.incident_id, v.version, v.status, v.summary, v.revision_reason, v.created_at
FROM incident_versions v
JOIN public_incidents i ON i.id = v.incident_id;

CREATE VIEW public_translations AS
SELECT t.incident_id, t.revision, t.locale, t.model_version, t.body, t.status
FROM translations t
JOIN public_incidents i ON i.id = t.incident_id
WHERE t.status = 'ready' AND t.revision = i.current_revision;

GRANT SELECT ON public_incident_versions, public_translations TO sena_public;
GRANT SELECT, INSERT, UPDATE ON translations TO sena_reviewer, sena_reporting;
GRANT SELECT, INSERT, UPDATE ON reports, snapshots, snapshot_members TO sena_reviewer;
GRANT DELETE ON incident_terms TO sena_reviewer;
GRANT UPDATE ON merges, reports, sources, discovery_candidates, mappings, terms TO sena_reviewer;
GRANT INSERT ON audit_events, reviews, merges, status_history TO sena_reviewer;
