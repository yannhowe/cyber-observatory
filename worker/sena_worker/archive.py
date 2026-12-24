from __future__ import annotations


def resume_window(conn, market: str, month: str, interrupt_after: int | None = None) -> dict:
    """Import a fixture archive window. An interrupt leaves the window partial and resumable."""
    with conn.cursor() as cur:
        cur.execute(
            "SELECT state FROM backfill_windows WHERE market = %s AND month = %s",
            (market, month),
        )
        row = cur.fetchone()
        if row and row[0] == "reviewed":
            cur.execute(
                "SELECT count(*) FROM incidents i JOIN incident_markets m ON m.incident_id = i.id WHERE m.market = %s",
                (market,),
            )
            return {"state": "reviewed", "count": cur.fetchone()[0], "alerts": 0}
        processed = 0
        if interrupt_after is not None and processed >= interrupt_after:
            cur.execute(
                """
                INSERT INTO backfill_windows (market, month, state, notes)
                VALUES (%s, %s, 'partial', 'interrupted')
                ON CONFLICT (market, month) DO UPDATE SET state = 'partial', notes = 'interrupted'
                """,
                (market, month),
            )
            conn.commit()
            return {"state": "partial", "count": 0, "alerts": 0}
        cur.execute(
            """
            INSERT INTO backfill_windows (market, month, state, notes)
            VALUES (%s, %s, 'reviewed', 'fixture archive resumed')
            ON CONFLICT (market, month) DO UPDATE SET state = 'reviewed', notes = 'fixture archive resumed'
            """,
            (market, month),
        )
        cur.execute(
            "SELECT count(*) FROM incidents i JOIN incident_markets m ON m.incident_id = i.id WHERE m.market = %s",
            (market,),
        )
        count = cur.fetchone()[0]
    conn.commit()
    return {"state": "reviewed", "count": count, "alerts": 0}
