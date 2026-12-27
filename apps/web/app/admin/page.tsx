import { AdminForm } from "@/components/AdminForm";
import { requireOwner } from "@/lib/auth";
import { reviewerQuery } from "@/lib/db";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function Admin() {
  if (!(await requireOwner())) redirect("/admin/login");
  const pending = await reviewerQuery<{ id: string; slug: string; publication_state: string; status: string; summary: string }>(
    `SELECT id, slug, publication_state, status, summary FROM incidents
     WHERE publication_state <> 'published' OR status IN ('claimed', 'reported', 'corroborated', 'disputed')
     ORDER BY slug`,
  );
  const evidence = await reviewerQuery<{ incident_id: string; predicate: string; value_text: string; mode: string; stance: string | null; title: string | null }>(
    `SELECT i.id AS incident_id, a.predicate, a.value_text, a.mode, e.stance, art.title
     FROM incidents i
     JOIN assertions a ON a.incident_id = i.id
     LEFT JOIN evidence e ON e.assertion_id = a.id
     LEFT JOIN articles art ON art.id = e.article_id
     WHERE i.publication_state <> 'published' OR i.status IN ('claimed', 'reported', 'corroborated', 'disputed')
     ORDER BY i.slug, a.predicate`,
  );
  const sources = await reviewerQuery<{ id: string; publisher: string; approval: string; health: string; feed_url: string }>(
    `SELECT id, publisher, approval, health, feed_url FROM sources ORDER BY publisher`,
  );
  const discoveries = await reviewerQuery<{ id: string; url: string; status: string }>(
    `SELECT id, url, status FROM discovery_candidates ORDER BY url`,
  );
  const incidents = await reviewerQuery<{ slug: string; publication_state: string }>(
    `SELECT slug, publication_state FROM incidents ORDER BY slug`,
  );
  const spend = await reviewerQuery<{ reserved: string; actual: string; blocked: string }>(
    `SELECT COALESCE(SUM(reserved_usd),0)::text AS reserved, COALESCE(SUM(actual_usd),0)::text AS actual,
            count(*) FILTER (WHERE status = 'blocked')::text AS blocked FROM usage_ledger`,
  );
  const jobs = await reviewerQuery<{ status: string; n: string }>(`SELECT status, count(*)::text AS n FROM jobs GROUP BY status`);
  const fetches = await reviewerQuery<{ outcome: string; n: string }>(`SELECT outcome, count(*)::text AS n FROM fetch_runs GROUP BY outcome`);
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
  const queueCount = await reviewerQuery<{ n: string }>(`SELECT count(*)::text AS n FROM metadata_queue WHERE review_state = 'queued'`);
  const queue = await reviewerQuery<{ id: string; publisher: string; title: string; canonical_url: string; language: string; published_at: string | null; source_role: string }>(
    `SELECT q.id, s.publisher, q.title, q.canonical_url, q.language, q.published_at::text, q.source_role
     FROM metadata_queue q JOIN sources s ON s.id = q.source_id
     WHERE q.review_state = 'queued'
     ORDER BY q.collected_at DESC, q.title
     LIMIT 25`,
  );

  return (
    <div>
      <h1 className="text-2xl mb-2">Owner console</h1>
      <nav className="text-sm mb-4 flex flex-wrap gap-3">
        <a href="#review">Review</a><a href="#metadata">Metadata</a><a href="#sources">Sources</a><a href="#costs">Costs</a>
        <a href="#health">Health</a><a href="#merges">Merges</a><a href="#taxonomy">Taxonomy</a>
        <a href="#reports">Reports</a><a href="#audit">Audit</a>
      </nav>

      <section id="review">
        <h2 className="text-lg mb-2">Review and approval</h2>
        {pending.length === 0 && <p>No records are waiting for review.</p>}
        {pending.map((row) => (
          <article key={row.id} className="review-card">
            <h3 className="text-base">{row.slug}</h3>
            <p className="text-sm">{row.publication_state} · {row.status}</p>
            <p className="text-sm mt-1">{row.summary}</p>
            <h4 className="text-sm mt-2">Evidence differences</h4>
            <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
              <div>
                <p className="text-xs">Current claim</p>
                <p className="text-sm">{row.status} · {row.summary}</p>
                <ul className="text-sm">
                  {evidence.filter((item) => item.incident_id === row.id).map((item, index) => (
                    <li key={row.id + "claim" + index}>{item.predicate}: {item.value_text} ({item.mode})</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-xs">Supporting evidence</p>
                <ul className="text-sm">
                  {evidence.filter((item) => item.incident_id === row.id && item.stance === "support").map((item, index) => (
                    <li key={row.id + "support" + index}>{item.title || "untitled source"} · {item.predicate}</li>
                  ))}
                  {evidence.filter((item) => item.incident_id === row.id && item.stance === "support").length === 0 && <li>No supporting source is linked.</li>}
                </ul>
              </div>
              <div>
                <p className="text-xs">Contradicting evidence</p>
                <ul className="text-sm">
                  {evidence.filter((item) => item.incident_id === row.id && item.stance === "contradict").map((item, index) => (
                    <li key={row.id + "contra" + index}>{item.title || "untitled source"} · {item.predicate}</li>
                  ))}
                  {evidence.filter((item) => item.incident_id === row.id && item.stance === "contradict").length === 0 && <li>No contradicting source is linked.</li>}
                </ul>
              </div>
            </div>
            {row.publication_state !== "published" && (
              <AdminForm action="approve">
                <input type="hidden" name="slug" value={row.slug} />
                <p className="text-xs">Approve {row.slug}</p>
              </AdminForm>
            )}
            {row.status === "claimed" && (
              <AdminForm action="confirm-claim">
                <input type="hidden" name="slug" value={row.slug} />
                <p className="text-xs">Confirm claim {row.slug} without changing its ID</p>
              </AdminForm>
            )}
          </article>
        ))}
      </section>

      <section id="metadata">
        <h2 className="text-lg mb-2">Collected metadata</h2>
        <p className="text-sm mb-2">{queueCount[0]?.n || 0} queued rows. Titles, URLs, source, language and published time are public. Full article text is not stored.</p>
        {queue.map((row) => (
          <article key={row.id} className="review-card">
            <p>{row.publisher} · {row.source_role} · {row.language}</p>
            <p className="text-sm">{row.title}</p>
            <p className="text-xs">{row.canonical_url}</p>
            <p className="text-xs">{row.published_at || "published time unavailable"}</p>
            <AdminForm action="reject-metadata">
              <input type="hidden" name="id" value={row.id} />
              <p className="text-xs">Reject this metadata row. It then leaves the public collected titles.</p>
            </AdminForm>
          </article>
        ))}
      </section>

      <section id="sources">
        <h2 className="text-lg mb-2">Source discovery and approval</h2>
        {sources.map((row) => (
          <div key={row.id} className="review-card">
            <p>{row.publisher} · {row.approval} · {row.health}</p>
            <p className="text-xs">{row.feed_url}</p>
            {row.approval !== "approved" && (
              <AdminForm action="approve-source">
                <input type="hidden" name="id" value={row.id} />
                <p className="text-xs">Approve this source</p>
              </AdminForm>
            )}
          </div>
        ))}
        {discoveries.map((row) => (
          <div key={row.id} className="review-card">
            <p>{row.url} · {row.status}</p>
            {row.status !== "approved" && (
              <AdminForm action="approve-discovery">
                <input type="hidden" name="id" value={row.id} />
                <p className="text-xs">Approve discovery</p>
              </AdminForm>
            )}
          </div>
        ))}
      </section>

      <section id="costs">
        <h2 className="text-lg">AI cost and usage</h2>
        <p>Reserved USD {spend[0]?.reserved} · actual USD {spend[0]?.actual} · blocked {spend[0]?.blocked}. Ceiling USD 19.</p>
      </section>

      <section id="health">
        <h2 className="text-lg">Ingestion health</h2>
        <ul>{jobs.map((row) => <li key={row.status}>{row.status}: {row.n}</li>)}</ul>
        <ul>{fetches.map((row) => <li key={row.outcome}>fetch {row.outcome}: {row.n}</li>)}</ul>
      </section>

      <section id="merges">
        <h2 className="text-lg mb-2">Reversible merges and corrections</h2>
        <AdminForm action="merge">
          <label className="text-xs">Source record
            <select className="block w-full bg-ink border border-line px-2 py-1" name="source" defaultValue={incidents.find((row) => row.publication_state !== "published")?.slug || incidents[0]?.slug}>
              {incidents.map((row) => <option key={row.slug} value={row.slug}>{row.slug}</option>)}
            </select>
          </label>
          <label className="text-xs">Target record
            <select className="block w-full bg-ink border border-line px-2 py-1" name="target" defaultValue={incidents.find((row) => row.publication_state === "published")?.slug || incidents[0]?.slug}>
              {incidents.map((row) => <option key={row.slug} value={row.slug}>{row.slug}</option>)}
            </select>
          </label>
        </AdminForm>
        {incidents.filter((row) => row.publication_state === "published").slice(0, 8).map((row) => (
          <AdminForm key={row.slug} action="correct">
            <input type="hidden" name="slug" value={row.slug} />
            <p className="text-xs">Correct initial access for {row.slug} to inferred</p>
          </AdminForm>
        ))}
        {merges.map((row) => (
          <div key={row.id} className="review-card">
            <p>{row.redirect_slug} · {row.active ? "active" : "undone"}</p>
            {row.active && (
              <AdminForm action="undo-merge">
                <input type="hidden" name="id" value={row.id} />
                <p className="text-xs">Undo this merge</p>
              </AdminForm>
            )}
          </div>
        ))}
      </section>

      <section id="taxonomy">
        <h2 className="text-lg mb-2">Taxonomy management</h2>
        {mappings.map((row) => (
          <AdminForm key={row.id} action="taxonomy">
            <input type="hidden" name="id" value={row.id} />
            <p className="text-sm">{row.category}</p>
            <label className="text-xs">Rationale<textarea className="block w-full bg-ink border border-line p-2" name="rationale" defaultValue={row.rationale} /></label>
          </AdminForm>
        ))}
      </section>

      <section id="reports">
        <h2 className="text-lg mb-2">Report preview and editing</h2>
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
        <ul>{audit.map((row) => <li key={row.created_at + row.action + row.subject}>{row.created_at} · {row.actor} · {row.action} · {row.subject} · {row.reason}</li>)}</ul>
      </section>
    </div>
  );
}
