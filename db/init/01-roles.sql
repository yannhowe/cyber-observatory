-- Runs only on first empty Compose volume. Passwords are local fixtures.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sena_public') THEN
    CREATE ROLE sena_public LOGIN PASSWORD 'local-public';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sena_collector') THEN
    CREATE ROLE sena_collector LOGIN PASSWORD 'local-collector';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sena_reviewer') THEN
    CREATE ROLE sena_reviewer LOGIN PASSWORD 'local-reviewer';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'sena_reporting') THEN
    CREATE ROLE sena_reporting LOGIN PASSWORD 'local-reporting';
  END IF;
END$$;

ALTER ROLE sena_public SET sena.allow_demo = 'off';
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT CONNECT ON DATABASE sena TO sena_public, sena_collector, sena_reviewer, sena_reporting;
GRANT USAGE ON SCHEMA public TO sena_public, sena_collector, sena_reviewer, sena_reporting;
