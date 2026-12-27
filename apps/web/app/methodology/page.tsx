import { publicQuery } from "@/lib/db";
import { knownVectorShare } from "@/lib/query";

export const dynamic = "force-dynamic";

export default async function Methodology() {
  const sources = await publicQuery<{ market: string; n: string }>(
    `SELECT sm.market, count(*)::text AS n FROM source_markets sm GROUP BY sm.market ORDER BY sm.market`,
  ).catch(() => []);
  const ids = await publicQuery<{ id: string }>(`SELECT id FROM public_incidents WHERE status = 'confirmed'`);
  const share = await knownVectorShare(ids.map((row) => row.id));
  const gaps = await publicQuery<{ market: string; month: string; state: string }>(
    `SELECT market, month::text, state FROM backfill_windows ORDER BY market, month`,
  ).catch(() => []);
  const liveSources = await publicQuery<{ market: string; publisher: string; health: string; approval: string; language: string }>(
    `SELECT market, publisher, health, approval, language FROM public_source_health ORDER BY market, publisher`,
  ).catch(() => []);
  const frameworks = await publicQuery<{ scheme: string; release: string; pinned_at: string; terms: string }>(
    `SELECT f.scheme, f.release, f.pinned_at::text, count(t.id)::text AS terms
     FROM frameworks f
     LEFT JOIN terms t ON t.framework_id = f.id
     GROUP BY f.id, f.scheme, f.release, f.pinned_at
     ORDER BY f.scheme, f.release`,
  ).catch(() => []);
  return (
    <div>
      <h1 className="text-2xl mb-2">Methodology</h1>
      <p>Counts measure publicly disclosed events. They are not attack rates. Default date basis is first public disclosure. Each incident counts once regionally and once per materially affected market.</p>
      <p className="mt-2">Known-vector share: {share.share === null ? "unavailable" : `${Math.round(share.share * 100)}%`} over {share.confirmed} confirmed incidents.</p>
      <h2 className="text-lg mt-4">Sources per market</h2>
      <p className="text-sm">Public pages cannot read the private source registry, so this table is populated only when the reporting role is used by methodology jobs. Current public gap labels follow.</p>
      <ul>{sources.map((row) => <li key={row.market}>{row.market}: {row.n}</li>)}</ul>
      <h2 className="text-lg mt-4" id="coverage">Coverage matrix</h2>
      <p className="text-sm">Live source checks do not turn unavailable sources into zero events. Metadata collection stores titles, URLs, sources and published times only. Public pages list real disclosed incidents.</p>
      <table>
        <thead><tr><th>Market</th><th>Publisher</th><th>Health</th><th>Approval</th><th>Language</th></tr></thead>
        <tbody>
          {liveSources.map((row) => (
            <tr key={row.market + row.publisher}>
              <td>{row.market}</td>
              <td>{row.publisher}</td>
              <td>{row.health}</td>
              <td>{row.approval}</td>
              <td>{row.language}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <table>
        <thead><tr><th>Market</th><th>Month</th><th>Label</th></tr></thead>
        <tbody>
          {gaps.map((row) => (
            <tr key={row.market + row.month}>
              <td>{row.market}</td>
              <td>{row.month.slice(0, 7)}</td>
              <td>{row.state === "reviewed" ? "fixture month, not live-verified" : row.state}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2 className="text-lg mt-4">Pinned taxonomy releases</h2>
      <p className="text-sm">Official identifiers stay on their own release. Fixture subsets stay labelled fixture. Curated category mappings are separate from official schemes.</p>
      <table>
        <thead><tr><th>Scheme</th><th>Release</th><th>Pinned</th><th>Terms</th></tr></thead>
        <tbody>
          {frameworks.map((row) => (
            <tr key={row.scheme + row.release}>
              <td>{row.scheme}</td>
              <td>{row.release.includes("fixture") ? `${row.release} (fixture)` : row.release}</td>
              <td>{row.pinned_at.slice(0, 10)}</td>
              <td>{row.terms}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3">AI use: local stub extractor only. Corrections: owner console. Tiers: confirmed, corroborated, reported, claimed, disputed, retracted.</p>
    </div>
  );
}
