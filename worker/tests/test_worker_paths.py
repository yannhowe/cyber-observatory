from uuid import uuid4

from sena_worker.archive import resume_window
from sena_worker.collect import collect_fixture, reject_unsafe_redirect
from sena_worker.db import connect
from sena_worker.jobs import claim, enqueue, fail, succeed
from sena_worker.safety import UnsafeDestination
from sena_worker.translate import cache_translation, withdraw_stale


def source(conn):
    with conn.cursor() as cur:
        cur.execute("SELECT id FROM sources WHERE is_demo = false ORDER BY feed_url LIMIT 1")
        row = cur.fetchone()
        assert row is not None
        return row[0]


def test_worker_collects_safe_and_rejects_malicious_feed():
    conn = connect("collector")
    sid = source(conn)
    ok = collect_fixture(conn, sid, "atom", "harbourline-en.atom.xml")
    bad = collect_fixture(conn, sid, "rss", "malicious.rss.xml")
    assert ok["outcome"] == "ok"
    assert bad["outcome"] == "ok"
    assert bad["items"] == 1
    try:
        reject_unsafe_redirect("http://127.0.0.1/secret")
        raise AssertionError("unsafe redirect accepted")
    except UnsafeDestination:
        pass
    conn.close()
    admin = connect("migrator")
    with admin.cursor() as cur:
        cur.execute("SELECT count(*) FROM incidents WHERE slug = 'harbourline-retail-2026'")
        assert cur.fetchone()[0] == 0
        cur.execute("DELETE FROM articles WHERE canonical_url LIKE 'https://news.example.org/%'")
    admin.commit()
    admin.close()


def test_lease_retry_and_interrupt_resume():
    conn = connect("collector")
    with conn.cursor() as cur:
        cur.execute("UPDATE jobs SET status = 'dead' WHERE status IN ('queued', 'leased')")
    conn.commit()
    key = f"lease-{uuid4()}"
    enqueue(conn, "collect", key, {"fixture": "harbourline-en.atom.xml"})
    first = claim(conn, "worker-a", lease_seconds=1)
    assert first is not None
    fail(conn, first[0], first[3], first[4], "interrupted")
    with conn.cursor() as cur:
        cur.execute("UPDATE jobs SET available_at = now() WHERE id = %s", (first[0],))
    conn.commit()
    second = claim(conn, "worker-b", lease_seconds=5)
    assert second is not None
    succeed(conn, second[0])
    conn.close()


def test_archive_resume_is_idempotent():
    conn = connect("reviewer")
    with conn.cursor() as cur:
        cur.execute("DELETE FROM backfill_windows WHERE market = 'SG' AND month = '2026-02-01'")
    conn.commit()
    first = resume_window(conn, "SG", "2026-02-01", interrupt_after=0)
    second = resume_window(conn, "SG", "2026-02-01")
    third = resume_window(conn, "SG", "2026-02-01")
    assert first["state"] == "partial"
    assert second["state"] == "reviewed"
    assert third["count"] == second["count"]
    assert third["alerts"] == 0
    conn.close()


def test_translation_cache_withdraws_on_revision():
    conn = connect("reviewer")
    with conn.cursor() as cur:
        cur.execute("SELECT id, current_revision FROM incidents WHERE slug = 'dcs-card-centre-2026'")
        incident_id, revision = cur.fetchone()
    cache_translation(conn, incident_id, revision, "ja", "DCS Card Centre fixture")
    changed = withdraw_stale(conn, incident_id, revision + 1)
    assert changed >= 1
    with conn.cursor() as cur:
        cur.execute(
            "UPDATE translations SET status = 'ready' WHERE incident_id = %s AND revision = %s",
            (incident_id, revision),
        )
    conn.commit()
    conn.close()
