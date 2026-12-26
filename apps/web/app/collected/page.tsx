import { config } from "@/lib/config";
import { publicQuery } from "@/lib/db";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

export default async function Collected({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (config.realPublic) {
    return (
      <div>
        <h1 className="text-2xl mb-2">Collected titles are not incident records</h1>
        <p className="text-sm">The public record lists real disclosed incidents only. Unrelated collected titles are not shown. Full article text is not published. <a href="/incidents">Open the incident list</a>.</p>
      </div>
    );
  }
  const params = await searchParams;
  const page = Math.max(1, Number(typeof params.page === "string" ? params.page : "1") || 1);
  const total = await publicQuery<{ n: string }>(`SELECT count(*)::text AS n FROM public_collected_metadata`);
  const rows = await publicQuery<{
    id: string;
    publisher: string;
    canonical_url: string;
    title: string;
    language: string;
    published_at: string | null;
    source_role: string;
  }>(
    `SELECT id, publisher, canonical_url, title, language, published_at::text, source_role
     FROM public_collected_metadata
     ORDER BY published_at DESC NULLS LAST, publisher, title
     LIMIT $1 OFFSET $2`,
    [PAGE_SIZE, (page - 1) * PAGE_SIZE],
  );
  const count = Number(total[0]?.n || 0);
  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  return (
    <div>
      <h1 className="text-2xl mb-2">Collected source titles</h1>
      <p className="text-sm mb-3">
        These {count} titles, URLs, sources, languages and published times were collected from the approved healthy sources. Full article text is not published. They are not verified incidents.
      </p>
      <p className="text-sm mb-3">Page {page} of {pages}.</p>
      <ul className="grid gap-3">
        {rows.map((row) => (
          <li key={row.id} className="source-card">
            <a href={row.canonical_url}>{row.title}</a>
            <p className="text-sm mt-1">{row.publisher} · {row.source_role} · {row.language} · {row.published_at ? row.published_at.slice(0, 10) : "published time unavailable"}</p>
          </li>
        ))}
      </ul>
      <p className="text-sm mt-3 flex gap-3">
        {page > 1 ? <a href={`/collected?page=${page - 1}`}>Previous page</a> : null}
        {page < pages ? <a href={`/collected?page=${page + 1}`}>Next page</a> : null}
      </p>
    </div>
  );
}
