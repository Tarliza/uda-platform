-- Disposable PostgREST fixture for exact UDA learning RLS tests.
\set ON_ERROR_STOP on
DO $$ BEGIN
 IF current_database() <> 'uda_ci_only' THEN
  RAISE EXCEPTION 'PostgREST fixture forbidden outside isolated uda_ci_only';
 END IF;
END $$;
CREATE ROLE uda_ci_progress_api LOGIN NOINHERIT PASSWORD 'disposable_progress_only';
GRANT anon, authenticated TO uda_ci_progress_api;
GRANT USAGE ON SCHEMA public TO authenticated;
INSERT INTO public.member_profiles(user_id,username,account_status,is_minor)
VALUES
 ('00000000-0000-4000-8000-000000000001','ci_active_alex','active',false),
 ('00000000-0000-4000-8000-000000000002','ci_active_bella','active',false),
 ('00000000-0000-4000-8000-000000000003','ci_pending','pending',false),
 ('00000000-0000-4000-8000-000000000004','ci_minor','active',true);
