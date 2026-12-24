import pg from "pg";

const url = process.env.DATABASE_URL || "postgresql://sena_migrator:local-migrator@127.0.0.1:5432/sena";
const client = new pg.Client({ connectionString: url });
await client.connect();

const markets = [
  ["SG", "Singapore", ["en", "ms", "zh", "ta"], "Asia/Singapore"],
  ["MY", "Malaysia", ["ms", "en"], "Asia/Kuala_Lumpur"],
  ["TH", "Thailand", ["th"], "Asia/Bangkok"],
  ["ID", "Indonesia", ["id"], "Asia/Jakarta"],
  ["PH", "Philippines", ["fil", "en"], "Asia/Manila"],
  ["VN", "Vietnam", ["vi"], "Asia/Ho_Chi_Minh"],
  ["TW", "Taiwan", ["zh-Hant"], "Asia/Taipei"],
  ["HK", "Hong Kong", ["zh-Hant", "en"], "Asia/Hong_Kong"],
  ["KR", "South Korea", ["ko"], "Asia/Seoul"],
  ["JP", "Japan", ["ja"], "Asia/Tokyo"],
  ["AU", "Australia", ["en"], "Australia/Sydney"],
  ["NZ", "New Zealand", ["en"], "Pacific/Auckland"],
  ["KH", "Cambodia", ["km"], "Asia/Phnom_Penh"],
];

for (const [code, name, languages, timezone] of markets) {
  await client.query(
    `INSERT INTO markets (code, name, languages, timezone) VALUES ($1,$2,$3,$4)
     ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name`,
    [code, name, languages, timezone],
  );
}

const sources = [
  ["SG", "Fixture SingCERT", "cert.example.org", "https://cert.example.org/sg/rss.xml", "rss", "en"],
  ["SG", "Fixture Straits Ledger", "news.example.org", "https://news.example.org/sg/atom.xml", "atom", "en"],
  ["MY", "Fixture MyCERT", "cert.example.org", "https://cert.example.org/my/feed.json", "json", "ms"],
  ["MY", "Fixture Malay Mail Desk", "news.example.org", "https://news.example.org/my/rss.xml", "rss", "ms"],
  ["TH", "Fixture ThaiCERT", "cert.example.org", "https://cert.example.org/th/rss.xml", "rss", "th"],
  ["TH", "Fixture Bangkok Brief", "news.example.org", "https://news.example.org/th/atom.xml", "atom", "th"],
  ["ID", "Fixture Id-SIRTII", "cert.example.org", "https://cert.example.org/id/feed.json", "json", "id"],
  ["ID", "Fixture Jakarta Note", "news.example.org", "https://news.example.org/id/rss.xml", "rss", "id"],
  ["PH", "Fixture PH CERT", "cert.example.org", "https://cert.example.org/ph/rss.xml", "rss", "fil"],
  ["PH", "Fixture Manila Ledger", "news.example.org", "https://news.example.org/ph/atom.xml", "atom", "en"],
  ["VN", "Fixture VNCERT", "cert.example.org", "https://cert.example.org/vn/rss.xml", "rss", "vi"],
  ["VN", "Fixture Saigon Note", "news.example.org", "https://news.example.org/vn/atom.xml", "atom", "vi"],
  ["TW", "Fixture TWCERT", "cert.example.org", "https://cert.example.org/tw/feed.json", "json", "zh-Hant"],
  ["TW", "Fixture Taipei Ledger", "news.example.org", "https://news.example.org/tw/rss.xml", "rss", "zh-Hant"],
  ["HK", "Fixture HKCERT", "cert.example.org", "https://cert.example.org/hk/rss.xml", "rss", "zh-Hant"],
  ["HK", "Fixture Harbour Note", "news.example.org", "https://news.example.org/hk/atom.xml", "atom", "en"],
  ["KR", "Fixture KrCERT", "cert.example.org", "https://cert.example.org/kr/rss.xml", "rss", "ko"],
  ["KR", "Fixture Seoul Ledger", "news.example.org", "https://news.example.org/kr/atom.xml", "atom", "ko"],
  ["JP", "Fixture JPCERT", "cert.example.org", "https://cert.example.org/jp/feed.json", "json", "ja"],
  ["JP", "Fixture Tokyo Note", "news.example.org", "https://news.example.org/jp/rss.xml", "rss", "ja"],
  ["AU", "Fixture AusCERT", "cert.example.org", "https://cert.example.org/au/rss.xml", "rss", "en"],
  ["AU", "Fixture Sydney Ledger", "news.example.org", "https://news.example.org/au/atom.xml", "atom", "en"],
  ["NZ", "Fixture CERT NZ", "cert.example.org", "https://cert.example.org/nz/rss.xml", "rss", "en"],
  ["NZ", "Fixture Wellington Note", "news.example.org", "https://news.example.org/nz/atom.xml", "atom", "en"],
  ["KH", "Fixture CamCERT", "cert.example.org", "https://cert.example.org/kh/rss.xml", "rss", "km"],
  ["KH", "Fixture Phnom Penh Ledger", "news.example.org", "https://news.example.org/kh/atom.xml", "atom", "km"],
];

for (const [market, publisher, domain, feed, method, language] of sources) {
  const inserted = await client.query(
    `INSERT INTO sources (publisher, canonical_domain, feed_url, method, language, rights, approval, health, notes, is_demo)
     VALUES ($1,$2,$3,$4,$5,'fixture-only','pending','unverified','Live endpoint not verified in this environment', true)
     ON CONFLICT (canonical_domain, feed_url) DO UPDATE SET publisher = EXCLUDED.publisher
     RETURNING id`,
    [publisher, domain, feed, method, language],
  );
  await client.query(
    `INSERT INTO source_markets (source_id, market) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
    [inserted.rows[0].id, market],
  );
}

await client.query(`
  INSERT INTO frameworks (id, scheme, release, usage_terms, pinned_at) VALUES
  ('attack-fixture-2026.1', 'MITRE ATT&CK', 'fixture-2026.1', 'Local fixture subset. Official ATT&CK release is pinned separately.', '2026-12-25'),
  ('d3fend-fixture-2026.1', 'MITRE D3FEND', 'fixture-2026.1', 'Local fixture subset. Official D3FEND release is pinned separately.', '2026-12-25')
  ON CONFLICT (id) DO UPDATE SET usage_terms = EXCLUDED.usage_terms
`);

const terms = [
  ["attack-fixture-2026.1", "T1566", "Phishing", "Initial Access", "https://example.org/attack/T1566"],
  ["attack-fixture-2026.1", "T1190", "Exploit Public-Facing Application", "Initial Access", "https://example.org/attack/T1190"],
  ["attack-fixture-2026.1", "T1078", "Valid Accounts", "Initial Access", "https://example.org/attack/T1078"],
  ["d3fend-fixture-2026.1", "D3-MFA", "Multi-factor Authentication", "Credential Hardening", "https://example.org/d3fend/D3-MFA"],
];
for (const term of terms) {
  await client.query(
    `INSERT INTO terms (framework_id, external_id, name, tactic, canonical_url)
     VALUES ($1,$2,$3,$4,$5) ON CONFLICT (framework_id, external_id) DO NOTHING`,
    term,
  );
}

const t1566 = await client.query(
  `SELECT id FROM terms WHERE framework_id = 'attack-fixture-2026.1' AND external_id = 'T1566'`,
);
const categories = [
  ["email security", "Email security", "detection"],
  ["IAM", "Identity and access management", "prevention"],
  ["security awareness", "Security posture", "governance"],
];
for (const [category, capability, fn] of categories) {
  await client.query(
    `INSERT INTO mappings (technique_term_id, capability, category, function, rationale, limitations, reviewer, provenance)
     SELECT $1,$2,$3,$4,$5,$6,'seed','curated-fixture'
     WHERE NOT EXISTS (SELECT 1 FROM mappings WHERE technique_term_id = $1 AND category = $3)`,
    [t1566.rows[0].id, capability, category, fn, "Fixture mapping from phishing technique to a neutral category", "Relevance is not proof a control failed"],
  );
}

await client.query(`
  INSERT INTO vulnerabilities (cve_id, cwe, vendor, product, advisory_url, cvss_version, cvss_vector, cvss_score, kev_date, is_demo)
  VALUES ('CVE-2026-0001', 'CWE-79', 'Exampleware', 'Portal', 'https://example.org/advisories/CVE-2026-0001', '3.1', 'CVSS:3.1/AV:N/AC:L/PR:N/UI:R/S:C/C:L/I:L/A:N', 6.1, '2026-03-02', true)
  ON CONFLICT (cve_id) DO NOTHING
`);
await client.query(`
  INSERT INTO score_history (cve_id, kind, as_of, score, vector)
  VALUES ('CVE-2026-0001', 'epss', '2026-03-04', 0.42, NULL)
  ON CONFLICT DO NOTHING
`);

for (const [code] of markets) {
  await client.query(
    `INSERT INTO backfill_windows (market, month, state, notes)
     VALUES ($1, '2026-03-01', 'reviewed', 'Fixture month; not live-verified coverage')
     ON CONFLICT (market, month) DO NOTHING`,
    [code],
  );
  await client.query(
    `INSERT INTO backfill_windows (market, month, state, notes)
     VALUES ($1, '2020-01-01', 'unavailable', 'Archive not imported; empty is not zero')
     ON CONFLICT (market, month) DO NOTHING`,
    [code],
  );
}

await client.end();
console.log("seeded markets, pending sources, taxonomy fixtures");
