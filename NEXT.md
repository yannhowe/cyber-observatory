# Next work

Prioritised remaining work for the static observatory and the reviewed regional corpus. Dates are 27 December 2026 unless noted. Agent rules are in `AGENTS.md`.

`main` does not yet contain `apps/observatory`. GitHub Pages source is GitHub Actions. https://yannhowe.github.io/cyber-observatory/ returns 404 until the observatory workflow is on `main` and a merge deploy succeeds. Hosted `ci / verify` currently fails because the Actions Postgres service and `./scripts/bootstrap.sh` both bind port 5432.

## 1. Merge the observatory stack and verify Pages

Merge in this order. Do not merge from an agent session unless Yann asks.

1. [#2 Static Cyber Observatory shell for GitHub Pages](https://github.com/yannhowe/cyber-observatory/pull/2) (`cursor/static-observatory` into `main`). This lands `apps/observatory` and `.github/workflows/pages.yml`.
2. [#6 Living globe and map for the static observatory](https://github.com/yannhowe/cyber-observatory/pull/6) (`cursor/spatial-globe-map-b4f5` into the shell).
3. [#3 Living relationship graph and analytical charts](https://github.com/yannhowe/cyber-observatory/pull/3) (`cursor/observatory-analytics-6a56` into the shell).

After those merges, confirm the Pages workflow deploys from `main`, then verify https://yannhowe.github.io/cyber-observatory/ at 1440, 768, and 390. Pull-request Pages `build` jobs on #2, #6, and #3 have succeeded. Those jobs skip `deploy`. The live site stays down until `main` deploys.

## 2. Resolve source reuse and expand PH, VN, and KH

[#5 Add official regional feeds and reviewed public incidents](https://github.com/yannhowe/cyber-observatory/pull/5) is open against `main`. It health-checked official feeds, stored metadata only, and reviewed 44 public incidents. Markets still without a published incident on that branch: PH, VN, KH.

Yann still needs to decide reuse for:

- TWCERT/CC
- CNA
- Malay Mail
- RNZ
- PDPC (terms restrict automated copying; the listing was not collected)

After those decisions, expand permitted coverage for the Philippines, Vietnam, and Cambodia without bypassing 403 or 451 responses and without storing article text. CERT-PH and Khmer Times were unavailable on the last health check. VNCERT/CC stayed partial because terms were incomplete.

## 3. Enrich verified actor, ATT&CK, CVE, and severity

Published incidents on `main` leave actor, CVE, taxonomy, and severity-code fields empty unless a public report supports them. Fill those fields only from cited evidence. Actor nodes in the static graph appear only after actor fields are populated. Keep global vulnerability rows separate from regional incidents until a public report links them.

## 4. Add a strict validate-data script and an ingest runbook

`main` has collection scripts and `./scripts/verify.sh` for the SENA app. The observatory stack adds export tests. There is no dedicated validate-data script yet.

Add a strict validator for the reviewed SQL and the exported JSON schema, then document a Codex-driven ingest runbook: health check, metadata collection, review into `real-incidents.sql`, export, validate, observatory tests, Pages build with `GITHUB_PAGES=1`, and a pull request. GitHub Actions should keep deploying Pages on merge with zero LLM API keys.

## 5. Optional polish

- Consider shadcn/ui (Radix) for drawers, selects, dialogs, and the command palette while keeping the observatory look.
- Fix the inherited Postgres 5432 CI clash so `ci / verify` can run. The Actions service maps `5432:5432`, and bootstrap then fails with `port is already allocated`.
