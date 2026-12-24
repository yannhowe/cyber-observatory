-- Production sessions must set sena.allow_demo=off. Demo rows then disappear from public views.
CREATE OR REPLACE FUNCTION reject_demo_in_production() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF current_setting('sena.allow_demo', true) = 'off' AND NEW.is_demo THEN
    RAISE EXCEPTION 'production rejects demo rows';
  END IF;
  RETURN NEW;
END
$$;
