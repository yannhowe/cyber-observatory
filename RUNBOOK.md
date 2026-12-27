# Operations and recovery

The public Pages site is a static export from `apps/observatory`. Local commands below still cover `apps/web`, PostgreSQL bootstrap, and verification. Hosted Pages and `ci / verify` do not start PostgreSQL.



Implement and document exact commands for local setup, migrations, seeds, tests, worker replay, isolated restore, CI, deployment and rollback. Provide .env.example with placeholders. Keep private keys outside web bundles and backups. Record provider configuration and minimum roles without credentials.

- Show fetch freshness, queue age, dead letters, failure rate, source gaps, model costs and backup status in admin. Persistent technical faults open deduplicated private GitHub Issues only when enabled. Redact content and secrets. In demo use a fake sink.
- On source failure back off, preserve cursor, test a permitted sample, then replay from last success. During model failure queue work and keep affected content unpublished.
- On incorrect publication withdraw affected claims, invalidate public surfaces, review evidence, apply a revision and publish a correction. Preserve internal audit history.
- Schedule daily encrypted backups to independent storage within budget. Keep keys separately. Restore monthly into an isolated database and check row counts, foreign keys, access rules and sample public records. Log restoration time. If unaffordable, flag the unmet gate and present an alternative for owner decision.
- Use CI checks, preview environments, reversible migrations and an owner-approved first release. Implement automated deployments after activation. Roll back incompatible builds, pause writers if necessary and verify health before resuming.

## Local commands

Bootstrap:

```bash
./scripts/bootstrap.sh
```

Verify:

```bash
./scripts/verify.sh
```

Migrations and rollback:

```bash
node scripts/migrate.mjs up
node scripts/migrate.mjs down
```

Official taxonomy import, without credentials:

```bash
worker/.venv/bin/python scripts/import-taxonomy.py
```

The pin file is `taxonomy/pins.json`. If `.cache/taxonomy` already holds a file, import reads that cache and can run offline. A failed download with no cache is recorded as a gap. The importer does not record a release that did not load. Fixture frameworks stay labelled fixture.

Worker parser fixtures stay in `fixtures/` and `worker/tests`. They are not published as incidents.

Report generation and isolated restore:

```bash
node scripts/reports.mjs
./scripts/restore-drill.sh
./scripts/scan.sh
```

Local `./scripts/bootstrap.sh` reuses PostgreSQL already listening on port 5432. Before loading `apps/web/data/real-incidents.sql`, it inserts the cited publisher source rows in `apps/web/data/real-incident-sources.sql`, because a clean database does not run live collection. Local `./scripts/verify.sh` runs serial acceptance tests, worker tests, Playwright journeys, pixel-diff visual regression, axe, secret scanning, dependency scanning, and the lightweight observatory `validate-data` check. Hosted `ci / verify` checks the static observatory export, tests, Pages build, and secret scan. It does not start PostgreSQL or scan container images. Secret scan still fails on matches.

Local app: http://127.0.0.1:3000. Owner console uses `OWNER_USERNAME` and `OWNER_PASSWORD` from `.env.example`.

The hosted copy reads the one-time snapshot at `apps/web/data/observatory-snapshot.sql`. Set `SENA_USE_SNAPSHOT=1` to serve that snapshot without the local PostgreSQL database. The snapshot holds schema, official sources, CVE lookup metadata and collected metadata titles. It then loads `apps/web/data/real-incidents.sql`. The snapshot does not include fictional demo incidents, full article text or the full taxonomy term table.

Official-feed health check and metadata collection:

```bash
worker/.venv/bin/python scripts/check-sources.py
worker/.venv/bin/python scripts/collect-metadata.py
```

Production deploy, encrypted offsite backup and live source enablement stay blocked until owner approval. CI is defined in `.github/workflows/ci.yml` and was not executed on a hosted runner in this environment.
