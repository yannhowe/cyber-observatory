# Local readiness matrix

Date: 25 December 2026 (Asia/Singapore).

The project is not done. This matrix covers each `ACCEPTANCE.md` scenario and each remaining release gate. Live news and CERT endpoints were not verified. The repository was not published. Production was not deployed.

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
| Live source health and terms for 13 markets | Open | Not run. This pass did not verify live news or CERT endpoints. Candidate sources stay pending. |
| Encrypted offsite backup | Open | No independent encrypted backup target is enabled. Local restore evidence does not close this gate. |
| Hosted CI | Open | `.github/workflows/ci.yml` was not executed on a hosted runner in this environment. |
| Production rolling release | Open | Production deploy stays disabled until owner approval. |
| Owner-approved first release | Open | Yann Howe Kwan has not approved a first public release. |
| `postgres:16-alpine` container findings | Open | `./scripts/scan.sh` inside `./scripts/verify.sh` rescanned digest `sha256:e7642ac3e515e24afb33f63eb6a21f3326e4c0ae6110129f5ef206ee48502c93`. Alpine packages reported 3 HIGH findings. `usr/local/bin/gosu` reported 1 CRITICAL finding, `CVE-2025-68121`. |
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

## Verify result

`./scripts/verify.sh` passed on 25 December 2026 after official CVSS and KEV dates were copied onto vulnerability rows. The first run failed because the vulnerabilities screenshots changed size; the vulnerabilities baselines were refreshed and the rerun passed. Node tests: 21 passed. Worker tests: 12 passed. Journeys, quality checks, secret scan, npm audit and pip-audit passed. Health stayed `{"ok":true,"publicIncidents":14,"demo":true}`.
