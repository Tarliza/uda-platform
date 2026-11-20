-- Exercises the actual reviewed member_profiles RLS policy and column grants.
-- Synthetic UUIDs and values, in a disposable Postgres database ONLY.
\set ON_ERROR_STOP on
DO $$ BEGIN
  IF current_database() <> 'uda_ci_only' THEN
    RAISE EXCEPTION 'RLS tests must only run in uda_ci_only';
  END IF;
END $$;
BEGIN;
INSERT INTO public.member_profiles (user_id,username,account_status,is_minor) VALUES
  ('11111111-1111-4111-8111-111111111111','pending_student','pending',true),
  ('22222222-2222-4222-8222-222222222222','active_student','active',false);

DO $$ BEGIN
  IF NOT has_column_privilege('authenticated','public.member_profiles','username','UPDATE')
    OR has_column_privilege('authenticated','public.member_profiles','account_status','UPDATE')
    OR has_column_privilege('authenticated','public.member_profiles','is_minor','UPDATE')
    OR has_table_privilege('anon','public.member_profiles','SELECT')
  THEN RAISE EXCEPTION 'Member privilege grants do not match required boundaries'; END IF;
END $$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
DO $$ DECLARE rows_changed integer;
BEGIN
  UPDATE public.member_profiles SET username='bad_pending'
    WHERE user_id='11111111-1111-4111-8111-111111111111';
  GET DIAGNOSTICS rows_changed = ROW_COUNT;
  IF rows_changed <> 0 THEN
    RAISE EXCEPTION 'Pending user updated their username';
  END IF;
  UPDATE public.member_profiles SET username='bad_cross_account'
    WHERE user_id='22222222-2222-4222-8222-222222222222';
  GET DIAGNOSTICS rows_changed = ROW_COUNT;
  IF rows_changed <> 0 THEN
    RAISE EXCEPTION 'Pending user updated other account username';
  END IF;
END $$;

SELECT set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
DO $$ DECLARE rows_changed integer;
BEGIN
  UPDATE public.member_profiles SET username='active_renamed'
    WHERE user_id='22222222-2222-4222-8222-222222222222'
      AND account_status='active';
  GET DIAGNOSTICS rows_changed = ROW_COUNT;
  IF rows_changed <> 1 THEN
    RAISE EXCEPTION 'Active user cannot update own username';
  END IF;
  UPDATE public.member_profiles SET username='cross_deny'
    WHERE user_id='11111111-1111-4111-8111-111111111111';
  GET DIAGNOSTICS rows_changed = ROW_COUNT;
  IF rows_changed <> 0 THEN
    RAISE EXCEPTION 'Active user could change pending account';
  END IF;
  BEGIN
    UPDATE public.member_profiles SET account_status='active'
      WHERE user_id='22222222-2222-4222-8222-222222222222';
    RAISE EXCEPTION 'Status change was not blocked';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    UPDATE public.member_profiles SET is_minor=false
      WHERE user_id='22222222-2222-4222-8222-222222222222';
    RAISE EXCEPTION 'Minor flag change was not blocked';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

SELECT set_config('request.jwt.claim.sub','33333333-3333-4333-8333-333333333333',true);
DO $$ DECLARE rows_changed integer;
BEGIN
  UPDATE public.member_profiles SET username='not_provisioned'
    WHERE user_id='22222222-2222-4222-8222-222222222222';
  GET DIAGNOSTICS rows_changed = ROW_COUNT;
  IF rows_changed <> 0 THEN
    RAISE EXCEPTION 'Unprovisioned account updated profile';
  END IF;
END $$;

SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claim.sub','',true);
DO $$
BEGIN
  BEGIN
    PERFORM username FROM public.member_profiles;
    RAISE EXCEPTION 'Anonymous read was permitted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    UPDATE public.member_profiles SET username='anon_change';
    RAISE EXCEPTION 'Anonymous update was permitted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
ROLLBACK;
SELECT 'PASS: only active owner can update username, all forbidden paths denied' AS result;
