# Static observatory

Static intelligence front end for GitHub Pages at `https://yannhowe.github.io/cyber-observatory/`.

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

`scripts/export-static-data.mjs` writes `public/data/*.json` from `apps/web/data/real-incidents.sql`. Schema notes are in `DATA_SCHEMA.md`.

## Viz mounts

Spatial and analytical surfaces mount through:

- `components/spatial/GlobeView.tsx`
- `components/spatial/MapView.tsx`
- `components/graph/NetworkView.tsx`
- `components/charts/AnalyticsView.tsx`

Each mount receives `data`, `filters`, and `onSelect`.
