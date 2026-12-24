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

## Status • 25 December 2026 official taxonomy pin

The project is not done. This pass imported credential-free official taxonomy releases, kept the fixture taxonomy labelled fixture, and wrote `READINESS.md`.

### Commands actually run

| Command | Result |
|---|---|
| `worker/.venv/bin/python scripts/import-taxonomy.py` | pass. Pins written to `taxonomy/pins.json` |
| `npm run build --prefix apps/web` | pass |
| `./scripts/verify.sh` | pass. 19 node tests, 12 worker tests, journeys, quality, dependency scans |
| Live news or CERT verification, hosted CI, production deploy | not run |

### Imported releases

- MITRE ATT&CK Enterprise 20.2
- MITRE D3FEND 1.6.0
- VERIS v1.4.0
- NIST CSF 2.0
- CWE 5.1
- CISA KEV catalog 2026.12.23
- NVD CVE yearly feeds 2002–2026
- FIRST EPSS score date 2026-12-24

### Remaining gates

- CIS Controls official file, still unavailable without a form or login
- CVSS vectors not copied onto public vulnerability rows
- Live source health and terms for the 13 markets
- Encrypted offsite backup
- Hosted CI
- Production rolling release
- Owner-approved first release
- `postgres:16-alpine` Trivy findings remain unresolved

## Next task

Keep the local demo on fixtures. Do not verify live news or CERT endpoints, enable paid services, or publish production until those gates are explicitly opened.
