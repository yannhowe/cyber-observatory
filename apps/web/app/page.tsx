import Link from "next/link";
import { publicQuery } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const latest = await publicQuery<{ slug: string; public_code: string; title: string; disclosed_on: string; status: string }>(
    `SELECT i.slug, i.public_code, COALESCE(o.name, i.slug) AS title, i.disclosed_on::text, i.status
     FROM public_incidents i
     LEFT JOIN incident_organisations io ON io.incident_id = i.id
     LEFT JOIN public_organisations o ON o.id = io.organisation_id
     WHERE i.status = 'confirmed'
     ORDER BY i.disclosed_on DESC, i.slug LIMIT 8`,
  );
  const reports: { title: string; kind: string; period_start: string }[] = [];
  const hits = q
    ? await publicQuery<{ kind: string; label: string; href: string }>(
        `SELECT 'incident' AS kind, COALESCE(public_code, slug) AS label, '/incidents/' || COALESCE(public_code, slug) AS href FROM public_incidents WHERE summary ILIKE $1 OR slug ILIKE $1 OR public_code ILIKE $1
         UNION ALL
         SELECT 'report', public_code, '/incidents/' || i.public_code
           FROM public_articles a
           JOIN public_incident_articles ia ON ia.article_id = a.id
           JOIN public_incidents i ON i.id = ia.incident_id
           WHERE a.public_code ILIKE $1 OR a.canonical_url ILIKE $1 OR a.title ILIKE $1
         UNION ALL
         SELECT 'organisation', name, '/profiles/organisation/' || slug FROM public_organisations WHERE name ILIKE $1
         UNION ALL
         SELECT 'organisation', alias, '/profiles/organisation/' || o.slug
           FROM organisation_aliases a JOIN public_organisations o ON o.id = a.organisation_id
           WHERE a.alias ILIKE $1
         UNION ALL
         SELECT 'actor', name, '/threats?expand=' || slug FROM public_entities WHERE kind = 'actor' AND name ILIKE $1
         UNION ALL
         SELECT 'cve', v.cve_id, '/vulnerabilities?cve=' || v.cve_id
           FROM public_vulnerabilities v
           WHERE v.cve_id ILIKE $1
             AND EXISTS (SELECT 1 FROM public_incident_cves c WHERE c.cve_id = v.cve_id)
         LIMIT 20`,
        [`%${q}%`],
      )
    : [];

  return (
    <div>
      <h1 className="text-2xl mb-2">Open Directory of Cyber Incidents</h1>
      <p className="mb-4 text-sm">Public, evidence-backed directory of real cyber incidents for SG, MY, TH, ID, PH, VN, TW, HK, KR, JP, AU, NZ and KH. Counts are disclosures, not attack rates.</p>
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
      <section className="mb-5">
        <h2 className="text-lg mb-2">Latest verified developments</h2>
        {latest.length === 0 ? <p>No confirmed disclosures in the public record.</p> : (
          <ul>{latest.map((row) => <li key={row.slug}><Link href={`/incidents/${row.public_code || row.slug}`}>{row.public_code} · {row.disclosed_on} · {row.title}</Link></li>)}</ul>
        )}
      </section>
      <section className="mb-5">
        <h2 className="text-lg mb-2">Reports</h2>
        {reports.length === 0 ? <p className="text-sm">No incident reports have been published from the real disclosures yet.</p> : <ul>{reports.map((row) => <li key={row.title}><Link href="/reports">{row.period_start} · {row.title}</Link></li>)}</ul>}
      </section>
      <section className="mb-5">
        <h2 className="text-lg mb-2">Coverage</h2>
        <p className="text-sm">
          This copy lists the real incidents that could be verified from public reports. Historical backfill is incomplete, and a missing market is a gap, not a zero.
          {" "}<Link href="/methodology#coverage">Open the methodology coverage matrix</Link>.
        </p>
      </section>
      <section>
        <h2 className="text-lg mb-2">Methodology</h2>
        <p className="text-sm"><Link href="/methodology">Read counting rules, coverage gaps and the correction route.</Link></p>
      </section>
    </div>
  );
}
