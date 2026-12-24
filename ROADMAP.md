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

## Status • 25 December 2026 acceptance closure

Local fixture work continued after the first demo. Charts now carry member IDs and open the matching incident table. The owner console can approve sources and discoveries, review evidence, correct, merge, edit reports and write the audit log. Translation cache withdraws stale rows. Fixture reports cover daily, weekly, monthly, quarterly, country and campaign types.

### Commands actually run

| Command | Result |
|---|---|
| `./scripts/bootstrap.sh` | pass, earlier in the session |
| `node scripts/migrate.mjs up` | pass, applied 005–007 |
| `node scripts/seed-acceptance.mjs` | pass |
| `node scripts/reports.mjs` | pass, 18 reports |
| `./scripts/verify.sh` | pass, twice |
| `node tests/journeys.mjs` | pass |
| `node tests/quality.mjs` | pass, including pixel-diff and axe |
| `./scripts/scan.sh` | pass for secrets, npm audit and pip-audit; Trivy ran and reported image findings |
| `./scripts/restore-drill.sh` | pass, 16 incident rows, 0 orphans |
| Owner login and discovery approval | pass, admin 200 and action 303 |
| Hosted CI, live fetch, production deploy, rolling release | not run |

### Open gates

- Live source health and terms for the 13 markets
- Official taxonomy file import
- Encrypted offsite backup that would cost money
- Hosted CI on a published repo
- Production rolling release
- Owner-approved first release
- Container image findings on `postgres:16-alpine` remain unresolved

## Next task

Owner review of live sources, official taxonomy files, image findings, backup cost and the first production release. Do not enable paid services from this ledger.
