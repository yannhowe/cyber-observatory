import pg from "pg";

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL || "postgresql://sena_migrator:local-migrator@127.0.0.1:5432/sena",
});
await client.connect();

async function incidentId(slug) {
  const row = await client.query("SELECT id FROM incidents WHERE slug = $1", [slug]);
  return row.rows[0]?.id;
}

const harbourline = await incidentId("harbourline-retail-2026");

await client.query(`
  INSERT INTO incidents (slug, publication_state, status, disclosed_on, disclosed_tz, summary, is_demo, event_types)
  VALUES ('delta-claim-2026', 'published', 'claimed', '2026-03-08', 'Asia/Singapore',
    'Fictional Delta Claim alleged a Singapore incident. Status is claimed until confirmation.', true, ARRAY['breach'])
  ON CONFLICT (slug) DO NOTHING
`);
const claim = await incidentId("delta-claim-2026");
await client.query(
  `INSERT INTO incident_versions (incident_id, version, status, publication_state, summary, revision_reason)
   VALUES ($1, 1, 'claimed', 'published', 'Fictional Delta Claim alleged a Singapore incident.', 'claim recorded')
   ON CONFLICT DO NOTHING`,
  [claim],
);
await client.query(`INSERT INTO incident_markets (incident_id, market) VALUES ($1, 'SG') ON CONFLICT DO NOTHING`, [claim]);
await client.query(
  `INSERT INTO status_history (incident_id, status, reason)
   SELECT $1, 'claimed', 'initial allegation'
   WHERE NOT EXISTS (SELECT 1 FROM status_history WHERE incident_id = $1 AND status = 'claimed')`,
  [claim],
);

await client.query(`
  INSERT INTO incidents (slug, publication_state, status, disclosed_on, summary, is_demo, event_types)
  VALUES ('review-queue-2026', 'pending', 'reported', '2026-03-20',
    'Fictional pending review record with two evidence accounts.', true, ARRAY['breach'])
  ON CONFLICT (slug) DO NOTHING
`);
const review = await incidentId("review-queue-2026");
await client.query(`INSERT INTO incident_markets (incident_id, market) VALUES ($1, 'SG') ON CONFLICT DO NOTHING`, [review]);

async function ensureReviewEvidence(incidentId, supportTitle, contradictTitle) {
  const source = await client.query(`SELECT id FROM sources WHERE feed_url = 'https://news.example.org/sg/atom.xml'`);
  if (!source.rowCount) return;
  for (const [title, stance, url] of [
    [supportTitle, "support", `https://news.example.org/sg/${incidentId}-support`],
    [contradictTitle, "contradict", `https://news.example.org/sg/${incidentId}-contradict`],
  ]) {
    const article = await client.query(
      `INSERT INTO articles (source_id, canonical_url, original_url, title, original_language, published_at, content_hash, is_demo)
       VALUES ($1,$2,$2,$3,'en','2026-03-20',$2,true)
       ON CONFLICT (canonical_url, content_hash) DO UPDATE SET title = EXCLUDED.title
       RETURNING id`,
      [source.rows[0].id, url, title],
    );
    await client.query(`INSERT INTO incident_articles (incident_id, article_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [incidentId, article.rows[0].id]);
    const assertion = await client.query(
      `INSERT INTO assertions (incident_id, predicate, value_text, mode)
       SELECT $1, 'status_claim', $2, 'observed'
       WHERE NOT EXISTS (SELECT 1 FROM assertions WHERE incident_id = $1 AND predicate = 'status_claim' AND valid_to IS NULL)
       RETURNING id`,
      [incidentId, stance === "support" ? "reported event" : "reported event"],
    );
    const assertionId = assertion.rows[0]?.id || (await client.query(`SELECT id FROM assertions WHERE incident_id = $1 AND predicate = 'status_claim' AND valid_to IS NULL`, [incidentId])).rows[0].id;
    await client.query(
      `INSERT INTO evidence (assertion_id, article_id, locator, stance, language)
       SELECT $1, $2, 'fixture:review', $3, 'en'
       WHERE NOT EXISTS (SELECT 1 FROM evidence WHERE assertion_id = $1 AND article_id = $2)`,
      [assertionId, article.rows[0].id, stance],
    );
  }
}

await ensureReviewEvidence(review, "Fixture desk supports the reported event", "Fixture desk contradicts the reported event");
await ensureReviewEvidence(claim, "Fixture allegation notice", "Fixture denial notice");

await client.query(`
  INSERT INTO discovery_candidates (url, market, status, notes)
  SELECT 'https://news.example.org/sg/discovered-feed.xml', 'SG', 'pending', 'Fixture discovery awaiting owner approval'
  WHERE NOT EXISTS (SELECT 1 FROM discovery_candidates WHERE url = 'https://news.example.org/sg/discovered-feed.xml')
`);

const entities = [
  ["campaign", "harbour-campaign-2026", "Harbour Campaign", false],
  ["actor", "fixture-actor-claim", "Fixture Actor Claim", true],
  ["technique", "t1566-node", "T1566 Phishing", false],
];
for (const [kind, slug, name, claimOnly] of entities) {
  await client.query(
    `INSERT INTO entities (kind, slug, name, claim_only) VALUES ($1,$2,$3,$4) ON CONFLICT (slug) DO NOTHING`,
    [kind, slug, name, claimOnly],
  );
}
const campaign = await client.query(`SELECT id FROM entities WHERE slug = 'harbour-campaign-2026'`);
const actor = await client.query(`SELECT id FROM entities WHERE slug = 'fixture-actor-claim'`);
const technique = await client.query(`SELECT id FROM entities WHERE slug = 't1566-node'`);
await client.query(
  `INSERT INTO edges (from_id, to_id, relation, status)
   SELECT $1, $2, 'claimed-by', 'published'
   WHERE NOT EXISTS (SELECT 1 FROM edges WHERE from_id = $1 AND to_id = $2 AND relation = 'claimed-by')`,
  [campaign.rows[0].id, actor.rows[0].id],
);
await client.query(
  `INSERT INTO edges (from_id, to_id, relation, status)
   SELECT $1, $2, 'uses', 'published'
   WHERE NOT EXISTS (SELECT 1 FROM edges WHERE from_id = $1 AND to_id = $2 AND relation = 'uses')`,
  [campaign.rows[0].id, technique.rows[0].id],
);

if (harbourline) {
  const rev = await client.query("SELECT current_revision FROM incidents WHERE id = $1", [harbourline]);
  await client.query(
    `INSERT INTO translations (incident_id, revision, locale, model_version, input_hash, body, status)
     VALUES ($1, $2, 'zh-Hans', 'stub-1', 'harbourline-current', 'Harbourline Retail 区域事件（机器翻译）', 'ready')
     ON CONFLICT (incident_id, revision, locale, model_version) DO UPDATE SET status = 'ready', body = EXCLUDED.body`,
    [harbourline, rev.rows[0].current_revision],
  );
}

await client.end();
console.log("seeded acceptance fixtures");
