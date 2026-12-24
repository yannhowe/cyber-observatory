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

Passed on synthetic fixtures: Harbourline SG/MY identity and three URLs; SG two / MY one with known share 50%; anonymous denial of pending records; CSV membership; migration rollback; fixture parser safety; budget block; restore row counts.

Not passed or not run: live source health for 13 markets; official taxonomy import; pixel-diff visual regression; axe accessibility audit; hosted CI; container image scan; secret scan tooling; encrypted offsite backup; production rolling release; owner-approved first release.

