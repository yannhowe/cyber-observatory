import { Pool, type QueryResultRow } from "pg";
import { config } from "./config";

const publicPool = new Pool({ connectionString: config.publicUrl, max: 8 });

if (config.env === "production") {
  publicPool.on("connect", (client) => {
    void client.query("SET sena.allow_demo = 'off'");
  });
}
const reviewerPool = new Pool({ connectionString: config.reviewerUrl, max: 4 });

export async function publicQuery<T extends QueryResultRow>(sql: string, params: unknown[] = []) {
  const result = await publicPool.query<T>(sql, params);
  return result.rows;
}

export async function reviewerQuery<T extends QueryResultRow>(sql: string, params: unknown[] = []) {
  const result = await reviewerPool.query<T>(sql, params);
  return result.rows;
}
