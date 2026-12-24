import test from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

const migrator = process.env.DATABASE_URL || "postgresql://sena_migrator:local-migrator@127.0.0.1:5432/sena";
const pub = process.env.DATABASE_PUBLIC_URL || "postgresql://sena_public:local-public@127.0.0.1:5432/sena";

test("official vulnerability rows keep demo fixture separate and unlinked", async () => {
  const admin = new pg.Client({ connectionString: migrator });
  await admin.connect();
  const demo = await admin.query("SELECT is_demo, cvss_score::text, kev_date::text FROM vulnerabilities WHERE cve_id = 'CVE-2026-0001'");
  const official = await admin.query("SELECT count(*)::int AS n FROM vulnerabilities WHERE is_demo = false");
  const scored = await admin.query("SELECT count(*)::int AS n FROM vulnerabilities WHERE is_demo = false AND cvss_score IS NOT NULL AND cvss_vector IS NOT NULL");
  const kev = await admin.query("SELECT count(*)::int AS n FROM vulnerabilities WHERE is_demo = false AND kev_date IS NOT NULL");
  const regional = await admin.query(
    `SELECT count(*)::int AS n
     FROM incident_cves c
     JOIN vulnerabilities v ON v.cve_id = c.cve_id
     WHERE v.is_demo = false`,
  );
  await admin.end();
  assert.equal(demo.rows[0].is_demo, true);
  assert.equal(demo.rows[0].cvss_score, "6.1");
  assert.equal(demo.rows[0].kev_date, "2026-03-02");
  assert.equal(official.rows[0].n > 0, true);
  assert.equal(scored.rows[0].n > 0, true);
  assert.equal(kev.rows[0].n, official.rows[0].n);
  assert.equal(regional.rows[0].n, 0);

  const client = new pg.Client({ connectionString: pub });
  await client.connect();
  const visible = await client.query("SELECT count(*)::int AS n FROM public_vulnerabilities");
  await client.end();
  assert.equal(visible.rows[0].n, official.rows[0].n + 1);
});

test("vulnerabilities page pages the public list and labels the demo row", async () => {
  const page = await fetch("http://127.0.0.1:3000/vulnerabilities");
  const html = await page.text();
  assert.equal(page.status, 200);
  assert.match(html, /Global advisories:/);
  assert.match(html, /Demo fixture rows:/);
  assert.match(html, /Documented regional incident links:/);
  assert.match(html, /1867/);
  assert.match(html, /CVE-2026-0001/);
  assert.match(html, /demo fixture/);
  assert.match(html, /global advisory/);
  assert.match(html, /Next page/);
  assert.match(html, /Missing scores/);
  const dated = await fetch("http://127.0.0.1:3000/vulnerabilities?epssDate=2026-03-04");
  const datedHtml = await dated.text();
  assert.match(datedHtml, /missing a CVSS or EPSS score/);
  const rows = html.match(/<tr>/g) || [];
  assert.equal(rows.length <= 26, true);
});
