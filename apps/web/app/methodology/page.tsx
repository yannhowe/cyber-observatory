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
  return (
    <div>
      <h1 className="text-2xl mb-2">Methodology</h1>
      <p>Counts measure publicly disclosed events. They are not attack rates. Default date basis is first public disclosure. Each incident counts once regionally and once per materially affected market.</p>
      <p className="mt-2">Known-vector share: {share.share === null ? "unavailable" : `${Math.round(share.share * 100)}%`} over {share.confirmed} confirmed incidents.</p>
      <h2 className="text-lg mt-4">Sources per market</h2>
      <p className="text-sm">Public pages cannot read the private source registry, so this table is populated only when the reporting role is used by methodology jobs. Current public gap labels follow.</p>
      <ul>{sources.map((row) => <li key={row.market}>{row.market}: {row.n}</li>)}</ul>
      <h2 className="text-lg mt-4">Coverage gaps</h2>
      <ul>{gaps.map((row) => <li key={row.market + row.month}>{row.market} {row.month}: {row.state}</li>)}</ul>
      <p className="mt-3">AI use: local stub extractor only. Corrections: owner console. Tiers: confirmed, corroborated, reported, claimed, disputed, retracted.</p>
    </div>
  );
}
