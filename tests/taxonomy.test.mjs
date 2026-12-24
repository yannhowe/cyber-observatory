import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import pg from "pg";

const migrator = process.env.DATABASE_URL || "postgresql://sena_migrator:local-migrator@127.0.0.1:5432/sena";
const pub = process.env.DATABASE_PUBLIC_URL || "postgresql://sena_public:local-public@127.0.0.1:5432/sena";

test("fixture taxonomy stays labelled fixture", async () => {
  const client = new pg.Client({ connectionString: migrator });
  await client.connect();
  const rows = await client.query(
    `SELECT id, release, usage_terms FROM frameworks WHERE id IN ('attack-fixture-2026.1', 'd3fend-fixture-2026.1') ORDER BY id`,
  );
  await client.end();
  assert.equal(rows.rowCount, 2);
  for (const row of rows.rows) {
    assert.match(row.release, /fixture/);
    assert.match(row.usage_terms, /fixture/i);
  }
});

test("official taxonomy pins keep identifiers and deprecation", async () => {
  const pins = JSON.parse(fs.readFileSync("taxonomy/pins.json", "utf8"));
  const client = new pg.Client({ connectionString: pub });
  await client.connect();
  const attack = pins.releases.attack;
  assert.ok(attack, "ATT&CK release missing from pins");
  const term = await client.query(
    `SELECT name, canonical_url, deprecated FROM terms WHERE framework_id = $1 AND external_id = 'T1566'`,
    [attack.framework_id],
  );
  assert.equal(term.rowCount, 1);
  assert.equal(term.rows[0].name, "Phishing");
  assert.match(term.rows[0].canonical_url, /^https:\/\/attack\.mitre\.org\//);
  assert.equal(term.rows[0].deprecated, false);
  const deprecated = await client.query(
    `SELECT count(*)::int AS n FROM terms WHERE framework_id = $1 AND deprecated`,
    [attack.framework_id],
  );
  assert.equal(deprecated.rows[0].n, attack.deprecated);
  const maps = await client.query(
    `SELECT count(*)::int AS n FROM public_mappings m JOIN terms t ON t.id = m.technique_term_id WHERE t.external_id = 'T1566'`,
  );
  assert.equal(maps.rows[0].n, 3);
  const invented = await client.query(`SELECT count(*)::int AS n FROM public_mappings WHERE provenance <> 'curated-fixture'`);
  assert.equal(invented.rows[0].n, 0);
  await client.end();
  assert.ok(pins.gaps.some((gap) => gap.scheme === "CIS Controls"));
});
