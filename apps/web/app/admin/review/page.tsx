import { requireOwner } from "@/lib/auth";
import { reviewerQuery } from "@/lib/db";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function Review() {
  if (!(await requireOwner())) redirect("/admin/login");
  const rows = await reviewerQuery<{ slug: string; summary: string; status: string }>(
    `SELECT slug, summary, status FROM incidents ORDER BY slug`,
  );
  return (
    <div>
      <h1 className="text-2xl mb-2">Review</h1>
      <ul>{rows.map((row) => <li key={row.slug}>{row.slug} · {row.status} · {row.summary}</li>)}</ul>
    </div>
  );
}
