from __future__ import annotations

import random
from datetime import datetime, timedelta, timezone


def enqueue(conn, kind: str, key: str, payload: dict) -> None:
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO jobs (kind, idempotency_key, payload)
            VALUES (%s, %s, %s::jsonb)
            ON CONFLICT (idempotency_key) DO NOTHING
            """,
            (kind, key, __import__("json").dumps(payload)),
        )
    conn.commit()


def claim(conn, owner: str, lease_seconds: int = 30):
    with conn.cursor() as cur:
        cur.execute(
            """
            WITH due AS (
              SELECT id FROM jobs
              WHERE status IN ('queued', 'leased')
                AND available_at <= now()
                AND (lease_expires_at IS NULL OR lease_expires_at < now())
                AND status <> 'dead'
              ORDER BY available_at
              FOR UPDATE SKIP LOCKED
              LIMIT 1
            )
            UPDATE jobs j
            SET status = 'leased',
                lease_owner = %s,
                lease_expires_at = now() + (%s || ' seconds')::interval,
                attempt = attempt + 1
            FROM due
            WHERE j.id = due.id
            RETURNING j.id, j.kind, j.payload, j.attempt, j.max_attempts
            """,
            (owner, str(lease_seconds)),
        )
        row = cur.fetchone()
    conn.commit()
    return row


def succeed(conn, job_id) -> None:
    with conn.cursor() as cur:
        cur.execute(
            "UPDATE jobs SET status = 'succeeded', lease_owner = NULL, lease_expires_at = NULL WHERE id = %s",
            (job_id,),
        )
    conn.commit()


def fail(conn, job_id, attempt: int, max_attempts: int, error: str) -> None:
    with conn.cursor() as cur:
        if attempt >= max_attempts:
            cur.execute(
                """
                UPDATE jobs SET status = 'dead', dead_lettered_at = now(), last_error = %s,
                  lease_owner = NULL, lease_expires_at = NULL
                WHERE id = %s
                """,
                (error[:300], job_id),
            )
        else:
            delay = min(60, 2 ** attempt) + random.random()
            cur.execute(
                """
                UPDATE jobs SET status = 'queued', last_error = %s, lease_owner = NULL,
                  lease_expires_at = NULL, available_at = %s
                WHERE id = %s
                """,
                (error[:300], datetime.now(timezone.utc) + timedelta(seconds=delay), job_id),
            )
    conn.commit()
