import { publicQuery } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Reports() {
  const rows = await publicQuery<{ title: string; kind: string; status: string; period_start: string }>(
    `SELECT title, kind, status, period_start::text FROM reports WHERE status IN ('published','corrected') ORDER BY period_start DESC`,
  ).catch(() => []);
  return (
    <div>
      <h1 className="text-2xl mb-2">Reports</h1>
      {rows.length === 0 ? <p>No published reports yet.</p> : <ul>{rows.map((row) => <li key={row.title}>{row.period_start} · {row.kind} · {row.title}</li>)}</ul>}
    </div>
  );
}
