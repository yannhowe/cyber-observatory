import { requireOwner } from "./auth";
import { reviewerQuery } from "./db";

export async function ownerOrThrow() {
  if (!(await requireOwner())) {
    throw new Error("owner required");
  }
}

export async function audit(action: string, subject: string, reason: string, prior: unknown, next: unknown) {
  await reviewerQuery(
    `INSERT INTO audit_events (actor, action, subject, reason, prior, next)
     VALUES ('owner', $1, $2, $3, $4::jsonb, $5::jsonb)`,
    [action, subject, reason, JSON.stringify(prior ?? null), JSON.stringify(next ?? null)],
  );
}
