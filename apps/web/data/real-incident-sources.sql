-- Publisher rows already cited by real-incidents.sql.
-- A clean bootstrap database does not run live collection, so these source IDs
-- must exist before the incident corpus articles are loaded.

INSERT INTO sources (id, publisher, canonical_domain, feed_url, method, language, rights, approval, health, notes, is_demo) VALUES
  ('2059844d-477c-4797-bc38-8f611cdb7ffd', 'RNZ', 'www.rnz.co.nz', 'https://www.rnz.co.nz/rss/news.xml', 'rss', 'en', 'metadata-only', 'approved', 'healthy', 'Cited publisher for reviewed real incidents', false),
  ('e82c7331-b82b-4d9d-bf4c-bc352951c6ff', 'Malay Mail', 'www.malaymail.com', 'https://www.malaymail.com/feed/rss/malaysia', 'rss', 'en', 'metadata-only', 'approved', 'healthy', 'Cited publisher for reviewed real incidents', false),
  ('cc949891-3d00-4a55-b56c-4d89157d420e', 'TWCERT/CC', 'www.twcert.org.tw', 'https://www.twcert.org.tw/tw/rss-104-1.xml', 'rss', 'zh-Hant', 'metadata-only', 'approved', 'healthy', 'Cited publisher for reviewed real incidents', false),
  ('dc566403-a493-4d64-b53c-91e1a1f2761e', 'NZ Privacy Commissioner', 'www.privacy.org.nz', 'https://www.privacy.org.nz/tuhono-connect/statements-media-releases/rss/', 'rss', 'en', 'metadata-only', 'approved', 'healthy', 'Cited publisher for reviewed real incidents', false),
  ('fa3e61ba-5498-4229-ba11-dc5aa5be1e28', 'PDPC', 'www.pdpc.gov.sg', 'https://www.pdpc.gov.sg/organisations/regulations-decisions/enforcement-decisions', 'html', 'en', 'metadata-check-only', 'pending', 'partial', 'Cited publisher for reviewed real incidents', false),
  ('c37350ab-fdc6-4020-8e88-983d69206838', 'HKCERT', 'www.hkcert.org', 'https://www.hkcert.org/getrss/security-bulletin', 'rss', 'en', 'metadata-only', 'approved', 'healthy', 'Cited publisher for reviewed real incidents', false),
  ('58a3e3fb-4998-4eaa-b1c2-18bd347a1e4a', 'PIPC', 'pipc.go.kr', 'https://pipc.go.kr/np/cop/bbs/selectBoardList.do?bbsId=BS074', 'html', 'ko', 'metadata-only', 'approved', 'healthy', 'Cited publisher for reviewed real incidents', false),
  ('475af368-798c-4a7a-a4b9-a081c85191db', 'VnExpress', 'vnexpress.net', 'https://vnexpress.net/rss/so-hoa.rss', 'rss', 'vi', 'metadata-check-only', 'pending', 'partial', 'Cited publisher for reviewed real incidents', false)
ON CONFLICT (id) DO NOTHING;
