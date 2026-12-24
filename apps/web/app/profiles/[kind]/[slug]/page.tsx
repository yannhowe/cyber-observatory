import { publicQuery } from "@/lib/db";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function Profile({ params }: { params: Promise<{ kind: string; slug: string }> }) {
  const { kind, slug } = await params;
  if (kind === "organisation") {
    const rows = await publicQuery<{ name: string; sector: string; headquarters_market: string }>(
      `SELECT name, sector, headquarters_market FROM public_organisations WHERE slug = $1`,
      [slug],
    );
    if (!rows[0]) notFound();
    return <div><h1 className="text-2xl">{rows[0].name}</h1><p>Sector {rows[0].sector}. Headquarters {rows[0].headquarters_market} is not counted as impact by itself.</p></div>;
  }
  if (kind === "market") {
    return <div><h1 className="text-2xl">Market {slug.toUpperCase()}</h1><p><a href={`/incidents?market=${slug.toUpperCase()}`}>Open incidents</a></p></div>;
  }
  notFound();
}
