export const config = {
  env: process.env.SENA_ENV || "demo",
  allowDemo: (process.env.SENA_ALLOW_DEMO || "on") === "on",
  publicUrl: process.env.DATABASE_PUBLIC_URL || "postgresql://sena_public:local-public@127.0.0.1:5432/sena",
  reviewerUrl: process.env.DATABASE_REVIEWER_URL || "postgresql://sena_reviewer:local-reviewer@127.0.0.1:5432/sena",
  sessionSecret: process.env.SESSION_SECRET || "local-dev-session-secret",
  ownerUsername: process.env.OWNER_USERNAME || "owner",
  ownerPassword: process.env.OWNER_PASSWORD || "local-owner-fixture",
};
