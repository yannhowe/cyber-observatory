# Local readiness matrix

Date: 25 December 2026 (Asia/Singapore).

The project is not done. This matrix covers each `ACCEPTANCE.md` scenario and each remaining release gate. Local build continues while the PostgreSQL container findings remain open. The repository was not published. Production was not deployed. Public pages show the 310 collected source titles, URLs, sources, languages and published times. Full article text is not published. The hosted copy uses the one-time snapshot at `apps/web/data/observatory-snapshot.sql` and does not need a separate hosted database.

Evidence commands below were run on the local fixture demo at `http://127.0.0.1:3000`.

## ACCEPTANCE.md scenarios

| Scenario | Status | Command or reason |
|---|---|---|
| Two reports, one incident in SG and MY, one syndicated copy | Pass locally | `node --test --test-concurrency=1 tests/acceptance.test.mjs` as part of `./scripts/verify.sh`. Harbourline stays one regional incident, markets MY and SG, three source URLs, one syndicated role. |
| Add a separate SG incident with unknown access | Pass locally | `./scripts/verify.sh`. Confirmed SG+MY scope is 2 regional, SG 2, MY 1, known share 50%. |
| Correct the documented vector to inferred only | Pass locally | `./scripts/verify.sh`. Documented share becomes 0%, inferred overlay shows T1566 inferred, correction text stays visible, stale translation is withdrawn. |
| A claim becomes confirmed | Pass locally | `./scripts/verify.sh`. `delta-claim-2026` keeps the same ID and disclosure date. |
| Global KEV entry without local evidence | Pass locally | `./scripts/verify.sh`. Fixture `CVE-2026-0001` remains present with zero regional incident links. Official KEV rows are global advisories and have zero regional incident links. |
| One technique links to three defensive categories | Pass locally | `./scripts/verify.sh`. Three curated T1566 mappings, distinct incident count checked, no prevention claim. Official ATT&CK import did not add category equivalences. |
| Same archive batch repeated, worker interrupted | Pass locally | `PYTHONPATH=worker worker/.venv/bin/python -m pytest worker/tests -q` inside `./scripts/verify.sh`. |
| Malicious feed text, malformed XML, unsafe redirect, fabricated model citation | Pass locally | Worker and parser tests inside `./scripts/verify.sh`. |
| Anonymous request for pending records through every read path | Pass locally | `./scripts/verify.sh`. Public pages, RSS, CSV and methodology hide pending records. Anonymous `/admin` returns 307. |
| Chart, CSV, drill-down and shared URL | Pass locally | `./scripts/verify.sh`. Chart member IDs, drill-down slugs and CSV membership match the scoped query. Pixel-diff uses `tests/visual/baselines/`. |
| Provider outage and budget exhaustion | Pass locally | `./scripts/verify.sh`. Pending review stays unpublished and a zero budget blocks reservation. |
| Restore and rolling release failure | Restore passed locally. Rolling release remains open. | Restore: `./scripts/restore-drill.sh` evidence is covered by the local acceptance suite in `./scripts/verify.sh`. Rolling release was not run because production release stays owner-gated. |

## Remaining release gates

| Gate | Status | Command or reason |
|---|---|---|
| Official taxonomy import | Partially closed | `worker/.venv/bin/python scripts/import-taxonomy.py`. Pins are in `taxonomy/pins.json`. See the release table below. |
| CIS Controls official file | Open | No official machine-readable CIS Controls file was available without a form, login or credentials. Fixture taxonomy was not relabelled as CIS. |
| CVSS on public vulnerability rows | Closed locally | `worker/.venv/bin/python scripts/import-taxonomy.py` copied NVD CVSS vectors and scores onto 1867 non-demo KEV rows. The public page lists 1868 rows, including 1 demo fixture row, 25 at a time. |
| Live source health and terms for 13 markets | Rechecked on 27 December 2026. Metadata collected from the healthy approved official feeds and previously approved news sources. | `worker/.venv/bin/python scripts/check-sources.py` and `scripts/collect-metadata.py`. Results are in `sources/health-check.json` and `sources/metadata-collection.json`. Unavailable and partial sources remain coverage gaps. |
| Encrypted offsite backup | Open | No independent encrypted backup target is enabled. Local restore evidence does not close this gate. |
| Hosted CI | Open | `.github/workflows/ci.yml` was not executed on a hosted runner in this environment. |
| Production rolling release | Open | Production deploy stays disabled until owner approval. |
| Owner-approved first release | Open | Yann Howe Kwan has not approved a first public release. |
| PostgreSQL container findings | Open. Local build continues. | `./scripts/scan.sh` failed on the pinned image `postgres:16-alpine@sha256:e7642ac3e515e24afb33f63eb6a21f3326e4c0ae6110129f5ef206ee48502c93`. 33 HIGH or CRITICAL findings remain. The scan exit was not hidden. Local product work is not blocked on a patched image. |
| Full project completion | Open | Progressive coverage, live verification, remaining taxonomy gaps and owner release gates are unfinished. |

## Official releases pinned on 25 December 2026

| Scheme | Release | Terms or scores | Source |
|---|---|---|---|
| MITRE ATT&CK Enterprise | 20.2, modified 2026-12-23 | 867 techniques, 161 deprecated or revoked | `enterprise-attack-20.2.json` from the official ATT&CK STIX index |
| MITRE D3FEND | 1.6.0, released 2026-08-31 | 466 identifiers with `d3fend-id` | `https://d3fend.mitre.org/ontologies/d3fend.json` |
| VERIS | v1.4.0 | 2150 enumeration values | `https://raw.githubusercontent.com/vz-risk/veris/v1.4.0/verisc-enum.json` |
| NIST CSF | 2.0 | 225 function, category and subcategory identifiers | NIST CSF download workbook |
| CWE | 5.1, dated 2026-12-16 | 985 weaknesses, 28 deprecated | `https://cwe.mitre.org/data/xml/cwec_latest.xml.zip` |
| CISA KEV | catalog 2026.12.23 | 1867 CVE identifiers | CISA public KEV JSON |
| NVD CVE | yearly feeds 2002–2026 | 453550 identifiers, 19578 rejected | NVD JSON 2.0 yearly feeds, SHA-256 checked against each `.meta` file |
| FIRST EPSS | score date 2026-12-24 | 1867 scores on official KEV rows. The fictional demo CVE kept its fixture score. | EPSS current file, redirected to the dated public file |

Fixture frameworks `attack-fixture-2026.1` and `d3fend-fixture-2026.1` remain labelled fixture.

## Public vulnerability counts

| Count | Value |
|---|---|
| Public vulnerability rows | 1868 |
| Global advisory rows | 1867 |
| Demo fixture rows | 1 (`CVE-2026-0001`) |
| Official rows with CVSS vector and score | 1867 |
| Official rows with a KEV date | 1867 |
| Official rows with an EPSS score | 1867 |
| Regional incident links | 0 |
| Rows rendered on one page | 25 |

## Container scan • 25 December 2026

Current official images were pulled and scanned with Trivy 0.58.1. None was free of HIGH or CRITICAL findings.

| Image | Digest | Scan totals |
|---|---|---|
| `postgres:16-alpine` | `sha256:e7642ac3e515e24afb33f63eb6a21f3326e4c0ae6110129f5ef206ee48502c93` | Alpine: 3 HIGH. gosu: 29 HIGH, 1 CRITICAL |
| `postgres:17-alpine` | current pull on 25 December 2026 | Same Alpine and gosu totals as 16-alpine |
| `postgres:18-alpine` | current pull on 25 December 2026 | Same Alpine and gosu totals as 16-alpine |
| `postgres:16` | `sha256:8c56a5f8982cf54400049fdfa1887ac6c3894f9a3c2e1c96646a69a7b9751084` | Debian packages: 85 HIGH, 1 CRITICAL. gosu: 29 HIGH, 1 CRITICAL |
| `postgres:16-bookworm` | `sha256:13549a9e842d6c688c77087e518976f54fa998fb961eeb642e9f86ff0af27caa` | 102 HIGH, 3 CRITICAL, plus gosu findings |

Compose now pins `postgres:16-alpine@sha256:e7642ac3e515e24afb33f63eb6a21f3326e4c0ae6110129f5ef206ee48502c93`. The database container was recreated on that digest. Incident count stayed 16.

Remaining findings on the pinned image:

| Severity | CVE | Package |
|---|---|---|
| HIGH | CVE-2026-124747 | busybox, busybox-binsh, ssl_client |
| CRITICAL | CVE-2025-68121 | gosu stdlib |
| HIGH | CVE-2025-61726 | gosu stdlib |
| HIGH | CVE-2025-61729 | gosu stdlib |
| HIGH | CVE-2026-111943 | gosu stdlib |
| HIGH | CVE-2026-25679 | gosu stdlib |
| HIGH | CVE-2026-27145 | gosu stdlib |
| HIGH | CVE-2026-32280 | gosu stdlib |
| HIGH | CVE-2026-32281 | gosu stdlib |
| HIGH | CVE-2026-32283 | gosu stdlib |
| HIGH | CVE-2026-33811 | gosu stdlib |
| HIGH | CVE-2026-33814 | gosu stdlib |
| HIGH | CVE-2026-33818 | gosu stdlib |
| HIGH | CVE-2026-39820 | gosu stdlib |
| HIGH | CVE-2026-39821 | gosu stdlib |
| HIGH | CVE-2026-39822 | gosu stdlib |
| HIGH | CVE-2026-39836 | gosu stdlib |
| HIGH | CVE-2026-42499 | gosu stdlib |
| HIGH | CVE-2026-42504 | gosu stdlib |
| HIGH | CVE-2026-56853 | gosu stdlib |
| HIGH | CVE-2026-56858 | gosu stdlib |
| HIGH | CVE-2026-56859 | gosu stdlib |
| HIGH | CVE-2026-56860 | gosu stdlib |
| HIGH | CVE-2026-56862 | gosu stdlib |
| HIGH | CVE-2026-78667 | gosu stdlib |
| HIGH | CVE-2026-78669 | gosu stdlib |
| HIGH | CVE-2026-97031 | gosu stdlib |
| HIGH | CVE-2026-97044 | gosu stdlib |
| HIGH | CVE-2026-97048 | gosu stdlib |
| HIGH | CVE-2026-97049 | gosu stdlib |
| HIGH | CVE-2026-97053 | gosu stdlib |

## Source health • 25 December 2026

Rechecked at 10:20 Asia/Singapore. No source was approved for collection. No article text was stored. A robots.txt 403 or 451 is recorded separately from the endpoint status. No robots disallow was bypassed.

Revised counts: 10 healthy, 10 partial, 6 unavailable.

| Market | CERT or regulator | News |
|---|---|---|
| SG | SingCERT healthy, endpoint HTTP 200, robots allowed | CNA healthy, endpoint HTTP 200, RSS terms readable |
| MY | MyCERT unavailable, endpoint HTTP 403, homepage HTTP 403, robots HTTP 403 | Malay Mail healthy, endpoint HTTP 200, terms page readable |
| TH | ThaiCERT partial, endpoint HTTP 200, terms page had no licence sentence | Bangkok Post unavailable, endpoint HTTP 451, homepage HTTP 451, robots HTTP 451 |
| ID | Id-SIRTII/CC unavailable, endpoint HTTP 403, homepage HTTP 403, robots HTTP 403 | ANTARA healthy, endpoint HTTP 200, terms page readable |
| PH | CERT-PH unavailable, endpoint HTTP 403, homepage HTTP 403, robots HTTP 403 | Inquirer partial, endpoint HTTP 200, terms page HTTP 403 |
| VN | VNCERT/CC partial, endpoint HTTP 200, terms page had no licence sentence | VnExpress partial, endpoint HTTP 200, terms page had no licence sentence |
| TW | TWCERT/CC healthy, endpoint HTTP 200, robots missing | Focus Taiwan partial, feed HTTP 200, homepage HTTP 200, no public terms page with a licence sentence |
| HK | HKCERT healthy, endpoint HTTP 200, copyright page readable | RTHK partial, endpoint HTTP 200, terms page had no licence sentence |
| KR | KrCERT/CC healthy, endpoint HTTP 200, robots allowed | Yonhap partial, endpoint HTTP 200, terms page had no licence sentence |
| JP | JPCERT/CC partial, endpoint HTTP 200, terms page had no licence sentence | NHK partial, endpoint HTTP 200, terms page had no licence sentence |
| AU | AusCERT healthy, endpoint HTTP 200, robots allowed | ABC News partial, endpoint HTTP 200, terms page HTTP 403 |
| NZ | NCSC unavailable, endpoint HTTP 403, homepage HTTP 403, robots HTTP 403 | RNZ healthy, endpoint HTTP 200, robots allowed |
| KH | CamCERT healthy, endpoint HTTP 200, robots allowed | Khmer Times unavailable, endpoint HTTP 403, homepage HTTP 403, robots HTTP 403 |

## Metadata collection • 25 December 2026

Collected metadata only from the ten approved healthy sources. Stored in `metadata_queue`. Public role cannot read that table. No fetch failed.

| Source | Metadata rows |
|---|---|
| SingCERT | 19 |
| CNA | 20 |
| Malay Mail | 40 |
| ANTARA | 20 |
| TWCERT/CC | 40 |
| HKCERT | 40 |
| KrCERT/CC | 25 |
| AusCERT | 26 |
| RNZ | 40 |
| CamCERT | 40 |

## Verify result

Non-container verification passed after the owner console gained a private metadata review list. `./scripts/scan.sh` still exited 1 with 33 HIGH or CRITICAL findings on the pinned PostgreSQL image. Local build continues with those findings open.

`./scripts/verify.sh` failed on 25 December 2026 because `./scripts/scan.sh` exited 1. Node tests: 21 passed. Worker tests: 12 passed. Journeys and quality checks passed. Secret scan, npm audit and pip-audit passed. The container scan reported 33 remaining HIGH or CRITICAL findings on the pinned digest. Health stayed `{"ok":true,"publicIncidents":14,"demo":true}`.
