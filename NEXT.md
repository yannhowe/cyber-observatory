# Next work

Prioritised remaining work for the static observatory and the reviewed regional corpus. Dates are 28 December 2026 unless noted. Agent rules are in `AGENTS.md`. Current UI notes are in `README.md` and `apps/observatory/README.md`.

`main` ships the static JAPAC directory at `apps/observatory`: Overview with the 2D map and Analytics charts, Graph with weighted cross-category edges, and Directory with the crawl-source catalog. GitHub Pages source is GitHub Actions. https://yannhowe.github.io/cyber-observatory/ currently returns HTTP 200. Hosted `ci / verify` and the Pages build use the static export. Local `apps/web` still bootstraps PostgreSQL.

## 1. Recheck Pages after the latest `main` deploy

Confirm the Pages workflow has deployed current `main`, then verify https://yannhowe.github.io/cyber-observatory/ at 1440, 768, and 390. Recheck live `meta.json`. The reviewed SQL corpus has 943 real incidents after the confirmed UMD merges. The static export publishes the 684 JAPAC incidents. Fictional demo incidents are not published.

## 2. Keep SENA feed coverage current

Yann approved personal non-commercial collection of TWCERT/CC, CNA, Malay Mail, RNZ, and PDPC Singapore. Local national news RSS is Tier-1 discovery and should be upgraded to a company or regulator notice when one is available.

PH, VN, and KH now have published incidents. RansomLook claims stay `claimed` and separate from confirmed breaches. Continue without bypassing 403 or 451 responses and without storing article text. Recheck `sources/health-check.json` before collecting. Record unavailable and partial sources as gaps.

The published observatory covers 27 JAPAC markets. Several of those markets still have a zero incident count. Treat that as a coverage gap, not as evidence of no activity.

## 3. Enrich verified actor, ATT&CK, CVE, and severity

The static exporter reads every assertion insert and can publish evidenced severity, actors, CVEs, ATT&CK terms, and `technicalDetails`. Remaining gaps stay empty. Add a CVE only when a public incident report names it. Keep global vulnerability rows separate from regional incidents until a public report links them.

## 4. Add a strict validate-data script

`apps/observatory/scripts/validate-data.mjs` already checks exported slugs, dates, HTTP(S) URLs, unique slugs, public codes, confirmed merges, keep-separate pairs, `affectedIndividuals`, crawl-source fields, and canonical vocabulary. Observatory tests, `./scripts/verify.sh`, hosted `ci / verify`, and the Pages build run that check.

The ingest runbook is `INGEST.md`. A stricter validator for the reviewed SQL and the full exported JSON schema is still open. GitHub Actions should keep deploying Pages on merge with zero LLM API keys.

## 5. Optional polish

- Remaining visual and interaction polish for the 2D map fit, drawers, selects, dialogs, and the command palette, while keeping the directory look.
- Keep Graph two-click focus, weighted cross-category edges, and JAPAC-only filtering in place.
