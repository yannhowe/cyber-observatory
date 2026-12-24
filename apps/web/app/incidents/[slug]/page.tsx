import { notFound } from "next/navigation";
import { publicQuery } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return {
    title: `${slug} · SENA Cyber Observatory`,
    alternates: { canonical: `https://example.org/incidents/${slug}` },
  };
}

export default async function IncidentPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const lang = typeof query.lang === "string" ? query.lang : "en";
  const incidents = await publicQuery<{ id: string; slug: string; summary: string; status: string; disclosed_on: string; current_revision: number }>(
    `SELECT id, slug, summary, status, disclosed_on::text, current_revision FROM public_incidents WHERE slug = $1`,
    [slug],
  );
  const incident = incidents[0];
  if (!incident) notFound();
  const markets = await publicQuery<{ market: string }>(`SELECT market FROM public_incident_markets WHERE incident_id = $1`, [incident.id]);
  const articles = await publicQuery<{ title: string; canonical_url: string; original_language: string; source_role: string; published_at: string | null }>(
    `SELECT a.title, a.canonical_url, a.original_language, a.source_role, a.published_at::text
     FROM public_incident_articles ia JOIN public_articles a ON a.id = ia.article_id
     WHERE ia.incident_id = $1
     ORDER BY a.published_at NULLS LAST, a.canonical_url`,
    [incident.id],
  );
  const versions = await publicQuery<{ version: number; status: string; summary: string; revision_reason: string | null; created_at: string }>(
    `SELECT version, status, summary, revision_reason, created_at::text
     FROM public_incident_versions WHERE incident_id = $1 ORDER BY version`,
    [incident.id],
  );
  const assertions = await publicQuery<{ id: string; predicate: string; value_text: string; mode: string }>(
    `SELECT id, predicate, value_text, mode FROM public_assertions WHERE incident_id = $1`,
    [incident.id],
  );
  const evidence = await publicQuery<{ predicate: string; locator: string; language: string; canonical_url: string; stance: string }>(
    `SELECT s.predicate, e.locator, e.language, a.canonical_url, e.stance
     FROM public_evidence e
     JOIN public_assertions s ON s.id = e.assertion_id
     JOIN public_articles a ON a.id = e.article_id
     WHERE s.incident_id = $1`,
    [incident.id],
  );
  const translated = lang === "en" ? [] : await publicQuery<{ body: string; locale: string }>(
    `SELECT body, locale FROM public_translations WHERE incident_id = $1 AND locale = $2`,
    [incident.id, lang],
  );
  const summary = translated[0]?.body || incident.summary;
  return (
    <article>
      <h1 className="text-2xl mb-2">{incident.slug}</h1>
      <p>{summary}</p>
      {lang !== "en" && !translated[0] && <p className="text-sm">Translation unavailable. Showing English.</p>}
      {translated[0] && <p className="text-sm">Machine translation · {translated[0].locale} · revision {incident.current_revision}</p>}
      <p className="text-sm mt-2">
        <a href={`/incidents/${slug}?lang=en`}>English</a>
        {" · "}
        <a href={`/incidents/${slug}?lang=zh-Hans`}>简体中文</a>
      </p>
      <p className="text-sm mt-2">Status {incident.status} · disclosed {incident.disclosed_on} · revision {incident.current_revision} · markets {markets.map((m) => m.market).join(", ")}</p>
      <h2 className="text-lg mt-4">Revision timeline</h2>
      <ol data-chart="Incident timeline">
        {versions.map((version) => (
          <li key={version.version}>Revision {version.version} · {version.status} · {version.created_at} · {version.revision_reason} · {version.summary}</li>
        ))}
      </ol>
      <h2 className="text-lg mt-4">Sources</h2>
      <ol>{articles.map((article) => <li key={article.canonical_url}><a href={article.canonical_url}>{article.title}</a> · {article.published_at} · {article.original_language} · {article.source_role}</li>)}</ol>
      <h2 className="text-lg mt-4">Evidence</h2>
      <ul>{assertions.map((row) => <li key={row.id}>{row.predicate}: {row.value_text} ({row.mode})</li>)}</ul>
      <ul>{evidence.map((row) => <li key={row.canonical_url + row.locator}>{row.predicate} {row.stance} via {row.locator} · {row.language} · <a href={row.canonical_url}>{row.canonical_url}</a></li>)}</ul>
    </article>
  );
}
