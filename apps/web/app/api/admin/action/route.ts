import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { audit, ownerOrThrow } from "@/lib/admin";
import { reviewerQuery } from "@/lib/db";

export async function POST(request: Request) {
  try {
    await ownerOrThrow();
  } catch {
    return NextResponse.json({ error: "owner required" }, { status: 401 });
  }
  const form = await request.formData();
  const jar = await cookies();
  if (!form.get("csrf") || form.get("csrf") !== jar.get("sena_csrf")?.value) {
    return NextResponse.json({ error: "csrf" }, { status: 403 });
  }
  const action = String(form.get("action") || "");
  const reason = String(form.get("reason") || "owner action").slice(0, 300);

  if (action === "approve") {
    const slug = String(form.get("slug") || "");
    const prior = await reviewerQuery(`SELECT slug, publication_state, status FROM incidents WHERE slug = $1`, [slug]);
    await reviewerQuery(`UPDATE incidents SET publication_state = 'published', status = 'confirmed' WHERE slug = $1`, [slug]);
    await audit("approve", slug, reason, prior[0], { publication_state: "published", status: "confirmed" });
  } else if (action === "confirm-claim") {
    const slug = String(form.get("slug") || "");
    const prior = await reviewerQuery<{ id: string; status: string; disclosed_on: string }>(
      `SELECT id, status, disclosed_on::text FROM incidents WHERE slug = $1`,
      [slug],
    );
    await reviewerQuery(`UPDATE incidents SET status = 'confirmed' WHERE id = $1`, [prior[0].id]);
    await reviewerQuery(`INSERT INTO status_history (incident_id, status, reason) VALUES ($1, 'confirmed', $2)`, [prior[0].id, reason]);
    await audit("confirm-claim", prior[0].id, reason, prior[0], { status: "confirmed", disclosed_on: prior[0].disclosed_on });
  } else if (action === "correct") {
    const slug = String(form.get("slug") || "");
    const rows = await reviewerQuery<{ id: string; current_revision: number }>(`SELECT id, current_revision FROM incidents WHERE slug = $1`, [slug]);
    const incident = rows[0];
    await reviewerQuery(
      `UPDATE assertions SET mode = 'inferred' WHERE incident_id = $1 AND predicate = 'initial_access' AND valid_to IS NULL`,
      [incident.id],
    );
    await reviewerQuery(`UPDATE incident_terms SET mode = 'inferred' WHERE incident_id = $1`, [incident.id]);
    const nextRev = incident.current_revision + 1;
    await reviewerQuery(
      `UPDATE incidents SET current_revision = $2, summary = 'Correction: initial access is inferred only.' WHERE id = $1`,
      [incident.id, nextRev],
    );
    await reviewerQuery(
      `INSERT INTO incident_versions (incident_id, version, status, publication_state, summary, revision_reason)
       VALUES ($1,$2,'confirmed','published','Correction: initial access is inferred only.',$3)`,
      [incident.id, nextRev, reason],
    );
    await reviewerQuery(`UPDATE translations SET status = 'stale' WHERE incident_id = $1 AND revision < $2`, [incident.id, nextRev]);
    await audit("correct", incident.id, reason, { revision: incident.current_revision }, { revision: nextRev, mode: "inferred" });
  } else if (action === "reject-metadata") {
    const id = String(form.get("id") || "");
    const prior = await reviewerQuery(`SELECT id, review_state FROM metadata_queue WHERE id = $1`, [id]);
    if (!prior[0]) return NextResponse.json({ error: "missing metadata" }, { status: 400 });
    await reviewerQuery(`UPDATE metadata_queue SET review_state = 'rejected' WHERE id = $1`, [id]);
    await audit("reject-metadata", id, reason, prior[0], { review_state: "rejected" });
  } else if (action === "approve-source") {
    const id = String(form.get("id") || "");
    await reviewerQuery(`UPDATE sources SET approval = 'approved' WHERE id = $1`, [id]);
    await audit("approve-source", id, reason, { approval: "pending" }, { approval: "approved" });
  } else if (action === "approve-discovery") {
    const id = String(form.get("id") || "");
    await reviewerQuery(`UPDATE discovery_candidates SET status = 'approved' WHERE id = $1`, [id]);
    await audit("approve-discovery", id, reason, { status: "pending" }, { status: "approved" });
  } else if (action === "merge") {
    const source = String(form.get("source") || "");
    const target = String(form.get("target") || "");
    const rows = await reviewerQuery<{ id: string; slug: string }>(`SELECT id, slug FROM incidents WHERE slug = ANY($1::text[])`, [[source, target]]);
    const sourceRow = rows.find((row) => row.slug === source);
    const targetRow = rows.find((row) => row.slug === target);
    if (!sourceRow || !targetRow) return NextResponse.json({ error: "missing incident" }, { status: 400 });
    await reviewerQuery(`UPDATE incidents SET publication_state = 'withdrawn' WHERE id = $1`, [sourceRow.id]);
    await reviewerQuery(
      `INSERT INTO merges (source_incident_id, target_incident_id, redirect_slug, undo, actor)
       VALUES ($1,$2,$3,$4::jsonb,'owner')`,
      [sourceRow.id, targetRow.id, target, JSON.stringify({ source, target, publication_state: "published" })],
    );
    await audit("merge", sourceRow.id, reason, { slug: source }, { redirect: target });
  } else if (action === "undo-merge") {
    const id = String(form.get("id") || "");
    const rows = await reviewerQuery<{ source_incident_id: string; undo: { publication_state: string } }>(
      `SELECT source_incident_id, undo FROM merges WHERE id = $1`,
      [id],
    );
    await reviewerQuery(`UPDATE incidents SET publication_state = 'published' WHERE id = $1`, [rows[0].source_incident_id]);
    await reviewerQuery(`UPDATE merges SET active = false WHERE id = $1`, [id]);
    await audit("undo-merge", id, reason, { active: true }, { active: false });
  } else if (action === "edit-report") {
    const id = String(form.get("id") || "");
    const body = String(form.get("body") || "").slice(0, 4000);
    const prior = await reviewerQuery(`SELECT body FROM reports WHERE id = $1`, [id]);
    await reviewerQuery(`UPDATE reports SET body = $2, status = 'corrected' WHERE id = $1`, [id, body]);
    await audit("edit-report", id, reason, prior[0], { body });
  } else if (action === "taxonomy") {
    const id = String(form.get("id") || "");
    const rationale = String(form.get("rationale") || "").slice(0, 500);
    await reviewerQuery(`UPDATE mappings SET rationale = $2, reviewer = 'owner' WHERE id = $1`, [id, rationale]);
    await audit("taxonomy", id, reason, null, { rationale });
  } else {
    return NextResponse.json({ error: "unknown action" }, { status: 400 });
  }

  return NextResponse.redirect(new URL("/admin", request.url), 303);
}
