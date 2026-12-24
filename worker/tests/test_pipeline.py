import os

import psycopg

from sena_worker.budget import reserve
from sena_worker.db import connect
from uuid import uuid4

from sena_worker.jobs import claim, enqueue, succeed
from sena_worker.main import run_fixtures
from sena_worker.pipeline import correct_harbourline_vector, restore_harbourline_documented


def test_duplicate_fixture_batch_is_idempotent():
    run_fixtures()
    run_fixtures()
    conn = connect("migrator")
    with conn.cursor() as cur:
        cur.execute("SELECT count(*) FROM incidents WHERE slug = 'harbourline-retail-2026'")
        assert cur.fetchone()[0] == 1
        cur.execute(
            """
            SELECT count(*) FROM incident_articles ia
            JOIN incidents i ON i.id = ia.incident_id
            WHERE i.slug = 'harbourline-retail-2026'
            """
        )
        assert cur.fetchone()[0] == 3
    conn.close()


def test_job_lease_and_duplicate_key():
    conn = connect("collector")
    with conn.cursor() as cur:
        cur.execute("UPDATE jobs SET status = 'dead', dead_lettered_at = now() WHERE status IN ('queued', 'leased')")
    conn.commit()
    key = f"fixture-batch-{uuid4()}"
    enqueue(conn, "collect", key, {"batch": 1})
    enqueue(conn, "collect", key, {"batch": 1})
    first = claim(conn, "tester")
    second = claim(conn, "tester")
    assert first is not None
    assert second is None
    succeed(conn, first[0])
    conn.close()


def test_budget_blocks_over_ceiling(monkeypatch):
    monkeypatch.setenv("MONTHLY_BUDGET_USD", "0")
    conn = connect("reviewer")
    assert reserve(conn, "stub", "stub-1", 1) is None
    conn.close()


def test_correction_invalidates_translation():
    conn = connect("reviewer")
    with conn.cursor() as cur:
        cur.execute("SELECT current_revision FROM incidents WHERE slug = 'harbourline-retail-2026'")
        before = cur.fetchone()[0]
    correct_harbourline_vector(conn)
    with conn.cursor() as cur:
        cur.execute("SELECT mode FROM assertions WHERE predicate = 'initial_access' AND valid_to IS NULL AND incident_id = (SELECT id FROM incidents WHERE slug = 'harbourline-retail-2026')")
        assert cur.fetchone()[0] == "inferred"
        cur.execute(
            """
            SELECT status FROM translations
            WHERE incident_id = (SELECT id FROM incidents WHERE slug = 'harbourline-retail-2026')
              AND revision = %s
            """,
            (before,),
        )
        row = cur.fetchone()
        assert row is None or row[0] == "stale"
    restore_harbourline_documented(conn)
    with conn.cursor() as cur:
        cur.execute("SELECT id FROM incidents WHERE slug = 'harbourline-retail-2026'")
        incident_id = cur.fetchone()[0]
        cur.execute("DELETE FROM incident_versions WHERE incident_id = %s AND version > %s", (incident_id, before))
        cur.execute("UPDATE incidents SET current_revision = %s WHERE id = %s", (before, incident_id))
    conn.commit()
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT count(*) FROM assertions
            WHERE incident_id = (SELECT id FROM incidents WHERE slug = 'harbourline-retail-2026')
              AND predicate = 'initial_access' AND valid_to IS NULL AND status = 'active'
            """
        )
        assert cur.fetchone()[0] == 1
    conn.close()
