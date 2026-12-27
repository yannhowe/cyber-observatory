-- Public sessions hide demo rows. Remaining fictional demo corpus is removed.
UPDATE app_settings SET value = 'real' WHERE key = 'environment';
UPDATE app_settings SET value = 'off' WHERE key = 'allow_demo';

DELETE FROM snapshot_members
WHERE incident_id IN (SELECT id FROM incidents WHERE is_demo);

DELETE FROM reviews
WHERE incident_id IN (SELECT id FROM incidents WHERE is_demo);

DELETE FROM merges
WHERE source_incident_id IN (SELECT id FROM incidents WHERE is_demo)
   OR target_incident_id IN (SELECT id FROM incidents WHERE is_demo);

DELETE FROM incident_terms
WHERE incident_id IN (SELECT id FROM incidents WHERE is_demo);

DELETE FROM evidence
WHERE article_id IN (SELECT id FROM articles WHERE is_demo)
   OR assertion_id IN (
     SELECT id FROM assertions
     WHERE incident_id IN (SELECT id FROM incidents WHERE is_demo)
   );

DELETE FROM incident_articles
WHERE incident_id IN (SELECT id FROM incidents WHERE is_demo)
   OR article_id IN (SELECT id FROM articles WHERE is_demo);

DELETE FROM incidents WHERE is_demo;
DELETE FROM articles WHERE is_demo;
DELETE FROM organisations WHERE is_demo;

DELETE FROM metadata_queue
WHERE source_id IN (SELECT id FROM sources WHERE is_demo);

DELETE FROM fetch_runs
WHERE source_id IN (SELECT id FROM sources WHERE is_demo);

DELETE FROM sources WHERE is_demo;

DELETE FROM incident_cves
WHERE cve_id IN (SELECT cve_id FROM vulnerabilities WHERE is_demo);

DELETE FROM score_history
WHERE cve_id IN (SELECT cve_id FROM vulnerabilities WHERE is_demo);

DELETE FROM vulnerabilities WHERE is_demo;

DELETE FROM discovery_candidates
WHERE url LIKE 'https://news.example.org/%'
   OR url LIKE 'https://cert.example.org/%';

DELETE FROM edges
WHERE from_id IN (SELECT id FROM entities WHERE slug IN ('harbour-campaign-2026', 'fixture-actor-claim', 't1566-node'))
   OR to_id IN (SELECT id FROM entities WHERE slug IN ('harbour-campaign-2026', 'fixture-actor-claim', 't1566-node'));

DELETE FROM entities
WHERE slug IN ('harbour-campaign-2026', 'fixture-actor-claim', 't1566-node');
