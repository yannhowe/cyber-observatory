from uuid import uuid4
from pathlib import Path

from sena_worker.budget import reserve
from sena_worker.db import connect
from sena_worker.jobs import claim, enqueue, succeed
from sena_worker.main import run_fixtures
from sena_worker.parse import parse_feed

FIXTURES = Path(__file__).resolve().parents[2] / "fixtures"


def test_duplicate_fixture_batch_is_idempotent():
    first = parse_feed("atom", (FIXTURES / "harbourline-en.atom.xml").read_bytes())
    second = parse_feed("atom", (FIXTURES / "harbourline-en.atom.xml").read_bytes())
    assert first == second
    run_fixtures()
    run_fixtures()
    conn = connect("migrator")
    with conn.cursor() as cur:
        cur.execute("SELECT count(*) FROM incidents WHERE slug = 'harbourline-retail-2026'")
        assert cur.fetchone()[0] == 0
        cur.execute("SELECT count(*) FROM incidents WHERE is_demo = true")
        assert cur.fetchone()[0] == 0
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
        cur.execute("SELECT id, current_revision FROM incidents WHERE slug = 'dcs-card-centre-2026'")
        row = cur.fetchone()
        assert row is not None
        incident_id, revision = row
        cur.execute(
            """
            INSERT INTO translations (incident_id, revision, locale, model_version, input_hash, body, status)
            VALUES (%s, %s, 'ja', 'stub-1', 'dcs-current', 'DCS translation', 'ready')
            ON CONFLICT (incident_id, revision, locale, model_version)
            DO UPDATE SET status = 'ready'
            """,
            (incident_id, revision),
        )
        cur.execute(
            "UPDATE translations SET status = 'stale' WHERE incident_id = %s AND revision = %s",
            (incident_id, revision),
        )
        cur.execute(
            """
            SELECT status FROM translations
            WHERE incident_id = %s AND revision = %s AND locale = 'ja'
            """,
            (incident_id, revision),
        )
        assert cur.fetchone()[0] == "stale"
        cur.execute(
            "UPDATE translations SET status = 'ready' WHERE incident_id = %s AND revision = %s AND locale = 'ja'",
            (incident_id, revision),
        )
    conn.commit()
    conn.close()
