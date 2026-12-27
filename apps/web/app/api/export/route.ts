import { parseFilters } from "@/lib/filters";
import { incidentsFor, scopedIds } from "@/lib/query";
import { toCsv } from "@/lib/csv";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const params = Object.fromEntries(url.searchParams.entries());
  const filters = parseFilters(params);
  const rows = await incidentsFor(await scopedIds(filters));
  const csv = toCsv(
    ["public_code", "slug", "status", "disclosed_on", "summary", "scope", "generated", "attribution"],
    rows.map((row) => [row.public_code, row.slug, row.status, row.disclosed_on, row.summary, `${filters.from}/${filters.to}`, new Date().toISOString(), "Yann Howe Kwan"]),
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": "attachment; filename=sena-incidents.csv",
    },
  });
}
