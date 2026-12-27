import { publicQuery } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Reports() {
  const rows = await publicQuery<{ id: string; title: string; kind: string; status: string; period_start: string; body: string }>(
    `SELECT r.id, r.title, r.kind, r.status, r.period_start::text, r.body
     FROM reports r
     WHERE r.status IN ('published','corrected')
       AND EXISTS (
         SELECT 1
         FROM snapshots s
         JOIN snapshot_members m ON m.snapshot_id = s.id
         JOIN public_incidents i ON i.id = m.incident_id
         WHERE s.report_id = r.id
       )
     ORDER BY r.period_start DESC, r.title`,
  );
  const members = await publicQuery<{ report_id: string; slug: string; incident_id: string }>(
    `SELECT r.id AS report_id, i.slug, i.id AS incident_id
     FROM reports r
     JOIN snapshots s ON s.report_id = r.id
     JOIN snapshot_members m ON m.snapshot_id = s.id
     JOIN public_incidents i ON i.id = m.incident_id
     WHERE r.status IN ('published','corrected')`,
  );
  return (
    <div>
      <h1 className="text-2xl mb-2">Reports</h1>
      {rows.length === 0 ? <p>No incident reports have been published from the real disclosures yet.</p> : rows.map((row) => (
        <article key={row.id} className="border border-line p-3 mb-3">
          <h2 className="text-lg">{row.title}</h2>
          <p className="text-sm">{row.period_start} · {row.kind} · {row.status}</p>
          <p>{row.body}</p>
          <ul className="text-sm">
            {members.filter((member) => member.report_id === row.id).map((member) => (
              <li key={member.incident_id}><a href={`/incidents/${member.slug}`}>{member.slug}</a> · {member.incident_id}</li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  );
}
