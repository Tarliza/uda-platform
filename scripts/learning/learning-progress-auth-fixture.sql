-- Disposable-only helper; requires the isolated CI database with synthetic roles.
\set ON_ERROR_STOP on
DO $$ BEGIN
  IF current_database() <> 'uda_ci_only' THEN
    RAISE EXCEPTION 'Refusing to initialize an Auth fixture outside uda_ci_only';
  END IF;
END $$;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $fn$
 SELECT COALESCE(\n  NULLIF(current_setting('request.jwt.claim.sub',true),''),\n  NULLIF(current_setting('request.jwt.claims',true),'')::jsonb ->> 'sub'\n )::uuid;
$fn$;
GRANT USAGE ON SCHEMA auth TO authenticated;
GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;
