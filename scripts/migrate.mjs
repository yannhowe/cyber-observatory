import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const direction = process.argv[2] || "up";
const url = process.env.DATABASE_URL || "postgresql://sena_migrator:local-migrator@127.0.0.1:5432/sena";
const dir = path.resolve("db/migrations");
const client = new pg.Client({ connectionString: url });
await client.connect();

await client.query(`
  CREATE TABLE IF NOT EXISTS schema_migrations (
    id text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
  )
`);

const ups = fs.readdirSync(dir).filter((f) => f.endsWith(".up.sql")).sort();

if (direction === "up") {
  for (const file of ups) {
    const id = file.replace(/\.up\.sql$/, "");
    const done = await client.query("SELECT 1 FROM schema_migrations WHERE id = $1", [id]);
    if (done.rowCount) continue;
    const sql = fs.readFileSync(path.join(dir, file), "utf8");
    await client.query("BEGIN");
    try {
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations (id) VALUES ($1)", [id]);
      await client.query("COMMIT");
      console.log("applied", id);
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    }
  }
} else if (direction === "down") {
  const applied = await client.query("SELECT id FROM schema_migrations ORDER BY id DESC");
  for (const row of applied.rows) {
    const file = path.join(dir, `${row.id}.down.sql`);
    const sql = fs.readFileSync(file, "utf8");
    await client.query("BEGIN");
    try {
      await client.query(sql);
      await client.query("DELETE FROM schema_migrations WHERE id = $1", [row.id]);
      await client.query("COMMIT");
      console.log("rolled back", row.id);
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    }
  }
} else {
  throw new Error("usage: migrate.mjs up|down");
}

await client.end();
