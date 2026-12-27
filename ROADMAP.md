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

## Status • 25 December 2026 owner metadata review

The project is not done. Local build continues with the PostgreSQL container findings left open. Public pages show the 310 collected titles. The hosted copy reads `apps/web/data/observatory-snapshot.sql` and does not use a separate hosted database.

### Commands actually run

| Command | Result |
|---|---|
| `node scripts/migrate.mjs up` | pass. Applied `011_metadata_queue` |
| `worker/.venv/bin/python scripts/collect-metadata.py` | pass. 310 metadata rows, no fetch failures |
| Non-container verification: node tests, pytest, journeys, quality | pass. 23 node tests, 12 worker tests |
| `npm run build --prefix apps/web` | pass. Owner console lists the private metadata queue |
| Production deploy, paid services, public release of collected records | not run |
| Container scan | left open. Local build is not blocked on it |

### Remaining gates

- CIS Controls official file, still unavailable without a form or login
- Partial and unavailable market sources
- Encrypted offsite backup
- Hosted CI
- Production rolling release
- Owner-approved first release
- PostgreSQL image HIGH and CRITICAL findings, including `CVE-2025-68121`

## Next task

Keep the container findings recorded and unresolved. They do not fail `./scripts/scan.sh` or `ci / verify`. Keep the 310 collected titles public and full article text unpublished. Do not enable paid services or publish production. Host the snapshot copy only when a repository publish can proceed without naming or publishing the draft Origin repo.
