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
