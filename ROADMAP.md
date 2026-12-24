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

## Implementation plan • 25 December 2026

1. Foundation: Compose PostgreSQL, migrations and rollback, roles, public projections, local owner auth, CI, bootstrap and verify.
2. Collection: 13-market registry, offline RSS/Atom/JSON/HTML fixtures, safe parsers, leases and dedupe.
3. Intelligence: stub extraction, spend reservation, Harbourline publication, correction and cost tests.
4. Website: five journeys, URL filters, search, methodology, About, owner console, Playwright at 360px and desktop.
5. Analytics: eleven visualisations on the shared scope, list equivalents, CSV and PNG/SVG exports.
6. Operations: report snapshot, RSS, translation invalidation, restore drill, readiness gaps. Production stays disabled.

## Status • 25 December 2026

### Phase 1 — passed
- `./scripts/bootstrap.sh` started Compose PostgreSQL, applied migrations and served `/api/health`.
- `node scripts/migrate.mjs down` then `up` succeeded on an empty database.
- Public role cannot read `incidents` or `reviewer_notes`. Anonymous `/admin` returns 307. Pending slug returns 404.

### Phase 2 — passed with live-source gaps
- Offline RSS, Atom, JSON, HTML, Thai and Khmer fixtures parse. Duplicate fixture batch kept one Harbourline incident and three URLs.
- All 13 markets have two pending candidate sources. Live endpoint verification was not performed.

### Phase 3 — passed on fixtures
- Harbourline published once for SG and MY. Syndicated copy is labelled and does not add independent evidence.
- Correction test downgrades the vector to inferred and marks the translation stale, then restores the documented demo state.
- Budget reservation blocks spend when the ceiling is zero. Fabricated citations are rejected.

### Phase 4 — passed locally
- Playwright opened the five journeys plus the Harbourline evidence page at 1280px and 360px. Filters survived refresh. Admin redirected when anonymous.
- Visual screenshots were saved under `tests/visual/`. Pixel-diff regression against a previous baseline was not run.

### Phase 5 — passed with presentation limits
- Landscape, geography, calendar, country comparison, treemap, table, timeline, ATT&CK view, Sankey, scatter and graph/list views read the shared scope.
- March 2026 SG+MY confirmed scope: 2 regional incidents, SG 2, MY 1, known-vector share 50% (1/2).
- CSV, SVG and PNG exports returned 200. Chart marks are simplified SVG, not a full interactive charting library.

### Phase 6 — local evidence only
- `node scripts/report.mjs` wrote a March snapshot with 13 members.
- `./scripts/restore-drill.sh` restored 14 incident rows with 0 orphan market links.
- Anomaly alerts remain disabled. Official taxonomy import, live source health, hosted CI, encrypted offsite backup and production release remain open.

## Commands actually run

| Command | Result |
|---|---|
| `docker compose up -d db` | pass |
| `node scripts/migrate.mjs up` / `down` / `up` | pass |
| `./scripts/bootstrap.sh` | pass |
| `./scripts/verify.sh` | pass |
| `node tests/journeys.mjs` | pass |
| `node scripts/report.mjs` | pass |
| `./scripts/restore-drill.sh` | pass |
| Hosted CI, live fetch, production deploy | not run |

## Next task

Owner review of live source terms, official taxonomy files, prices and the first production release. Do not enable paid services from this ledger.
