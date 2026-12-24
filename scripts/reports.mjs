import pg from "pg";

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL || "postgresql://sena_migrator:local-migrator@127.0.0.1:5432/sena",
});
await client.connect();

const specs = [
  ["daily-brief", "2026-03-18", "2026-03-19", null, "Daily regional brief 18 March 2026"],
  ["weekly-intelligence", "2026-03-16", "2026-03-23", null, "Weekly intelligence 16 March 2026"],
  ["monthly-landscape", "2026-03-01", "2026-04-01", null, "March 2026 demo landscape"],
  ["quarterly-assessment", "2026-01-01", "2026-04-01", null, "Q1 2026 strategic assessment"],
  ["campaign", "2026-03-01", "2026-04-01", null, "Harbour Campaign fixture note"],
];
for (const market of ["SG", "MY", "TH", "ID", "PH", "VN", "TW", "HK", "KR", "JP", "AU", "NZ", "KH"]) {
  specs.push(["monthly-country", "2026-03-01", "2026-04-01", market, `March 2026 ${market} country report`]);
}

for (const [kind, start, end, market, title] of specs) {
  const existing = await client.query(`SELECT id FROM reports WHERE kind = $1 AND period_start = $2 AND COALESCE(market, '') = COALESCE($3, '')`, [kind, start, market]);
  if (existing.rowCount) continue;
  const members = await client.query(
    `SELECT i.id, i.current_revision
     FROM incidents i
     WHERE i.publication_state = 'published'
       AND i.status = 'confirmed'
       AND i.disclosed_on >= $1 AND i.disclosed_on < $2
       AND ($3::text IS NULL OR EXISTS (SELECT 1 FROM incident_markets m WHERE m.incident_id = i.id AND m.market = $3))`,
    [start, end, market],
  );
  const report = await client.query(
    `INSERT INTO reports (kind, period_start, period_end, market, status, title, body, published_at)
     VALUES ($1,$2,$3,$4,'published',$5,$6, now()) RETURNING id`,
    [kind, start, end, market, title, `${title}: ${members.rowCount} confirmed disclosures. Counts are disclosures, not attack rates. Sparse windows are labelled. Growth from zero is not reported.`],
  );
  const snapshot = await client.query(
    `INSERT INTO snapshots (report_id, filter_json, metric_version, counts)
     VALUES ($1, $2::jsonb, '1', $3::jsonb) RETURNING id`,
    [report.rows[0].id, JSON.stringify({ start, end, market }), JSON.stringify({ incidents: members.rowCount })],
  );
  for (const row of members.rows) {
    await client.query(
      `INSERT INTO snapshot_members (snapshot_id, incident_id, revision) VALUES ($1,$2,$3)`,
      [snapshot.rows[0].id, row.id, row.current_revision],
    );
  }
}

const count = await client.query(`SELECT count(*)::int AS n FROM reports`);
console.log(JSON.stringify({ reports: count.rows[0].n }));
await client.end();
