# Next work

Prioritised remaining work for the static observatory and the reviewed regional corpus. Dates are 27 December 2026 unless noted. Agent rules are in `AGENTS.md`.

`main` contains `apps/observatory`, the map, the graph, and the charts after [#2](https://github.com/yannhowe/cyber-observatory/pull/2), [#6](https://github.com/yannhowe/cyber-observatory/pull/6), and [#8](https://github.com/yannhowe/cyber-observatory/pull/8) merged. Overview now keeps the 2D map and no longer ships the 3D globe. [#5](https://github.com/yannhowe/cyber-observatory/pull/5) also merged: official feeds were health-checked, metadata was stored, and 44 reviewed incidents were published. GitHub Pages source is GitHub Actions. https://yannhowe.github.io/cyber-observatory/ currently returns HTTP 200. Hosted `ci / verify` and the Pages build use the static observatory export. Local `apps/web` still bootstraps PostgreSQL.

## 1. Verify Pages after the graph, charts, and incident export

Confirm the Pages workflow has deployed current `main`, then verify https://yannhowe.github.io/cyber-observatory/ at 1440, 768, and 390. The reviewed SQL corpus has 943 real incidents after the confirmed UMD merges. The static observatory export publishes the 684 JPAC incidents. Fictional demo incidents are not published.

## 2. Keep SENA feed coverage current

Yann approved personal non-commercial collection of TWCERT/CC, CNA, Malay Mail, RNZ, and PDPC Singapore. Local national news RSS is Tier-1 discovery and should be upgraded to a company or regulator notice when one is available.

PH, VN, and KH now have published incidents. RansomLook claims stay `claimed` and separate from confirmed breaches. Continue without bypassing 403 or 451 responses and without storing article text. MyCERT, CERT-PH, Khmer Times, and NCSC New Zealand were unavailable on the last health check. VNCERT/CC stayed partial because terms were incomplete.

## 3. Enrich verified actor, ATT&CK, CVE, and severity

The static exporter now reads every assertion insert and can publish evidenced severity, actors, CVEs, ATT&CK terms, and `technicalDetails`. Remaining gaps stay empty: no published incident report in this set named a CVE, and most incidents still have no named actor. Keep global vulnerability rows separate from regional incidents until a public report links them.

## 4. Add a strict validate-data script

`apps/observatory/scripts/validate-data.mjs` checks exported slugs, dates, HTTP(S) URLs, unique slugs, public codes, confirmed merges, the same-day incidents that must stay separate, `affectedIndividuals`, and canonical event-type, sector, and actor vocabulary. It accepts UMD slugs with mixed-case hash suffixes and consecutive hyphens. Repeated citation URLs are allowed when several evidence locators share one report. Observatory tests, `./scripts/verify.sh`, hosted `ci / verify`, and the Pages build run that check.

The Codex-driven ingest runbook is `INGEST.md`: health check, metadata collection, review into `real-incidents.sql`, export, validate, observatory tests, Pages build with `GITHUB_PAGES=1`, and a pull request. A stricter validator for the reviewed SQL and the full exported JSON schema is still open. GitHub Actions should keep deploying Pages on merge with zero LLM API keys.

## 5. Optional polish

- Consider remaining visual and interaction polish for drawers, selects, dialogs, and the command palette while keeping the observatory look.
