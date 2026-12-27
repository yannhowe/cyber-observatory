import { ScatterPlot } from "@/components/InteractiveCharts";
import { publicQuery } from "@/lib/db";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;

function first(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

export default async function Vulnerabilities({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const product = first(params.product);
  const kev = first(params.kev);
  const epssDate = first(params.epssDate);
  const cve = first(params.cve);
  const page = Math.max(1, Number(first(params.page) || "1") || 1);
  const offset = (page - 1) * PAGE_SIZE;
  const linked = `EXISTS (SELECT 1 FROM public_incident_cves c WHERE c.cve_id = v.cve_id)`;

  const totals = await publicQuery<{ regional: string }>(
    `SELECT count(DISTINCT c.cve_id)::text AS regional
     FROM public_incident_cves c
     JOIN public_vulnerabilities v ON v.cve_id = c.cve_id
     WHERE c.regional_evidence`,
  );
  const filtered = await publicQuery<{ n: string }>(
    `SELECT count(*)::text AS n
     FROM public_vulnerabilities v
     WHERE ${linked}
       AND ($1 = '' OR v.product = $1)
       AND ($2 = '' OR ($2 = '1' AND v.kev_date IS NOT NULL))
       AND ($3 = '' OR v.cve_id = $3)`,
    [product, kev, cve],
  );
  const rows = await publicQuery<{
    cve_id: string;
    product: string | null;
    cvss_score: string | null;
    cvss_vector: string | null;
    kev_date: string | null;
    advisory_url: string | null;
    epss_score: string | null;
    epss_as_of: string | null;
    regional: string;
  }>(
    `SELECT v.cve_id, v.product, v.cvss_score::text, v.cvss_vector, v.kev_date::text, v.advisory_url,
            s.score::text AS epss_score, s.as_of::text AS epss_as_of,
            COALESCE(r.n, 0)::text AS regional
     FROM public_vulnerabilities v
     LEFT JOIN LATERAL (
       SELECT score, as_of
       FROM score_history
       WHERE cve_id = v.cve_id AND kind = 'epss' AND ($4 = '' OR as_of = $4::date)
       ORDER BY as_of DESC
       LIMIT 1
     ) s ON true
     LEFT JOIN (
       SELECT cve_id, count(*)::int AS n
       FROM public_incident_cves
       WHERE regional_evidence
       GROUP BY cve_id
     ) r ON r.cve_id = v.cve_id
     WHERE ${linked}
       AND ($1 = '' OR v.product = $1)
       AND ($2 = '' OR ($2 = '1' AND v.kev_date IS NOT NULL))
       AND ($3 = '' OR v.cve_id = $3)
     ORDER BY v.cve_id
     LIMIT $5 OFFSET $6`,
    [product, kev, cve, epssDate, PAGE_SIZE, offset],
  );

  const matched = Number(filtered[0]?.n || 0);
  const pages = Math.max(1, Math.ceil(matched / PAGE_SIZE));
  const query = new URLSearchParams();
  if (product) query.set("product", product);
  if (kev) query.set("kev", kev);
  if (epssDate) query.set("epssDate", epssDate);
  if (cve) query.set("cve", cve);
  const pageHref = (next: number) => {
    const nextQuery = new URLSearchParams(query);
    nextQuery.set("page", String(next));
    return `/vulnerabilities?${nextQuery.toString()}`;
  };

  return (
    <div>
      <h1 className="text-2xl mb-2">Vulnerabilities</h1>
      <p className="text-sm mb-3">CISA KEV, NVD and EPSS scores appear only for CVEs linked to a published real incident. Unlinked global CVE lists are not shown.</p>
      <p className="text-sm mb-3">
        Documented regional incident links: {totals[0]?.regional || 0}.
      </p>
      {matched === 0 ? (
        <p>No CVE is linked to a published incident. Lookup scores stay unused until a public report names an exploited CVE.</p>
      ) : (
        <>
          <form className="mb-3 grid gap-2" method="get">
            <label className="text-sm">Product <input className="bg-panel border border-line px-2 py-1" name="product" defaultValue={product} /></label>
            <label className="text-sm">KEV only <input type="checkbox" name="kev" value="1" defaultChecked={kev === "1"} /></label>
            <label className="text-sm">EPSS date <input type="date" name="epssDate" defaultValue={epssDate} /></label>
            <button className="border border-amber px-3 py-1 w-fit" type="submit">Filter</button>
          </form>
          <p className="text-sm mb-2">Showing {rows.length} of {matched} matching rows. Page {page} of {pages}.</p>
          <ScatterPlot points={rows.filter((row) => row.cvss_score && row.epss_score).map((row) => ({
            id: row.cve_id,
            x: Number(row.cvss_score),
            y: Number(row.epss_score),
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
                  <td>{row.cvss_score ? `${row.cvss_score}${row.cvss_vector ? ` ${row.cvss_vector}` : ""}` : "missing"}</td>
                  <td>{row.epss_score ? `${row.epss_score} as of ${row.epss_as_of}` : "missing"}</td>
                  <td>{row.kev_date ?? "no"}</td>
                  <td>{row.regional}</td>
                  <td>{row.advisory_url ? <a href={row.advisory_url}>{row.advisory_url}</a> : "missing"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-sm mt-3 flex gap-3">
            {page > 1 ? <a href={pageHref(page - 1)}>Previous page</a> : null}
            {page < pages ? <a href={pageHref(page + 1)}>Next page</a> : null}
          </p>
        </>
      )}
    </div>
  );
}
