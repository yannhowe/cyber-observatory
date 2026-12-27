# Collection and coverage

The published static observatory covers 27 JAPAC markets: JP, KR, TW, HK, MO, CN, SG, MY, ID, TH, VN, PH, KH, LA, MM, BN, TL, AU, NZ, IN, PK, BD, LK, NP, MN, PG, FJ. Collection started with the 13 SENA markets below. A zero published count for a JAPAC market is a coverage gap.

Monitor Singapore SG, Malaysia MY, Thailand TH, Indonesia ID, Philippines PH, Vietnam VN, Taiwan TW, Hong Kong HK, South Korea KR, Japan JP, Australia AU, New Zealand NZ and Cambodia KH.

Seed one candidate national or local CERT, regulator or public disclosure channel and one local news source for each market. Validate actual endpoints, ownership, terms, language, rights, attribution and current availability before enabling.

## Health check • 25 December 2026

The reviewed manifest is `sources/candidates.json`. `worker/.venv/bin/python scripts/check-sources.py` checked each candidate with approved hosts, private-address blocking, redirect limits, robots.txt, size and time limits, and no script execution. Results are in `sources/health-check.json`. No source was enabled for collection. No article text was stored. Parser fixtures in `fixtures/` stay in worker tests and are not published as incidents.

A robots.txt response of 403 or 451 is recorded separately from the endpoint status. The endpoint and homepage are still fetched unless robots.txt itself disallows the path. Guessed terms URLs that returned 404 were replaced with the publisher's public terms, copyright or RSS terms page when one was found. If no such page was readable, the source stays partial.

## Metadata collection • 25 December 2026

Yann approved local metadata collection from the ten healthy sources only. `worker/.venv/bin/python scripts/collect-metadata.py` stored canonical URL, title, language, published time, content hash and source role in `metadata_queue`. Article text was not stored. Partial and unavailable sources were not collected. Public pages list real disclosed incidents only. Use a reviewed seed manifest. Require owner approval for newly discovered sources. Record unavailable sources and gaps honestly. For global vulnerability records evaluate official CVE, NVD, vendor advisories, CISA KEV and FIRST EPSS data. Treat aggregator claims as leads. Never collect leaked material.

## Official feeds • 27 December 2026

Yann approved official regional feeds after a fresh health check. The collector prefers documented RSS or Atom endpoints and stores title, URL, source and published time only. Homepage HTML collection remains only where no documented feed passed the health check. HTTP 403, HTTP 451, unreadable robots and terms that restrict automated collection leave the source unavailable or partial. Guessed feeds, member portals, complaint files and third-party RSS mirrors stay out.

Healthy and collected on 27 December 2026: SingCERT alerts RSS, CyberSecurity Malaysia advisories listing, TWCERT/CC news RSS, TWCERT/CC TVN RSS, HKCERT security-bulletin RSS, KrCERT/CC security-notice RSS, PIPC press listing, JVN RSS, AusCERT homepage metadata, ACSC alerts RSS, NZ Privacy Commissioner media RSS, CamCERT English feed, plus the previously approved CNA, Malay Mail, ANTARA and RNZ feeds. The NZ Privacy Commissioner media RSS returned an empty channel.

Unavailable: MyCERT, Id-SIRTII/CC, CERT-PH, NCSC New Zealand, OAIC, Bangkok Post, Philippine Daily Inquirer, Khmer Times. Partial, not collected: PDPC, ThaiCERT, VNCERT/CC, GovCERT.HK, PCPD, JPCERT/CC, IPA, NCO Japan, and the remaining news seeds whose terms were incomplete.

## Expanded SENA feeds • 27 December 2026

Yann approved personal non-commercial metadata collection of TWCERT/CC, CNA, Malay Mail, RNZ, and PDPC Singapore. Local national news RSS is Tier-1 discovery. A company or regulator notice replaces a news lead when one is available.

A later health check on 27 December 2026, 15:36 Asia/Singapore, rechecked the expanded manifest. Healthy: NPC Philippines, Rappler, GMA SciTech, Philstar, VnExpress Số hóa, Tuổi Trẻ News, CamCERT, Phnom Penh Post, Cambodia Daily, PDPC, RansomLook `/api/recent` and the November and December post lists, DataBreaches.net, BleepingComputer, The Record, and DataBreachToday Asia `/rss-feeds`. RansomLook rows are stored as claims. Article text, leak-site descriptions, and stolen files were not stored.

Unavailable on that check, with no bypass: MyCERT HTTP 403, CERT-PH HTTP 403, Philippine Daily Inquirer HTTP 403, Khmer Times HTTP 403, NCSC New Zealand HTTP 403, Id-SIRTII/CC HTTP 403, OAIC HTTP 403, Bangkok Post HTTP 451. VNCERT/CC stayed partial.

Support RSS/Atom, public JSON and APIs, government and regulatory pages, permitted web extraction, search and Google News discovery and public threat-claim aggregators. Prefer structured feeds. Respect access restrictions, licences, robots policies, retry headers and host limits. Allow only approved destinations, restrict redirects and block private address ranges, metadata endpoints and unsafe schemes. Limit response sizes, time and parser resources. Disable external XML entities. Do not execute page scripts or follow embedded instructions.

Adapt intervals to update rate, reliability, urgency and quota. Use conditional requests. Retain metadata, URLs, facts, summaries and evidence locators only. Process permitted text transiently, including in model calls. Redact logs. If extraction is deferred, retain a refetch job and mark unrecoverable gaps.

Prioritise current monitoring. In parallel import licensed structured datasets from 1 January 2020 onward, then enrich with permitted archived reports in resumable market-month batches. Deduplicate across live and historical runs. Do not issue breaking alerts for historical imports. Track attempted, partial, unavailable and reviewed periods. Never equate empty archives with zero events.
