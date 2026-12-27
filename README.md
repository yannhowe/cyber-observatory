# Open Directory of JAPAC Cyber Incidents

**Live site:** [https://yannhowe.github.io/cyber-observatory/](https://yannhowe.github.io/cyber-observatory/)

A personal, independent public directory of real disclosed cyber incidents across Japan and Asia-Pacific. Counts are published records, not attack rates. The live corpus is 684 JAPAC incidents, each with cited sources and a permanent `INC-YYYY-NNNN` code. Cited reports use `RPT-YYYY-NNNN`. The reviewed SQL file still holds 943 real incidents so those public codes stay stable. Empty actor, CVE, taxonomy, and severity fields stay empty.

The UI title is **JAPAC Open Directory of Cyber Incidents**. Filter labels say **JPAC**. Both names refer to the same 27-market published set.

## Walkthrough

Shipped tabs are **Overview**, **Graph**, and **Directory**. Overview is the default.

### Overview

Overview is the briefing surface. A compact 2D map sits at the top. Country fills use a stepped incident-count scale (`0`, `1–9`, `10–39`, `40–99`, `100+`) with a legend. Circle markers grow with each market’s incident count, and compact markets such as Singapore stay tappable above larger neighbours. **Reset view** restores the map camera. A country marker or market pill opens every matching incident.

Below the map, first-order KPIs count real incidents, unique victim organisations, reported affected individuals, markets, industries, attributed actors, and ATT&CK techniques. The affected-individuals figure sums only cited people counts and is captioned with how many incidents reported a figure.

The **Published incidents** block then shows:

- A monthly stacked bar chart, grouped by country or industry. Hovering a month shows **Total: N incidents**, then the non-zero segments.
- An ECharts Sankey with three modes: Country → Industry → Event Type, Actor → Industry → Country, and Country → Industry → Control Category.
- Breakdowns bars for countries, industries, attack types, control categories, and named actors.

Tapping a Sankey node, band, or bar brushes the charts and opens the matching incident list. **Back to overview** clears that slice.

Useful for a regional threat briefing: open Overview, set the date window, read the map and KPIs, then switch the monthly stack or Sankey to the industry or control-category view you need.

### Graph

Graph maps relationships across markets, organisations, sectors, event types, control categories, and, when a public source names them, actors. Edges between categories are weighted by shared-incident count. Control Category is a first-class node.

The default **Focused** slice keeps about 36 high-degree and recent nodes. **Top 100** and **All** expand the same filtered graph. A `Showing X of Y nodes` caption stays visible. Node-type chips can hide or show Incident, Actor, Technique, CVE, and Evidence nodes.

The first click on a node highlights that node and its neighbours. The second click on the same node opens details: an incident, a market list, or a group list such as **Application · N incidents**. Empty canvas or Escape clears the focus.

Useful for adversary and control-gap mapping: hide Incident nodes, keep Market, Sector, Event type, and Control category visible, then follow weighted links such as market–sector or event type–control category.

### Directory

Directory is the lookup table. It lists Incidents, Companies, Adversaries, and Source Reports for the current filters. Each table has its own search, column sort, and client-side CSV or JSON export. A row opens the matching incident or group list.

A collapsed **Sources we crawl** bar expands to the configured CERT, regulator, news, aggregator, and dataset catalog, with market, category, health status, and an outbound URL.

Useful for incident lookup: search a victim, public code, or country name, export the current table, or copy the address bar to share the same filtered view.

### Filters, ticker, and incident detail

**Industry**, **Location**, and **Search** sit in the top bar with **More filters** and **Reset all filters**. **More filters** opens a left slide-out for control category and event type. **From** and **Through** date inputs stay in sync with a dual-thumb slider.

The verified ticker advances one cited headline every second. Clicking a headline opens that incident.

On a wide viewport the incident detail opens as a right-side drawer. At 639 CSS pixels or narrower, or when the viewport is 480 CSS pixels tall or shorter, it opens as a bottom sheet. The drawer shows the public code, summary, control categories, cited sources, technical details when a report recorded them, related incidents, and **Copy shareable link**. A market or chart slice opens as a scrollable list first; **Back** returns to that list.

Every meaningful click writes a shareable query string. Overview is the omitted default. Graph and Directory write `view=graph` and `view=directory`. Filters, Graph node, Directory table, date window, and the open drawer restore from the URL.

## Architecture and data pipeline

Reviewed incident SQL lives at `apps/web/data/real-incidents.sql`. `apps/observatory/scripts/export-static-data.mjs` reads that SQL and writes:

- `incidents.json`, `markets.json`, `timeline.json`, `meta.json`
- `graph.json` with incident spokes and weighted cross-category edges
- `sources.json` from the crawl-source catalog

The published JSON is JAPAC-only. Incidents with no JAPAC market stay in the SQL corpus so public codes stay stable. GitHub Actions runs `ci / verify` and `pages / build` from that export. Deploy to GitHub Pages runs only from `main`. Hosted builds need no database, container runtime, or LLM API keys.

Adding or updating a reviewed incident follows `INGEST.md`: check approved sources, review a public report into SQL, keep public codes stable, export, validate, test, and open a pull request.

## Local development and verification

```bash
cd apps/observatory
npm ci
npm test
npm run build
GITHUB_PAGES=1 npm run build
npm run dev
```

`npm test` re-exports JSON, runs `validate-data`, and runs the export, validator, and session tests. `npm run build` writes `out/` for local serving. Pages builds set `GITHUB_PAGES=1` so `basePath` and `assetPrefix` resolve under `/cyber-observatory`. `npm run dev` serves on port 3001 after exporting JSON.

To refresh the static data after a SQL change:

```bash
cd apps/observatory
npm run export-data
npm run validate-data
```

Local owner-console setup for `apps/web` is in `RUNBOOK.md`. Static-app notes are in `apps/observatory/README.md`. User stories are in `apps/observatory/USER_STORIES.md`. Collection rules are in `SOURCES.md` and `AGENTS.md`.

Production activation, paid services, and live collection stay disabled until the owner approves them.
