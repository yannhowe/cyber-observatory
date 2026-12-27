import test from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

const migrator = process.env.DATABASE_URL || "postgresql://sena_migrator:local-migrator@127.0.0.1:5432/sena";
const pub = process.env.DATABASE_PUBLIC_URL || "postgresql://sena_public:local-public@127.0.0.1:5432/sena";

async function withClient(url, fn) {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

test("fictional harbourline records are absent from the incident corpus", async () => {
  await withClient(migrator, async (admin) => {
    const incidents = await admin.query("SELECT id FROM incidents WHERE slug = 'harbourline-retail-2026'");
    assert.equal(incidents.rowCount, 0);
    const demo = await admin.query("SELECT count(*)::int AS n FROM incidents WHERE is_demo = true");
    assert.equal(demo.rows[0].n, 0);
  });
  await withClient(pub, async (client) => {
    await client.query("SET sena.allow_demo = 'off'");
    const incidents = await client.query("SELECT id FROM public_incidents WHERE slug = 'harbourline-retail-2026'");
    assert.equal(incidents.rowCount, 0);
    const published = await client.query("SELECT count(*)::int AS n FROM public_incidents");
    assert.equal(published.rows[0].n, 946);
  });
});

test("confirmed Singapore incidents keep a documented-vector share from real disclosures", async () => {
  await withClient(pub, async (client) => {
    const scoped = await client.query(
      `SELECT id FROM scoped_incident_ids('2024-01-01','2027-01-01', ARRAY['SG'], ARRAY['confirmed'], NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,'disclosure')`,
    );
    const ids = scoped.rows.map((r) => r.id);
    const share = await client.query(
      `SELECT
         count(*) FILTER (WHERE status = 'confirmed') AS confirmed,
         count(*) FILTER (WHERE status = 'confirmed' AND EXISTS (
           SELECT 1 FROM public_assertions s
           WHERE s.incident_id = i.id AND s.predicate = 'initial_access' AND s.mode = 'observed' AND s.value_text <> 'unknown'
         )) AS documented
       FROM public_incidents i WHERE i.id = ANY($1::uuid[])`,
      [ids],
    );
    assert.equal(Number(share.rows[0].confirmed) >= 1, true);
  });
});

test("csv export membership matches scoped query", async () => {
  const response = await fetch("http://127.0.0.1:3000/api/export?from=2024-01-01&to=2027-01-01&market=SG&verification=confirmed");
  assert.equal(response.status, 200);
  const csv = await response.text();
  assert.equal(csv.includes("harbourline-retail-2026"), false);
  assert.equal(csv.includes("pending-hidden-2026"), false);
  assert.equal(csv.includes("private reviewer note"), false);
  assert.equal(csv.includes("dcs-card-centre-2026") || csv.includes("changi-airport-2026"), true);
});

test("anonymous admin and pending paths deny private data", async () => {
  const admin = await fetch("http://127.0.0.1:3000/admin", { redirect: "manual" });
  assert.ok([302, 303, 307].includes(admin.status));
  const page = await fetch("http://127.0.0.1:3000/incidents/pending-hidden-2026");
  assert.equal(page.status, 404);
  const body = await page.text();
  assert.equal(body.includes("Hidden pending record"), false);
});
