CREATE TABLE metadata_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id uuid NOT NULL REFERENCES sources(id),
  canonical_url text NOT NULL,
  title text NOT NULL,
  language text NOT NULL,
  published_at timestamptz,
  content_hash text NOT NULL,
  source_role text NOT NULL,
  collected_at timestamptz NOT NULL DEFAULT now(),
  review_state text NOT NULL DEFAULT 'queued' CHECK (review_state IN ('queued','rejected')),
  UNIQUE (canonical_url, content_hash)
);

REVOKE ALL ON metadata_queue FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE ON metadata_queue TO sena_reviewer;
