from __future__ import annotations

import os
from decimal import Decimal


def monthly_ceiling() -> Decimal:
    return Decimal(os.environ.get("MONTHLY_BUDGET_USD", "19"))


def reserve(conn, provider: str, model: str, amount: Decimal) -> str | None:
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT COALESCE(SUM(CASE WHEN status = 'reserved' THEN reserved_usd
                                     WHEN status = 'reconciled' THEN COALESCE(actual_usd, reserved_usd)
                                     ELSE 0 END), 0)
            FROM usage_ledger
            WHERE created_at >= date_trunc('month', now())
            """
        )
        spent = Decimal(cur.fetchone()[0])
        if spent + amount > monthly_ceiling():
            cur.execute(
                """
                INSERT INTO usage_ledger (provider, model, reserved_usd, status)
                VALUES (%s, %s, %s, 'blocked')
                """,
                (provider, model, amount),
            )
            conn.commit()
            return None
        cur.execute(
            """
            INSERT INTO usage_ledger (provider, model, reserved_usd, status)
            VALUES (%s, %s, %s, 'reserved') RETURNING id
            """,
            (provider, model, amount),
        )
        ledger_id = cur.fetchone()[0]
    conn.commit()
    return str(ledger_id)


def reconcile(conn, ledger_id: str, actual: Decimal) -> None:
    with conn.cursor() as cur:
        cur.execute(
            "UPDATE usage_ledger SET actual_usd = %s, status = 'reconciled' WHERE id = %s",
            (actual, ledger_id),
        )
    conn.commit()
