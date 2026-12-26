import { config } from "@/lib/config";
import { publicQuery } from "@/lib/db";

export async function GET() {
  const rows = await publicQuery<{ n: string }>("SELECT count(*)::text AS n FROM public_incidents");
  return Response.json({ ok: true, publicIncidents: Number(rows[0].n), demo: !config.realPublic });
}
