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
INSERT INTO auth.users(id) VALUES ('00000000-0000-4000-8000-000000000005')
ON CONFLICT DO NOTHING;
INSERT INTO public.member_profiles(user_id,username,account_status,is_minor)
VALUES
 ('00000000-0000-4000-8000-000000000001','ci_active_alex','active',false),
 ('00000000-0000-4000-8000-000000000002','ci_active_bella','active',false),
 ('00000000-0000-4000-8000-000000000003','ci_pending','pending',false),
 ('00000000-0000-4000-8000-000000000004','ci_minor','active',true),
 ('00000000-0000-4000-8000-000000000005','ci_unverified','active',false);
INSERT INTO auth.sessions(id,user_id) VALUES
 ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001'),
 ('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002'),
 ('00000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000005')
ON CONFLICT DO NOTHING;
INSERT INTO private.member_identity(user_id,date_of_birth,adult_verified_at,identity_verified_at)
VALUES
 ('00000000-0000-4000-8000-000000000001','1980-01-01',now(),now()),
 ('00000000-0000-4000-8000-000000000002','1980-01-01',now(),now());
