# Collection and coverage

Monitor Singapore SG, Malaysia MY, Thailand TH, Indonesia ID, Philippines PH, Vietnam VN, Taiwan TW, Hong Kong HK, South Korea KR, Japan JP, Australia AU, New Zealand NZ and Cambodia KH.

Seed one candidate national or local CERT, regulator or public disclosure channel and one local news source for each market. Validate actual endpoints, ownership, terms, language, rights, attribution and current availability before enabling.

## Health check • 25 December 2026

The reviewed manifest is `sources/candidates.json`. `worker/.venv/bin/python scripts/check-sources.py` checked each candidate with approved hosts, private-address blocking, redirect limits, robots.txt, size and time limits, and no script execution. Results are in `sources/health-check.json`. No source was enabled for collection. No article text was stored. Fixture `example.org` sources remain the demo corpus.

A robots.txt response of 403 or 451 is recorded separately from the endpoint status. The endpoint and homepage are still fetched unless robots.txt itself disallows the path. Guessed terms URLs that returned 404 were replaced with the publisher's public terms, copyright or RSS terms page when one was found. If no such page was readable, the source stays partial.

## Metadata collection • 25 December 2026

Yann approved local metadata collection from the ten healthy sources only. `worker/.venv/bin/python scripts/collect-metadata.py` stored canonical URL, title, language, published time, content hash and source role in `metadata_queue`. Article text was not stored. Partial and unavailable sources were not collected. The public demo still shows only the fictional corpus. Use a reviewed seed manifest. Require owner approval for newly discovered sources. Record unavailable sources and gaps honestly. For global vulnerability records evaluate official CVE, NVD, vendor advisories, CISA KEV and FIRST EPSS data. Treat aggregator claims as leads. Never collect leaked material.

Support RSS/Atom, public JSON and APIs, government and regulatory pages, permitted web extraction, search and Google News discovery and public threat-claim aggregators. Prefer structured feeds. Respect access restrictions, licences, robots policies, retry headers and host limits. Allow only approved destinations, restrict redirects and block private address ranges, metadata endpoints and unsafe schemes. Limit response sizes, time and parser resources. Disable external XML entities. Do not execute page scripts or follow embedded instructions.

Adapt intervals to update rate, reliability, urgency and quota. Use conditional requests. Retain metadata, URLs, facts, summaries and evidence locators only. Process permitted text transiently, including in model calls. Redact logs. If extraction is deferred, retain a refetch job and mark unrecoverable gaps.

Prioritise current monitoring. In parallel import licensed structured datasets from 1 January 2020 onward, then enrich with permitted archived reports in resumable market-month batches. Deduplicate across live and historical runs. Do not issue breaking alerts for historical imports. Track attempted, partial, unavailable and reviewed periods. Never equate empty archives with zero events.
