import { readFile } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { Pool, type QueryResultRow } from "pg";
import { config } from "./config";

const published = (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
const useSnapshot = published || process.env.SENA_USE_SNAPSHOT === "1";

const cache = globalThis as unknown as {
  senaPublicPool?: Pool;
  senaReviewerPool?: Pool;
  senaSnapshot?: Promise<PGlite>;
};

function publicPool() {
  cache.senaPublicPool ??= new Pool({ connectionString: config.publicUrl, max: 8 });
  cache.senaPublicPool.on("connect", (client) => {
    void client.query("SET sena.allow_demo = 'off'");
  });
  return cache.senaPublicPool;
}

function reviewerPool() {
  cache.senaReviewerPool ??= new Pool({ connectionString: config.reviewerUrl, max: 4 });
  return cache.senaReviewerPool;
}

async function startSnapshot() {
  const db = new PGlite();
  try {
    const snapshot = await readFile(path.join(process.cwd(), "data", "observatory-snapshot.sql"), "utf8");
    await db.exec(snapshot);
    await db.exec("SET search_path TO public");
    const real = await readFile(path.join(process.cwd(), "data", "real-incidents.sql"), "utf8");
    await db.exec(real);
    await db.exec(`
      DELETE FROM snapshot_members WHERE incident_id IN (SELECT id FROM incidents WHERE is_demo);
      DELETE FROM reviews WHERE incident_id IN (SELECT id FROM incidents WHERE is_demo);
      DELETE FROM merges WHERE source_incident_id IN (SELECT id FROM incidents WHERE is_demo)
         OR target_incident_id IN (SELECT id FROM incidents WHERE is_demo);
      DELETE FROM incidents WHERE is_demo;
      DELETE FROM evidence WHERE article_id IN (SELECT id FROM articles WHERE is_demo);
      DELETE FROM incident_articles WHERE article_id IN (SELECT id FROM articles WHERE is_demo);
      DELETE FROM articles WHERE is_demo;
      DELETE FROM incident_organisations WHERE organisation_id IN (SELECT id FROM organisations WHERE is_demo);
      DELETE FROM organisations WHERE is_demo;
      DELETE FROM fetch_runs WHERE source_id IN (SELECT id FROM sources WHERE is_demo);
      DELETE FROM metadata_queue WHERE source_id IN (SELECT id FROM sources WHERE is_demo);
      DELETE FROM sources WHERE is_demo;
      DELETE FROM incident_cves WHERE cve_id IN (SELECT cve_id FROM vulnerabilities WHERE is_demo);
      DELETE FROM score_history WHERE cve_id IN (SELECT cve_id FROM vulnerabilities WHERE is_demo);
      DELETE FROM vulnerabilities WHERE is_demo;
    `);
    return db;
  } catch (error) {
    await db.close().catch(() => undefined);
    throw error;
  }
}

async function snapshotDb() {
  cache.senaSnapshot ??= startSnapshot().catch((error: unknown) => {
    cache.senaSnapshot = undefined;
    throw error;
  });
  return cache.senaSnapshot;
}

export async function publicQuery<T extends QueryResultRow>(sql: string, params: unknown[] = []) {
  if (useSnapshot) {
    const result = await (await snapshotDb()).query<T>(sql, params);
    return result.rows;
  }
  const result = await publicPool().query<T>(sql, params);
  return result.rows;
}

export async function reviewerQuery<T extends QueryResultRow>(sql: string, params: unknown[] = []) {
  if (useSnapshot) {
    const result = await (await snapshotDb()).query<T>(sql, params);
    return result.rows;
  }
  const result = await reviewerPool().query<T>(sql, params);
  return result.rows;
}
