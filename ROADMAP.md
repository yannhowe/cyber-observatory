# Execution ledger

All six phases start pending. Complete them in order. Introduce essential safety, cost and monitoring controls before connecting any live services. For every phase append status, changed paths, commands and outcomes, open issues and the next runnable task. Continue automatically across boundaries.

| Phase | Exit evidence |
|---|---|
| 1 Foundation | Fresh local boot and role isolation |
| 2 Collection | Repeatable multilingual fixtures and coverage registry |
| 3 Intelligence | Verified incident, correction and cost tests |
| 4 Website | Five journeys through actual database records |
| 5 Analytics | Eleven chart types and exports reconciled |
| 6 Operations | Reports, recovery and release readiness evidence |

## Status • 25 December 2026 product-contract pass

The public site and owner console were revised against PRD.md. This is still a local fixture build. The project is not done.

Changed surfaces: homepage journey order and search, full facet filter bar, chart types without printed record UUIDs, readable incident pages with locale fallback, owner review cards bound to listed records, catalog ingestion across the 13-market registry, and production hiding of demo rows.

### Commands actually run

| Command | Result |
|---|---|
| `node scripts/migrate.mjs up` | pass, applied 008 |
| `PYTHONPATH=worker SENA_WORKER_ONCE=1 worker/.venv/bin/python -m sena_worker.main` | pass |
| `npm run build --prefix apps/web` | pass after restoring the ATT&CK heatmap export |
| `node --test --test-concurrency=1 tests/*.test.mjs` | pass, 17 tests |
| `PYTHONPATH=worker worker/.venv/bin/python -m pytest worker/tests -q` | pass, 12 tests |
| `node tests/journeys.mjs` | pass |
| `node tests/quality.mjs` | pass, pixel-diff and axe on the main journeys |
| `docker pull postgres:16-alpine` | image already current locally |
| Trivy rescan of `postgres:16-alpine` | ran; findings remain |
| Hosted CI, live fetch, production deploy | not run |

### Remaining gates

- Live source health and terms for the 13 markets
- Official taxonomy file import
- Encrypted offsite backup
- Hosted CI
- Production rolling release
- Owner-approved first release
- `postgres:16-alpine` still reports HIGH findings and one CRITICAL in image layers after the rescan. No newer patched local image was available.

## Next task

Continue closing remaining product-contract gaps on the public site and owner console, then re-run `./scripts/verify.sh`. Do not enable paid services or publish production.
