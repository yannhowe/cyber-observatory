# Ingest JPAC incidents

Follow `INGEST.md` to collect new JPAC incidents from approved sources, add reviewed rows to `real-incidents.sql`, export and validate, and open a PR.

Start from current `main`. Read `AGENTS.md` and `SOURCES.md` first. Collect only approved, healthy sources. Store metadata and a short reviewed summary. Do not invent actors, CVEs, ATT&CK terms, severity, sectors, markets, or affected-individual counts. Keep existing `INC-YYYY-NNNN` and `RPT-YYYY-NNNN` codes stable. Run `cd apps/observatory && npm test && GITHUB_PAGES=1 npm run build`. Open one pull request against `main`. Do not merge. Do not deploy.
