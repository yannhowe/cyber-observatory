import pg from "pg";

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL || "postgresql://sena_migrator:local-migrator@127.0.0.1:5432/sena",
});
await client.connect();

async function incidentId(slug) {
  const row = await client.query("SELECT id FROM incidents WHERE slug = $1", [slug]);
  return row.rows[0]?.id;
}

await client.query(`
  INSERT INTO incidents (slug, publication_state, status, disclosed_on, summary, is_demo, event_types)
  VALUES ('pending-hidden-2026', 'pending', 'reported', '2026-12-01',
    'Hidden pending record', false, ARRAY['Data Breach'])
  ON CONFLICT (slug) DO NOTHING
`);
await client.query(`
  INSERT INTO reviewer_notes (incident_id, body, author)
  SELECT id, 'private reviewer note', 'owner' FROM incidents WHERE slug = 'pending-hidden-2026'
    AND NOT EXISTS (
      SELECT 1 FROM reviewer_notes n WHERE n.incident_id = incidents.id AND n.body = 'private reviewer note'
    )
`);

await client.query(`
  INSERT INTO incidents (slug, publication_state, status, disclosed_on, disclosed_tz, summary, is_demo, event_types)
  VALUES ('pending-claim-2026', 'pending', 'claimed', '2026-12-02', 'Asia/Singapore',
    'Unpublished claimed record used by review tests.', false, ARRAY['Data Breach'])
  ON CONFLICT (slug) DO NOTHING
`);
const claim = await incidentId("pending-claim-2026");
await client.query(
  `INSERT INTO incident_versions (incident_id, version, status, publication_state, summary, revision_reason)
   VALUES ($1, 1, 'claimed', 'pending', 'Unpublished claimed record used by review tests.', 'claim recorded')
   ON CONFLICT DO NOTHING`,
  [claim],
);
await client.query(`INSERT INTO incident_markets (incident_id, market) VALUES ($1, 'SG') ON CONFLICT DO NOTHING`, [claim]);
await client.query(
  `INSERT INTO status_history (incident_id, status, reason)
   SELECT $1, 'claimed', 'initial allegation'
   WHERE NOT EXISTS (SELECT 1 FROM status_history WHERE incident_id = $1 AND status = 'claimed')`,
  [claim],
);

await client.query(`
  INSERT INTO incidents (slug, publication_state, status, disclosed_on, summary, is_demo, event_types)
  VALUES ('review-queue-2026', 'pending', 'reported', '2026-12-03',
    'Unpublished pending review record.', false, ARRAY['Data Breach'])
  ON CONFLICT (slug) DO NOTHING
`);
const review = await incidentId("review-queue-2026");
await client.query(`INSERT INTO incident_markets (incident_id, market) VALUES ($1, 'SG') ON CONFLICT DO NOTHING`, [review]);

await client.end();
console.log("seeded unpublished review records");
