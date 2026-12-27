# Static directory

Static public directory for GitHub Pages at `https://yannhowe.github.io/cyber-observatory/`. The product name is JAPAC Open Directory of Cyber Incidents. The shipped tabs are Overview, Graph, and Directory.

## Local commands

```bash
cd apps/observatory
npm ci
npm run export-data
npm test
npm run build
GITHUB_PAGES=1 npm run build
npm run dev
```

`npm test` re-exports JSON, runs `validate-data`, and runs the observatory tests. `npm run dev` serves on port 3001 after exporting JSON. Pages builds set `GITHUB_PAGES=1` so `basePath` and `assetPrefix` resolve under `/cyber-observatory`.

Serve the export with the base path in front of `out/`. Every JSON and `_next` asset must load from that prefix.

## Data

`scripts/export-static-data.mjs` writes `public/data/*.json` from `apps/web/data/real-incidents.sql`. The exporter reads every SQL insert for assertions and evidence, then fills severity, actors, CVEs, ATT&CK taxonomy, `technicalDetails`, `controlCategories`, and `affectedIndividuals` only from those evidenced rows. Event types, sectors, and actors are canonicalized by `scripts/taxonomy-normalize.mjs`. `affectedIndividuals` stays null unless a cited report states a people count. Each incident carries a permanent `incidentCode`, and each cited report carries a `reportCode`.

The published JSON is JAPAC-only: incidents with no JAPAC market stay in the SQL corpus and keep their public codes. `graph.json` includes incident spokes plus weighted cross-category edges derived only from co-occurrence on published incidents. `sources.json` lists configured crawl sources from `sources/candidates.json`, `sources/health-check.json`, and the recorded UMD CISSM dataset. Schema notes are in `DATA_SCHEMA.md`. `npm run validate-data` checks slugs, dates, URLs, public codes, the reviewed merges, `affectedIndividuals`, crawl-source fields, canonical taxonomy vocabulary, and JAPAC-only markets.

## Views

**Overview** places the compact 2D map above the Analytics charts. The map colours markets with a stepped incident-count scale and sizes country circle markers by incident count. The toolbar keeps **Reset view**. A market pill or country marker opens the filtered incident list for that market.

Analytics uses first-order counts. It has a monthly stacked chart by country or industry, a 3-mode ECharts Sankey, and a tabbed Breakdowns ranking. Tapping a chart mark brushes the slice and opens the matching incident list. **Back to overview** clears the slice.

**Graph** opens a Focused slice, with Top 100 and All expansions. Category nodes keep weighted co-occurrence links, including when Incident nodes are hidden. Control Category is a graph node. The first node click highlights relationships. A second click on the same node opens the details drawer.

**Directory** (`?view=directory`) lists Incidents, Companies, Adversaries, and Source Reports. Tables support in-tab search, column sort, and client-side CSV or JSON export of the current table. A collapsed **Sources we crawl** bar expands to the crawl-source catalog.

The incident drawer is a right-side panel on wide viewports and a bottom sheet at 639 CSS pixels or narrower. Legacy `view=record`, `view=spatial`, and `view=analytics` query params open Overview.

## Viz mounts

Spatial and analytical surfaces mount through:

- `components/spatial/MapView.tsx`
- `components/graph/NetworkView.tsx`
- `components/charts/AnalyticsView.tsx`

Each mount receives `data`, `filters`, `onSelect`, `timeMs`, and `playing`. The shell writes the manual date window onto `filters.from`, `filters.to`, `filters.asOf`, and `filters.playbackDate`. **From** and **Through** stay synced with the dual-thumb slider. `playing` stays false. Moving the window updates map layers in place.

Industry and Location stay first-class and sync to `industry` and `location` query params. Search sits in the top filter bar. **More filters** holds Control category and Event type and stays closed on load. The verified ticker advances one headline every 1 second. Filter and view changes keep MapCanvas mounted.

Shareable query params omit defaults. Graph writes `view=graph` and, after the first node click, `node`. The second click adds the drawer target. Discrete navigation uses `pushState`. User stories are in `USER_STORIES.md`.
