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

## Status • 25 December 2026 PostgreSQL image scan

The project is not done. Current official PostgreSQL images were scanned. None cleared HIGH and CRITICAL findings. Compose now pins the current `postgres:16-alpine` digest, and the failed scan is recorded.

### Commands actually run

| Command | Result |
|---|---|
| `docker pull` of current official `postgres` 16, 16-alpine, 16-bookworm, 17, 17-alpine, 18 and 18-alpine | pass |
| Trivy scan of those images | findings remain on every image |
| `docker compose up -d --force-recreate db` | pass. Container uses the pinned digest. Incident count 16 |
| `./scripts/scan.sh` | fail. 33 HIGH or CRITICAL findings on the pinned image |
| `./scripts/verify.sh` | fail at the container scan. 21 node tests, 12 worker tests, journeys and quality checks passed before that |
| Live news or CERT verification, hosted CI, production deploy | not run |

### Remaining gates

- CIS Controls official file, still unavailable without a form or login
- Live source health and terms for the 13 markets
- Encrypted offsite backup
- Hosted CI
- Production rolling release
- Owner-approved first release
- PostgreSQL image HIGH and CRITICAL findings, including `CVE-2025-68121`

## Next task

Keep the local demo on fixtures. Do not verify live news or CERT endpoints, enable paid services, or publish production until those gates are explicitly opened.
