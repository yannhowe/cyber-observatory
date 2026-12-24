import { requireOwner } from "@/lib/auth";
import { reviewerQuery } from "@/lib/db";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function Admin() {
  if (!(await requireOwner())) redirect("/admin/login");
  const pending = await reviewerQuery<{ slug: string; publication_state: string; status: string }>(
    `SELECT slug, publication_state, status FROM incidents WHERE publication_state <> 'published' ORDER BY slug`,
  );
  const sources = await reviewerQuery<{ publisher: string; approval: string; health: string }>(
    `SELECT publisher, approval, health FROM sources ORDER BY publisher`,
  );
  const spend = await reviewerQuery<{ reserved: string; actual: string }>(
    `SELECT COALESCE(SUM(reserved_usd),0)::text AS reserved, COALESCE(SUM(actual_usd),0)::text AS actual FROM usage_ledger`,
  );
  const jobs = await reviewerQuery<{ status: string; n: string }>(`SELECT status, count(*)::text AS n FROM jobs GROUP BY status`);
  return (
    <div>
      <h1 className="text-2xl mb-2">Owner console</h1>
      <p className="text-sm mb-3">Review, sources, costs, ingestion health, merges and reports. Every change is audited.</p>
      <h2 className="text-lg">Unpublished incidents</h2>
      <ul>{pending.map((row) => <li key={row.slug}>{row.slug} · {row.publication_state} · {row.status}</li>)}</ul>
      <h2 className="text-lg mt-3">Sources</h2>
      <ul>{sources.slice(0, 30).map((row) => <li key={row.publisher + row.health}>{row.publisher} · {row.approval} · {row.health}</li>)}</ul>
      <h2 className="text-lg mt-3">Spend</h2>
      <p>Reserved USD {spend[0]?.reserved} · actual USD {spend[0]?.actual}</p>
      <h2 className="text-lg mt-3">Jobs</h2>
      <ul>{jobs.map((row) => <li key={row.status}>{row.status}: {row.n}</li>)}</ul>
      <p className="mt-3"><a href="/admin/review">Review queue</a></p>
    </div>
  );
}
