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

test("harbourline is one regional incident across SG and MY with three source URLs", async () => {
  await withClient(pub, async (client) => {
    const incidents = await client.query("SELECT id FROM public_incidents WHERE slug = 'harbourline-retail-2026'");
    assert.equal(incidents.rowCount, 1);
    const id = incidents.rows[0].id;
    const markets = await client.query("SELECT market FROM public_incident_markets WHERE incident_id = $1 ORDER BY market", [id]);
    assert.deepEqual(markets.rows.map((r) => r.market), ["MY", "SG"]);
    const urls = await client.query(
      `SELECT a.canonical_url, a.source_role FROM public_incident_articles ia
       JOIN public_articles a ON a.id = ia.article_id WHERE ia.incident_id = $1`,
      [id],
    );
    assert.equal(urls.rowCount, 3);
    const syndicated = urls.rows.filter((r) => r.source_role === "syndicated");
    assert.equal(syndicated.length, 1);
  });
});

test("orchid logistics unknown access changes known-vector share", async () => {
  await withClient(migrator, async (admin) => {
    await admin.query(`
      UPDATE assertions SET mode = 'observed', value_text = 'T1566'
      WHERE incident_id = (SELECT id FROM incidents WHERE slug = 'harbourline-retail-2026')
        AND predicate = 'initial_access' AND valid_to IS NULL AND status = 'active'
    `);
  });
  await withClient(pub, async (client) => {
    const scoped = await client.query(
      `SELECT id FROM scoped_incident_ids('2026-03-01','2026-04-01', ARRAY['SG','MY'], ARRAY['confirmed'], NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,'disclosure')`,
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
    assert.equal(Number(share.rows[0].confirmed), 2);
    assert.equal(Number(share.rows[0].documented), 1);
  });
});

test("csv export membership matches scoped query", async () => {
  const response = await fetch("http://127.0.0.1:3000/api/export?from=2026-03-01&to=2026-04-01&market=SG,MY&verification=confirmed");
  assert.equal(response.status, 200);
  const csv = await response.text();
  assert.match(csv, /harbourline-retail-2026/);
  assert.equal(csv.includes("pending-hidden-2026"), false);
  assert.equal(csv.includes("private reviewer note"), false);
});

test("anonymous admin and pending paths deny private data", async () => {
  const admin = await fetch("http://127.0.0.1:3000/admin", { redirect: "manual" });
  assert.ok([302, 303, 307].includes(admin.status));
  const page = await fetch("http://127.0.0.1:3000/incidents/pending-hidden-2026");
  assert.equal(page.status, 404);
  const body = await page.text();
  assert.equal(body.includes("Hidden pending record"), false);
});
