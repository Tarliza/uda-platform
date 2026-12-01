-- Disposable CI-only identity setup for profile update authorization.
-- Must NEVER execute against hosted Supabase or a database with real users.
\set ON_ERROR_STOP on
DO $$ BEGIN
  IF current_database() <> 'uda_ci_only' THEN
    RAISE EXCEPTION 'Refusing to create test roles outside disposable uda_ci_only';
  END IF;
END $$;

CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN;
CREATE SCHEMA auth;
GRANT USAGE ON SCHEMA auth TO authenticated;
CREATE TABLE auth.users (id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $fn$
 SELECT NULLIF(current_setting('request.jwt.claim.sub', true),'')::uuid;
$fn$;
GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;
INSERT INTO auth.users(id) VALUES
 ('11111111-1111-4111-8111-111111111111'),
 ('22222222-2222-4222-8222-222222222222'),
 ('33333333-3333-4333-8333-333333333333');
