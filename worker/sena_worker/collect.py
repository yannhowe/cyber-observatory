from __future__ import annotations

from pathlib import Path

from .parse import ParseError, content_hash, parse_feed
from .safety import UnsafeDestination, assert_safe_redirect, assert_safe_url

FIXTURE_ROOT = Path(__file__).resolve().parents[2] / "fixtures"
ALLOWED_HOSTS = {"news.example.org", "cert.example.org", "example.org"}


def collect_fixture(conn, source_id, method: str, filename: str) -> dict:
    path = (FIXTURE_ROOT / filename).resolve()
    if FIXTURE_ROOT not in path.parents and path != FIXTURE_ROOT:
        raise UnsafeDestination("fixture path escape")
    payload = path.read_bytes()
    try:
        items = parse_feed(method, payload)
        outcome = "ok"
        error = None
    except (ParseError, Exception) as exc:  # noqa: BLE001
        items = []
        outcome = "rejected"
        error = type(exc).__name__
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO fetch_runs (source_id, finished_at, http_status, outcome, error_class)
            VALUES (%s, now(), %s, %s, %s)
            """,
            (source_id, 200 if outcome == "ok" else 422, outcome, error),
        )
        inserted = 0
        for item in items:
            url = item.get("url") or ""
            if url:
                host = url.split("/")[2] if "://" in url else ""
                if not url.startswith("https://") or host not in ALLOWED_HOSTS:
                    raise UnsafeDestination("fixture url rejected")
            cur.execute(
                """
                INSERT INTO articles (
                  source_id, canonical_url, original_url, title, original_language,
                  published_at, content_hash, source_role, is_demo
                ) VALUES (%s,%s,%s,%s,%s, now(), %s, 'report', true)
                ON CONFLICT (canonical_url, content_hash) DO NOTHING
                """,
                (source_id, url, url, item.get("title") or "untitled", item.get("language") or "und", content_hash(((item.get("url") or "") + (item.get("title") or "")).encode())),
            )
            inserted += cur.rowcount
    conn.commit()
    return {"outcome": outcome, "items": len(items), "inserted": inserted, "error": error}


def reject_unsafe_redirect(location: str) -> None:
    assert_safe_redirect("https://news.example.org/feed", location, ALLOWED_HOSTS)
