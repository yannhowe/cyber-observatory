# Static directory

Static public directory for GitHub Pages at `https://yannhowe.github.io/cyber-observatory/`. The product name is JAPAC Open Directory of Cyber Incidents.

## Local commands

```bash
cd apps/observatory
npm ci
npm run export-data
npm run build
```

Pages builds set `GITHUB_PAGES=1` so `basePath` and `assetPrefix` resolve under `/cyber-observatory`.

Serve the export with the base path in front of `out/`. Every JSON and `_next` asset must load from that prefix.

## Data

`scripts/export-static-data.mjs` writes `public/data/*.json` from `apps/web/data/real-incidents.sql`. The exporter reads every SQL insert for assertions and evidence, then fills severity, actors, CVEs, ATT&CK taxonomy, `technicalDetails`, `controlCategories`, and `affectedIndividuals` only from those evidenced rows. Event types, sectors, and actors are canonicalized by `scripts/taxonomy-normalize.mjs`. `affectedIndividuals` stays null unless a cited report states a people count. Each incident carries a permanent `incidentCode`, and each cited report carries a `reportCode`. The published JSON is JPAC-only: incidents with no JPAC market stay in the SQL corpus and keep their public codes. `sources.json` lists configured crawl sources from `sources/candidates.json`, `sources/health-check.json`, and the recorded UMD CISSM dataset. Schema notes are in `DATA_SCHEMA.md`. `npm run validate-data` checks slugs, dates, URLs, public codes, the reviewed merges, `affectedIndividuals`, crawl-source fields, canonical taxonomy vocabulary, and JPAC-only markets.

## Viz mounts

Spatial and analytical surfaces mount through:

- `components/spatial/GlobeView.tsx`
- `components/spatial/MapView.tsx`
- `components/graph/NetworkView.tsx`
- `components/charts/AnalyticsView.tsx`

Each mount receives `data`, `filters`, `onSelect`, `timeMs`, and `playing`.
The shell writes the manual date window onto `filters.from`, `filters.to`, `filters.asOf`, and `filters.playbackDate`.
**From** and **Through** date inputs stay synced with the dual-thumb slider. From stays on or before Through. `timeMs` is that window end in UTC milliseconds. `playing` stays false. Moving the window updates globe and map layers in place and does not remount those views.
Industry and Location stay first-class: `filters.sectors` / `filters.industry` and `filters.markets` / `filters.location`.
Those values sync to `industry` and `location` query params and to localStorage.
The directory is JPAC-only. There is no Region toggle and no `region=global` query param. Legacy `region=global` URLs stay on the JPAC directory.
Default `from`/`to` stay empty so the full corpus window stays open. **Reset all filters** on the main bar restores JPAC defaults and writes `observatory-session-v2`. Clicking the header logo or title returns to Overview home, clears filters and drawers, and pushes a clean default URL.
Search sits in the top filter bar. More filters keeps Control category and Event type. Event-type chips wrap full labels at 1440 and 390 CSS pixels.
The verified ticker is an upward stepped feed: one headline advances every 1 second, with a 250ms upward step. Hover, keyboard focus, and pointer-down pause the feed. Reduced motion keeps the current headline stationary.
Filter and view changes keep GlobeCanvas and MapCanvas mounted and update their data in place. Motion honors `prefers-reduced-motion`.
The 2D map and 3D globe colour markets with a stepped incident-count scale (`0`, `1–9`, `10–39`, `40–99`, `100+`) and a legend. Both toolbars keep **Reset view**. Activity, severity, and sector overlay buttons are not shown. Hotspot dots stay small at JPAC zoom, with a larger invisible hit target. The 3D globe shows country polygons and incident beacons. It does not draw arcs between markets.
User stories are in `USER_STORIES.md`.

The shell uses shadcn/ui with Radix primitives: Command for Cmd/Ctrl+K, Sheet for the evidence and incident-record drawer and the More filters overlay, combobox filters for Industry and Location, Tabs for views, date inputs for From and Through, and a dual-thumb Slider for the date window. Industry and Location still write `industry` and `location` query params and localStorage. Search sits in the top filter bar. Control category and Event type live in the More filters drawer, which stays closed on load. A count badge on that control shows active refinement chips. Backdrop click, the close button, and Escape dismiss the drawer. Command palette, top-bar, and Directory search require every whitespace-separated token and include country names plus control-category labels.
The top-level views are **Overview**, **Graph**, and **Directory**. Overview is the default and stacks the 3D globe and 2D map above the Analytics charts. Graph opens a Focused slice of about 36 highest-degree and most recent connected nodes, with Top 100 and All expansions and a `Showing X of Y nodes` caption. Category nodes keep weighted co-occurrence links, including when Incident nodes are hidden. The first node click highlights that node’s relationships. A second click on the same node opens the details drawer. Legacy `view=record`, `view=spatial`, and `view=analytics` query params open Overview. Legacy `view=graph` still opens Graph.
A market pill or map hotspot opens the drawer as a list of every filtered incident for that market. An incident opened from that list has a Back control. Evidence and Record show every unique source and citation URL, with the public incident and report codes.
The Directory view (`?view=directory` or legacy `?tab=directory`) lists Incidents, Companies, Adversaries, and Source Reports from the current filtered corpus. Companies use the same unique organisation key as the victim KPI. Tables support in-tab search, column sort, and client-side CSV or JSON export. Directory search matches every token and can use a full country name on incident rows. Row click opens the existing flyout. A collapsed **Sources we crawl** bar expands to the configured crawl-source catalog with market, category, status, and outbound URL.
Shareable query params omit defaults. Graph and Directory write `view=graph` and `view=directory`. Overview is the omitted default. Spatial globe or map writes `view=globe` or `view=map` on Overview, or `spatial=globe|map` when Graph or Directory is active. Breakdowns tabs write `bd=industries|attack-types|control-categories|actors` and omit Countries. The first Graph click writes `node`. The second click on that node adds `country`, `entity`, `actor`, or `incident`. Discrete navigation uses `pushState`; typing and filter tweaks use `replaceState`. Legacy `tab=` links still restore the matching view.

Analytics charts use first-order counts of published incidents. The view has three blocks: a monthly stacked chart grouped by country or industry, a Flow Sankey, and a tabbed Breakdowns ranking. The monthly chart folds long-tail categories into Other and follows the active filters. Hovering a month shows **Total: N incidents** for that month, then the non-zero segments largest first. The flow chart is an ECharts Sankey with Country → Industry → Event Type, Actor → Industry → Country, and Country → Industry → Control Category. Sankey country nodes and the control-category filter follow the published JPAC corpus. After a Sankey node or band, Analytics bar, or Breakdowns bar is tapped, the charts brush to that slice and the flyout lists every matching incident. A tapped list row opens that incident, and Back returns to the slice list. The Flow card header then shows **Back to overview** and a **Showing X of Y incidents** note so the slice can be cleared from the chart. Breakdowns ranks Countries, Industries, Attack types, Control categories, and Attributed actors. Control-category bars use the current labels, including Cloud / CSPM for evidenced cloud platforms, containers, object storage, cloud databases, and SaaS tenants. Each chart title has a circular info control that explains who the chart helps. Sparse ATT&CK bar and heatmap charts are omitted while most incidents have no taxonomy tags. Control categories appear in the incident table, evidence drawer, More filters drawer, and Breakdowns, and stay Unclassified when no vector or surface is recorded.
