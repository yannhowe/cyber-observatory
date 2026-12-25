CREATE VIEW public_source_health AS
SELECT sm.market, s.publisher, s.feed_url, s.language, s.health, s.approval, s.last_success_at
FROM sources s
JOIN source_markets sm ON sm.source_id = s.id
WHERE s.is_demo = false;

GRANT SELECT ON public_source_health TO sena_public;
