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
  ["2059844d-477c-4797-bc38-8f611cdb7ffd", "RNZ", "www.rnz.co.nz", "https://www.rnz.co.nz/rss/news.xml", "rss", "en", "metadata-only", "approved", "healthy", "NZ"],
  ["e82c7331-b82b-4d9d-bf4c-bc352951c6ff", "Malay Mail", "www.malaymail.com", "https://www.malaymail.com/feed/rss/malaysia", "rss", "en", "metadata-only", "approved", "healthy", "MY"],
  ["cc949891-3d00-4a55-b56c-4d89157d420e", "TWCERT/CC", "www.twcert.org.tw", "https://www.twcert.org.tw/tw/rss-104-1.xml", "rss", "zh-Hant", "metadata-only", "approved", "healthy", "TW"],
  ["dc566403-a493-4d64-b53c-91e1a1f2761e", "NZ Privacy Commissioner", "www.privacy.org.nz", "https://www.privacy.org.nz/tuhono-connect/statements-media-releases/rss/", "rss", "en", "metadata-only", "approved", "healthy", "NZ"],
  ["fa3e61ba-5498-4229-ba11-dc5aa5be1e28", "PDPC", "www.pdpc.gov.sg", "https://www.pdpc.gov.sg/organisations/regulations-decisions/enforcement-decisions", "html", "en", "metadata-check-only", "pending", "partial", "SG"],
  ["c37350ab-fdc6-4020-8e88-983d69206838", "HKCERT", "www.hkcert.org", "https://www.hkcert.org/getrss/security-bulletin", "rss", "en", "metadata-only", "approved", "healthy", "HK"],
  ["58a3e3fb-4998-4eaa-b1c2-18bd347a1e4a", "PIPC", "pipc.go.kr", "https://pipc.go.kr/np/cop/bbs/selectBoardList.do?bbsId=BS074", "html", "ko", "metadata-only", "approved", "healthy", "KR"],
];

for (const [id, publisher, domain, feed, method, language, rights, approval, health, market] of sources) {
  await client.query(
    `INSERT INTO sources (id, publisher, canonical_domain, feed_url, method, language, rights, approval, health, notes, is_demo)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'Public source used by reviewed incident citations', false)
     ON CONFLICT (id) DO UPDATE SET publisher = EXCLUDED.publisher`,
    [id, publisher, domain, feed, method, language, rights, approval, health],
  );
  await client.query(
    `INSERT INTO source_markets (source_id, market) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
    [id, market],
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

for (const [code] of markets) {
  await client.query(
    `INSERT INTO backfill_windows (market, month, state, notes)
     VALUES ($1, '2020-01-01', 'unavailable', 'Archive not imported; empty is not zero')
     ON CONFLICT (market, month) DO NOTHING`,
    [code],
  );
}

await client.query(`UPDATE app_settings SET value = 'real' WHERE key = 'environment'`);
await client.query(`UPDATE app_settings SET value = 'off' WHERE key = 'allow_demo'`);

await client.end();
console.log("seeded markets, official incident sources and labelled taxonomy fixtures");
