import Link from "next/link";
import { config } from "@/lib/config";
import { publicQuery } from "@/lib/db";

async function CollectedPreview() {
  const rows = await publicQuery<{ title: string; canonical_url: string; publisher: string; published_at: string | null }>(
    `SELECT title, canonical_url, publisher, published_at::text
     FROM public_collected_metadata
     ORDER BY published_at DESC NULLS LAST, title
     LIMIT 8`,
  );
  if (rows.length === 0) return <p>No collected titles are public.</p>;
  return (
    <ul>
      {rows.map((row) => (
        <li key={row.canonical_url}><a href={row.canonical_url}>{row.title}</a> · {row.publisher} · {row.published_at ? row.published_at.slice(0, 10) : "published time unavailable"}</li>
      ))}
    </ul>
  );
}

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const latest = await publicQuery<{ slug: string; title: string; disclosed_on: string; status: string }>(
    `SELECT i.slug, COALESCE(o.name, i.slug) AS title, i.disclosed_on::text, i.status
     FROM public_incidents i
     LEFT JOIN incident_organisations io ON io.incident_id = i.id
     LEFT JOIN public_organisations o ON o.id = io.organisation_id
     WHERE i.status = 'confirmed'
     ORDER BY i.disclosed_on DESC, i.slug LIMIT 8`,
  );
  const reports = config.realPublic ? [] : await publicQuery<{ title: string; kind: string; period_start: string }>(
    `SELECT title, kind, period_start::text FROM reports WHERE status IN ('published','corrected') ORDER BY period_start DESC LIMIT 5`,
  );
  const coverage = await publicQuery<{ fixture_months: string; unavailable: string; markets: string }>(
    `SELECT
       count(*) FILTER (WHERE notes ILIKE '%fixture%' OR state = 'reviewed')::text AS fixture_months,
       count(*) FILTER (WHERE state = 'unavailable')::text AS unavailable,
       count(DISTINCT market)::text AS markets
     FROM backfill_windows`,
  );
  const hits = q
    ? await publicQuery<{ kind: string; label: string; href: string }>(
        `SELECT 'incident' AS kind, slug AS label, '/incidents/' || slug AS href FROM public_incidents WHERE summary ILIKE $1 OR slug ILIKE $1
         UNION ALL
         SELECT 'organisation', name, '/profiles/organisation/' || slug FROM public_organisations WHERE name ILIKE $1
         UNION ALL
         SELECT 'organisation', alias, '/profiles/organisation/' || o.slug
           FROM organisation_aliases a JOIN public_organisations o ON o.id = a.organisation_id
           WHERE a.alias ILIKE $1
         UNION ALL
         SELECT 'actor', name, '/threats?expand=' || slug FROM public_entities WHERE kind = 'actor' AND name ILIKE $1
         UNION ALL
         SELECT 'cve', cve_id, '/vulnerabilities?cve=' || cve_id FROM public_vulnerabilities WHERE cve_id ILIKE $1
         LIMIT 20`,
        [`%${q}%`],
      )
    : [];

  return (
    <div>
      <h1 className="text-2xl mb-2">SENA Cyber Observatory</h1>
      <p className="mb-4 text-sm">Public disclosure record for SG, MY, TH, ID, PH, VN, TW, HK, KR, JP, AU, NZ and KH. Counts are disclosures, not attack rates.</p>
      <section className="intent-grid mb-6" aria-label="Reader journeys">
        <Link className="border border-line bg-panel p-3" href="/landscape">Compare markets</Link>
        <Link className="border border-line bg-panel p-3" href="/incidents">Investigate a breach</Link>
        <Link className="border border-line bg-panel p-3" href="/defence">Understand attacks and defences</Link>
        <Link className="border border-line bg-panel p-3" href="/vulnerabilities">Prioritise vulnerabilities</Link>
        <Link className="border border-line bg-panel p-3" href="/threats">Explore campaigns</Link>
      </section>
      <form className="mb-5" action="/" method="get">
        <label className="text-sm">Search organisations, incidents, actors and CVEs
          <input className="search-input mt-1 block w-full" name="q" defaultValue={q} />
        </label>
        <button className="mt-2 border border-amber px-3 py-1" type="submit">Search</button>
      </form>
      {q && (
        <section className="mb-5">
          <h2 className="text-lg">Results</h2>
          {hits.length === 0 ? <p>No public records match.</p> : <ul>{hits.map((hit) => <li key={hit.href + hit.label}><Link href={hit.href}>{hit.kind}: {hit.label}</Link></li>)}</ul>}
        </section>
      )}
      {config.realPublic ? null : (
      <section className="mb-5">
        <h2 className="text-lg mb-2">Collected source titles</h2>
        <p className="text-sm mb-2">Real titles from the approved healthy sources. These are not verified incidents. <a href="/collected">See all collected titles</a>.</p>
        <CollectedPreview />
      </section>
      )}
      <section className="mb-5">
        <h2 className="text-lg mb-2">Latest verified developments</h2>
        {latest.length === 0 ? <p>No confirmed disclosures in the public record.</p> : (
          <ul>{latest.map((row) => <li key={row.slug}><Link href={`/incidents/${row.slug}`}>{row.disclosed_on} · {row.title}</Link></li>)}</ul>
        )}
      </section>
      <section className="mb-5">
        <h2 className="text-lg mb-2">Reports</h2>
        {config.realPublic ? <p className="text-sm">No incident reports have been published from the real disclosures yet.</p> : <ul>{reports.map((row) => <li key={row.title}><Link href="/reports">{row.period_start} · {row.title}</Link></li>)}</ul>}
      </section>
      <section className="mb-5">
        <h2 className="text-lg mb-2">Coverage</h2>
        <p className="text-sm">
          {config.realPublic
            ? "This hosted copy currently lists the real incidents that could be verified from public reports. Historical backfill is incomplete, and a missing market is a gap, not a zero."
            : `${coverage[0]?.markets || 0} markets. ${coverage[0]?.fixture_months || 0} fixture months, not live-verified. ${coverage[0]?.unavailable || 0} unavailable archive months. An unavailable archive is a gap, not a zero.`}
          {" "}<Link href="/methodology#coverage">Open the methodology coverage matrix</Link>.
        </p>
      </section>
      <section>
        <h2 className="text-lg mb-2">Methodology</h2>
        <p className="text-sm"><Link href="/methodology">Read counting rules, known-vector share, coverage gaps and the correction route.</Link></p>
      </section>
    </div>
  );
}
