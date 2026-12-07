-- Disposable PostgreSQL only. Every test rolls back.
\set ON_ERROR_STOP on
DO $$ BEGIN
 IF current_database()<>'uda_ci_only' THEN
  RAISE EXCEPTION 'Refusing to test evidence eligibility outside disposable CI';
 END IF;
END $$;
BEGIN;
CREATE FUNCTION pg_temp.act(uid uuid) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 PERFORM set_config('request.jwt.claim.sub','',true);
 PERFORM set_config('request.jwt.claims',
   jsonb_build_object('sub',uid::text,'role','authenticated','session_id',uid::text)::text,true);
END $$;
INSERT INTO auth.users(id) VALUES
 ('00000000-0000-4000-8000-000000000007'),
 ('00000000-0000-4000-8000-000000000008')
ON CONFLICT DO NOTHING;
INSERT INTO auth.sessions(id,user_id) SELECT id,id FROM auth.users ON CONFLICT DO NOTHING;
INSERT INTO public.member_profiles(user_id,username,account_status,is_minor) VALUES
 ('00000000-0000-4000-8000-000000000007','verified_evidence','active',false),
 ('00000000-0000-4000-8000-000000000008','unverified_evidence','active',false);
INSERT INTO private.member_identity(user_id,date_of_birth,adult_verified_at,identity_verified_at)
VALUES ('00000000-0000-4000-8000-000000000007','1980-01-01',now(),now());
INSERT INTO public.learner_project_submissions(
 id,learner_id,pathway_key,project_key,evidence_text,attempt_number)
VALUES('10000000-0000-4000-8000-000000000007',
 '00000000-0000-4000-8000-000000000007',
 'web-development','first-web-page',
 'Synthetic private evidence verifies owner-only reservation and confirmation.',1);

SET LOCAL ROLE authenticated;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000007');
DO $$ BEGIN
 IF NOT public.uda_current_user_is_verified_adult() THEN
  RAISE EXCEPTION 'Verified adult failed evidence eligibility';
 END IF;
END $$;
SELECT public.reserve_uda_project_file('10000000-0000-4000-8000-000000000007') AS reserved_key \gset
RESET ROLE;
INSERT INTO storage.objects(bucket_id,name)
VALUES('uda-project-evidence-private',:'reserved_key');
SET LOCAL ROLE authenticated;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000007');
DO $$ BEGIN
 IF NOT public.confirm_uda_project_file('10000000-0000-4000-8000-000000000007') THEN
  RAISE EXCEPTION 'Verified adult could not confirm private evidence';
 END IF;
 IF (SELECT count(*) FROM public.uda_project_file_slots)<>1 THEN
  RAISE EXCEPTION 'Verified adult cannot read own private evidence reservation';
 END IF;
 INSERT INTO public.uda_project_evidence_deletion_requests(
  submission_id,owner_id,reason,status)
 VALUES('10000000-0000-4000-8000-000000000007',
  '00000000-0000-4000-8000-000000000007',
  'Please review this synthetic evidence file removal request.', 'pending_review');
END $$;

SELECT pg_temp.act('00000000-0000-4000-8000-000000000008');
DO $$ BEGIN
 IF public.uda_current_user_is_verified_adult() THEN
  RAISE EXCEPTION 'Unverified adult passed evidence eligibility';
 END IF;
 IF public.confirm_uda_project_file('10000000-0000-4000-8000-000000000007') THEN
  RAISE EXCEPTION 'Unverified adult confirmed private evidence';
 END IF;
 IF (SELECT count(*) FROM public.uda_project_file_slots)<>0 THEN
  RAISE EXCEPTION 'Unverified adult read another learner reservation';
 END IF;
 BEGIN
  PERFORM public.reserve_uda_project_file('10000000-0000-4000-8000-000000000007');
  RAISE EXCEPTION 'Unverified adult reserved private evidence';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN
  INSERT INTO public.uda_project_evidence_deletion_requests(
   submission_id,owner_id,reason,status)
  VALUES('10000000-0000-4000-8000-000000000007',
   '00000000-0000-4000-8000-000000000008',
   'An unverified account cannot request removal of private evidence.', 'pending_review');
  RAISE EXCEPTION 'Unverified adult requested private evidence removal';
 EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
END $$;
ROLLBACK;
SELECT 'PASS verified adult evidence reservation, confirmation, removal request; unverified adult denied' AS result;
