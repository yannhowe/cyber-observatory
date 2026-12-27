import { notFound, redirect } from "next/navigation";
import { publicQuery } from "@/lib/db";

export const dynamic = "force-dynamic";

const LOCALES = [
  ["en", "English"],
  ["zh-Hans", "简体中文"],
  ["zh-Hant", "繁體中文"],
  ["ja", "日本語"],
  ["ko", "한국어"],
  ["th", "ไทย"],
  ["id", "Bahasa Indonesia"],
  ["ms", "Bahasa Melayu"],
  ["vi", "Tiếng Việt"],
  ["fil", "Filipino"],
] as const;

type IncidentRow = {
  id: string;
  slug: string;
  public_code: string;
  summary: string;
  status: string;
  disclosed_on: string;
  current_revision: number;
  title: string;
};

async function loadIncident(token: string) {
  const incidents = await publicQuery<IncidentRow>(
    `SELECT i.id, i.slug, i.public_code, i.summary, i.status, i.disclosed_on::text, i.current_revision, COALESCE(o.name, i.slug) AS title
     FROM public_incidents i
     LEFT JOIN incident_organisations io ON io.incident_id = i.id
     LEFT JOIN public_organisations o ON o.id = io.organisation_id
     WHERE i.slug = $1 OR i.public_code = $1`,
    [token],
  );
  if (incidents[0]) return incidents[0];
  const redirects = await publicQuery<{ survivor_code: string; survivor_slug: string }>(
    `SELECT survivor_code, survivor_slug FROM public_code_redirects WHERE retired_slug = $1 OR retired_code = $1`,
    [token],
  );
  if (redirects[0]) redirect(`/incidents/${redirects[0].survivor_code || redirects[0].survivor_slug}`);
  return null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const incident = await loadIncident(slug);
  return {
    title: `${incident?.title || slug} · Open Directory of Cyber Incidents`,
    alternates: { canonical: `https://example.org/incidents/${incident?.public_code || slug}` },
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
  const incident = await loadIncident(slug);
  if (!incident) notFound();
  const code = incident.public_code || incident.slug;
  const markets = await publicQuery<{ market: string }>(`SELECT market FROM public_incident_markets WHERE incident_id = $1`, [incident.id]);
  const articles = await publicQuery<{ public_code: string; title: string; canonical_url: string; original_language: string; source_role: string; published_at: string | null }>(
    `SELECT a.public_code, a.title, a.canonical_url, a.original_language, a.source_role, a.published_at::text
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
    `SELECT id, predicate, value_text, mode FROM public_assertions WHERE incident_id = $1 ORDER BY predicate`,
    [incident.id],
  );
  const evidence = await publicQuery<{ assertion_id: string; predicate: string; locator: string; language: string; canonical_url: string; stance: string; title: string; public_code: string }>(
    `SELECT s.id AS assertion_id, s.predicate, e.locator, e.language, a.canonical_url, e.stance, a.title, a.public_code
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
      <h1 className="text-2xl mb-2">{incident.title}</h1>
      <p className="text-sm text-mist/80 mb-2">{incident.public_code} · {incident.slug}</p>
      <p>{summary}</p>
      {lang !== "en" && !translated[0] && <p className="text-sm mt-2">Translation unavailable. Showing English.</p>}
      {translated[0] && <p className="text-sm mt-2">Machine translation · {translated[0].locale} · revision {incident.current_revision}</p>}
      <p className="text-sm mt-3 flex flex-wrap gap-2">
        {LOCALES.map(([locale, label]) => <a key={locale} href={`/incidents/${code}?lang=${locale}`}>{label}</a>)}
      </p>
      <p className="text-sm mt-3">Status {incident.status} · disclosed {incident.disclosed_on} · revision {incident.current_revision} · markets {markets.map((m) => m.market).join(", ")}</p>
      <h2 className="text-lg mt-5">Revision timeline</h2>
      <ol data-chart="Incident timeline" className="grid gap-2">
        {versions.map((version) => (
          <li key={version.version} className="source-card">
            <strong>Revision {version.version}</strong> · {version.status}<br />
            {version.created_at.slice(0, 10)} · {version.revision_reason}<br />
            {version.summary}
          </li>
        ))}
      </ol>
      <h2 className="text-lg mt-5">Original-language sources</h2>
      {articles.map((article) => (
        <div key={article.canonical_url} className="source-card">
          <a href={article.canonical_url}>{article.public_code} · {article.title}</a>
          <p className="text-sm mt-1">{article.original_language} · {article.source_role} · {article.published_at?.slice(0, 10) || "date unknown"}</p>
        </div>
      ))}
      <h2 className="text-lg mt-5">Evidence</h2>
      {assertions.map((row) => (
        <div key={row.id} className="evidence-card">
          <p><strong>{row.predicate}</strong>: {row.value_text} ({row.mode})</p>
          <ul className="text-sm mt-1">
            {evidence.filter((item) => item.assertion_id === row.id).map((item) => (
              <li key={item.canonical_url + item.locator}>{item.public_code} · {item.stance} · {item.language} · {item.locator} · <a href={item.canonical_url}>{item.title}</a></li>
            ))}
          </ul>
        </div>
      ))}
    </article>
  );
}
