# JAPAC Open Directory of Cyber Incidents

**Live site:** https://yannhowe.github.io/cyber-observatory/

A personal, independent directory of 684 disclosed cyber incidents in 27 Japan and Asia-Pacific markets. Every incident cites its sources. Counts are published records, not attack rates.

Incidents have permanent `INC-YYYY-NNNN` codes. Reports have `RPT-YYYY-NNNN` codes. Actor, CVE, technique, and severity fields stay empty unless a source supports them.

## Walkthrough

### Overview

- The map colours and sizes each market by incident count. Click a marker to list its incidents.
- The KPIs count incidents, victim organisations, affected individuals, markets, industries, named actors, and ATT&CK techniques. Affected individuals sums only the figures that reports state.
- The charts show monthly incidents, flows between categories, and top-8 breakdowns. Click a bar or band to list its incidents.

### Graph

- Links join markets, organisations, industries, event types, control categories, and named actors. Thicker links share more incidents.
- Click a node to highlight its links. Click again for details. Press Escape to clear.
- **Focused** shows about 36 nodes. **Top 100** and **All** show more.

### Directory

- Search, sort, and export incidents, companies, adversaries, and source reports as CSV or JSON.
- **Sources we crawl** lists each source and its health status.

### Filters and links

- Filter by industry, location, search, and date. **More filters** adds control category and event type.
- The URL saves the current view. Copy it to share.

## Run locally

```bash
cd apps/observatory
npm ci
npm run dev
```

Open http://localhost:3001.

Check a change:

```bash
npm test
npm run build
GITHUB_PAGES=1 npm run build
```

## Data

`apps/web/data/real-incidents.sql` holds 943 reviewed incidents. `npm run export-data` writes the 684 JAPAC incidents to static JSON in `apps/observatory/public/data`. The rest stay in SQL so public codes never change.

GitHub Actions deploys `main` to GitHub Pages. It needs no database or API keys.

Production activation, paid services, and live collection need owner approval.

## Docs

- `INGEST.md`: add or update incidents
- `SOURCES.md`: approved sources
- `AGENTS.md`: engineering and evidence rules
- `RUNBOOK.md`: `apps/web` owner console
- `apps/observatory/README.md`: static app
