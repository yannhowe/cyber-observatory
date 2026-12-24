#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
mkdir -p tmp
docker compose exec -T db pg_dump -U sena_migrator -d sena > tmp/sena-backup.sql
docker compose exec -T db psql -U sena_migrator -d postgres -c "DROP DATABASE IF EXISTS sena_restore;"
docker compose exec -T db psql -U sena_migrator -d postgres -c "CREATE DATABASE sena_restore;"
docker compose exec -T db psql -U sena_migrator -d sena_restore < tmp/sena-backup.sql >/tmp/sena-restore.log
SRC=$(docker compose exec -T db psql -U sena_migrator -d sena -tAc "SELECT count(*) FROM incidents")
DST=$(docker compose exec -T db psql -U sena_migrator -d sena_restore -tAc "SELECT count(*) FROM incidents")
FK=$(docker compose exec -T db psql -U sena_migrator -d sena_restore -tAc "SELECT count(*) FROM incident_markets m LEFT JOIN incidents i ON i.id = m.incident_id WHERE i.id IS NULL")
echo "source_incidents=$SRC restore_incidents=$DST orphan_markets=$FK"
test "$SRC" = "$DST"
test "$FK" = "0"
