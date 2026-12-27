# Product and reader journeys

## Current shipped product • 28 December 2026

The live reader product is the static JAPAC Open Directory of Cyber Incidents at https://yannhowe.github.io/cyber-observatory/. Readers use three tabs: Overview, Graph, and Directory. Shared filters, the date window, and the incident drawer live on that single page. The original journeys and page map below are the longer-term SENA product plan. They are not the current Pages routes.



Open Directory of Cyber Incidents • Built and maintained by Yann Howe Kwan. A personal, independent, vendor-neutral public directory. Give readers a searchable, evidence-backed record of real cyber incidents. Include an About page explaining the engineering and authorship. Covered markets are listed explicitly on that page.

## Homepage

Lead with five prominent intent links and search across organisations, incidents, actors and CVEs. Follow with latest verified developments, reports, coverage and methodology. Use a professional intelligence terminal style, restrained colours, compact typography, readable tables, clear status text and well-labelled units. Keep the full experience usable at 360px and desktop widths.

| Homepage action | User story and destination | Observable completion |
|---|---|---|
| Compare markets | As a CISO I want to compare disclosures across sectors and countries at /landscape | Select a period and two markets, inspect coverage and open the exact records behind a spike |
| Investigate a breach | As a journalist I want to verify an incident at /incidents | Search by subsidiary, open a permanent incident link, inspect the revision timeline and reach original-language evidence for a fact |
| Understand attacks and defences | As an architect I want to understand entry vectors and relevant controls at /defence | Select an ATT&CK technique, inspect its evidence, D3FEND relationships and applicable product categories, then exclude inferences |
| Prioritise vulnerabilities | As a vulnerability manager I want to review advisories at /vulnerabilities | Filter by product, KEV and EPSS date, then distinguish global advisories from documented regional incidents and follow remediation links |
| Explore campaigns | As an analyst I want to examine attribution at /threats | Expand a campaign, inspect evidence for each relationship and open a cross-border incident counted once |

## Exploration contract

Persist shared filters in URL query parameters across pages, refresh, back and share. Include dates, date basis, markets, sector, organisation, event type, vector, verification, evidence mode, actor, cloud, product, CVE and technique. Use OR within a facet and AND across facets. Show any inactive filters and explain why. Provide reset, empty, loading, stale and error states. Offer profiles for markets, industries, organisations, actors, campaigns, techniques, categories, products and CVEs.

- Landscape uses disclosure time series, geographic and calendar heatmaps, country comparisons and industry treemaps. Offer daily and monthly granularity and equal-period comparisons.
- Explorer uses sortable interactive tables and incident timelines. Keep original URLs, publication dates, languages, source roles, revisions and corrections visible.
- Defence uses a versioned ATT&CK heatmap and a Sankey from vector to capability to product category. Label overlapping memberships and link counts. Never imply a measured prevention rate.
- Vulnerabilities uses a CVSS versus EPSS scatter plot with KEV flags, missing-score list and dated source links.
- Threats uses an interactive knowledge graph with bounded expansion and evidence-backed edge details. Provide a list equivalent.

Every chart selection must open its exact supporting records with filters preserved. Include denominator, date basis, counting method, update timestamp and coverage. Supply keyboard, touch and screen-reader alternatives, no hover-only actions. Export the current filtered chart as PNG/SVG and the complete filtered public table as UTF-8 CSV with safe spreadsheet escaping. Include scope, generation date and attribution. Keep exports available on mobile. No general public API or bulk database download at launch.

## Owner console

Require authenticated owner role for every admin operation. Include review and approval of incidents, source discovery and approvals, AI cost and usage, ingestion health, reversible merges and corrections, taxonomy management and report preview/editing. Display evidence differences before approval. Log who changed what, when and why.
