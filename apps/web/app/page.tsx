import Link from "next/link";
import { publicQuery } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const latest = await publicQuery<{ slug: string; summary: string; disclosed_on: string }>(
    `SELECT slug, summary, disclosed_on::text FROM public_incidents ORDER BY disclosed_on DESC LIMIT 8`,
  );
  const hits = q
    ? await publicQuery<{ kind: string; label: string; href: string }>(
        `SELECT 'incident' AS kind, slug AS label, '/incidents/' || slug AS href FROM public_incidents WHERE summary ILIKE $1 OR slug ILIKE $1
         UNION ALL
         SELECT 'organisation', name, '/profiles/organisation/' || slug FROM public_organisations WHERE name ILIKE $1
         UNION ALL
         SELECT 'cve', cve_id, '/vulnerabilities?cve=' || cve_id FROM public_vulnerabilities WHERE cve_id ILIKE $1
         LIMIT 20`,
        [`%${q}%`],
      )
    : [];

  return (
    <div>
      <h1 className="text-2xl mb-2">SENA Cyber Observatory</h1>
      <p className="mb-4 text-sm">Search organisations, incidents, actors and CVEs across SG, MY, TH, ID, PH, VN, TW, HK, KR, JP, AU, NZ and KH.</p>
      <form className="mb-5" action="/" method="get">
        <label className="text-sm">Search
          <input className="ml-2 bg-panel border border-line px-2 py-1 w-64 max-w-full" name="q" defaultValue={q} />
        </label>
        <button className="ml-2 border border-amber px-3 py-1" type="submit">Search</button>
      </form>
      {q && (
        <section className="mb-5">
          <h2 className="text-lg">Results</h2>
          {hits.length === 0 ? <p>No public records match.</p> : <ul>{hits.map((hit) => <li key={hit.href}><Link href={hit.href}>{hit.kind}: {hit.label}</Link></li>)}</ul>}
        </section>
      )}
      <section className="grid gap-3 mb-6" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
        <Link className="border border-line bg-panel p-3" href="/landscape">Compare markets</Link>
        <Link className="border border-line bg-panel p-3" href="/incidents">Investigate a breach</Link>
        <Link className="border border-line bg-panel p-3" href="/defence">Understand attacks and defences</Link>
        <Link className="border border-line bg-panel p-3" href="/vulnerabilities">Prioritise vulnerabilities</Link>
        <Link className="border border-line bg-panel p-3" href="/threats">Explore campaigns</Link>
      </section>
      <section>
        <h2 className="text-lg mb-2">Latest verified developments</h2>
        <ul>{latest.map((row) => <li key={row.slug}><Link href={`/incidents/${row.slug}`}>{row.disclosed_on} · {row.summary}</Link></li>)}</ul>
      </section>
    </div>
  );
}
