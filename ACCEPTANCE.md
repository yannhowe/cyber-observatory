# Release tests

Build repeatable fixtures and automate these checks. Compare actual IDs as well as counts.

| Scenario | Expected result |
|---|---|
| Two reports, one incident in SG and MY, one syndicated copy | One regional incident, one per market, three source URLs, syndicated copy gives no extra independent confirmation |
| Add a separate SG incident with unknown access | Two regional incidents, SG two, MY one. With one documented vector the known share is 50% |
| Correct the documented vector to inferred only | Documented share becomes 0%, inferred overlay shows one, correction visible, stale translations withdrawn |
| A claim becomes confirmed | Same ID, no double counting, original disclosure date preserved, tier history retained |
| Global KEV entry without local evidence | One vulnerability, zero extra regional incidents |
| One technique links to three defensive categories | One distinct incident, three labelled relationships, no prevention claim |
| Same archive batch repeated, worker interrupted | Resume safely, identical counts, no false live alerts |
| Malicious feed text, malformed XML, unsafe redirect, fabricated model citation | No instruction execution, private fetch, unsupported publication or leaked secrets |
| Anonymous request for pending records through every read path | No private data or private record counts exposed |
| Chart, CSV, drill-down and shared URL | Matching membership and scope after refresh on desktop and mobile |
| Provider outage and budget exhaustion | Safe fallback or deferred processing with no unauthorised spend |
| Restore and rolling release failure | Isolated restore checks pass and previous web version remains usable |

Require unit, integration, end-to-end browser and visual regression tests on mobile and desktop. Include accessibility, SEO, canonical links, localisation, container and dependency scans, secret scanning, migration and rollback tests, infrastructure validation, source licensing checks and structured redacted logs. Do not claim tests passed if skipped.

First public release requires the five journeys, all 13 markets with verified source health and visible gaps, core charts and evidence drill-down, protected admin, methodology, cost validation, backups and operational checks. Progressive historical coverage and advanced charts can follow. Complete every planned visualisation before marking the full project done.

## Local evidence • 25 December 2026

`./scripts/verify.sh` passed after official CVSS and KEV dates were copied onto vulnerability rows. Compared IDs as well as counts where the scenario names records. The dated readiness matrix is `READINESS.md`.

Homepage coverage is a summary of fixture months, unavailable archives and gaps, with a link to the methodology matrix. March 2026 starts on Sunday under Monday-first weekday headers.

| Scenario | Local result |
|---|---|
| Two reports, one SG/MY incident, one syndicated copy | Pass. One Harbourline ID, markets MY and SG, three source URLs, one syndicated role |
| Separate SG incident with unknown access | Pass. Confirmed SG+MY scope is 2 regional, SG 2, MY 1, known share 50% |
| Correct documented vector to inferred only | Pass. Documented share 0, inferred overlay shows T1566 inferred, correction text visible, stale translation withdrawn |
| Claim becomes confirmed | Pass. `delta-claim-2026` keeps the same ID and disclosure date |
| Global KEV without local evidence | Pass. `CVE-2026-0001` present, zero regional incident links. Official KEV rows also have zero regional incident links |
| One technique, three defensive categories | Pass. Three T1566 mappings, distinct incident count checked, no prevention claim |
| Archive batch repeated and worker interrupted | Pass. Window resumes to the same count and issues no live alert |
| Malicious feed, malformed XML, unsafe redirect, fabricated citation | Pass through worker and parser tests. No private fetch or unsupported publication |
| Anonymous pending reads | Pass across public pages, RSS, CSV and methodology |
| Chart, CSV, drill-down and shared URL | Pass. Chart member IDs, drill-down slugs and CSV membership match the scoped query |
| Provider outage and budget exhaustion | Pass. Pending review record stays unpublished; zero budget blocks reservation |
| Restore | Pass. Isolated restore counts match and orphan market links are zero |
| Rolling release failure | Not run. Production release remains owner-gated |

Also passed locally: pixel-diff against `tests/visual/baselines/`, axe serious/critical check on landscape, canonical link, Japanese fallback, secret scan, npm audit, pip-audit.

Container scan ran with Trivy against the pinned image `postgres:16-alpine@sha256:e7642ac3e515e24afb33f63eb6a21f3326e4c0ae6110129f5ef206ee48502c93`. `./scripts/scan.sh` exited 1. 33 HIGH or CRITICAL findings remain, including CRITICAL `CVE-2025-68121` in gosu. Other current official PostgreSQL images that were scanned also reported HIGH or CRITICAL findings. The failed scan was not hidden.

Official taxonomy import pinned ATT&CK 20.2, D3FEND 1.6.0, VERIS v1.4.0, NIST CSF 2.0, CWE 5.1, CISA KEV 2026.12.23, NVD yearly CVE feeds and EPSS score date 2026-12-24. Fixture taxonomy remains labelled fixture.

Live source health checks ran on 25 December 2026 for the 13 markets. Results are in `sources/health-check.json`. No checked source was enabled for collection, and no real incident records were published.

Still open: CIS Controls official file; encrypted offsite backup; hosted CI; production rolling release; owner-approved first release; PostgreSQL container findings. Some market sources remain unavailable or partial.

