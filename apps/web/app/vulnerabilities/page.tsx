import { Scatter } from "@/components/Charts";
import { publicQuery } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Vulnerabilities({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const product = typeof params.product === "string" ? params.product : "";
  const rows = await publicQuery<{ cve_id: string; product: string; cvss_score: string | null; kev_date: string | null; advisory_url: string }>(
    `SELECT cve_id, product, cvss_score::text, kev_date::text, advisory_url FROM public_vulnerabilities
     WHERE ($1 = '' OR product = $1) ORDER BY cve_id`,
    [product],
  );
  const epss = await publicQuery<{ cve_id: string; score: string; as_of: string }>(
    `SELECT cve_id, score::text, as_of::text FROM score_history WHERE kind = 'epss'`,
  );
  const regional = await publicQuery<{ cve_id: string; n: string }>(
    `SELECT cve_id, count(*)::text AS n FROM public_incident_cves WHERE regional_evidence GROUP BY cve_id`,
  );
  const epssMap = Object.fromEntries(epss.map((row) => [row.cve_id, row]));
  const regionalMap = Object.fromEntries(regional.map((row) => [row.cve_id, row.n]));
  return (
    <div>
      <h1 className="text-2xl mb-2">Vulnerabilities</h1>
      <p className="text-sm mb-3">Global advisories stay separate from documented regional incidents. Missing scores remain listed.</p>
      <form className="mb-3" method="get">
        <label className="text-sm">Product <input className="bg-panel border border-line px-2 py-1" name="product" defaultValue={product} /></label>
        <button className="ml-2 border border-amber px-3 py-1" type="submit">Filter</button>
      </form>
      <Scatter points={rows.filter((row) => row.cvss_score && epssMap[row.cve_id]).map((row) => ({
        id: row.cve_id,
        x: Number(row.cvss_score),
        y: Number(epssMap[row.cve_id].score),
        kev: Boolean(row.kev_date),
        href: `/vulnerabilities?cve=${row.cve_id}`,
      }))} />
      <table>
        <thead><tr><th>CVE</th><th>Product</th><th>CVSS</th><th>EPSS</th><th>KEV</th><th>Regional incidents</th><th>Advisory</th></tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.cve_id}>
              <td>{row.cve_id}</td>
              <td>{row.product}</td>
              <td>{row.cvss_score ?? "missing"}</td>
              <td>{epssMap[row.cve_id] ? `${epssMap[row.cve_id].score} as of ${epssMap[row.cve_id].as_of}` : "missing"}</td>
              <td>{row.kev_date ?? "no"}</td>
              <td>{regionalMap[row.cve_id] ?? "0"}</td>
              <td><a href={row.advisory_url}>{row.advisory_url}</a></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
