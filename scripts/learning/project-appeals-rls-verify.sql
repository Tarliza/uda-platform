-- Disposable database ONLY. Every test rolls back.
DO $$ BEGIN
 IF current_database()<>'uda_ci_only' THEN
  RAISE EXCEPTION 'Refusing to test appeals outside disposable CI';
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
('00000000-0000-4000-8000-000000000005'),
('00000000-0000-4000-8000-000000000006')
ON CONFLICT DO NOTHING;
INSERT INTO auth.sessions(id,user_id) SELECT id,id FROM auth.users ON CONFLICT DO NOTHING;
INSERT INTO public.member_profiles(user_id,username,is_minor,account_status) VALUES
 ('00000000-0000-4000-8000-000000000001','appeal_pending',false,'pending'),
 ('00000000-0000-4000-8000-000000000002','appeal_owner',false,'active'),
 ('00000000-0000-4000-8000-000000000003','appeal_minor',true,'active'),
 ('00000000-0000-4000-8000-000000000004','appeal_mentor',false,'active'),
 ('00000000-0000-4000-8000-000000000005','appeal_operator',false,'active'),
 ('00000000-0000-4000-8000-000000000006','appeal_unverified',false,'active');
 INSERT INTO private.member_identity(user_id,date_of_birth,adult_verified_at,identity_verified_at)
 VALUES
  ('00000000-0000-4000-8000-000000000002','1980-01-01',now(),now()),
  ('00000000-0000-4000-8000-000000000004','1980-01-01',now(),now()),
  ('00000000-0000-4000-8000-000000000005','1980-01-01',now(),now());
INSERT INTO private.role_assignments(user_id,role_key,scope_type) VALUES
 ('00000000-0000-4000-8000-000000000004','verified_mentor','global'),
 ('00000000-0000-4000-8000-000000000005','leadership_admin','global');
INSERT INTO public.learner_project_submissions(
 id,learner_id,pathway_key,project_key,evidence_text,attempt_number)
VALUES('10000000-0000-4000-8000-000000000001',
 '00000000-0000-4000-8000-000000000002',
 'web-development','first-web-page',
 'An accessible portfolio with an annotated button, keyboard test plan and a clear explanation of behavior.',1);
INSERT INTO public.project_review_assignments(submission_id,mentor_id)
VALUES('10000000-0000-4000-8000-000000000001',
 '00000000-0000-4000-8000-000000000004');
SET LOCAL ROLE authenticated;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000004');
INSERT INTO public.uda_project_rubric_assessments(
 id,submission_id,reviewer_id,correctness,explanation,testing,accessibility,observations)
VALUES('20000000-0000-4000-8000-000000000001',
 '10000000-0000-4000-8000-000000000001',
 '00000000-0000-4000-8000-000000000004',true,false,true,true,
 'The learner built a functional button and keyboard tests, but needs to explain their design decisions.');
SELECT pg_temp.act('00000000-0000-4000-8000-000000000005');
SELECT public.check_uda_project_competency(
 '20000000-0000-4000-8000-000000000001','further_work_required',
 'The rubric confirms working code but the written explanation is not sufficient for this practical attempt.',
 'UDA-APPEAL-CHECK-000001');

DO $$ BEGIN
 IF has_table_privilege('authenticated','public.uda_project_assessment_appeals','UPDATE') OR
    has_table_privilege('authenticated','public.uda_project_assessment_appeals','DELETE') THEN
  RAISE EXCEPTION 'Client could modify or erase immutable appeal';
 END IF;
END $$;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000002');
INSERT INTO public.uda_project_assessment_appeals(
 assessment_id,owner_id,reason)
VALUES('20000000-0000-4000-8000-000000000001',
 '00000000-0000-4000-8000-000000000002',
 'I would like another independent review of the explanation criterion because I included a written design note and video evidence.');
DO $$ DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.uda_project_assessment_appeals;
 IF n<>1 THEN RAISE EXCEPTION 'Owner cannot see their appeal'; END IF;
 BEGIN
  INSERT INTO public.uda_project_assessment_appeals(assessment_id,owner_id,reason)
  VALUES('20000000-0000-4000-8000-000000000001',
   '00000000-0000-4000-8000-000000000002',
   'A duplicate request for the same assessment must be rejected by the unique constraint.');
  RAISE EXCEPTION 'Duplicate appeal accepted';
 EXCEPTION WHEN unique_violation THEN NULL; END;
END $$;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000003');
DO $$ DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.uda_project_assessment_appeals;
 IF n<>0 THEN RAISE EXCEPTION 'Minor sees adult appeal'; END IF;
 BEGIN
  INSERT INTO public.uda_project_assessment_appeals(assessment_id,owner_id,reason)
  VALUES('20000000-0000-4000-8000-000000000001',
   '00000000-0000-4000-8000-000000000003',
   'A minor must not create an appeal against an adult learner project assessment.');
  RAISE EXCEPTION 'Minor forged adult appeal';
 EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
END $$;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000001');
DO $$ DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.uda_project_assessment_appeals;
 IF n<>0 THEN RAISE EXCEPTION 'Pending account sees appeal'; END IF;
END $$;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000006');
DO $$ DECLARE n integer;
BEGIN
 IF public.uda_current_user_is_verified_adult() THEN
  RAISE EXCEPTION 'Unverified adult passed appeal eligibility';
 END IF;
 SELECT count(*) INTO n FROM public.uda_project_assessment_appeals;
 IF n<>0 THEN RAISE EXCEPTION 'Unverified adult read private appeals'; END IF;
 BEGIN
  INSERT INTO public.uda_project_assessment_appeals(assessment_id,owner_id,reason)
  VALUES('20000000-0000-4000-8000-000000000001',
   '00000000-0000-4000-8000-000000000006',
   'An unverified adult must not submit an appeal about private project assessment evidence.');
  RAISE EXCEPTION 'Unverified adult submitted appeal';
 EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
END $$;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000004');
DO $$ DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.uda_project_assessment_appeals;
 IF n<>0 THEN RAISE EXCEPTION 'Original mentor sees private appeal'; END IF;
END $$;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000005');
DO $$ DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.uda_project_assessment_appeals;
 IF n<>1 THEN RAISE EXCEPTION 'Independent operator cannot read appeal queue'; END IF;
END $$;
RESET ROLE;
UPDATE private.role_assignments SET revoked_at=now()
 WHERE user_id='00000000-0000-4000-8000-000000000005'
   AND role_key='leadership_admin';
SET LOCAL ROLE authenticated;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000005');
DO $$ DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.uda_project_assessment_appeals;
 IF n<>0 THEN RAISE EXCEPTION 'Revoked operator sees appeal'; END IF;
END $$;
ROLLBACK;
SELECT 'PASS scoped, immutable appeals; owner-only requests, independent operator read, revocation' AS result;
