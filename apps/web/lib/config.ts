import { randomBytes } from "node:crypto";

const published = (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
const hostedSnapshot = published || process.env.SENA_USE_SNAPSHOT === "1";
const realPublic = published || process.env.SENA_REAL_INCIDENTS === "1";
const secretCache = globalThis as unknown as { senaSessionSecret?: string };

function sessionSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (!hostedSnapshot) return "local-dev-session-secret";
  secretCache.senaSessionSecret ??= randomBytes(32).toString("hex");
  return secretCache.senaSessionSecret;
}

export const config = {
  env: process.env.SENA_ENV || "demo",
  allowDemo: (process.env.SENA_ALLOW_DEMO || "on") === "on",
  publicUrl: process.env.DATABASE_PUBLIC_URL || "postgresql://sena_public:local-public@127.0.0.1:5432/sena",
  reviewerUrl: process.env.DATABASE_REVIEWER_URL || "postgresql://sena_reviewer:local-reviewer@127.0.0.1:5432/sena",
  sessionSecret: sessionSecret(),
  ownerUsername: process.env.OWNER_USERNAME || "owner",
  ownerPassword: process.env.OWNER_PASSWORD || (hostedSnapshot ? "" : "local-owner-fixture"),
  realPublic,
};
