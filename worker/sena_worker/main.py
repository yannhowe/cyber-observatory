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


FIXTURE_BY_FEED = {
    "https://news.example.org/sg/atom.xml": ("atom", "harbourline-en.atom.xml"),
    "https://news.example.org/my/rss.xml": ("rss", "harbourline-ms.rss.xml"),
    "https://cert.example.org/my/feed.json": ("json", "my-cert.json"),
    "https://news.example.org/th/atom.xml": ("atom", "th-note.atom.xml"),
    "https://news.example.org/kh/atom.xml": ("atom", "kh-note.atom.xml"),
    "https://news.example.org/id/rss.xml": ("html", "id-page.html"),
}


def ingest_registry(conn) -> None:
    with conn.cursor() as cur:
        cur.execute("SELECT id, feed_url, method, is_demo FROM sources ORDER BY feed_url")
        rows = cur.fetchall()
    for source_id_value, feed_url, method, is_demo in rows:
        if not is_demo:
            continue
        mapped = FIXTURE_BY_FEED.get(feed_url)
        if not mapped:
            with conn.cursor() as cur:
                cur.execute(
                    "UPDATE sources SET health = 'fixture-gap', notes = 'No offline fixture for this registry source' WHERE id = %s",
                    (source_id_value,),
                )
            conn.commit()
            continue
        ingest_fixture_file(conn, source_id_value, mapped[0] or method, FIXTURES / mapped[1])


def run_fixtures() -> None:
    collector = connect("collector")
    reviewer = connect("reviewer")
    ingest_registry(collector)
    for feed, method, filename in MANIFEST:
        sid = source_id(collector, feed)
        ingest_fixture_file(collector, sid, method, FIXTURES / filename)
    publish_harbourline(reviewer)
    from .pipeline import restore_harbourline_documented
    restore_harbourline_documented(reviewer)
    publish_catalog(reviewer)
    collector.close()
    reviewer.close()


def publish_catalog(conn) -> None:
    from .catalog import MARKET_INCIDENTS

    with conn.cursor() as cur:
        for item in MARKET_INCIDENTS:
            market, slug, name, language = item["market"], item["slug"], item["org"], item["language"]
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
            cur.execute(
                "INSERT INTO assertions (incident_id, predicate, value_text, mode) VALUES (%s,'initial_access',%s,%s)",
                (incident_id, item["access"], item["mode"]),
            )
            url = item["url"]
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
