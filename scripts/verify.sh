#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
export DATABASE_URL="${DATABASE_URL:-postgresql://sena_migrator:local-migrator@127.0.0.1:5432/sena}"
node --test --test-timeout=20000 tests/*.test.mjs
PYTHONPATH=worker worker/.venv/bin/python -m pytest worker/tests -q
node tests/journeys.mjs
curl -sf http://127.0.0.1:3000/api/health
echo
curl -sf -o /dev/null -w "admin_anon:%{http_code}\n" http://127.0.0.1:3000/admin
curl -sf http://127.0.0.1:3000/incidents/harbourline-retail-2026 | grep -q "Harbourline"
echo "verify complete"
