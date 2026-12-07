-- Disposable PostgreSQL test of a production-intended learner progress schema.
\set ON_ERROR_STOP on
DO $$ BEGIN
  IF current_database() <> 'uda_ci_only' THEN
    RAISE EXCEPTION 'Learner progress verification only allowed in uda_ci_only';
  END IF;
END $$;
BEGIN;
INSERT INTO auth.users(id) VALUES ('00000000-0000-4000-8000-000000000005')
ON CONFLICT DO NOTHING;
INSERT INTO auth.sessions(id,user_id) VALUES
('00000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000005')
ON CONFLICT DO NOTHING;
CREATE FUNCTION pg_temp.act(uid uuid) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 PERFORM set_config('request.jwt.claim.sub','',true);
 PERFORM set_config('request.jwt.claims',
   jsonb_build_object('sub',uid::text,'role','authenticated','session_id',uid::text)::text,true);
END $$;
INSERT INTO auth.sessions(id,user_id) SELECT id,id FROM auth.users ON CONFLICT DO NOTHING;
INSERT INTO public.member_profiles (user_id,username,account_status,is_minor)
VALUES
('00000000-0000-4000-8000-000000000001','pending_learner','pending',false),
('00000000-0000-4000-8000-000000000002','active_adult','active',false),
('00000000-0000-4000-8000-000000000003','active_minor','active',true),
('00000000-0000-4000-8000-000000000004','another_adult','active',false),
('00000000-0000-4000-8000-000000000005','unverified_adult','active',false);
INSERT INTO private.member_identity(user_id,date_of_birth,adult_verified_at,identity_verified_at)
VALUES
('00000000-0000-4000-8000-000000000002','1980-01-01',now(),now()),
('00000000-0000-4000-8000-000000000004','1980-01-01',now(),now());

DO $$ BEGIN
 IF NOT (SELECT relrowsecurity AND relforcerowsecurity FROM pg_class WHERE oid='public.learner_unit_progress'::regclass)
 OR has_table_privilege('anon','public.learner_unit_progress','SELECT')
 OR has_column_privilege('authenticated','public.learner_unit_progress','user_id','UPDATE')
 OR has_column_privilege('authenticated','public.learner_unit_progress','pathway_key','UPDATE')
 OR has_column_privilege('authenticated','public.learner_unit_progress','unit_key','UPDATE')
 THEN RAISE EXCEPTION 'Unsafe learner progress RLS or grants'; END IF;
END $$;

SET LOCAL ROLE authenticated;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000001');
DO $$ DECLARE n integer;
BEGIN
 INSERT INTO public.learner_unit_progress (user_id,pathway_key,unit_key,status)
 VALUES ('00000000-0000-4000-8000-000000000001','web-development','intro','completed');
 RAISE EXCEPTION 'Pending account was allowed to save progress';
EXCEPTION WHEN insufficient_privilege THEN NULL; WHEN check_violation THEN NULL;
END $$;
-- The insert might fail because of RLS policy violation; no rows may exist.
DO $$ BEGIN
 IF EXISTS (SELECT 1 FROM public.learner_unit_progress) THEN
   RAISE EXCEPTION 'Pending account sees progress';
 END IF;
END $$;

SELECT pg_temp.act('00000000-0000-4000-8000-000000000003');
DO $$ BEGIN
 INSERT INTO public.learner_unit_progress (user_id,pathway_key,unit_key,status)
 VALUES ('00000000-0000-4000-8000-000000000003','web-development','intro','completed');
 RAISE EXCEPTION 'Unapproved minor was allowed to save progress';
EXCEPTION WHEN insufficient_privilege THEN NULL; WHEN check_violation THEN NULL;
END $$;

SELECT pg_temp.act('00000000-0000-4000-8000-000000000005');
DO $$ DECLARE n integer;
BEGIN
 IF public.uda_current_user_is_verified_adult() THEN
   RAISE EXCEPTION 'Unverified adult passed eligibility probe';
 END IF;
 SELECT count(*) INTO n FROM public.learner_unit_progress;
 IF n<>0 THEN RAISE EXCEPTION 'Unverified adult read private progress'; END IF;
 BEGIN
  INSERT INTO public.learner_unit_progress (user_id,pathway_key,unit_key,status)
  VALUES ('00000000-0000-4000-8000-000000000005','web-development','intro','completed');
  RAISE EXCEPTION 'Unverified adult was allowed to save progress';
 EXCEPTION WHEN insufficient_privilege THEN NULL; WHEN check_violation THEN NULL;
 END;
END $$;

SELECT pg_temp.act('00000000-0000-4000-8000-000000000002');
INSERT INTO public.learner_unit_progress (user_id,pathway_key,unit_key,status)
VALUES ('00000000-0000-4000-8000-000000000002','web-development','intro','in_progress');
DO $$ DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.learner_unit_progress;
 IF n <> 1 THEN RAISE EXCEPTION 'Active owner could not read own progress'; END IF;
 BEGIN
  INSERT INTO public.learner_unit_progress (user_id,pathway_key,unit_key,status)
  VALUES ('00000000-0000-4000-8000-000000000004','web-development','intro','completed');
  RAISE EXCEPTION 'Cross-owner insert allowed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; WHEN check_violation THEN NULL; END;
 BEGIN
  INSERT INTO public.learner_unit_progress (user_id,pathway_key,unit_key,status)
  VALUES ('00000000-0000-4000-8000-000000000002','web-development','imaginary-unit','completed');
  RAISE EXCEPTION 'Invalid course key allowed';
 EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
  UPDATE public.learner_unit_progress SET revision=20 WHERE unit_key='intro';
  RAISE EXCEPTION 'Revision jump accepted';
 EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
UPDATE public.learner_unit_progress SET revision=1,status='completed'
WHERE user_id='00000000-0000-4000-8000-000000000002' AND revision=0;
DO $$ DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.learner_unit_progress
 WHERE status='completed' AND revision=1;
 IF n <> 1 THEN RAISE EXCEPTION 'Legitimate update failed'; END IF;
 UPDATE public.learner_unit_progress SET revision=2,status='completed'
 WHERE user_id='00000000-0000-4000-8000-000000000002' AND revision=0;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n <> 0 THEN RAISE EXCEPTION 'Stale revision update succeeded'; END IF;
END $$;

-- A trusted administrator revokes the active learner during the session.
-- The existing token must NOT continue to authorize reads or writes.
RESET ROLE;
UPDATE public.member_profiles SET account_status='suspended'
WHERE user_id='00000000-0000-4000-8000-000000000002';
DELETE FROM auth.sessions WHERE user_id='00000000-0000-4000-8000-000000000002';
UPDATE public.member_profiles SET account_status='active'
WHERE user_id='00000000-0000-4000-8000-000000000002';
SET LOCAL ROLE authenticated;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000002');
DO $$ DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.learner_unit_progress;
 IF n <> 0 THEN RAISE EXCEPTION 'Revoked member still reads progress'; END IF;
 UPDATE public.learner_unit_progress SET status='in_progress', revision=2
 WHERE user_id='00000000-0000-4000-8000-000000000002';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n <> 0 THEN RAISE EXCEPTION 'Revoked member still writes progress'; END IF;
 BEGIN
   INSERT INTO public.learner_unit_progress(user_id,pathway_key,unit_key,status)
   VALUES('00000000-0000-4000-8000-000000000002','web-development','html-content','in_progress');
   RAISE EXCEPTION 'Revoked member inserted progress';
 EXCEPTION WHEN insufficient_privilege THEN NULL; WHEN check_violation THEN NULL; END;
END $$;

SELECT pg_temp.act('00000000-0000-4000-8000-000000000004');
DO $$ DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.learner_unit_progress;
 IF n <> 0 THEN RAISE EXCEPTION 'Other adult read private progress'; END IF;
 UPDATE public.learner_unit_progress SET revision=2,status='completed'
 WHERE user_id='00000000-0000-4000-8000-000000000002';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n <> 0 THEN RAISE EXCEPTION 'Other adult changed learner progress'; END IF;
END $$;

SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claim.sub','',true);
DO $$ BEGIN
 BEGIN
   PERFORM user_id FROM public.learner_unit_progress;
   RAISE EXCEPTION 'Anonymous progress read allowed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
ROLLBACK;
SELECT 'PASS: own adult progress, pending/minor/other/anonymous denies, revision and unit checks' AS result;
