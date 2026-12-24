from __future__ import annotations

import json
from pathlib import Path

from .extract import extract_stub
from .parse import content_hash, parse_feed


FIXTURES = Path(__file__).resolve().parents[2] / "fixtures"


def lookup_term_id(cur, external_id: str):
    """Prefer the pinned official ATT&CK term, then the labelled fixture term."""
    cur.execute(
        """
        SELECT t.id
        FROM terms t
        JOIN frameworks f ON f.id = t.framework_id
        WHERE t.external_id = %s
        ORDER BY
          CASE
            WHEN t.framework_id LIKE 'attack-enterprise-%%' THEN 0
            WHEN t.framework_id LIKE 'attack-fixture%%' THEN 1
            ELSE 2
          END,
          f.pinned_at DESC,
          t.framework_id DESC
        LIMIT 1
        """,
        (external_id,),
    )
    row = cur.fetchone()
    return row[0] if row else None


def ingest_fixture_file(conn, source_id, method: str, path: Path) -> int:
    payload = path.read_bytes()
    items = parse_feed(method, payload)
    inserted = 0
    with conn.cursor() as cur:
        for item in items:
            digest = content_hash((item["url"] + item["title"]).encode())
            cur.execute(
                """
                INSERT INTO articles (
                  source_id, canonical_url, original_url, title, original_language,
                  published_at, published_tz, content_hash, syndication_family, source_role, is_demo
                ) VALUES (%s,%s,%s,%s,%s,%s,'Asia/Singapore',%s,%s,%s,true)
                ON CONFLICT (canonical_url, content_hash) DO NOTHING
                RETURNING id
                """,
                (
                    source_id,
                    item["url"],
                    item["url"],
                    item["title"],
                    item.get("language") or "und",
                    item.get("published") or None,
                    digest,
                    item.get("syndication_family"),
                    item.get("source_role") or "report",
                ),
            )
            if cur.fetchone():
                inserted += 1
        cur.execute(
            "UPDATE sources SET health = 'fixture-ok', last_success_at = now() WHERE id = %s",
            (source_id,),
        )
    conn.commit()
    return inserted


def publish_harbourline(conn) -> str:
    """Create or refresh the canonical SG/MY fixture incident from ingested articles."""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT DISTINCT ON (canonical_url) id, canonical_url, title, original_language
            FROM articles
            WHERE canonical_url LIKE 'https://news.example.org/%harbourline%'
            ORDER BY canonical_url, fetched_at
            """
        )
        articles = cur.fetchall()
        if len(articles) < 3:
            raise RuntimeError("harbourline fixtures incomplete")
        cur.execute("SELECT id FROM incidents WHERE slug = 'harbourline-retail-2026'")
        existing = cur.fetchone()
        if existing:
            incident_id = existing[0]
        else:
            cur.execute(
                """
                INSERT INTO incidents (
                  slug, publication_state, status, disclosed_on, disclosed_tz, summary, is_demo, event_types
                ) VALUES (
                  'harbourline-retail-2026', 'published', 'confirmed', '2026-03-12', 'Asia/Singapore',
                  'Fictional Harbourline Retail disclosed a regional incident affecting Singapore and Malaysia.',
                  true, ARRAY['breach']
                ) RETURNING id
                """
            )
            incident_id = cur.fetchone()[0]
            cur.execute(
                """
                INSERT INTO incident_versions (incident_id, version, status, publication_state, summary, revision_reason)
                VALUES (%s, 1, 'confirmed', 'published',
                  'Fictional Harbourline Retail disclosed a regional incident affecting Singapore and Malaysia.',
                  'initial publication')
                """,
                (incident_id,),
            )
            cur.execute(
                "INSERT INTO status_history (incident_id, status, reason) VALUES (%s, 'confirmed', 'organisation notice')",
                (incident_id,),
            )
        for market in ("SG", "MY"):
            cur.execute(
                """
                INSERT INTO incident_markets (incident_id, market, material_impact, headquarters_only)
                VALUES (%s, %s, true, false) ON CONFLICT DO NOTHING
                """,
                (incident_id, market),
            )
        cur.execute("SELECT id FROM organisations WHERE slug = 'harbourline-retail'")
        org = cur.fetchone()
        if not org:
            cur.execute(
                """
                INSERT INTO organisations (slug, name, headquarters_market, sector, is_demo)
                VALUES ('harbourline-retail', 'Harbourline Retail', 'SG', 'retail', true) RETURNING id
                """
            )
            org_id = cur.fetchone()[0]
            cur.execute(
                "INSERT INTO organisation_aliases (organisation_id, alias, locale) VALUES (%s, 'Harbourline Retail MY', 'ms')",
                (org_id,),
            )
        else:
            org_id = org[0]
        cur.execute(
            "INSERT INTO incident_organisations (incident_id, organisation_id) VALUES (%s,%s) ON CONFLICT DO NOTHING",
            (incident_id, org_id),
        )
        cur.execute(
            """
            DELETE FROM incident_articles
            WHERE incident_id = %s AND article_id <> ALL(%s::uuid[])
            """,
            (incident_id, [row[0] for row in articles]),
        )
        for article_id, url, title, language in articles:
            cur.execute(
                "INSERT INTO incident_articles (incident_id, article_id) VALUES (%s,%s) ON CONFLICT DO NOTHING",
                (incident_id, article_id),
            )
            fact = extract_stub(url, title)
            if fact:
                cur.execute(
                    "UPDATE articles SET source_role = %s, syndication_family = %s WHERE id = %s",
                    (fact["source_role"], fact["syndication_family"], article_id),
                )
            if not fact:
                continue
            cur.execute(
                """
                SELECT id FROM assertions
                WHERE incident_id = %s AND predicate = 'initial_access' AND valid_to IS NULL
                """,
                (incident_id,),
            )
            assertion = cur.fetchone()
            if not assertion:
                cur.execute(
                    """
                    INSERT INTO assertions (incident_id, predicate, value_text, mode, status)
                    VALUES (%s, 'initial_access', %s, %s, 'active') RETURNING id
                    """,
                    (incident_id, fact["initial_access"], fact["mode"]),
                )
                assertion_id = cur.fetchone()[0]
                term_id = lookup_term_id(cur, fact["initial_access"])
                if term_id:
                    cur.execute(
                        """
                        INSERT INTO incident_terms (incident_id, term_id, mode, assertion_id)
                        VALUES (%s,%s,%s,%s) ON CONFLICT DO NOTHING
                        """,
                        (incident_id, term_id, fact["mode"], assertion_id),
                    )
            else:
                assertion_id = assertion[0]
            if fact["source_role"] != "syndicated":
                cur.execute(
                    """
                    INSERT INTO evidence (assertion_id, article_id, locator, stance, language)
                    SELECT %s, %s, %s, 'support', %s
                    WHERE NOT EXISTS (
                      SELECT 1 FROM evidence WHERE assertion_id = %s AND article_id = %s
                    )
                    """,
                    (assertion_id, article_id, "fixture:para-2", language, assertion_id, article_id),
                )
        cur.execute(
            """
            INSERT INTO translations (incident_id, revision, locale, model_version, input_hash, body, status)
            VALUES (%s, 1, 'zh-Hans', 'stub-1', 'harbourline-v1', 'Harbourline Retail 区域事件（机器翻译）', 'ready')
            ON CONFLICT DO NOTHING
            """,
            (incident_id,),
        )
        cur.execute(
            "INSERT INTO audit_events (actor, action, subject, reason) VALUES ('worker', 'publish', %s, 'fixture confirmation')",
            (str(incident_id),),
        )
    conn.commit()
    return str(incident_id)


def restore_harbourline_documented(conn) -> None:
    with conn.cursor() as cur:
        cur.execute("SELECT id FROM incidents WHERE slug = 'harbourline-retail-2026'")
        row = cur.fetchone()
        if not row:
            return
        incident_id = row[0]
        cur.execute(
            """
            UPDATE assertions SET status = 'superseded', valid_to = COALESCE(valid_to, now())
            WHERE incident_id = %s AND predicate = 'initial_access'
            """,
            (incident_id,),
        )
        cur.execute(
            """
            INSERT INTO assertions (incident_id, predicate, value_text, mode, status)
            VALUES (%s, 'initial_access', 'T1566', 'observed', 'active')
            RETURNING id
            """,
            (incident_id,),
        )
        new_assertion = cur.fetchone()[0]
        cur.execute(
            """
            INSERT INTO evidence (assertion_id, article_id, locator, stance, language)
            SELECT DISTINCT %s, e.article_id, e.locator, e.stance, e.language
            FROM evidence e
            JOIN assertions s ON s.id = e.assertion_id
            WHERE s.incident_id = %s AND s.predicate = 'initial_access'
            """,
            (new_assertion, incident_id),
        )
        cur.execute(
            """
            UPDATE incidents
            SET summary = 'Fictional Harbourline Retail disclosed a regional incident affecting Singapore and Malaysia.'
            WHERE id = %s
            """,
            (incident_id,),
        )
        cur.execute("DELETE FROM incident_terms WHERE incident_id = %s", (incident_id,))
        term_id = lookup_term_id(cur, "T1566")
        if term_id:
            cur.execute(
                "INSERT INTO incident_terms (incident_id, term_id, mode, assertion_id) VALUES (%s,%s,'observed',%s)",
                (incident_id, term_id, new_assertion),
            )
        cur.execute("SELECT current_revision FROM incidents WHERE id = %s", (incident_id,))
        revision = cur.fetchone()[0]
        cur.execute(
            """
            INSERT INTO translations (incident_id, revision, locale, model_version, input_hash, body, status)
            VALUES (%s, %s, 'zh-Hans', 'stub-1', 'harbourline-current', 'Harbourline Retail 区域事件（机器翻译）', 'ready')
            ON CONFLICT (incident_id, revision, locale, model_version)
            DO UPDATE SET status = 'ready', body = EXCLUDED.body
            """,
            (incident_id, revision),
        )
    conn.commit()


def correct_harbourline_vector(conn) -> None:
    with conn.cursor() as cur:
        cur.execute("SELECT id, current_revision FROM incidents WHERE slug = 'harbourline-retail-2026'")
        incident_id, revision = cur.fetchone()
        cur.execute(
            "UPDATE assertions SET valid_to = now(), status = 'superseded' WHERE incident_id = %s AND predicate = 'initial_access' AND valid_to IS NULL",
            (incident_id,),
        )
        cur.execute(
            """
            INSERT INTO assertions (incident_id, predicate, value_text, mode, status)
            VALUES (%s, 'initial_access', 'T1566', 'inferred', 'active') RETURNING id
            """,
            (incident_id,),
        )
        assertion_id = cur.fetchone()[0]
        cur.execute("DELETE FROM incident_terms WHERE incident_id = %s", (incident_id,))
        term_id = lookup_term_id(cur, "T1566")
        if not term_id:
            raise RuntimeError("T1566 term missing")
        cur.execute(
            "INSERT INTO incident_terms (incident_id, term_id, mode, assertion_id) VALUES (%s,%s,'inferred',%s)",
            (incident_id, term_id, assertion_id),
        )
        new_rev = revision + 1
        cur.execute(
            """
            UPDATE incidents SET current_revision = %s,
              summary = 'Correction: initial access for Harbourline Retail is inferred only.'
            WHERE id = %s
            """,
            (new_rev, incident_id),
        )
        cur.execute(
            """
            INSERT INTO incident_versions (incident_id, version, status, publication_state, summary, revision_reason)
            VALUES (%s, %s, 'confirmed', 'published',
              'Correction: initial access for Harbourline Retail is inferred only.',
              'vector downgraded to inferred')
            """,
            (incident_id, new_rev),
        )
        cur.execute(
            "UPDATE translations SET status = 'stale' WHERE incident_id = %s AND revision < %s",
            (incident_id, new_rev),
        )
        cur.execute(
            "INSERT INTO outbox_events (kind, payload) VALUES ('invalidate', %s::jsonb)",
            (json.dumps({"incident_id": str(incident_id), "revision": new_rev}),),
        )
        cur.execute(
            "INSERT INTO audit_events (actor, action, subject, reason) VALUES ('owner', 'correct', %s, 'vector now inferred')",
            (str(incident_id),),
        )
    conn.commit()
