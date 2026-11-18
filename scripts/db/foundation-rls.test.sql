-- UDA temporary PostgreSQL RLS regression tests.
-- Runs only in a fresh disposable CI database. Does not change Supabase.
\set ON_ERROR_STOP on
-- This test deliberately changes synthetic profiles within a transaction.
-- Refuse to run on any database except the disposable CI-only instance.
DO $$ BEGIN
  IF current_database() <> 'uda_ci_only' THEN
    RAISE EXCEPTION 'UDA RLS tests require the disposable uda_ci_only database';
  END IF;
END $$;
BEGIN;
-- As the test owner, seed synthetic profiles only, never real identities.
INSERT INTO public.member_profiles (user_id,username,account_status)
VALUES
 ('11111111-1111-4111-8111-111111111111','test_alex','pending'),
 ('22222222-2222-4222-8222-222222222222','test_jordan','active');

-- The protected identity and roles table must not be accessible to members.
DO $$
BEGIN
  IF has_table_privilege('authenticated','private.member_identity','SELECT') OR
     has_table_privilege('authenticated','private.role_assignments','SELECT') OR
     has_table_privilege('anon','public.member_profiles','SELECT') OR
     has_column_privilege('authenticated','public.member_profiles','account_status','UPDATE') OR
     has_column_privilege('authenticated','public.member_profiles','is_minor','UPDATE')
  THEN RAISE EXCEPTION 'UDA identity ACL boundary failed'; END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid='public.member_profiles'::regclass)
     OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid='private.member_identity'::regclass)
     OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid='private.role_assignments'::regclass)
  THEN RAISE EXCEPTION 'UDA table RLS not enabled'; END IF;
END $$;

-- Imitate an ordinary authenticated user, not a service-role request.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
DO $$
DECLARE n int;
BEGIN
  SELECT count(*) INTO n FROM public.member_profiles;
  IF n <> 1 THEN RAISE EXCEPTION 'Pending member cannot read exactly own profile: %',n; END IF;
  SELECT count(*) INTO n FROM public.member_profiles WHERE username='test_jordan';
  IF n <> 0 THEN RAISE EXCEPTION 'Cross-member read allowed'; END IF;
  UPDATE public.member_profiles SET username='should_not_update' WHERE username='test_alex';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'Pending member username update allowed'; END IF;
  UPDATE public.member_profiles SET username='unauthorized' WHERE username='test_jordan';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'Cross-member profile update allowed'; END IF;
  BEGIN
    PERFORM user_id FROM private.member_identity;
    RAISE EXCEPTION 'Private identity was accessible';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM id FROM private.role_assignments;
    RAISE EXCEPTION 'Private role assignments were accessible';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    UPDATE public.member_profiles SET account_status='active' WHERE username='test_alex';
    RAISE EXCEPTION 'Account status change was permitted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

-- The active user can update only their username on their own row.
SELECT set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
DO $$
DECLARE n int;
BEGIN
  UPDATE public.member_profiles SET username='test_jordan_new' WHERE username='test_jordan';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN RAISE EXCEPTION 'Active user could not update own username'; END IF;
  UPDATE public.member_profiles SET username='cross_update' WHERE username='test_alex';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'Active user could alter another profile'; END IF;
END $$;

-- A signed-in identity with no provisioned profile has an empty workspace.
SELECT set_config('request.jwt.claim.sub','33333333-3333-4333-8333-333333333333',true);
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.member_profiles) THEN
    RAISE EXCEPTION 'Unprovisioned identity received a member profile';
  END IF;
END $$;

-- Anonymous claims without any authenticated role must not see profiles.
RESET ROLE;
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claim.sub','',true);
DO $$
BEGIN
  BEGIN
    PERFORM user_id FROM public.member_profiles;
    RAISE EXCEPTION 'Anonymous read of member profiles allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
ROLLBACK;
SELECT 'UDA disposable foundation RLS tests passed' AS result;
