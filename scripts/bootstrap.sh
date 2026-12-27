#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

postgres_listening() {
  if command -v pg_isready >/dev/null 2>&1; then
    pg_isready -h 127.0.0.1 -p 5432 -t 2 >/dev/null 2>&1
    return $?
  fi
  (exec 3<>/dev/tcp/127.0.0.1/5432) >/dev/null 2>&1
}

if postgres_listening; then
  echo "PostgreSQL is already listening on 5432; reusing it" >&2
elif command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
  docker compose up -d db
  for i in $(seq 1 40); do
    if docker compose exec -T db pg_isready -U sena_migrator -d sena >/dev/null 2>&1; then
      break
    fi
    sleep 1
  done
else
  echo "Docker is unavailable; expecting local PostgreSQL on 5432" >&2
fi

export DATABASE_URL="${DATABASE_URL:-postgresql://sena_migrator:local-migrator@127.0.0.1:5432/sena}"
export DATABASE_PUBLIC_URL="${DATABASE_PUBLIC_URL:-postgresql://sena_public:local-public@127.0.0.1:5432/sena}"
export DATABASE_COLLECTOR_URL="${DATABASE_COLLECTOR_URL:-postgresql://sena_collector:local-collector@127.0.0.1:5432/sena}"
export DATABASE_REVIEWER_URL="${DATABASE_REVIEWER_URL:-postgresql://sena_reviewer:local-reviewer@127.0.0.1:5432/sena}"
export DATABASE_REPORTING_URL="${DATABASE_REPORTING_URL:-postgresql://sena_reporting:local-reporting@127.0.0.1:5432/sena}"
export SESSION_SECRET="${SESSION_SECRET:-local-bootstrap-session}"
export OWNER_USERNAME="${OWNER_USERNAME:-owner}"
export OWNER_PASSWORD="${OWNER_PASSWORD:-local-owner-fixture}"
export LIVE_FETCH_ENABLED=false
export MODEL_PROVIDER=stub
export SENA_ENV=real

if [ ! -d apps/web/node_modules ]; then
  npm install --prefix apps/web
fi
if [ ! -d node_modules/pg ]; then
  npm install pg@8.16.3 --no-save
fi
if [ ! -d worker/.venv ]; then
  python3 -m venv worker/.venv
  worker/.venv/bin/pip install -q -r worker/requirements.txt
fi

node scripts/migrate.mjs up
node scripts/seed.mjs
if ! worker/.venv/bin/python scripts/import-taxonomy.py; then
  echo "Taxonomy import did not finish. Real-incident pages continue without claiming a new import." >&2
fi
node --input-type=module -e "
import { readFileSync } from 'node:fs';
import pg from 'pg';
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
await client.query(readFileSync('apps/web/data/real-incident-sources.sql', 'utf8'));
await client.query(readFileSync('apps/web/data/real-incidents.sql', 'utf8'));
await client.end();
"
node scripts/seed-acceptance.mjs

npm run build --prefix apps/web
if [ -f /tmp/sena-web.pid ]; then
  kill "$(cat /tmp/sena-web.pid)" >/dev/null 2>&1 || true
fi
pkill -f "next-server" >/dev/null 2>&1 || true
sleep 1
nohup npm run start --prefix apps/web >/tmp/sena-web.log 2>&1 &
echo $! >/tmp/sena-web.pid
for i in $(seq 1 40); do
  if curl -sf http://127.0.0.1:3000/api/health >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

echo "SENA real-incident app is ready at http://127.0.0.1:3000"
