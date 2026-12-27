# JAPAC Open Directory of Cyber Incidents

**Live site:** [https://yannhowe.github.io/cyber-observatory/](https://yannhowe.github.io/cyber-observatory/)

Personal independent public directory maintained by Yann Howe Kwan. The published static corpus is 684 real disclosed JPAC incidents, including claimed leak-site rows kept distinct from confirmed breaches. The reviewed SQL corpus still holds 943 real incidents so public codes stay stable. Parser fixtures stay in worker tests and are not published. Each published row keeps cited sources and does not invent missing fields.

## What the live site shows

The directory is JPAC-only. Counts are published records, not attack rates.

Shipped tabs are **Overview**, **Graph**, and **Directory**. **Overview** is the default.

- **Overview** shows the 2D Map at the top, then first-order counts, including unique victim organisations and reported affected individuals, a monthly stacked breakdown by country or industry, a 3-mode Flow Sankey: Country → Industry → Event Type, Actor → Industry → Country, and Country → Industry → Control Category, and a tabbed Breakdowns ranking of countries, industries, attack types, control categories, and named actors. The map uses an incident-count choropleth, country circle markers sized by incident count, and a legend. The toolbar keeps Reset view and does not show activity, severity, or sector overlay buttons. A market pill or map country marker opens a flyout drawer listing the filtered incidents for that market. Control-category bars use labels such as Cloud / CSPM. Each chart title has a short info control. Tapping a Sankey node, band, or bar brushes the charts and opens a flyout list of every matching incident. After that slice is open, **Back to overview** clears the slice.
- **Graph** opens a focused relationship slice by default, with **Focused**, **Top 100**, and **All**, plus a `Showing X of Y nodes` caption. The first node click highlights that node’s relationships. A second click on the same node opens the details drawer.
- **Directory** (`?view=directory` or legacy `?tab=directory`) lists Incidents, Companies, Adversaries, and Source Reports for the current filtered corpus. Tables support in-tab search, column sort, and client-side CSV or JSON export. Row click opens the existing flyout. A collapsed **Sources we crawl** bar expands to the configured crawl-source catalog. Legacy `?view=record`, `?view=spatial`, and `?view=analytics` links open Overview. Legacy `?view=graph` still opens Graph. Address-bar URLs restore the current tab, filters, Graph node, and drawer.
- **From** and **Through** date inputs sit with a dual-thumb slider and filter the current view. Search sits in the top filter bar. **More filters** opens a left refinement drawer for control category and event type. **Reset all filters** restores the JPAC directory and the full exported window. Clicking the header logo or title clears filters and drawers and returns to Overview home with a clean URL.
- Permanent public IDs are `INC-YYYY-NNNN` for incidents and `RPT-YYYY-NNNN` for cited reports.

The flyout drawer still holds the market incident list, incident detail, Back, clickable sources, and the **Record** lens. Flyout cards stay inside the drawer width.
Affected-individual counts appear only when a cited report states a people count. Empty actor, CVE, taxonomy, and severity fields stay empty.

## Architecture

Reviewed incident SQL lives in this repository at `apps/web/data/real-incidents.sql`. The static Next.js app in `apps/observatory` exports that SQL to JSON and builds a static site into `apps/observatory/out`. GitHub Actions runs `ci / verify` and `pages / build` from that export. Deploy to GitHub Pages runs only from `main`. Hosted builds need no database, container runtime, or LLM API keys.

## Local static build

```bash
cd apps/observatory
npm ci
npm test
npm run build
GITHUB_PAGES=1 npm run build
```

`npm test` re-exports JSON and runs `validate-data`. `npm run build` writes `out/` for local serving. Pages builds set `GITHUB_PAGES=1` so `basePath` and `assetPrefix` resolve under `/cyber-observatory`. Serve `out/` behind that prefix and confirm JSON and `_next` assets load.

Local owner-console setup for `apps/web` is in `RUNBOOK.md`.

## Further notes

Static-app notes are in `apps/observatory/README.md`. User stories are in `apps/observatory/USER_STORIES.md`. Collection and source rules are in `SOURCES.md` and `AGENTS.md`. Adding or updating reviewed incidents follows `INGEST.md`.

Production activation, paid services, and live collection stay disabled until the owner approves them.
