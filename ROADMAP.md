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

## Status • 25 December 2026 public vulnerability scores

The project is not done. This pass copied official CVSS vectors, CVSS scores and CISA KEV dates onto vulnerability rows, paged the public list, and made taxonomy import read the local cache.

### Commands actually run

| Command | Result |
|---|---|
| `node scripts/migrate.mjs up` | pass. Applied `009_public_vulnerability_demo` |
| `worker/.venv/bin/python scripts/import-taxonomy.py` | pass, from the local cache. 1867 official rows received CVSS and EPSS |
| `npm run build --prefix apps/web` | pass |
| `./scripts/verify.sh` | fail once on vulnerabilities screenshot size, then pass after baseline refresh. 21 node tests, 12 worker tests |
| Live news or CERT verification, hosted CI, production deploy | not run |

### Public counts

- 1868 public vulnerability rows
- 1867 global advisories
- 1 demo fixture row
- 0 regional incident links

### Remaining gates

- CIS Controls official file, still unavailable without a form or login
- Live source health and terms for the 13 markets
- Encrypted offsite backup
- Hosted CI
- Production rolling release
- Owner-approved first release
- `postgres:16-alpine` Trivy findings remain unresolved

## Next task

Keep the local demo on fixtures. Do not verify live news or CERT endpoints, enable paid services, or publish production until those gates are explicitly opened.
