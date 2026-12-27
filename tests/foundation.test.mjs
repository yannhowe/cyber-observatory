import test from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

const migrator = process.env.DATABASE_URL || "postgresql://sena_migrator:local-migrator@127.0.0.1:5432/sena";
const pub = process.env.DATABASE_PUBLIC_URL || "postgresql://sena_public:local-public@127.0.0.1:5432/sena";

test("public role cannot read base incident table", async () => {
  const client = new pg.Client({ connectionString: pub });
  await client.connect();
  await assert.rejects(() => client.query("SELECT count(*) FROM incidents"));
  await client.end();
});

test("public role cannot read reviewer notes", async () => {
  const client = new pg.Client({ connectionString: pub });
  await client.connect();
  await assert.rejects(() => client.query("SELECT count(*) FROM reviewer_notes"));
  await client.end();
});

test("pending incidents stay out of public projection", async () => {
  const admin = new pg.Client({ connectionString: migrator });
  await admin.connect();
  await admin.query(`
    INSERT INTO incidents (slug, publication_state, status, disclosed_on, summary, is_demo)
    VALUES ('pending-hidden-2026', 'pending', 'reported', '2026-12-01', 'Hidden pending record', false)
    ON CONFLICT (slug) DO NOTHING
  `);
  await admin.query(`
    INSERT INTO reviewer_notes (incident_id, body, author)
    SELECT id, 'private reviewer note', 'owner' FROM incidents WHERE slug = 'pending-hidden-2026'
  `);
  const client = new pg.Client({ connectionString: pub });
  await client.connect();
  const visible = await client.query("SELECT slug FROM public_incidents WHERE slug = 'pending-hidden-2026'");
  assert.equal(visible.rowCount, 0);
  const notes = await client.query("SELECT summary FROM public_incidents");
  assert.equal(JSON.stringify(notes.rows).includes("private reviewer note"), false);
  await client.end();
  await admin.end();
});
