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
    if (config.env === "production") {
      void client.query("SET sena.allow_demo = 'off'");
      return;
    }
    void client.query("SET sena.allow_demo = 'on'");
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
    if (config.realPublic) {
      const real = await readFile(path.join(process.cwd(), "data", "real-incidents.sql"), "utf8");
      await db.exec(real);
      await db.exec("SET sena.allow_demo = 'off'");
    } else {
      await db.exec(config.env === "production" ? "SET sena.allow_demo = 'off'" : "SET sena.allow_demo = 'on'");
    }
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
