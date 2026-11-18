-- Only for the ephemeral PostgreSQL service in validate-foundation-db.yml.
\set ON_ERROR_STOP on
BEGIN;
DO $$
BEGIN
  IF current_database() <> 'uda_ci_only' THEN
    RAISE EXCEPTION 'Expected disposable uda_ci_only database';
  END IF;
END $$;

CREATE ROLE uda_ci_api LOGIN NOINHERIT PASSWORD 'disposable_ci_api_only';
GRANT anon, authenticated TO uda_ci_api;
INSERT INTO public.member_profiles (user_id, username)
VALUES
  ('11111111-1111-4111-8111-111111111111', 'test_alex'),
  ('22222222-2222-4222-8222-222222222222', 'test_jordan');
COMMIT;
