import test from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

const migrator = process.env.DATABASE_URL || "postgresql://sena_migrator:local-migrator@127.0.0.1:5432/sena";
const pub = process.env.DATABASE_PUBLIC_URL || "postgresql://sena_public:local-public@127.0.0.1:5432/sena";

async function withClient(url, fn) {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try { return await fn(client); } finally { await client.end(); }
}

test("claim confirmation keeps the same id and disclosure date", async () => {
  const before = await withClient(migrator, async (admin) => {
    const row = await admin.query("SELECT id, disclosed_on::text, status FROM incidents WHERE slug = 'delta-claim-2026'");
    return row.rows[0];
  });
  assert.equal(before.status === "claimed" || before.status === "confirmed", true);
  await withClient(migrator, async (admin) => {
    await admin.query("UPDATE incidents SET status = 'confirmed' WHERE id = $1", [before.id]);
    await admin.query(
      `INSERT INTO status_history (incident_id, status, reason)
       SELECT $1, 'confirmed', 'fixture confirmation'
       WHERE NOT EXISTS (SELECT 1 FROM status_history WHERE incident_id = $1 AND status = 'confirmed')`,
      [before.id],
    );
  });
  const after = await withClient(pub, async (client) => {
    const row = await client.query("SELECT id, disclosed_on::text, status FROM public_incidents WHERE slug = 'delta-claim-2026'");
    const history = await client.query("SELECT status FROM status_history WHERE incident_id = $1 ORDER BY recorded_at", [before.id]).catch(() => ({ rows: [] }));
    return { row: row.rows[0], history };
  });
  assert.equal(after.row.id, before.id);
  assert.equal(after.row.disclosed_on, before.disclosed_on);
  assert.equal(after.row.status, "confirmed");
  const scoped = await withClient(pub, (client) => client.query("SELECT id FROM public_incidents WHERE slug = 'delta-claim-2026'"));
  assert.equal(scoped.rowCount, 1);
  await withClient(migrator, (admin) => admin.query("UPDATE incidents SET status = 'claimed' WHERE id = $1", [before.id]));
});

test("global KEV without local evidence adds no regional incident", async () => {
  await withClient(pub, async (client) => {
    const vulns = await client.query("SELECT cve_id FROM public_vulnerabilities WHERE cve_id = 'CVE-2026-0001' AND kev_date IS NOT NULL");
    const regional = await client.query("SELECT incident_id FROM public_incident_cves WHERE cve_id = 'CVE-2026-0001' AND regional_evidence");
    assert.equal(vulns.rowCount, 1);
    assert.equal(regional.rowCount, 0);
  });
});

test("one technique maps to three categories for one incident", async () => {
  await withClient(pub, async (client) => {
    const maps = await client.query(
      `SELECT m.category FROM public_mappings m JOIN terms t ON t.id = m.technique_term_id WHERE t.external_id = 'T1566' ORDER BY m.category`,
    );
    const incidents = await client.query(
      `SELECT DISTINCT it.incident_id FROM public_incident_terms it JOIN terms t ON t.id = it.term_id WHERE t.external_id = 'T1566'`,
    );
    assert.equal(maps.rowCount, 3);
    assert.equal(incidents.rowCount >= 1, true);
    const page = await fetch("http://127.0.0.1:3000/defence");
    const html = await page.text();
    assert.match(html, /No prevention claim|not a measured prevention rate|not a prevention rate/);
    assert.equal(html.includes("prevention rate of"), false);
  });
});

test("chart drill-down membership matches scoped ids", async () => {
  const ids = await withClient(pub, async (client) => {
    const scoped = await client.query(
      `SELECT i.id, i.slug FROM scoped_incident_ids('2026-03-01','2026-04-01', ARRAY['SG'], NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,'disclosure') s
       JOIN public_incidents i ON i.id = s.id ORDER BY i.slug`,
    );
    return scoped.rows;
  });
  const page = await fetch("http://127.0.0.1:3000/landscape?from=2026-03-01&to=2026-04-01&market=SG");
  const html = await page.text();
  assert.equal(page.status, 200);
  for (const row of ids) assert.match(html, new RegExp(row.id));
  const drill = await fetch(`http://127.0.0.1:3000/incidents?from=2026-03-01&to=2026-04-01&market=SG&member=${ids.map((row) => row.slug).join(",")}`);
  const drillHtml = await drill.text();
  for (const row of ids) assert.match(drillHtml, new RegExp(row.slug));
  const csv = await fetch(`http://127.0.0.1:3000/api/export?from=2026-03-01&to=2026-04-01&market=SG&member=${ids.map((row) => row.slug).join(",")}`);
  const csvText = await csv.text();
  for (const row of ids) assert.match(csvText, new RegExp(row.slug));
});

test("stale translation is withdrawn from the public page", async () => {
  await withClient(migrator, async (admin) => {
    await admin.query(`UPDATE translations SET status = 'stale' WHERE incident_id = (SELECT id FROM incidents WHERE slug = 'harbourline-retail-2026')`);
  });
  const page = await fetch("http://127.0.0.1:3000/incidents/harbourline-retail-2026?lang=zh-Hans");
  const html = await page.text();
  assert.match(html, /Translation unavailable/);
  assert.equal(html.includes("机器翻译"), false);
  await withClient(migrator, async (admin) => {
    await admin.query(
      `UPDATE translations SET status = 'ready'
       WHERE incident_id = (SELECT id FROM incidents WHERE slug = 'harbourline-retail-2026')
         AND revision = (SELECT current_revision FROM incidents WHERE slug = 'harbourline-retail-2026')`,
    );
  });
});

test("correction withdraws documented share and shows inferred overlay", async () => {
  const harbour = await withClient(migrator, async (admin) => {
    const row = await admin.query("SELECT id, current_revision FROM incidents WHERE slug = 'harbourline-retail-2026'");
    await admin.query(
      `UPDATE assertions SET mode = 'inferred' WHERE incident_id = $1 AND predicate = 'initial_access' AND valid_to IS NULL`,
      [row.rows[0].id],
    );
    await admin.query(`UPDATE incident_terms SET mode = 'inferred' WHERE incident_id = $1`, [row.rows[0].id]);
    await admin.query(
      `UPDATE incidents SET summary = 'Correction: initial access is inferred only.' WHERE id = $1`,
      [row.rows[0].id],
    );
    await admin.query(`UPDATE translations SET status = 'stale' WHERE incident_id = $1`, [row.rows[0].id]);
    return row.rows[0];
  });
  const share = await withClient(pub, async (client) => {
    const scoped = await client.query(
      `SELECT id FROM scoped_incident_ids('2026-03-01','2026-04-01', ARRAY['SG','MY'], ARRAY['confirmed'], NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,'disclosure')`,
    );
    return client.query(
      `SELECT count(*) FILTER (
         WHERE EXISTS (
           SELECT 1 FROM public_assertions s
           WHERE s.incident_id = i.id AND s.predicate = 'initial_access' AND s.mode = 'observed' AND s.value_text <> 'unknown'
         )
       ) AS documented
       FROM public_incidents i WHERE i.id = ANY($1::uuid[])`,
      [scoped.rows.map((item) => item.id)],
    );
  });
  assert.equal(Number(share.rows[0].documented), 0);
  const overlay = await fetch("http://127.0.0.1:3000/defence?evidenceMode=inferred&from=2026-03-01&to=2026-04-01");
  const overlayHtml = await overlay.text();
  assert.match(overlayHtml, /T1566 inferred/);
  const page = await fetch("http://127.0.0.1:3000/incidents/harbourline-retail-2026");
  assert.match(await page.text(), /Correction: initial access is inferred only/);
  await withClient(migrator, async (admin) => {
    await admin.query(
      `UPDATE assertions SET mode = 'observed' WHERE incident_id = $1 AND predicate = 'initial_access' AND valid_to IS NULL`,
      [harbour.id],
    );
    await admin.query(`UPDATE incident_terms SET mode = 'observed' WHERE incident_id = $1`, [harbour.id]);
    await admin.query(
      `UPDATE incidents SET summary = 'Fictional Harbourline Retail disclosed a regional incident affecting Singapore and Malaysia.' WHERE id = $1`,
      [harbour.id],
    );
    await admin.query(
      `UPDATE translations SET status = 'ready' WHERE incident_id = $1 AND revision = $2`,
      [harbour.id, harbour.current_revision],
    );
  });
});

test("provider outage defers enrichment without publishing unsupported claims", async () => {
  await withClient(migrator, async (admin) => {
    await admin.query(
      `INSERT INTO jobs (kind, idempotency_key, payload, status, last_error)
       VALUES ('extract', 'provider-outage-fixture', '{"provider":"stub"}', 'queued', 'provider unavailable')
       ON CONFLICT (idempotency_key) DO UPDATE SET status = 'queued', last_error = 'provider unavailable'`,
    );
    const published = await admin.query("SELECT publication_state FROM incidents WHERE slug = 'review-queue-2026'");
    assert.equal(published.rows[0].publication_state, "pending");
  });
  const page = await fetch("http://127.0.0.1:3000/incidents/review-queue-2026");
  assert.equal(page.status, 404);
});

test("reports expose snapshot member ids", async () => {
  const page = await fetch("http://127.0.0.1:3000/reports");
  const html = await page.text();
  assert.equal(page.status, 200);
  assert.match(html, /Daily regional brief/);
  assert.match(html, /Q1 2026 strategic assessment/);
  assert.match(html, /March 2026 SG country report/);
  const member = await withClient(migrator, (client) => client.query("SELECT incident_id FROM snapshot_members LIMIT 1"));
  assert.match(html, new RegExp(member.rows[0].incident_id));
});

test("production mode hides demo rows from public views", async () => {
  await withClient(pub, async (client) => {
    await client.query("SET sena.allow_demo = 'off'");
    const rows = await client.query("SELECT count(*)::int AS n FROM public_incidents");
    assert.equal(rows.rows[0].n, 0);
    await client.query("SET sena.allow_demo = 'on'");
  });
});

test("anonymous read paths hide pending counts and notes", async () => {
  const paths = ["/", "/incidents", "/landscape", "/defence", "/vulnerabilities", "/threats", "/reports", "/rss.xml", "/api/export?from=2026-03-01&to=2026-04-01", "/methodology"];
  for (const path of paths) {
    const response = await fetch("http://127.0.0.1:3000" + path);
    const body = await response.text();
    assert.equal(body.includes("Hidden pending record"), false, path);
    assert.equal(body.includes("private reviewer note"), false, path);
    assert.equal(body.includes("pending-hidden-2026"), false, path);
  }
});
