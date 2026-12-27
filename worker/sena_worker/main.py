from __future__ import annotations

import os
import time

from .db import connect
from .jobs import claim, fail, succeed


def run_fixtures() -> None:
    """Offline parser fixtures stay in worker tests. They are not published as incidents."""
    return


def loop() -> None:
    if os.environ.get("LIVE_FETCH_ENABLED", "false") == "true":
        raise SystemExit("live fetch remains disabled in this build")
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
