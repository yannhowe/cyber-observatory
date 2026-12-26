import type { ReactNode } from "react";
import Link from "next/link";
import { config } from "@/lib/config";
import "./globals.css";

export const metadata = {
  metadataBase: new URL("https://example.org"),
  title: "SENA Cyber Observatory",
  description: "Public record of disclosed cyber incidents across Southeast and East Asia, Australia and New Zealand.",
  alternates: { canonical: "/" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <div className="banner" role="status">
          {config.realPublic
            ? "Incident pages show real public disclosures. Fictional demo records and unrelated collected titles are not listed. Full article text is not published."
            : "Public pages include real collected source titles and URLs. Incident pages remain a fictional demo corpus. Full article text is not published."}
        </div>
        <header className="border-b border-line px-4 py-3 flex flex-wrap gap-3 items-center justify-between">
          <Link href="/" className="font-mono text-amber no-underline">SENA</Link>
          <nav aria-label="Primary" className="flex flex-wrap gap-3 text-sm">
            <Link href="/landscape">Landscape</Link>
            <Link href="/incidents">Incidents</Link>
            {config.realPublic ? null : <Link href="/collected">Collected titles</Link>}
            <Link href="/defence">Defence</Link>
            <Link href="/vulnerabilities">Vulnerabilities</Link>
            <Link href="/threats">Threats</Link>
            <Link href="/methodology">Methodology</Link>
            <Link href="/about">About</Link>
            <Link href="/admin">Owner</Link>
          </nav>
        </header>
        <main className="px-4 py-5 max-w-6xl mx-auto">{children}</main>
        <footer className="px-4 py-6 text-xs text-mist/70 border-t border-line">
          SENA Cyber Observatory · Built and maintained by Yann Howe Kwan · Counts are disclosures, not attack rates.
        </footer>
      </body>
    </html>
  );
}
