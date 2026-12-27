import pg from "pg";

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL || "postgresql://sena_migrator:local-migrator@127.0.0.1:5432/sena",
});
await client.connect();
const members = await client.query(
  `SELECT id, current_revision FROM incidents
   WHERE publication_state = 'published' AND disclosed_on >= '2026-03-01' AND disclosed_on < '2026-04-01'`,
);
const report = await client.query(
  `INSERT INTO reports (kind, period_start, period_end, status, title, body, published_at)
   VALUES ('monthly-landscape', '2026-03-01', '2026-04-01', 'published',
     'March 2026 demo landscape',
     $1, now())
   RETURNING id`,
  [`March 2026 fixture disclosures: ${members.rowCount} published incidents. Counts are disclosures, not attack rates.`],
);
await client.query(
  `UPDATE reports SET public_code = (
     SELECT 'RPT-' || to_char(COALESCE(published_at, now()), 'YYYY') || '-' ||
            lpad((
              SELECT (COALESCE(MAX(substring(r2.public_code from 10)::int), 0) + 1)::text
              FROM reports r2
              WHERE r2.public_code LIKE 'RPT-' || to_char(COALESCE(reports.published_at, now()), 'YYYY') || '-%'
            ), 4, '0')
   )
   WHERE id = $1 AND public_code IS NULL`,
  [report.rows[0].id],
);
const snapshot = await client.query(
  `INSERT INTO snapshots (report_id, filter_json, metric_version, counts)
   VALUES ($1, '{"from":"2026-03-01","to":"2026-04-01"}', '1', $2::jsonb) RETURNING id`,
  [report.rows[0].id, JSON.stringify({ incidents: members.rowCount })],
);
for (const row of members.rows) {
  await client.query(
    `INSERT INTO snapshot_members (snapshot_id, incident_id, revision) VALUES ($1,$2,$3)`,
    [snapshot.rows[0].id, row.id, row.current_revision],
  );
}
console.log(JSON.stringify({ report: report.rows[0].id, members: members.rowCount }));
await client.end();
