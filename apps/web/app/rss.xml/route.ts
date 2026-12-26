import { config } from "@/lib/config";
import { publicQuery } from "@/lib/db";

export async function GET() {
  const rows = await publicQuery<{ slug: string; summary: string; disclosed_on: string }>(
    `SELECT slug, summary, disclosed_on::text FROM public_incidents ORDER BY disclosed_on DESC LIMIT 30`,
  );
  const items = rows.map((row) => `<item><title>${escapeXml(row.slug)}</title><link>https://example.org/incidents/${row.slug}</link><description>${escapeXml(row.summary)}</description></item>`).join("");
  const title = config.realPublic ? "SENA incident summaries" : "SENA demo summaries";
  const xml = `<?xml version="1.0"?><rss version="2.0"><channel><title>${title}</title>${items}</channel></rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}

function escapeXml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
