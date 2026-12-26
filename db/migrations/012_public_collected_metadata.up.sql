CREATE VIEW public_collected_metadata AS
SELECT q.id, s.publisher, q.canonical_url, q.title, q.language, q.published_at, q.source_role
FROM metadata_queue q
JOIN sources s ON s.id = q.source_id
WHERE q.review_state = 'queued'
  AND s.health = 'healthy'
  AND s.approval = 'approved'
  AND s.is_demo = false;

GRANT SELECT ON public_collected_metadata TO sena_public;
