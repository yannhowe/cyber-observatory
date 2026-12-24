from __future__ import annotations

import os

import psycopg


def connect(kind: str = "collector"):
    env = {
        "collector": "DATABASE_COLLECTOR_URL",
        "reviewer": "DATABASE_REVIEWER_URL",
        "reporting": "DATABASE_REPORTING_URL",
        "migrator": "DATABASE_URL",
    }[kind]
    default = {
        "collector": "postgresql://sena_collector:local-collector@127.0.0.1:5432/sena",
        "reviewer": "postgresql://sena_reviewer:local-reviewer@127.0.0.1:5432/sena",
        "reporting": "postgresql://sena_reporting:local-reporting@127.0.0.1:5432/sena",
        "migrator": "postgresql://sena_migrator:local-migrator@127.0.0.1:5432/sena",
    }[kind]
    return psycopg.connect(os.environ.get(env, default))
