# Decision register

- Use relational evidence edges in PostgreSQL for reproducible drill-down and bounded graphs. Reconsider a separate graph store only after profiling.
- Use the same public query layer for charts, exports and reports to avoid divergent counts.
- Public website and RSS summaries are the initial distribution channels. Filtered exports are user actions. No general API.
- Use advisory data for defensive prioritisation. Separate inferred relationships from observed evidence.
- All 13 markets enter together. Progressive backfill and source-health labels make gaps visible.
- Initial production activation remains with Yann Howe Kwan. Autonomous development includes all six phases.

## 25 December 2026

- Local Compose PostgreSQL substitutes for Supabase. Native PostgreSQL remains a fallback only when Docker is unavailable.
- Local HMAC owner session substitutes for Supabase Auth. Fixture credentials stay in `.env.example`.
- Stub extractor is the default provider. Model output cannot publish or write to the database.
- Candidate CERT and news endpoints stay `pending` until live ownership, terms and availability are verified.
- The 25 December 2026 health check recorded availability, robots and terms notes. Collection stayed disabled. Sources whose robots policy could not be read were not fetched.
- Taxonomy uses a pinned local fixture subset. Official ATT&CK and D3FEND release import remains an open gate.
- Official public taxonomy files are pinned in `taxonomy/pins.json`. Fixture frameworks stay labelled fixture. Cross-scheme equivalences are not invented. CIS Controls stays a gap until an official file is available without credentials.
- Anomaly alerts stay disabled until history, sample size and multiple-comparison gates are accepted.
- This build does not provision paid resources or publish production.
- Collected metadata may live in the repository as a one-time snapshot. The hosted copy reads `apps/web/data/observatory-snapshot.sql` and does not require a separate hosted database. Full article text is not published.
- On 27 December 2026 Yann asked the hosted copy to show real incidents instead of the fictional demo and unrelated collected titles. The hosted copy loads `apps/web/data/real-incidents.sql` and does not list the collected-title queue.
- On 27 December 2026 the remaining fictional demo SQL, seed sources, published fixture incidents and demo-mode toggles were removed. Parser fixtures remain for worker tests and are not published as incidents. The reviewed corpus stays at 870 real incidents.
- The static GitHub Pages observatory is a separate Next.js export in `apps/observatory`. It reads the same real-incident SQL through a JSON export and does not replace the existing web app. Empty actor, CVE, taxonomy, and severity codes stay empty.
- The static shell keeps Industry and Location as first-class filters, synced to the URL and localStorage. Viz mounts receive `timeMs` and `playing` so spatial and analytical workers can drive motion without a second clock. Incident records use only recorded fields.
- One shell scrubber owns playback. It writes `from`, `to`, `asOf`, and `playbackDate` on the shared filter object so later globe, map, graph, and chart mounts can follow the same clock.
- On 27 December 2026 Yann approved official regional feeds and a review of public disclosures into incidents. Collection stayed metadata-only. TWCERT/CC, CNA, Malay Mail and RNZ reuse terms still need an owner decision before any wider reuse; titles and outbound links stay in the same short-summary pattern as the existing incident pages.
- PDPC terms restrict automated copying without permission, so the PDPC listing was not collected. Public PDPC decision pages were still reviewed as incident sources.
- On 27 December 2026 Yann approved personal non-commercial collection of TWCERT/CC, CNA, Malay Mail, RNZ, and PDPC Singapore, and removed the reuse-terms holds for those sources. Collection remains metadata-only.
- Local national news RSS in SENA is Tier-1 discovery. A discovered item is upgraded to a company or regulator notice when one is available.
- RansomLook is the primary ransomware leak-site tracker. Its rows are published as `claimed` and stay distinct from confirmed breaches. Dedup uses organisation aliases, market, and disclosure date within 30 days, plus group and victim or `misp_uuid` for claims.
- Reviewed incidents record organisation sector as industry and `incident_markets` as location. Actors, CVEs and ATT&CK terms are left empty unless a public report supports them.
- The static observatory JSON in `apps/observatory/public/data` is re-exported from the reviewed `real-incidents.sql`. Actor, CVE, taxonomy and severity stay empty when that SQL has no evidenced codes.

## 27 December 2026 • Agent ingest docs

- Coding and ingest agents may collect approved public metadata, review incidents into SQL, export static JSON, verify, and open a pull request. GitHub Actions deploys Pages after merge to `main`. GitHub Actions needs zero LLM API keys.
- `AGENTS.md` and `NEXT.md` record the observatory stack, source-reuse holds, empty coding fields, Pages URL status, and the inherited Postgres 5432 CI clash. They do not change evidence standards, coverage, or release authority.
- Yann switched `yannhowe/cyber-observatory` to public. Public reading stays without a login. Agents must not change repository visibility.
- After pull requests #2 and #6 merged, `apps/observatory` and the Pages deploy live on `main`.
- Pull requests #8 and #5 later merged. `main` now includes the graph, charts, and the 44-incident export. Remaining work is Pages verification, source-reuse decisions, coding enrichment, validation, and optional polish.
- The observatory UI uses shadcn/ui with Radix primitives and CSS variable tokens. Tailwind 4 is required by the current shadcn component set. Industry and Location stay first-class URL and localStorage filters, with All industries and All locations as the unset labels. Empty actor, CVE, taxonomy, and severity fields stay empty.
- Technical details are exported from evidenced assertions. Official post-mortems are linked and summarised. MITRE ATT&CK terms inferred from a public description are labelled inferred. A CVE is recorded only when a public incident report names it. The default relationship graph hides actor, technique, CVE, and source nodes.
- On 27 December 2026 Yann directed that public `apps/web` and `apps/observatory` pages list real incidents only, with no fictional demo corpus, demo-mode fallback, or demo banner. CISA KEV, NVD and EPSS remain lookup enrichment for CVEs actually exploited in real incidents, shown in technical details and, when a CVE hits more than one incident, as a campaign node in the graph. Standalone unlinked CVE lists are not shown in the observatory UI.
- The shadcn upgrade starts from `main` at `907fb31` after the globe, map, graph, charts, 44-incident export, and agent docs landed. It keeps those views and does not change evidence standards.
- On 27 December 2026 the public UMD CISSM Cyber Events Database was accepted as a reviewed historical source for 2024–November 2026. The ingest keeps every usable SENA/APAC row and a notable global subset: up to four newest named-actor events per other identified country, or the newest usable event when a country has no named actor. UMD Undetermined or blank fields stay empty. Duplicate source URLs and organisation-plus-date matches against the existing reviewed corpus are skipped.
- The static observatory corpus contains only real incidents. UMD rows are written as real incidents. The exporter rejects demo or fictional rows and does not fall back to the fictional snapshot corpus. When the hosted copy loads real incidents, leftover demo snapshot rows are deleted rather than hidden by a demo-mode toggle.
- Public dashboard charts show first-order counts of published incidents. Velocity, momentum, known-vector share, and previous-window comparison widgets are not shown. The remaining time chart is a monthly stack by country or industry, with long-tail categories grouped as Other.
- The public product is an Open Directory of Cyber Incidents. Sales-engineering persona lenses, customer-exposure framing, and peer/global baseline tabs are not part of the directory UI.
- On 27 December 2026 the static observatory defaulted the directory view to JPAC so 137 country codes do not clutter the globe. Global remains available. The exported corpus is not deleted. A SENA preset was omitted to keep the region control to JPAC and Global.
- Default date bounds stay empty in session state unless the visitor sets a range or moves the scrubber. The stored session key is `observatory-session-v2` so a stale Dec 2026 `from` in the old `observatory-session` value cannot hide the 2024–2026 window. **Reset all filters** on the main bar restores those defaults.
- A lightweight validate-data check covers incident slugs, dates, URLs, and basic deduplication before the Pages build. The stricter SQL and JSON schema validator remains later work.
- Hosted `ci / verify` checks the static observatory export, `validate-data`, observatory tests, the Pages build, and the secret scan. It does not start PostgreSQL, Docker, or a container image scan.
- `validate-data` accepts the current real-incident export, including UMD slugs that are not strict lowercase kebab-case.
- `./scripts/bootstrap.sh` does not collect live metadata. Verify must not require `metadata_queue` rows after a clean bootstrap. Public pages list real incidents only.
- Local `apps/web` bootstrap still inserts the cited publisher source rows before loading `real-incidents.sql`, because those source IDs come from earlier collection and are absent on a clean local database.
- After pull request #15, that source preload also includes the VnExpress source cited by the expanded corpus.
- Visual regression baselines follow the Open Directory of Cyber Incidents UI from pull request #14 and use hosted `ubuntu-24.04` captures. They do not restore Cloud SE copy or fictional demo pages.
- On 27 December 2026 Yann directed that the published Pages site is static, so PostgreSQL, Docker, Compose, and the container scan are not required for hosted `ci / verify` or the Pages build. Local `apps/web` still uses PostgreSQL for the owner console, worker collection, and the non-snapshot local server.
- After pull request #18, hosted observatory tests include the JPAC region checks.
- Event-type chips wrap full facet labels at 1440 and 390 CSS pixels so the filter column does not clip those names.
- On 27 December 2026 Yann approved permanent public codes. Incident, article, and report UUIDs stay the internal primary keys. Public citations use `INC-YYYY-NNNN` and `RPT-YYYY-NNNN`, assigned from occurred or disclosure year and a stable sequence. Retired codes remain reserved and redirect to the surviving incident. `validate-data` requires those codes on the published export.
- Three confirmed UMD CISSM duplicate pairs were merged: the January 2024 South Korean construction trade organization rows, the August 2026 Updoc rows, and the July–August 2026 GO2 Health rows. Unique source citations stay on the surviving incident. Mirae Asset Securities, Mitsui Sumitomo Insurance, KEPCO, and the undisclosed Philippine marine engineering company keep their same-day distinct incidents.
- Control categories are a reading aid over evidenced vector or surface statements. The exporter does not guess a category from impact alone. Empty `controlCategories` means Unclassified. Sankey flows use first-order incident counts and do not invent scores or trends. Sankey country nodes and the control-category filter follow the active JPAC or Global region.
- The Window through control is a manual date slider. Play/Pause and timed playback are not part of the public directory. Moving the date window updates globe and map incident layers in place and keeps the current camera.
- On 27 December 2026 Yann asked to replace the fast horizontal verified ticker with an upward stepped feed. One headline stays on screen for 4.5 seconds, then the feed slides upward. Hover, keyboard focus, and pointer-down pause the motion. Reduced-motion visitors see a stationary current headline. Labels wrap instead of clipping. Event-type chip wrapping stays. This does not change evidence standards, coverage, or the incident corpus.
- Overview victim metrics count unique recorded organisations and sum only explicitly stated affected-individual figures. Missing people counts stay null and are never estimated.
- Observatory motion uses CSS and small requestAnimationFrame springs rather than a new animation library. Filter and region changes update globe and map data in place. `prefers-reduced-motion` makes those transitions instant.
- The 2D map uses a stepped incident-count choropleth and legend. Map overlay buttons for activity, severity, and sector are removed. Hotspot dots stay small at JPAC zoom, with a larger tap target. JPAC remains the default region.
- On 27 December 2026 a market pill or map hotspot opens the flyout as the filtered incident list for that market. The drawer no longer opens only the first matching incident. Source and citation URLs are listed once each as outbound links. This does not change JPAC defaults, public codes, control categories, Sankey flows, victim-count KPIs, the stepped ticker, the manual date window, in-place globe/map updates, observatory transitions, the tightened map hotspots and stepped count legend, evidence standards, or the 943-incident corpus.
- On 27 December 2026 the Flow card gained a **Back to overview** control in its own header so a Sankey slice can be cleared on mobile without scrolling to the Analytics toolbar. The control appears whenever a chart brush is active and restores the unbrushed Sankey. This does not change evidence standards, coverage, or the incident corpus.
