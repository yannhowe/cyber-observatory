import test from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

const migrator = process.env.DATABASE_URL || "postgresql://sena_migrator:local-migrator@127.0.0.1:5432/sena";
const pub = process.env.DATABASE_PUBLIC_URL || "postgresql://sena_public:local-public@127.0.0.1:5432/sena";

test("lookup scores stay on stored vulnerability rows and unlinked CVEs stay off the public page", async () => {
  const admin = new pg.Client({ connectionString: migrator });
  await admin.connect();
  const official = await admin.query("SELECT count(*)::int AS n FROM vulnerabilities WHERE is_demo = false");
  const scored = await admin.query("SELECT count(*)::int AS n FROM vulnerabilities WHERE is_demo = false AND cvss_score IS NOT NULL AND cvss_vector IS NOT NULL");
  const kev = await admin.query("SELECT count(*)::int AS n FROM vulnerabilities WHERE is_demo = false AND kev_date IS NOT NULL");
  const regional = await admin.query(
    `SELECT count(*)::int AS n
     FROM incident_cves c
     JOIN incidents i ON i.id = c.incident_id
     JOIN vulnerabilities v ON v.cve_id = c.cve_id
     WHERE v.is_demo = false AND i.is_demo = false`,
  );
  await admin.end();
  assert.equal(official.rows[0].n > 0, true);
  assert.equal(scored.rows[0].n > 0, true);
  assert.equal(kev.rows[0].n, official.rows[0].n);
  assert.equal(regional.rows[0].n, 0);

  const client = new pg.Client({ connectionString: pub });
  await client.connect();
  await client.query("SET sena.allow_demo = 'off'");
  const visibleDemo = await client.query("SELECT count(*)::int AS n FROM public_vulnerabilities WHERE is_demo");
  await client.end();
  assert.equal(visibleDemo.rows[0].n, 0);

  const page = await fetch("http://127.0.0.1:3000/vulnerabilities");
  const html = await page.text();
  assert.equal(page.status, 200);
  assert.match(html, /Unlinked global CVE lists are not shown/);
  assert.equal(html.includes("CVE-2026-0001"), false);
  assert.equal(html.includes("demo fixture"), false);
  assert.equal(html.includes("1867"), false);
});
