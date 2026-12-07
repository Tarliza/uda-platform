-- Disposable PostgreSQL only. Never run against hosted UDA.
DO $$ BEGIN
 IF current_database()<>'uda_ci_only' THEN RAISE EXCEPTION 'Not disposable CI'; END IF;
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
 ('00000000-0000-4000-8000-000000000001','pending_competency',false,'pending'),
 ('00000000-0000-4000-8000-000000000002','learner_competency',false,'active'),
 ('00000000-0000-4000-8000-000000000003','minor_competency',true,'active'),
 ('00000000-0000-4000-8000-000000000004','mentor_competency',false,'active'),
 ('00000000-0000-4000-8000-000000000005','operator_competency',false,'active'),
 ('00000000-0000-4000-8000-000000000006','unverified_assessor',false,'active');
INSERT INTO private.member_identity(user_id,date_of_birth,adult_verified_at,identity_verified_at)
VALUES
 ('00000000-0000-4000-8000-000000000002','1980-01-01',now(),now()),
 ('00000000-0000-4000-8000-000000000004','1980-01-01',now(),now()),
 ('00000000-0000-4000-8000-000000000005','1980-01-01',now(),now());
INSERT INTO private.role_assignments(user_id,role_key,scope_type) VALUES
 ('00000000-0000-4000-8000-000000000004','verified_mentor','global'),
 ('00000000-0000-4000-8000-000000000005','leadership_admin','global'),
 ('00000000-0000-4000-8000-000000000006','verified_mentor','global');
INSERT INTO public.learner_project_submissions(
 id,learner_id,pathway_key,project_key,evidence_text,attempt_number)
VALUES('10000000-0000-4000-8000-000000000001',
 '00000000-0000-4000-8000-000000000002',
 'web-development','first-web-page',
 'Synthetic rubric project explains the working button, keyboard behavior and repeatable testing method.',1);
INSERT INTO public.project_review_assignments(submission_id,mentor_id)
VALUES('10000000-0000-4000-8000-000000000001',
 '00000000-0000-4000-8000-000000000004');
DO $$ BEGIN
 IF has_table_privilege('authenticated','public.uda_project_rubric_assessments','UPDATE')
 OR has_table_privilege('authenticated','public.uda_project_independent_checks','INSERT')
 OR has_table_privilege('authenticated','public.uda_project_independent_checks','DELETE')
 THEN RAISE EXCEPTION 'Unsafe rubric or verification grants'; END IF;
END $$;

SET LOCAL ROLE authenticated;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000002');
DO $$ BEGIN
 BEGIN
  INSERT INTO public.uda_project_rubric_assessments(
   submission_id,reviewer_id,correctness,explanation,testing,accessibility,observations)
  VALUES('10000000-0000-4000-8000-000000000001',
   '00000000-0000-4000-8000-000000000002',true,true,true,true,
   'A learner must never approve their own project through the rubric interface.');
  RAISE EXCEPTION 'Learner impersonated reviewer';
 EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
END $$;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000006');
DO $$ BEGIN
 IF public.uda_current_user_is_verified_adult() OR private.current_uda_verified_mentor() THEN
  RAISE EXCEPTION 'Unverified assessor gained verified-adult or mentor eligibility';
 END IF;
 BEGIN
  INSERT INTO public.uda_project_rubric_assessments(
   submission_id,reviewer_id,correctness,explanation,testing,accessibility,observations)
  VALUES('10000000-0000-4000-8000-000000000001',
   '00000000-0000-4000-8000-000000000006',true,true,true,true,
   'An unverified reviewer must not record a private project assessment.');
  RAISE EXCEPTION 'Unverified assessor recorded rubric';
 EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
END $$;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000004');
INSERT INTO public.uda_project_rubric_assessments(
 id,submission_id,reviewer_id,correctness,explanation,testing,accessibility,observations)
VALUES('20000000-0000-4000-8000-000000000001',
 '10000000-0000-4000-8000-000000000001',
 '00000000-0000-4000-8000-000000000004',
 true,true,true,true,
 'The project includes a semantic heading, keyboard usable button, repeated test evidence and a clear explanation.');
DO $$ DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.uda_project_rubric_assessments;
 IF n<>1 THEN RAISE EXCEPTION 'Assigned mentor cannot see rubric'; END IF;
 BEGIN
  INSERT INTO public.uda_project_rubric_assessments(
    submission_id,reviewer_id,correctness,explanation,testing,accessibility,observations)
  VALUES('10000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000004',true,true,true,true,
    'A second rubric for the same attempt must not be inserted.');
  RAISE EXCEPTION 'Duplicate mentor rubric accepted';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN
  PERFORM public.check_uda_project_competency(
   '20000000-0000-4000-8000-000000000001','evidence_sufficient',
   'Reviewing my own rubric would bypass independence safeguards.',
   'UDA-VERIFICATION-000001');
  RAISE EXCEPTION 'Mentor independently verified their own rubric';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000005');
DO $$ DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.uda_project_rubric_assessments;
 IF n<>1 THEN RAISE EXCEPTION 'Authorized independent operator cannot see mentor rubric: %',n; END IF;
 SELECT count(*) INTO n FROM public.learner_project_submissions;
 IF n<>1 THEN RAISE EXCEPTION 'Authorized independent operator cannot see evidence: %',n; END IF;
END $$;
-- Simulate a truthful incomplete rubric. Independent staff must not mark it
-- sufficient, even if the submitted rationale and approval reference look valid.
RESET ROLE;
UPDATE public.uda_project_rubric_assessments SET testing=false
 WHERE id='20000000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000005');
DO $$ BEGIN
 BEGIN
  PERFORM public.check_uda_project_competency(
   '20000000-0000-4000-8000-000000000001','evidence_sufficient',
   'The rubric does not demonstrate adequate repeatable testing, so a sufficient decision must be rejected.',
   'UDA-VERIFICATION-REJECT001');
  RAISE EXCEPTION 'Incomplete rubric was incorrectly marked sufficient';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
UPDATE public.uda_project_rubric_assessments SET testing=true
 WHERE id='20000000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000005');
DO $$ BEGIN
 IF NOT public.check_uda_project_competency(
  '20000000-0000-4000-8000-000000000001','evidence_sufficient',
  'The separate check confirms the rubric evidence is adequately explained and testable, pending final governance.',
  'UDA-VERIFICATION-000002') THEN
  RAISE EXCEPTION 'Independent verification not saved';
 END IF;
 BEGIN
  PERFORM public.check_uda_project_competency(
   '20000000-0000-4000-8000-000000000001','evidence_sufficient',
   'The same assessment must never receive a second independent verification.',
   'UDA-VERIFICATION-000003');
  RAISE EXCEPTION 'Duplicate verification accepted';
 EXCEPTION WHEN unique_violation THEN NULL; END;
END $$;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000002');
DO $$ DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.uda_project_rubric_assessments;
 IF n<>1 THEN RAISE EXCEPTION 'Owner cannot read their rubric'; END IF;
 SELECT count(*) INTO n FROM public.uda_project_independent_checks;
 IF n<>1 THEN RAISE EXCEPTION 'Owner cannot read independent evidence check'; END IF;
END $$;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000001');
DO $$ DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.uda_project_rubric_assessments;
 IF n<>0 THEN RAISE EXCEPTION 'Pending user read rubrics'; END IF;
 SELECT count(*) INTO n FROM public.uda_project_independent_checks;
 IF n<>0 THEN RAISE EXCEPTION 'Pending user read checks'; END IF;
END $$;
RESET ROLE;
UPDATE public.project_review_assignments SET revoked_at=now()
WHERE submission_id='10000000-0000-4000-8000-000000000001'
 AND mentor_id='00000000-0000-4000-8000-000000000004';
SET LOCAL ROLE authenticated;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000004');
DO $$ DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.uda_project_rubric_assessments;
 IF n<>0 THEN RAISE EXCEPTION 'Revoked mentor retained rubric access'; END IF;
END $$;
-- A revoked independent operator must immediately lose the ability to
-- re-verify or write to any assessment, even with the same authenticated JWT.
RESET ROLE;
UPDATE private.role_assignments SET revoked_at=now()
 WHERE user_id='00000000-0000-4000-8000-000000000005'
   AND role_key='leadership_admin';
SET LOCAL ROLE authenticated;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000005');
DO $$ BEGIN
 IF public.current_uda_mentor_operator() THEN
  RAISE EXCEPTION 'Revoked operator still authorized';
 END IF;
 BEGIN
  PERFORM public.check_uda_project_competency(
   '20000000-0000-4000-8000-000000000001','further_work_required',
   'A previously authorized operator must not retain verification privileges after revocation.',
   'UDA-VERIFICATION-REVOKED');
  RAISE EXCEPTION 'Revoked operator used competency verification RPC';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
ROLLBACK;
SELECT 'PASS independent rubric, verification, owner visibility and reviewer revocation' AS result;
