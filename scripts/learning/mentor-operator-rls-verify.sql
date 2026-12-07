-- Must run ONLY within synthetic disposable uda_ci_only database.
DO $$ BEGIN
 IF current_database()<>'uda_ci_only' THEN
  RAISE EXCEPTION 'Refuse trusted mentor operator test on any other database';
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
 ('00000000-0000-4000-8000-000000000001','pending_admin',false,'pending'),
 ('00000000-0000-4000-8000-000000000002','review_learner',false,'active'),
 ('00000000-0000-4000-8000-000000000003','review_minor',true,'active'),
 ('00000000-0000-4000-8000-000000000004','review_mentor',false,'active'),
 ('00000000-0000-4000-8000-000000000005','review_operator',false,'active'),
 ('00000000-0000-4000-8000-000000000006','unverified_operator',false,'active');
INSERT INTO private.member_identity(user_id,date_of_birth,adult_verified_at,identity_verified_at)
VALUES
 ('00000000-0000-4000-8000-000000000002','1980-01-01',now(),now()),
 ('00000000-0000-4000-8000-000000000004','1980-01-01',now(),now()),
 ('00000000-0000-4000-8000-000000000005','1980-01-01',now(),now());
INSERT INTO private.role_assignments(user_id,role_key,scope_type)
 VALUES('00000000-0000-4000-8000-000000000004','verified_mentor','global'),
       ('00000000-0000-4000-8000-000000000005','leadership_admin','global'),
       ('00000000-0000-4000-8000-000000000006','leadership_admin','global');
INSERT INTO public.learner_project_submissions
 (id,learner_id,pathway_key,project_key,evidence_text,attempt_number)
VALUES('10000000-0000-4000-8000-000000000001',
 '00000000-0000-4000-8000-000000000002',
 'web-development','first-web-page',
 'Synthetic learner portfolio includes an accessible heading and a tested button with keyboard activation.',1);

DO $$ BEGIN
 IF has_table_privilege('authenticated','private.uda_mentor_operator_decisions','SELECT')
  OR has_table_privilege('authenticated','private.uda_mentor_operator_decisions','INSERT')
  OR has_table_privilege('authenticated','public.project_review_assignments','INSERT')
 THEN RAISE EXCEPTION 'Staff authorization unexpectedly granted ordinary table privileges'; END IF;
END $$;

SET LOCAL ROLE authenticated;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000002');
DO $$ BEGIN
 IF public.current_uda_mentor_operator() THEN
  RAISE EXCEPTION 'Ordinary learner identified as operator';
 END IF;
 BEGIN
  PERFORM public.operate_uda_mentor_assignment(
    '10000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000004','assigned',
    'Learner is attempting to appoint their own reviewer.',
    'UDA-REVIEW-000001');
  RAISE EXCEPTION 'Learner forged a mentor assignment';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;

SELECT pg_temp.act('00000000-0000-4000-8000-000000000005');
DO $$ DECLARE outcome text;
BEGIN
 IF NOT public.current_uda_mentor_operator() THEN
  RAISE EXCEPTION 'Trusted operator permission denied';
 END IF;
 BEGIN
  PERFORM public.operate_uda_mentor_assignment(
    '10000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000004','assigned',
    'Approval reference must be validated by the SQL function.',
    'UNVERIFIED');
  RAISE EXCEPTION 'Invalid approval reference was accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
 BEGIN
  PERFORM public.operate_uda_mentor_assignment(
    '10000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000005','assigned',
    'An operator cannot assign themselves as a mentor.',
    'UDA-REVIEW-SELF001');
  RAISE EXCEPTION 'Operator assigned themselves';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 outcome:=public.operate_uda_mentor_assignment(
    '10000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000004','assigned',
    'Vetting complete, no conflict disclosed, approved for isolated evidence review.',
    'UDA-REVIEW-000002');
 IF outcome<>'assigned' THEN RAISE EXCEPTION 'Assignment operation failed'; END IF;
 BEGIN
  PERFORM public.operate_uda_mentor_assignment(
    '10000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000004','assigned',
    'This second assignment must fail rather than create another review.',
    'UDA-REVIEW-000003');
  RAISE EXCEPTION 'Duplicate assignment permitted';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN
  PERFORM public.operate_uda_mentor_assignment(
    '10000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000002','assigned',
    'An operator still cannot assign a learner to their own project.',
    'UDA-REVIEW-000004');
  RAISE EXCEPTION 'Self review permitted';
 EXCEPTION WHEN check_violation THEN NULL; END;
 outcome:=public.operate_uda_mentor_assignment(
    '10000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000004','revoked',
    'The assignment has ended and access must cease immediately.',
    'UDA-REVIEW-000005');
 IF outcome<>'revoked' THEN RAISE EXCEPTION 'Revocation operation failed'; END IF;
END $$;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000006');
DO $$ BEGIN
 IF public.current_uda_mentor_operator() THEN
  RAISE EXCEPTION 'Unverified adult obtained operator eligibility';
 END IF;
 BEGIN
  PERFORM public.operate_uda_mentor_assignment(
    '10000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000004','assigned',
    'An unverified adult cannot perform private mentor operations.',
    'UDA-REVIEW-UNVERIFIED');
  RAISE EXCEPTION 'Unverified operator was authorized';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
DO $$ DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM private.uda_mentor_operator_decisions
 WHERE operator_id='00000000-0000-4000-8000-000000000005';
 IF n<>2 THEN RAISE EXCEPTION 'Operator decision audit incomplete: %',n; END IF;
 IF (SELECT count(*) FROM private.uda_mentor_operator_decisions WHERE approval_reference ~ '^UDA-REVIEW-[0-9]{6}$')<>2 THEN
  RAISE EXCEPTION 'Missing approval references'; END IF;
 SELECT count(*) INTO n FROM private.uda_project_review_assignment_events
 WHERE submission_id='10000000-0000-4000-8000-000000000001';
 IF n<>2 THEN RAISE EXCEPTION 'Assignment event audit incomplete: %',n; END IF;
END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000005');
DO $$ BEGIN
 BEGIN
  PERFORM public.operate_uda_mentor_assignment(
    '10000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000004','revoked',
    'A repeated revocation cannot produce a second operator audit record.',
    'UDA-REVIEW-000006');
  RAISE EXCEPTION 'Repeat revocation was allowed';
 EXCEPTION WHEN invalid_parameter_value THEN NULL; END;
END $$;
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
  PERFORM public.operate_uda_mentor_assignment(
    '10000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000004','assigned',
    'Revoked administrator is attempting to recreate an assignment.',
    'UDA-REVIEW-000007');
  RAISE EXCEPTION 'Revoked operator retained authority';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
ROLLBACK;
SELECT 'PASS synthetic trusted mentor operator authorization, audit, revoke' AS result;
