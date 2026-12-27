import { publicQuery } from "./db";
import type { Filters } from "./filters";

function arr(values: string[]) {
  return values.length ? values : null;
}

export async function scopedIds(filters: Filters) {
  const rows = await publicQuery<{ id: string }>(
    `SELECT id FROM scoped_incident_ids($1::date,$2::date,$3::text[],$4::text[],$5::text[],$6::text[],$7::text[],$8::text[],$9::text[],$10::text[],$11::text[],$12::text[],$13::text[],$14::text[],$15::text)`,
    [
      filters.from,
      filters.to,
      arr(filters.markets),
      arr(filters.verification),
      arr(filters.sector),
      arr(filters.organisation),
      arr(filters.eventType),
      arr(filters.vector),
      arr(filters.evidenceMode),
      arr(filters.actor),
      arr(filters.cloud),
      arr(filters.product),
      arr(filters.cve),
      arr(filters.technique),
      filters.dateBasis,
    ],
  );
  let ids = rows.map((r) => r.id);
  if (!ids.length) return ids;

  if (filters.sector.length || filters.organisation.length) {
    const extra = await publicQuery<{ id: string }>(
      `SELECT i.id
       FROM public_incidents i
       WHERE i.id = ANY($1::uuid[])
         AND ($3::text[] IS NULL OR EXISTS (
           SELECT 1 FROM incident_organisations io
           JOIN public_organisations o ON o.id = io.organisation_id
           WHERE io.incident_id = i.id AND (o.slug = ANY($3::text[]) OR o.name = ANY($3::text[]))
         ))
         AND ($2::text[] IS NULL OR EXISTS (
           SELECT 1 FROM incident_organisations io
           JOIN public_organisations o ON o.id = io.organisation_id
           WHERE io.incident_id = i.id AND o.sector = ANY($2::text[])
         ) OR (
           'unknown' = ANY($2::text[]) AND NOT EXISTS (
             SELECT 1 FROM incident_organisations io
             JOIN public_organisations o ON o.id = io.organisation_id
             WHERE io.incident_id = i.id AND o.sector IS NOT NULL
           )
         ))`,
      [ids, arr(filters.sector), arr(filters.organisation)],
    );
    ids = extra.map((r) => r.id);
  }
  if (filters.technique.length && ids.length) {
    const extra = await publicQuery<{ incident_id: string }>(
      `SELECT DISTINCT it.incident_id
       FROM public_incident_terms it
       JOIN terms t ON t.id = it.term_id
       WHERE it.incident_id = ANY($1::uuid[])
         AND t.external_id = ANY($2::text[])
         AND ($3::text[] IS NULL OR it.mode = ANY($3::text[]))`,
      [ids, filters.technique, arr(filters.evidenceMode)],
    );
    ids = extra.map((r) => r.incident_id);
  }
  if (filters.cve.length && ids.length) {
    const extra = await publicQuery<{ incident_id: string }>(
      `SELECT DISTINCT incident_id FROM public_incident_cves
       WHERE incident_id = ANY($1::uuid[]) AND cve_id = ANY($2::text[]) AND regional_evidence`,
      [ids, filters.cve],
    );
    ids = extra.map((r) => r.incident_id);
  }
  if (filters.actor.length && ids.length) {
    const extra = await publicQuery<{ incident_id: string }>(
      `SELECT DISTINCT s.incident_id FROM public_assertions s
       WHERE s.incident_id = ANY($1::uuid[]) AND s.predicate = 'actor' AND s.value_text = ANY($2::text[]) AND s.mode = 'observed'`,
      [ids, filters.actor],
    );
    ids = extra.map((r) => r.incident_id);
  }
  if (filters.cloud.length && ids.length) {
    const extra = await publicQuery<{ incident_id: string }>(
      `SELECT DISTINCT s.incident_id FROM public_assertions s
       WHERE s.incident_id = ANY($1::uuid[]) AND s.predicate = 'cloud' AND s.value_text = ANY($2::text[])`,
      [ids, filters.cloud],
    );
    ids = extra.map((r) => r.incident_id);
  }
  if (filters.product.length && ids.length) {
    const extra = await publicQuery<{ incident_id: string }>(
      `SELECT DISTINCT c.incident_id FROM public_incident_cves c
       JOIN public_vulnerabilities v ON v.cve_id = c.cve_id
       WHERE c.incident_id = ANY($1::uuid[]) AND v.product = ANY($2::text[])`,
      [ids, filters.product],
    );
    ids = extra.map((r) => r.incident_id);
  }
  if (filters.members.includes("__empty__")) return [];
  if (filters.members.length && ids.length) {
    const extra = await publicQuery<{ id: string }>(
      `SELECT id FROM public_incidents WHERE id = ANY($1::uuid[]) AND slug = ANY($2::text[])`,
      [ids, filters.members],
    );
    ids = extra.map((r) => r.id);
  }
  return ids;
}

export async function incidentsFor(ids: string[]) {
  if (!ids.length) return [];
  return publicQuery<{
    id: string; slug: string; public_code: string; status: string; disclosed_on: string; summary: string; event_types: string[]; current_revision: number;
  }>(
    `SELECT id, slug, public_code, status, disclosed_on::text, summary, event_types, current_revision
     FROM public_incidents WHERE id = ANY($1::uuid[]) ORDER BY disclosed_on DESC, slug`,
    [ids],
  );
}

export async function knownVectorShare(ids: string[]) {
  if (!ids.length) return { documented: 0, confirmed: 0, share: null as number | null };
  const rows = await publicQuery<{ confirmed: string; documented: string }>(
    `SELECT
       count(*) FILTER (WHERE status = 'confirmed')::text AS confirmed,
       count(*) FILTER (
         WHERE status = 'confirmed' AND EXISTS (
           SELECT 1 FROM public_assertions s
           WHERE s.incident_id = i.id AND s.predicate = 'initial_access' AND s.mode = 'observed'
             AND s.value_text IS NOT NULL AND s.value_text <> 'unknown'
         )
       )::text AS documented
     FROM public_incidents i WHERE i.id = ANY($1::uuid[])`,
    [ids],
  );
  const confirmed = Number(rows[0]?.confirmed || 0);
  const documented = Number(rows[0]?.documented || 0);
  return { documented, confirmed, share: confirmed ? documented / confirmed : null };
}
