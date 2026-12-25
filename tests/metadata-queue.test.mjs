import test from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

const migrator = process.env.DATABASE_URL || "postgresql://sena_migrator:local-migrator@127.0.0.1:5432/sena";
const pub = process.env.DATABASE_PUBLIC_URL || "postgresql://sena_public:local-public@127.0.0.1:5432/sena";

test("anonymous role cannot read the metadata review queue", async () => {
  const client = new pg.Client({ connectionString: pub });
  await client.connect();
  await assert.rejects(() => client.query("SELECT count(*) FROM metadata_queue"));
  await client.end();
});

test("collected metadata stays off the public demo", async () => {
  const admin = new pg.Client({ connectionString: migrator });
  await admin.connect();
  const queued = await admin.query("SELECT count(*)::int AS n FROM metadata_queue");
  const publishers = await admin.query(
    `SELECT count(DISTINCT s.publisher)::int AS n
     FROM metadata_queue q JOIN sources s ON s.id = q.source_id
     WHERE s.health = 'healthy' AND s.approval = 'approved'`,
  );
  const sample = await admin.query("SELECT title FROM metadata_queue WHERE length(title) >= 12 LIMIT 1");
  await admin.end();
  assert.equal(queued.rows[0].n > 0, true);
  assert.equal(publishers.rows[0].n, 10);
  const page = await fetch("http://127.0.0.1:3000/");
  const html = await page.text();
  assert.match(html, /Demo corpus/);
  if (sample.rowCount) assert.equal(html.includes(sample.rows[0].title), false);
  const incident = await fetch("http://127.0.0.1:3000/incidents/harbourline-retail-2026");
  const incidentHtml = await incident.text();
  assert.equal(incidentHtml.includes("Harbourline"), true);
  if (sample.rowCount) assert.equal(incidentHtml.includes(sample.rows[0].title), false);
  const health = await fetch("http://127.0.0.1:3000/api/health");
  const body = await health.json();
  assert.equal(body.publicIncidents, 14);
});
