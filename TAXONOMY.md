# Classification and defence

Public observatory charts show first-order incident counts. ATT&CK terms appear only when a public report supports them, labelled observed or inferred. Control categories are a reading aid over evidenced vector or surface statements.



Maintain distinct streams for incidents, actor claims and vulnerability intelligence. Cover confirmed breaches, ransomware claims, cloud incidents, supply-chain compromises, leaks and exposed databases, nation-state activity, critical vulnerabilities, DDoS and service disruptions. A disruption alone does not establish a cyberattack. Include global critical or known-exploited vulnerabilities, flag regional relevance separately and require evidence for local exploitation.

Import and pin official releases and usage terms. Preserve identifiers, canonical links, version dates, relationships and deprecations. Show crosswalk changes for review. Never invent official equivalences.

## Local pin • 25 December 2026

`worker/.venv/bin/python scripts/import-taxonomy.py` imported credential-free official files and wrote `taxonomy/pins.json`. Fixture frameworks `attack-fixture-2026.1` and `d3fend-fixture-2026.1` remain labelled fixture. Curated T1566 category mappings stay `curated-fixture`. CIS Controls had no official machine-readable file without a form or login, so that scheme stays a recorded gap. NVD CVSS vectors and scores, and CISA KEV dates, were copied onto non-demo vulnerability rows. Those rows were not linked to regional incidents. Live news and CERT endpoints were not checked.

| Scheme | Use |
|---|---|
| VERIS | Actor, action, asset and impact classification |
| MITRE ATT&CK | Initial access and all evidenced tactics and techniques across the lifecycle, including sub-techniques |
| MITRE D3FEND | Defensive techniques and documented relationships |
| NIST CSF 2.0 and CIS Controls | Outcomes and safeguards with cited mapping rationale |
| CVE, CWE, CVSS, EPSS, KEV | Identifier, weakness, severity, dated exploitation probability and known exploitation status respectively |

A lifecycle may be incomplete. Do not fill missing steps or assume tactic order. Label every inferred technique, explain why and link its evidence. Default charts to documented observations. Offer an explicit inferred overlay. Unknown remains visible. Separate actor claims from assessed attribution.

Curate versioned many-to-many mappings from techniques through defensive capabilities to neutral product categories. Store mapping provenance, reviewer, rationale, limitations and function. Support prevention, detection, response, recovery, security posture and governance. Distinguish curated relevance from proof of a missing or failed control. Show no vendor recommendations.

Seed detailed categories for exposure and application security (EASM, vulnerability management, ASPM, SCA, WAAP), cloud (CNAPP, CSPM, CWPP, CIEM, CDR), identity (IAM, PAM, ITDR, secrets management), endpoint and network (EDR, XDR, NDR, ZTNA, email security), data (DSPM, DLP, CASB), operations (SIEM, SOAR, incident response), backup and recovery, and third-party risk. Expand acronyms in the UI. Affected product names belong to vulnerability evidence, separate from defensive categories.
