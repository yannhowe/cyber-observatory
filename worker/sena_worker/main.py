from __future__ import annotations

import os
import time
from pathlib import Path

from .db import connect
from .jobs import claim, fail, succeed
from .pipeline import FIXTURES, ingest_fixture_file, publish_harbourline


MANIFEST = [
    ("https://news.example.org/sg/atom.xml", "atom", "harbourline-en.atom.xml"),
    ("https://news.example.org/my/rss.xml", "rss", "harbourline-ms.rss.xml"),
    ("https://news.example.org/sg/rss.xml", "rss", "harbourline-wire.rss.xml"),
    ("https://cert.example.org/my/feed.json", "json", "my-cert.json"),
    ("https://news.example.org/th/atom.xml", "atom", "th-note.atom.xml"),
    ("https://news.example.org/kh/atom.xml", "atom", "kh-note.atom.xml"),
    ("https://news.example.org/id/rss.xml", "html", "id-page.html"),
]


def source_id(conn, feed_url: str):
    with conn.cursor() as cur:
        cur.execute("SELECT id FROM sources WHERE feed_url = %s", (feed_url,))
        row = cur.fetchone()
        if row:
            return row[0]
        cur.execute(
            """
            INSERT INTO sources (publisher, canonical_domain, feed_url, method, language, rights, approval, health, is_demo)
            VALUES ('Fixture Wire', 'news.example.org', %s, 'rss', 'en', 'fixture-only', 'approved', 'fixture-ok', true)
            RETURNING id
            """,
            (feed_url,),
        )
        source = cur.fetchone()[0]
    conn.commit()
    return source


def run_fixtures() -> None:
    collector = connect("collector")
    reviewer = connect("reviewer")
    for feed, method, filename in MANIFEST:
        sid = source_id(collector, feed)
        ingest_fixture_file(collector, sid, method, FIXTURES / filename)
    publish_harbourline(reviewer)
    from .pipeline import restore_harbourline_documented
    restore_harbourline_documented(reviewer)
    seed_market_incidents(reviewer)
    collector.close()
    reviewer.close()


def seed_market_incidents(conn) -> None:
    markets = {
        "TH": ("lotus-wharf-2026", "Lotus Wharf", "th"),
        "ID": ("garuda-mart-2026", "Garuda Mart", "id"),
        "PH": ("pearl-ferry-2026", "Pearl Ferry", "fil"),
        "VN": ("mekong-post-2026", "Mekong Post", "vi"),
        "TW": ("formosa-grid-2026", "Formosa Grid", "zh-Hant"),
        "HK": ("victoria-desk-2026", "Victoria Desk", "zh-Hant"),
        "KR": ("han-river-2026", "Han River Retail", "ko"),
        "JP": ("kanda-books-2026", "Kanda Books", "ja"),
        "AU": ("southern-cross-2026", "Southern Cross Foods", "en"),
        "NZ": ("kiwi-rail-desk-2026", "Kiwi Rail Desk", "en"),
        "KH": ("tonle-mart-2026", "Tonle Mart", "km"),
        "SG": ("orchid-logistics-2026", "Orchid Logistics", "en"),
    }
    with conn.cursor() as cur:
        for market, (slug, name, language) in markets.items():
            cur.execute("SELECT id FROM incidents WHERE slug = %s", (slug,))
            if cur.fetchone():
                continue
            cur.execute(
                """
                INSERT INTO incidents (slug, publication_state, status, disclosed_on, disclosed_tz, summary, is_demo, event_types)
                VALUES (%s, 'published', 'confirmed', '2026-03-18', 'Asia/Singapore', %s, true, ARRAY['breach'])
                RETURNING id
                """,
                (slug, f"Fictional {name} disclosed an incident in {market}."),
            )
            incident_id = cur.fetchone()[0]
            cur.execute(
                "INSERT INTO incident_versions (incident_id, version, status, publication_state, summary, revision_reason) VALUES (%s,1,'confirmed','published',%s,'fixture')",
                (incident_id, f"Fictional {name} disclosed an incident in {market}."),
            )
            cur.execute(
                "INSERT INTO incident_markets (incident_id, market) VALUES (%s,%s)",
                (incident_id, market),
            )
            cur.execute(
                "INSERT INTO organisations (slug, name, headquarters_market, sector, is_demo) VALUES (%s,%s,%s,'services',true) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name RETURNING id",
                (slug, name, market),
            )
            org_id = cur.fetchone()[0]
            cur.execute(
                "INSERT INTO incident_organisations (incident_id, organisation_id) VALUES (%s,%s) ON CONFLICT DO NOTHING",
                (incident_id, org_id),
            )
            mode = "unknown" if slug.startswith("orchid") else "observed"
            value = "unknown" if mode == "unknown" else "T1190"
            cur.execute(
                "INSERT INTO assertions (incident_id, predicate, value_text, mode) VALUES (%s,'initial_access',%s,%s)",
                (incident_id, value, mode),
            )
            url = f"https://news.example.org/{market.lower()}/{slug}"
            cur.execute("SELECT id FROM sources WHERE feed_url LIKE %s LIMIT 1", (f"%/{market.lower()}/%",))
            source = cur.fetchone()
            if source:
                cur.execute(
                    """
                    INSERT INTO articles (source_id, canonical_url, original_url, title, original_language, published_at, content_hash, is_demo)
                    VALUES (%s,%s,%s,%s,%s,'2026-03-18',%s,true)
                    ON CONFLICT DO NOTHING RETURNING id
                    """,
                    (source[0], url, url, f"{name} notice", language, slug),
                )
                article = cur.fetchone()
                if article:
                    cur.execute(
                        "INSERT INTO incident_articles (incident_id, article_id) VALUES (%s,%s) ON CONFLICT DO NOTHING",
                        (incident_id, article[0]),
                    )
    conn.commit()


def loop() -> None:
    if os.environ.get("LIVE_FETCH_ENABLED", "false") == "true":
        raise SystemExit("live fetch remains disabled in this build")
    run_fixtures()
    conn = connect("collector")
    while True:
        job = claim(conn, "worker-1")
        if not job:
            time.sleep(2)
            continue
        job_id, kind, payload, attempt, max_attempts = job
        try:
            succeed(conn, job_id)
        except Exception as exc:  # noqa: BLE001
            fail(conn, job_id, attempt, max_attempts, str(exc))


if __name__ == "__main__":
    if os.environ.get("SENA_WORKER_ONCE") == "1":
        run_fixtures()
    else:
        loop()
