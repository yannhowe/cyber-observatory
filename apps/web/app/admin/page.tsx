import { AdminForm } from "@/components/AdminForm";
import { requireOwner } from "@/lib/auth";
import { reviewerQuery } from "@/lib/db";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function Admin() {
  if (!(await requireOwner())) redirect("/admin/login");
  const pending = await reviewerQuery<{ slug: string; publication_state: string; status: string; summary: string }>(
    `SELECT slug, publication_state, status, summary FROM incidents WHERE publication_state <> 'published' OR status = 'claimed' ORDER BY slug`,
  );
  const sources = await reviewerQuery<{ id: string; publisher: string; approval: string; health: string; last_success_at: string | null }>(
    `SELECT id, publisher, approval, health, last_success_at::text FROM sources ORDER BY publisher`,
  );
  const discoveries = await reviewerQuery<{ id: string; url: string; status: string }>(
    `SELECT id, url, status FROM discovery_candidates ORDER BY url`,
  );
  const spend = await reviewerQuery<{ reserved: string; actual: string; blocked: string }>(
    `SELECT COALESCE(SUM(reserved_usd),0)::text AS reserved, COALESCE(SUM(actual_usd),0)::text AS actual,
            count(*) FILTER (WHERE status = 'blocked')::text AS blocked
     FROM usage_ledger`,
  );
  const jobs = await reviewerQuery<{ status: string; n: string }>(`SELECT status, count(*)::text AS n FROM jobs GROUP BY status`);
  const dead = await reviewerQuery<{ n: string }>(`SELECT count(*)::text AS n FROM jobs WHERE status = 'dead'`);
  const merges = await reviewerQuery<{ id: string; redirect_slug: string; active: boolean }>(
    `SELECT id, redirect_slug, active FROM merges ORDER BY created_at DESC LIMIT 10`,
  );
  const mappings = await reviewerQuery<{ id: string; category: string; rationale: string }>(
    `SELECT id, category, rationale FROM mappings ORDER BY category`,
  );
  const reports = await reviewerQuery<{ id: string; title: string; body: string; status: string }>(
    `SELECT id, title, body, status FROM reports ORDER BY period_start DESC`,
  );
  const audit = await reviewerQuery<{ actor: string; action: string; subject: string; reason: string; created_at: string }>(
    `SELECT actor, action, subject, reason, created_at::text FROM audit_events ORDER BY created_at DESC LIMIT 20`,
  );
  const evidence = await reviewerQuery<{ slug: string; predicate: string; value_text: string; mode: string }>(
    `SELECT i.slug, a.predicate, a.value_text, a.mode
     FROM incidents i JOIN assertions a ON a.incident_id = i.id
     WHERE i.slug IN ('review-queue-2026', 'harbourline-retail-2026', 'delta-claim-2026')
     ORDER BY i.slug, a.predicate`,
  );

  return (
    <div>
      <h1 className="text-2xl mb-2">Owner console</h1>
      <nav className="text-sm mb-4 flex flex-wrap gap-3">
        <a href="#review">Review</a><a href="#sources">Sources</a><a href="#costs">Costs</a>
        <a href="#health">Health</a><a href="#merges">Merges</a><a href="#taxonomy">Taxonomy</a>
        <a href="#reports">Reports</a><a href="#audit">Audit</a>
      </nav>

      <section id="review">
        <h2 className="text-lg">Review and approval</h2>
        <p className="text-sm">Evidence differences are shown before approval.</p>
        <ul>{pending.map((row) => <li key={row.slug}>{row.slug} · {row.publication_state} · {row.status} · {row.summary}</li>)}</ul>
        <ul className="text-sm">{evidence.map((row) => <li key={row.slug + row.predicate + row.mode}>{row.slug}: {row.predicate} {row.value_text} ({row.mode})</li>)}</ul>
        <AdminForm action="approve"><label className="text-xs">Slug<input className="block w-full bg-ink border border-line px-2 py-1" name="slug" defaultValue="review-queue-2026" /></label></AdminForm>
        <AdminForm action="confirm-claim"><label className="text-xs">Claim slug<input className="block w-full bg-ink border border-line px-2 py-1" name="slug" defaultValue="delta-claim-2026" /></label></AdminForm>
        <AdminForm action="correct"><label className="text-xs">Correct slug<input className="block w-full bg-ink border border-line px-2 py-1" name="slug" defaultValue="harbourline-retail-2026" /></label></AdminForm>
      </section>

      <section id="sources">
        <h2 className="text-lg">Source discovery and approval</h2>
        <ul>{sources.map((row) => <li key={row.id}>{row.publisher} · {row.approval} · {row.health} · {row.last_success_at || "never"}</li>)}</ul>
        <AdminForm action="approve-source"><label className="text-xs">Source ID<input className="block w-full bg-ink border border-line px-2 py-1" name="id" defaultValue={sources[0]?.id || ""} /></label></AdminForm>
        <ul>{discoveries.map((row) => <li key={row.id}>{row.url} · {row.status}</li>)}</ul>
        <AdminForm action="approve-discovery"><label className="text-xs">Discovery ID<input className="block w-full bg-ink border border-line px-2 py-1" name="id" defaultValue={discoveries[0]?.id || ""} /></label></AdminForm>
      </section>

      <section id="costs">
        <h2 className="text-lg">AI cost and usage</h2>
        <p>Reserved USD {spend[0]?.reserved} · actual USD {spend[0]?.actual} · blocked {spend[0]?.blocked}. Ceiling USD 19.</p>
      </section>

      <section id="health">
        <h2 className="text-lg">Ingestion health</h2>
        <ul>{jobs.map((row) => <li key={row.status}>{row.status}: {row.n}</li>)}</ul>
        <p>Dead letters: {dead[0]?.n || 0}</p>
      </section>

      <section id="merges">
        <h2 className="text-lg">Reversible merges and corrections</h2>
        <AdminForm action="merge">
          <label className="text-xs">Source slug<input className="block w-full bg-ink border border-line px-2 py-1" name="source" defaultValue="review-queue-2026" /></label>
          <label className="text-xs">Target slug<input className="block w-full bg-ink border border-line px-2 py-1" name="target" defaultValue="harbourline-retail-2026" /></label>
        </AdminForm>
        <ul>{merges.map((row) => <li key={row.id}>{row.id} → {row.redirect_slug} · {row.active ? "active" : "undone"}</li>)}</ul>
        <AdminForm action="undo-merge"><label className="text-xs">Merge ID<input className="block w-full bg-ink border border-line px-2 py-1" name="id" defaultValue={merges[0]?.id || ""} /></label></AdminForm>
      </section>

      <section id="taxonomy">
        <h2 className="text-lg">Taxonomy management</h2>
        <ul>{mappings.map((row) => <li key={row.id}>{row.category}: {row.rationale}</li>)}</ul>
        <AdminForm action="taxonomy">
          <label className="text-xs">Mapping ID<input className="block w-full bg-ink border border-line px-2 py-1" name="id" defaultValue={mappings[0]?.id || ""} /></label>
          <label className="text-xs">Rationale<input className="block w-full bg-ink border border-line px-2 py-1" name="rationale" defaultValue="Owner reviewed fixture mapping" /></label>
        </AdminForm>
      </section>

      <section id="reports">
        <h2 className="text-lg">Report preview and editing</h2>
        {reports.map((row) => (
          <AdminForm key={row.id} action="edit-report">
            <input type="hidden" name="id" value={row.id} />
            <p className="text-sm">{row.title} · {row.status}</p>
            <textarea className="w-full bg-ink border border-line p-2" name="body" defaultValue={row.body} />
          </AdminForm>
        ))}
      </section>

      <section id="audit">
        <h2 className="text-lg">Audit log</h2>
        <ul>{audit.map((row) => <li key={row.created_at + row.action}>{row.created_at} · {row.actor} · {row.action} · {row.subject} · {row.reason}</li>)}</ul>
      </section>
    </div>
  );
}
