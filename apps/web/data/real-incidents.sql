-- Real disclosed incidents for the hosted copy.
-- Facts are short summaries from public reports. Full article text is not stored.
-- Fictional demo rows stay in the snapshot and are hidden when demo visibility is off.

INSERT INTO organisations (id, slug, name, headquarters_market, sector, is_demo) VALUES
  ('c1000000-0000-4000-8000-000000000001', 'earth-sciences-nz', 'Earth Sciences New Zealand', 'NZ', 'research', false),
  ('c1000000-0000-4000-8000-000000000002', 'rhcnz', 'RHCNZ', 'NZ', 'healthcare', false),
  ('c1000000-0000-4000-8000-000000000003', 'oceania-healthcare', 'Oceania Healthcare', 'NZ', 'healthcare', false),
  ('c1000000-0000-4000-8000-000000000004', 'fmg', 'FMG', 'NZ', 'insurance', false),
  ('c1000000-0000-4000-8000-000000000005', 'bpac-clinical-solutions', 'BPAC Clinical Solutions', 'NZ', 'healthcare', false),
  ('c1000000-0000-4000-8000-000000000006', 'foodstuffs-nz', 'Foodstuffs', 'NZ', 'retail', false),
  ('c1000000-0000-4000-8000-000000000007', 'coastguard-nz', 'Coastguard NZ', 'NZ', 'nonprofit', false),
  ('c1000000-0000-4000-8000-000000000008', 'woolworths', 'Woolworths', 'AU', 'retail', false),
  ('c1000000-0000-4000-8000-000000000009', 'taumata-arowai', 'Taumata Arowai', 'NZ', 'government', false),
  ('c1000000-0000-4000-8000-00000000000a', 'maybank', 'Maybank', 'MY', 'banking', false),
  ('c1000000-0000-4000-8000-00000000000b', 'seremban-city-council', 'Seremban City Council', 'MY', 'government', false),
  ('c1000000-0000-4000-8000-00000000000c', 'twcert-notified-organisations', 'Organisations notified by TWCERT/CC', 'TW', 'unspecified', false);

INSERT INTO articles (id, source_id, canonical_url, original_url, title, original_language, published_at, published_tz, published_precision, fetched_at, content_hash, syndication_family, source_role, is_demo) VALUES
  ('b1000000-0000-4000-8000-000000000001', 'c510514a-0b37-4350-a178-8d0467b76544', 'https://www.rnz.co.nz/news/business/3340223/more-government-organisations-healthcare-provider-hit-by-cyber-attacks', 'https://www.rnz.co.nz/news/business/3340223/more-government-organisations-healthcare-provider-hit-by-cyber-attacks', 'More government organisations, healthcare provider hit by cyber attacks', 'en', '2026-12-24 03:54:00+00', 'Pacific/Auckland', 'minute', '2026-12-26 17:10:00+00', 'rnz-3340223', NULL, 'report', false),
  ('b1000000-0000-4000-8000-000000000002', 'c510514a-0b37-4350-a178-8d0467b76544', 'https://www.rnz.co.nz/news/crime-and-justice/3318287/radiology-group-aged-care-hit-by-cyber-attacks', 'https://www.rnz.co.nz/news/crime-and-justice/3318287/radiology-group-aged-care-hit-by-cyber-attacks', 'Radiology group, aged care hit by cyber attacks', 'en', '2026-12-23 11:40:00+00', 'Pacific/Auckland', 'minute', '2026-12-26 17:10:00+00', 'rnz-3318287', NULL, 'report', false),
  ('b1000000-0000-4000-8000-000000000003', 'c510514a-0b37-4350-a178-8d0467b76544', 'https://www.rnz.co.nz/news/business/3318894/rural-insurer-fmg-hit-by-cyber-attack', 'https://www.rnz.co.nz/news/business/3318894/rural-insurer-fmg-hit-by-cyber-attack', 'Rural insurer FMG hit by cyber attack', 'en', '2026-12-23 12:23:00+00', 'Pacific/Auckland', 'minute', '2026-12-26 17:10:00+00', 'rnz-3318894', NULL, 'report', false),
  ('b1000000-0000-4000-8000-000000000004', 'c510514a-0b37-4350-a178-8d0467b76544', 'https://www.rnz.co.nz/news/business/3233072/new-zealand-cybersecurity-breaches-tracking-the-hacks', 'https://www.rnz.co.nz/news/business/3233072/new-zealand-cybersecurity-breaches-tracking-the-hacks', 'New Zealand cybersecurity breaches: Tracking the hacks', 'en', '2026-12-26 10:38:00+00', 'Pacific/Auckland', 'minute', '2026-12-26 17:10:00+00', 'rnz-3233072', NULL, 'report', false),
  ('b1000000-0000-4000-8000-000000000005', '3bb3744b-6e6c-4faa-91e2-30e7397ba051', 'https://www.malaymail.com/news/money/2026/12/24/maybank2u-website-to-remain-unavailable-until-8am-on-dec-26-as-precaution-amid-cyber-incidents/248308', 'https://www.malaymail.com/news/money/2026/12/24/maybank2u-website-to-remain-unavailable-until-8am-on-dec-26-as-precaution-amid-cyber-incidents/248308', 'Maybank2u website to remain unavailable until 8am on Dec 26 as precaution amid cyber incidents', 'en', '2026-12-24 04:41:00+00', 'Asia/Kuala_Lumpur', 'minute', '2026-12-26 17:10:00+00', 'maybank-248308', 'bernama', 'report', false),
  ('b1000000-0000-4000-8000-000000000006', '3bb3744b-6e6c-4faa-91e2-30e7397ba051', 'https://www.malaymail.com/news/malaysia/2026/12/24/seremban-mayor-lodges-three-police-reports-over-scam-using-his-photo-to-offer-council-projects/248370', 'https://www.malaymail.com/news/malaysia/2026/12/24/seremban-mayor-lodges-three-police-reports-over-scam-using-his-photo-to-offer-council-projects/248370', 'Seremban mayor lodges three police reports over scam using his photo to offer council projects', 'en', '2026-12-24 09:28:00+00', 'Asia/Kuala_Lumpur', 'minute', '2026-12-26 17:10:00+00', 'seremban-248370', 'bernama', 'report', false),
  ('b1000000-0000-4000-8000-000000000007', '7bf61234-47f6-4d43-a53a-399793dc99c7', 'https://www.twcert.org.tw/tw/cp-104-11514-17781-1.html', 'https://www.twcert.org.tw/tw/cp-104-11514-17781-1.html', 'TWCERT/CC notified domestic organisations suspected of being affected by Operation ShadowCloud', 'zh-Hant', '2026-12-04 00:00:00+00', 'Asia/Taipei', 'day', '2026-12-26 17:10:00+00', 'twcert-shadowcloud-11514', NULL, 'advisory', false);

INSERT INTO incidents (id, slug, current_revision, publication_state, status, disclosed_on, disclosed_precision, disclosed_tz, attack_on, discovered_on, event_types, severity_rationale, summary, is_demo, sensitivity_flags) VALUES
  ('a1000000-0000-4000-8000-000000000001', 'earth-sciences-nz-2026', 1, 'published', 'confirmed', '2026-12-17', 'day', 'Pacific/Auckland', NULL, '2026-12-17', ARRAY['data-breach'], 'Organisation confirmed unauthorised access. Extent still being established.', 'Earth Sciences New Zealand confirmed that a malicious actor gained unauthorised access to its data on 17 December 2026. The organisation said potentially sensitive personal information may be involved and that it was still identifying affected people and organisations.', false, ARRAY[]::text[]),
  ('a1000000-0000-4000-8000-000000000002', 'rhcnz-2026', 1, 'published', 'confirmed', '2026-12-22', 'day', 'Pacific/Auckland', NULL, NULL, ARRAY['data-breach'], 'Organisation told patients that personal information was accessed.', 'RHCNZ, which runs Auckland, Bay and Pacific Radiology, said on 22 December 2026 that a cyber incident accessed patient administrative and booking information. The organisation said medical images, clinical reports and credit card details were not accessed.', false, ARRAY[]::text[]),
  ('a1000000-0000-4000-8000-000000000003', 'oceania-healthcare-2026', 1, 'published', 'confirmed', '2026-12-18', 'day', 'Pacific/Auckland', '2026-12-18', NULL, ARRAY['data-breach'], 'Organisation letter said information, including some residents personal information, was accessed.', 'Oceania Healthcare said it was affected by an attack on 18 December 2026. A letter to residents and families said a range of Oceania information was accessed, including some residents personal information, and that care and operations were not disrupted.', false, ARRAY[]::text[]),
  ('a1000000-0000-4000-8000-000000000004', 'fmg-2026', 1, 'published', 'confirmed', '2026-12-23', 'day', 'Pacific/Auckland', NULL, NULL, ARRAY['data-breach'], 'Insurer said more than 13,000 files were compromised.', 'FMG said on 23 December 2026 that more than 13,000 files were compromised in a cyber attack. The insurer said core insurance, banking and credit card systems were not accessed, and that some client information was affected.', false, ARRAY[]::text[]),
  ('a1000000-0000-4000-8000-000000000005', 'bpac-clinical-solutions-2026', 1, 'published', 'confirmed', '2026-12-22', 'day', 'Pacific/Auckland', NULL, '2026-12-22', ARRAY['disruption'], 'Provider confirmed malicious activity and a temporary service outage.', 'BPAC Clinical Solutions said it detected malicious activity on 22 December 2026 and took some clinical software services offline. Those services were restored on 24 December. The provider said it was still determining whether any information was accessed.', false, ARRAY[]::text[]),
  ('a1000000-0000-4000-8000-000000000006', 'foodstuffs-nz-2026', 1, 'published', 'confirmed', '2026-12-24', 'day', 'Pacific/Auckland', NULL, '2026-12-24', ARRAY['disruption'], 'Company said it took customer websites offline after detecting malicious activity.', 'Foodstuffs said it took the New World, Pak n Save and Four Square websites offline on 24 December 2026 after detecting malicious activity against its digital systems. Stores remained open. The company had not given a restoration time.', false, ARRAY[]::text[]),
  ('a1000000-0000-4000-8000-000000000007', 'coastguard-nz-2026', 1, 'published', 'confirmed', '2026-12-25', 'day', 'Pacific/Auckland', NULL, NULL, ARRAY['data-breach'], 'Organisation said an unauthorised party accessed a database through a third-party email platform.', 'Coastguard NZ said on 25 December 2026 that an unauthorised party gained access to its database through a third-party email platform. The platform access was shut and websites were taken down as a precaution. The Office of the Privacy Commissioner was notified.', false, ARRAY[]::text[]),
  ('a1000000-0000-4000-8000-000000000008', 'woolworths-online-2026', 1, 'published', 'confirmed', '2026-12-08', 'day', 'Pacific/Auckland', NULL, '2026-12-08', ARRAY['disruption'], 'Retailer shut online shopping after identifying potential unauthorised activity.', 'Woolworths shut supermarket online shopping and Everyday Rewards services in New Zealand and Australia on 8 December 2026 after identifying potential unauthorised activity. On 18 December, reporting said New Zealand customers Everyday Rewards data may have been accessed.', false, ARRAY[]::text[]),
  ('a1000000-0000-4000-8000-000000000009', 'taumata-arowai-2026', 1, 'published', 'reported', '2026-12-22', 'day', 'Pacific/Auckland', NULL, '2026-12-22', ARRAY['suspected-breach'], 'Authority reported suspicious activity and a possible breach. Compromise was not confirmed.', 'Taumata Arowai, the Water Services Authority, said it detected suspicious activity involving a third-party system on 22 December 2026 and disconnected it. The authority contacted nearly 5,300 people and organisations about a potential data breach and said it had not confirmed whether information was compromised.', false, ARRAY[]::text[]),
  ('a1000000-0000-4000-8000-00000000000a', 'maybank2u-2026', 1, 'published', 'confirmed', '2026-12-24', 'day', 'Asia/Kuala_Lumpur', NULL, NULL, ARRAY['disruption'], 'Bank confirmed the website suspension and described it as a precaution amid cyber incidents.', 'Maybank said on 24 December 2026 that the Maybank2u website would stay unavailable until 8am on 26 December as a precaution amid evolving cyber incidents. The bank said customers could still use the MAE app, self-service machines and branches.', false, ARRAY[]::text[]),
  ('a1000000-0000-4000-8000-00000000000b', 'seremban-whatsapp-impersonation-2026', 1, 'published', 'reported', '2026-12-24', 'day', 'Asia/Kuala_Lumpur', NULL, NULL, ARRAY['impersonation'], 'Mayor reported WhatsApp impersonation to police. The account holder was not identified in the report.', 'Seremban mayor Datuk Masri Baharuddin lodged police reports on 24 December 2026 after his photograph was used on a WhatsApp account that offered Seremban City Council projects. The council said the number on that account was not his.', false, ARRAY[]::text[]),
  ('a1000000-0000-4000-8000-00000000000c', 'shadowcloud-taiwan-2026', 1, 'published', 'reported', '2026-12-04', 'day', 'Asia/Taipei', NULL, NULL, ARRAY['suspected-intrusion'], 'National CERT notified suspected victims. Named organisations were not published, and data theft was not confirmed.', 'TWCERT/CC said on 4 December 2026 that it had notified Taiwan organisations suspected of being affected by Operation ShadowCloud. The centre said recovered command records do not by themselves prove that data was taken, and it did not publish the names of the notified organisations.', false, ARRAY[]::text[]);

INSERT INTO incident_versions (incident_id, version, status, publication_state, summary, revision_reason, created_at)
SELECT id, 1, status, publication_state, summary, 'initial publication from public report', '2026-12-26 17:10:00+00'
FROM incidents WHERE is_demo = false;

INSERT INTO incident_markets (incident_id, market, material_impact, headquarters_only) VALUES
  ('a1000000-0000-4000-8000-000000000001', 'NZ', true, false),
  ('a1000000-0000-4000-8000-000000000002', 'NZ', true, false),
  ('a1000000-0000-4000-8000-000000000003', 'NZ', true, false),
  ('a1000000-0000-4000-8000-000000000004', 'NZ', true, false),
  ('a1000000-0000-4000-8000-000000000005', 'NZ', true, false),
  ('a1000000-0000-4000-8000-000000000006', 'NZ', true, false),
  ('a1000000-0000-4000-8000-000000000007', 'NZ', true, false),
  ('a1000000-0000-4000-8000-000000000008', 'NZ', true, false),
  ('a1000000-0000-4000-8000-000000000008', 'AU', true, false),
  ('a1000000-0000-4000-8000-000000000009', 'NZ', true, false),
  ('a1000000-0000-4000-8000-00000000000a', 'MY', true, false),
  ('a1000000-0000-4000-8000-00000000000b', 'MY', true, false),
  ('a1000000-0000-4000-8000-00000000000c', 'TW', true, false);

INSERT INTO incident_organisations (incident_id, organisation_id) VALUES
  ('a1000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000001'),
  ('a1000000-0000-4000-8000-000000000002', 'c1000000-0000-4000-8000-000000000002'),
  ('a1000000-0000-4000-8000-000000000003', 'c1000000-0000-4000-8000-000000000003'),
  ('a1000000-0000-4000-8000-000000000004', 'c1000000-0000-4000-8000-000000000004'),
  ('a1000000-0000-4000-8000-000000000005', 'c1000000-0000-4000-8000-000000000005'),
  ('a1000000-0000-4000-8000-000000000006', 'c1000000-0000-4000-8000-000000000006'),
  ('a1000000-0000-4000-8000-000000000007', 'c1000000-0000-4000-8000-000000000007'),
  ('a1000000-0000-4000-8000-000000000008', 'c1000000-0000-4000-8000-000000000008'),
  ('a1000000-0000-4000-8000-000000000009', 'c1000000-0000-4000-8000-000000000009'),
  ('a1000000-0000-4000-8000-00000000000a', 'c1000000-0000-4000-8000-00000000000a'),
  ('a1000000-0000-4000-8000-00000000000b', 'c1000000-0000-4000-8000-00000000000b'),
  ('a1000000-0000-4000-8000-00000000000c', 'c1000000-0000-4000-8000-00000000000c');

INSERT INTO incident_articles (incident_id, article_id) VALUES
  ('a1000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001'),
  ('a1000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000002'),
  ('a1000000-0000-4000-8000-000000000003', 'b1000000-0000-4000-8000-000000000003'),
  ('a1000000-0000-4000-8000-000000000004', 'b1000000-0000-4000-8000-000000000003'),
  ('a1000000-0000-4000-8000-000000000005', 'b1000000-0000-4000-8000-000000000001'),
  ('a1000000-0000-4000-8000-000000000006', 'b1000000-0000-4000-8000-000000000004'),
  ('a1000000-0000-4000-8000-000000000007', 'b1000000-0000-4000-8000-000000000004'),
  ('a1000000-0000-4000-8000-000000000008', 'b1000000-0000-4000-8000-000000000004'),
  ('a1000000-0000-4000-8000-000000000009', 'b1000000-0000-4000-8000-000000000001'),
  ('a1000000-0000-4000-8000-00000000000a', 'b1000000-0000-4000-8000-000000000005'),
  ('a1000000-0000-4000-8000-00000000000b', 'b1000000-0000-4000-8000-000000000006'),
  ('a1000000-0000-4000-8000-00000000000c', 'b1000000-0000-4000-8000-000000000007');

INSERT INTO assertions (id, incident_id, predicate, value_text, mode, status) VALUES
  ('d1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', 'unauthorised_access', 'confirmed by the organisation', 'observed', 'active'),
  ('d1000000-0000-4000-8000-000000000002', 'a1000000-0000-4000-8000-000000000002', 'data_accessed', 'patient administrative and booking information', 'observed', 'active'),
  ('d1000000-0000-4000-8000-000000000003', 'a1000000-0000-4000-8000-000000000003', 'data_accessed', 'some residents personal information', 'observed', 'active'),
  ('d1000000-0000-4000-8000-000000000004', 'a1000000-0000-4000-8000-000000000004', 'files_compromised', 'more than 13,000 files', 'observed', 'active'),
  ('d1000000-0000-4000-8000-000000000005', 'a1000000-0000-4000-8000-000000000005', 'service_disruption', 'clinical software taken offline, then restored', 'observed', 'active'),
  ('d1000000-0000-4000-8000-000000000006', 'a1000000-0000-4000-8000-000000000006', 'service_disruption', 'customer websites taken offline', 'observed', 'active'),
  ('d1000000-0000-4000-8000-000000000007', 'a1000000-0000-4000-8000-000000000007', 'unauthorised_access', 'database accessed through a third-party email platform', 'observed', 'active'),
  ('d1000000-0000-4000-8000-000000000008', 'a1000000-0000-4000-8000-000000000008', 'service_disruption', 'online shopping and rewards services shut', 'observed', 'active'),
  ('d1000000-0000-4000-8000-000000000009', 'a1000000-0000-4000-8000-000000000009', 'suspected_breach', 'potential data breach; compromise not confirmed', 'observed', 'active'),
  ('d1000000-0000-4000-8000-00000000000a', 'a1000000-0000-4000-8000-00000000000a', 'service_disruption', 'Maybank2u website suspended as a precaution', 'observed', 'active'),
  ('d1000000-0000-4000-8000-00000000000b', 'a1000000-0000-4000-8000-00000000000b', 'impersonation', 'WhatsApp account used the mayor photograph', 'observed', 'active'),
  ('d1000000-0000-4000-8000-00000000000c', 'a1000000-0000-4000-8000-00000000000c', 'suspected_intrusion', 'CERT notified suspected affected organisations', 'observed', 'active');

INSERT INTO evidence (id, assertion_id, article_id, locator, stance, language) VALUES
  ('e1000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', 'RNZ report, 24 December 2026, Earth Sciences New Zealand confirmation', 'support', 'en'),
  ('e1000000-0000-4000-8000-000000000002', 'd1000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000002', 'RNZ report, 23 December 2026, RHCNZ patient email', 'support', 'en'),
  ('e1000000-0000-4000-8000-000000000003', 'd1000000-0000-4000-8000-000000000003', 'b1000000-0000-4000-8000-000000000002', 'RNZ report, 23 December 2026, Oceania Healthcare letter', 'support', 'en'),
  ('e1000000-0000-4000-8000-000000000004', 'd1000000-0000-4000-8000-000000000004', 'b1000000-0000-4000-8000-000000000003', 'RNZ report, 23 December 2026, FMG statement', 'support', 'en'),
  ('e1000000-0000-4000-8000-000000000005', 'd1000000-0000-4000-8000-000000000005', 'b1000000-0000-4000-8000-000000000001', 'RNZ report, 24 December 2026, BPAC statement', 'support', 'en'),
  ('e1000000-0000-4000-8000-000000000006', 'd1000000-0000-4000-8000-000000000006', 'b1000000-0000-4000-8000-000000000004', 'RNZ tracker, Foodstuffs statement', 'support', 'en'),
  ('e1000000-0000-4000-8000-000000000007', 'd1000000-0000-4000-8000-000000000007', 'b1000000-0000-4000-8000-000000000004', 'RNZ tracker, Coastguard NZ statement of 25 December 2026', 'support', 'en'),
  ('e1000000-0000-4000-8000-000000000008', 'd1000000-0000-4000-8000-000000000008', 'b1000000-0000-4000-8000-000000000004', 'RNZ tracker, Woolworths online shutdown from 8 December 2026', 'support', 'en'),
  ('e1000000-0000-4000-8000-000000000009', 'd1000000-0000-4000-8000-000000000009', 'b1000000-0000-4000-8000-000000000001', 'RNZ report, 24 December 2026, Taumata Arowai statement', 'support', 'en'),
  ('e1000000-0000-4000-8000-00000000000a', 'd1000000-0000-4000-8000-00000000000a', 'b1000000-0000-4000-8000-000000000005', 'Malay Mail report, 24 December 2026, Maybank announcement', 'support', 'en'),
  ('e1000000-0000-4000-8000-00000000000b', 'd1000000-0000-4000-8000-00000000000b', 'b1000000-0000-4000-8000-000000000006', 'Malay Mail report, 24 December 2026, mayor police reports', 'support', 'en'),
  ('e1000000-0000-4000-8000-00000000000c', 'd1000000-0000-4000-8000-00000000000c', 'b1000000-0000-4000-8000-000000000007', 'TWCERT/CC notice, 4 December 2026', 'support', 'zh-Hant');
