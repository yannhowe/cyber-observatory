#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
export DATABASE_URL="${DATABASE_URL:-postgresql://sena_migrator:local-migrator@127.0.0.1:5432/sena}"
node scripts/seed-acceptance.mjs
node --test --test-concurrency=1 --test-timeout=30000 tests/*.test.mjs
PYTHONPATH=worker worker/.venv/bin/python -m pytest worker/tests -q
PYTHONPATH=worker worker/.venv/bin/python - <<'PY'
from sena_worker.db import connect
from sena_worker.pipeline import restore_harbourline_documented
conn = connect("reviewer")
restore_harbourline_documented(conn)
conn.close()
PY
node scripts/seed-acceptance.mjs
node tests/journeys.mjs
node tests/quality.mjs
./scripts/scan.sh
curl -sf http://127.0.0.1:3000/api/health
echo
curl -sf -o /dev/null -w "admin_anon:%{http_code}\n" http://127.0.0.1:3000/admin
curl -sf http://127.0.0.1:3000/incidents/dcs-card-centre-2026 | grep -q "DCS Card Centre"
test "$(curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:3000/incidents/harbourline-retail-2026)" = "404"
echo "verify complete"
