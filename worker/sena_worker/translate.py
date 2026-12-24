from __future__ import annotations

LOCALES = ["zh-Hans", "zh-Hant", "ja", "ko", "th", "id", "ms", "vi", "fil"]


def cache_translation(conn, incident_id, revision: int, locale: str, body: str) -> None:
    if locale not in LOCALES:
        raise ValueError("unsupported locale")
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO translations (incident_id, revision, locale, model_version, input_hash, body, status)
            VALUES (%s, %s, %s, 'stub-1', %s, %s, 'ready')
            ON CONFLICT (incident_id, revision, locale, model_version)
            DO UPDATE SET body = EXCLUDED.body, status = 'ready'
            """,
            (incident_id, revision, locale, f"{incident_id}:{revision}:{locale}", body),
        )
    conn.commit()


def withdraw_stale(conn, incident_id, current_revision: int) -> int:
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE translations SET status = 'stale'
            WHERE incident_id = %s AND revision < %s AND status = 'ready'
            """,
            (incident_id, current_revision),
        )
        changed = cur.rowcount
    conn.commit()
    return changed
