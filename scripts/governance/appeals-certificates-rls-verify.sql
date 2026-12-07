-- Disposable database ONLY. Synthetic users only. Everything rolls back.
\set ON_ERROR_STOP on
DO $$ BEGIN
  IF current_database() <> 'uda_ci_only' THEN
    RAISE EXCEPTION 'Refusing to run certificate tests outside disposable CI';
  END IF;
END $$;
BEGIN;

CREATE FUNCTION pg_temp.act(uid uuid, mfa_age integer DEFAULT NULL) RETURNS void LANGUAGE plpgsql AS $$
DECLARE claims jsonb;
BEGIN
  claims := jsonb_build_object(
    'sub', uid::text, 'role', 'authenticated', 'session_id', uid::text
  );
  IF mfa_age IS NOT NULL THEN
    claims := claims || jsonb_build_object('aal','aal2','amr', jsonb_build_array(
      jsonb_build_object('method','totp','timestamp', extract(epoch FROM now())::bigint - mfa_age)));
  ELSE claims := claims || jsonb_build_object('aal','aal1'); END IF;
  PERFORM set_config('request.jwt.claim.sub','',true);
  PERFORM set_config('request.jwt.claims', claims::text, true);
END $$;
CREATE FUNCTION pg_temp.anon() RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims','',true), set_config('request.jwt.claim.sub','',true); $$;
CREATE FUNCTION pg_temp.must_fail(stmt text, label text, code text DEFAULT NULL) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN EXECUTE stmt;
  EXCEPTION WHEN OTHERS THEN
    IF code IS NOT NULL AND SQLSTATE <> code THEN
      RAISE EXCEPTION 'FAIL %: expected SQLSTATE % but got % (%)', label, code, SQLSTATE, SQLERRM; END IF;
    RETURN;
  END;
  RAISE EXCEPTION 'FAIL %: statement unexpectedly succeeded', label;
END $$;
CREATE FUNCTION pg_temp.expect(cond boolean, label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN IF cond IS NOT TRUE THEN RAISE EXCEPTION 'FAIL %', label; END IF; END $$;
-- Two staff create and approve one approval for exactly one action+target.
CREATE FUNCTION pg_temp.grant_approval(act text, target text, requester uuid, approver uuid) RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE id uuid;
BEGIN
  PERFORM pg_temp.act(requester, 60); id := public.request_uda_approval(act, target);
  PERFORM pg_temp.act(approver, 60);  PERFORM public.approve_uda_approval(id);
  RETURN id;
END $$;
-- A mentor assesses; a different operator verifies. Returns the assessment id.
CREATE FUNCTION pg_temp.assess(sub uuid, mentor uuid, verifier uuid, decision text, passing boolean) RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE aid uuid := gen_random_uuid();
BEGIN
  PERFORM pg_temp.act(mentor, NULL);
  INSERT INTO public.uda_project_rubric_assessments(id,submission_id,reviewer_id,correctness,explanation,testing,accessibility,observations)
  VALUES (aid, sub, mentor, true, passing, true, true,
    'Synthetic observations recorded for the automated certificate verification suite only.');
  PERFORM pg_temp.act(verifier, NULL);
  PERFORM public.check_uda_project_competency(aid, decision,
    'Synthetic independent verification rationale used only by the disposable test suite.',
    'UDA-TESTCHECK-' || upper(substr(replace(aid::text,'-',''),1,12)));
  RETURN aid;
END $$;

-- ---- population --------------------------------------------------------------
-- admins N1..N7, mentors M1..M3, learners L1..L6, minor LM, outsider OUT
INSERT INTO auth.users(id)
SELECT ('00000000-0000-4000-8000-0000000000' || lpad(to_hex(n),2,'0'))::uuid FROM generate_series(1,48) n ON CONFLICT DO NOTHING;
INSERT INTO auth.sessions(id, user_id) SELECT id, id FROM auth.users ON CONFLICT DO NOTHING;
\set N1 '00000000-0000-4000-8000-000000000001'
\set N2 '00000000-0000-4000-8000-000000000002'
\set N3 '00000000-0000-4000-8000-000000000003'
\set N4 '00000000-0000-4000-8000-000000000004'
\set N5 '00000000-0000-4000-8000-000000000005'
\set N6 '00000000-0000-4000-8000-000000000006'
\set N7 '00000000-0000-4000-8000-000000000007'
\set M1 '00000000-0000-4000-8000-000000000011'
\set M2 '00000000-0000-4000-8000-000000000012'
\set M3 '00000000-0000-4000-8000-000000000013'
\set L1 '00000000-0000-4000-8000-000000000021'
\set L2 '00000000-0000-4000-8000-000000000022'
\set L3 '00000000-0000-4000-8000-000000000023'
\set L4 '00000000-0000-4000-8000-000000000024'
\set L5 '00000000-0000-4000-8000-000000000025'
\set L6 '00000000-0000-4000-8000-000000000026'
\set LM '00000000-0000-4000-8000-000000000027'
\set OUT '00000000-0000-4000-8000-000000000028'
\set L7 '00000000-0000-4000-8000-000000000029'
INSERT INTO public.member_profiles(user_id,username,is_minor,account_status)
SELECT id, 'u_' || substr(id::text, 33), (id = :'LM'::uuid), 'active' FROM auth.users;
INSERT INTO private.member_identity(user_id,legal_name,date_of_birth,adult_verified_at,identity_verified_at)
SELECT id, 'Synthetic Person ' || substr(id::text,33), '1985-05-05',
       CASE WHEN id = :'LM'::uuid THEN NULL ELSE now() END, CASE WHEN id = :'LM'::uuid THEN NULL ELSE now() END
FROM auth.users;
INSERT INTO private.role_assignments(user_id,role_key,scope_type)
SELECT id,'leadership_admin','global' FROM auth.users WHERE id IN (:'N1',:'N2',:'N3',:'N4',:'N5',:'N6',:'N7');
INSERT INTO private.role_assignments(user_id,role_key,scope_type)
SELECT id,'verified_mentor','global' FROM auth.users WHERE id IN (:'M1',:'M2',:'M3',:'N7');
INSERT INTO public.learner_project_submissions(id,learner_id,pathway_key,project_key,evidence_text,attempt_number) VALUES
 ('10000000-0000-4000-8000-000000000001',:'L1','web-development','first-web-page','Synthetic evidence text for learner one describing an accessible page with keyboard tests.',1),
 ('10000000-0000-4000-8000-000000000002',:'L2','python-programming','first-python-program','Synthetic evidence text for learner two describing a small program with tests and notes.',1),
 ('10000000-0000-4000-8000-000000000003',:'L3','data-analysis','first-data-report','Synthetic evidence text for learner three describing a short report with a clear explanation.',1),
 ('10000000-0000-4000-8000-000000000004',:'L4','web-development','first-web-page','Synthetic evidence text for learner four describing an accessible page with keyboard tests.',1),
 ('10000000-0000-4000-8000-000000000005',:'L5','python-programming','first-python-program','Synthetic evidence text for learner five describing a small program with tests and notes.',1),
 ('10000000-0000-4000-8000-000000000006',:'L6','data-analysis','first-data-report','Synthetic evidence text for learner six describing a short report with a clear explanation.',1),
 ('10000000-0000-4000-8000-000000000007',:'L7','data-analysis','first-data-report','Synthetic evidence text for learner seven describing a short report with a clear explanation.',1);
INSERT INTO public.project_review_assignments(submission_id,mentor_id) VALUES
 ('10000000-0000-4000-8000-000000000001',:'M1'),('10000000-0000-4000-8000-000000000002',:'M1'),
 ('10000000-0000-4000-8000-000000000003',:'M1'),('10000000-0000-4000-8000-000000000004',:'M1'),
 ('10000000-0000-4000-8000-000000000005',:'N7'),('10000000-0000-4000-8000-000000000006',:'M3'),
 ('10000000-0000-4000-8000-000000000007',:'M1');

SET LOCAL ROLE authenticated;

-- ===== A. appeals: independence, rationale, replay, controlled reassessment ============
-- S1: M1 assesses (explanation missing), N1 verifies further_work_required, L1 appeals.
SELECT pg_temp.assess('10000000-0000-4000-8000-000000000001', :'M1', :'N1', 'further_work_required', false) AS a1 \gset
SELECT pg_temp.act(:'L1', NULL);
INSERT INTO public.uda_project_assessment_appeals(id,assessment_id,owner_id,reason)
VALUES ('30000000-0000-4000-8000-000000000001', :'a1', :'L1',
 'I included a written design note and a screen recording that were not considered in the explanation criterion.');
-- 'appeals' is disabled by default
SELECT pg_temp.grant_approval('appeal_decision','30000000-0000-4000-8000-000000000001', :'N2', :'N3') AS ap_appeal \gset
SELECT pg_temp.act(:'N2', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.decide_uda_project_appeal('30000000-0000-4000-8000-000000000001','upheld_reassessment',%L,%L)$q$,
  'Independent review found the written design note was material evidence missed in the first assessment.', :'ap_appeal'),
  'appeals disabled by default', '55000');
RESET ROLE;
UPDATE private.uda_feature_flags SET enabled = true WHERE flag_key IN ('appeals','certificates','certificate_verification');
SET LOCAL ROLE authenticated;

SELECT pg_temp.act(:'L1', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.decide_uda_project_appeal('30000000-0000-4000-8000-000000000001','dismissed',%L,%L)$q$,
  'The learner appeals their own decision which must be impossible for any role.', :'ap_appeal'), 'learner cannot decide own appeal', '42501');
SELECT pg_temp.act(:'M1', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.decide_uda_project_appeal('30000000-0000-4000-8000-000000000001','dismissed',%L,%L)$q$,
  'The original assessor is not staff and must not be able to decide the appeal.', :'ap_appeal'), 'assessor cannot decide', '42501');
SELECT pg_temp.act(:'N1', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.decide_uda_project_appeal('30000000-0000-4000-8000-000000000001','dismissed',%L,%L)$q$,
  'The original verifier must not decide the appeal against their own decision.', :'ap_appeal'), 'original verifier cannot decide', '42501');
-- approval granted by the original verifier is rejected
SELECT pg_temp.grant_approval('appeal_decision','30000000-0000-4000-8000-000000000001', :'N2', :'N1') AS ap_bad \gset
SELECT pg_temp.act(:'N2', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.decide_uda_project_appeal('30000000-0000-4000-8000-000000000001','dismissed',%L,%L)$q$,
  'The approver was the original verifier, so this decision must be refused.', :'ap_bad'), 'original verifier cannot approve', '42501');
SELECT pg_temp.act(:'N2', 1200);
SELECT pg_temp.must_fail(format($q$SELECT public.decide_uda_project_appeal('30000000-0000-4000-8000-000000000001','dismissed',%L,%L)$q$,
  'Stale MFA must prevent any appeal decision from being recorded at all.', :'ap_appeal'), 'stale MFA blocks appeal decision', '42501');
SELECT pg_temp.act(:'N2', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.decide_uda_project_appeal('30000000-0000-4000-8000-000000000001','dismissed','too short',%L)$q$, :'ap_appeal'),
  'rationale required', '22023');
SELECT pg_temp.must_fail(format($q$SELECT public.decide_uda_project_appeal('30000000-0000-4000-8000-000000000001','overturned',%L,%L)$q$,
  'An invalid outcome should never be recordable by an independent reviewer.', :'ap_appeal'), 'invalid outcome rejected', '22023');
SELECT public.decide_uda_project_appeal('30000000-0000-4000-8000-000000000001','upheld_reassessment',
  'Independent review found the written design note was material evidence missed in the first assessment.', :'ap_appeal'::uuid) AS decided \gset
SELECT pg_temp.must_fail(format($q$SELECT public.decide_uda_project_appeal('30000000-0000-4000-8000-000000000001','dismissed',%L,%L)$q$,
  'A second attempt to decide the same appeal must never succeed or reuse the approval.', :'ap_appeal'), 'appeal cannot be decided twice', '22023');
-- learner can read their own decision; outsider cannot
SELECT pg_temp.act(:'L1', NULL);
SELECT pg_temp.expect((SELECT count(*) FROM public.uda_project_appeal_decisions) = 1, 'learner sees own appeal outcome');
SELECT pg_temp.act(:'OUT', NULL);
SELECT pg_temp.expect((SELECT count(*) FROM public.uda_project_appeal_decisions) = 0, 'outsider sees no appeal outcomes');
SELECT pg_temp.must_fail($q$INSERT INTO public.uda_project_appeal_decisions(appeal_id,reviewer_id,approver_id,outcome,rationale)
  VALUES (gen_random_uuid(),'00000000-0000-4000-8000-000000000028','00000000-0000-4000-8000-000000000001','dismissed',repeat('x',50))$q$, 'no direct decision inserts', '42501');

-- Controlled reassessment: original assessor and verifier excluded; one extra round only.
SELECT pg_temp.act(:'M1', NULL);
SELECT pg_temp.must_fail($q$INSERT INTO public.uda_project_rubric_assessments(submission_id,reviewer_id,correctness,explanation,testing,accessibility,observations)
  VALUES ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000011',true,true,true,true,'Same assessor attempting a reassessment after an upheld appeal should be refused.')$q$,
  'original assessor cannot reassess', '42501');
RESET ROLE;
INSERT INTO public.project_review_assignments(submission_id,mentor_id) VALUES ('10000000-0000-4000-8000-000000000001', :'M2');
SET LOCAL ROLE authenticated;
-- verifier N1 cannot verify the round-2 assessment, N4 can
SELECT pg_temp.act(:'M2', NULL);
INSERT INTO public.uda_project_rubric_assessments(id,submission_id,reviewer_id,correctness,explanation,testing,accessibility,observations)
VALUES ('20000000-0000-4000-8000-0000000000a2','10000000-0000-4000-8000-000000000001',:'M2',true,true,true,true,
 'Second independent assessment: the written design note satisfies the explanation criterion fully.');
SELECT pg_temp.must_fail($q$INSERT INTO public.uda_project_rubric_assessments(submission_id,reviewer_id,correctness,explanation,testing,accessibility,observations)
  VALUES ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000012',true,true,true,true,'A third assessment of the same submission must not be possible at all.')$q$,
  'no third round', '23505');
SELECT pg_temp.act(:'N1', NULL);
SELECT pg_temp.must_fail($q$SELECT public.check_uda_project_competency('20000000-0000-4000-8000-0000000000a2','evidence_sufficient',
  'The previous verifier attempts to verify the reassessment which must be refused outright.','UDA-REASSESS-N1-0001')$q$,
  'previous verifier excluded from reassessment', '42501');
SELECT pg_temp.act(:'N4', NULL);
SELECT public.check_uda_project_competency('20000000-0000-4000-8000-0000000000a2','evidence_sufficient',
  'Independent verification confirms all four rubric criteria are met in the second assessment.','UDA-REASSESS-N4-0001') AS rechecked \gset
-- A submission with no upheld appeal cannot get a second assessment.
SELECT pg_temp.assess('10000000-0000-4000-8000-000000000004', :'M1', :'N1', 'further_work_required', false) AS a4 \gset
RESET ROLE;
INSERT INTO public.project_review_assignments(submission_id,mentor_id) VALUES ('10000000-0000-4000-8000-000000000004', :'M3');
SET LOCAL ROLE authenticated;
SELECT pg_temp.act(:'M3', NULL);
SELECT pg_temp.must_fail($q$INSERT INTO public.uda_project_rubric_assessments(submission_id,reviewer_id,correctness,explanation,testing,accessibility,observations)
  VALUES ('10000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000013',true,true,true,true,'Shopping for a second assessment without any upheld appeal must fail.')$q$,
  'reassessment needs an upheld appeal', '23505');
-- Dismissed appeal: L4 appeals, dismissed, no reassessment right is created.
SELECT pg_temp.act(:'L4', NULL);
INSERT INTO public.uda_project_assessment_appeals(id,assessment_id,owner_id,reason)
VALUES ('30000000-0000-4000-8000-000000000004', :'a4', :'L4', 'I believe the testing evidence should have counted toward the overall competency decision.');
SELECT pg_temp.grant_approval('appeal_decision','30000000-0000-4000-8000-000000000004', :'N2', :'N5') AS ap_d4 \gset
SELECT pg_temp.act(:'N2', 60);
SELECT public.decide_uda_project_appeal('30000000-0000-4000-8000-000000000004','dismissed',
  'Independent review confirmed the explanation criterion was genuinely unmet in the submitted evidence.', :'ap_d4'::uuid) AS d4 \gset
RESET ROLE;
SELECT pg_temp.expect((SELECT count(*) FROM public.uda_project_reassessments WHERE submission_id='10000000-0000-4000-8000-000000000004') = 0,
  'dismissed appeal grants no reassessment');
SELECT pg_temp.expect((SELECT count(*) FROM public.uda_project_reassessments WHERE submission_id='10000000-0000-4000-8000-000000000001') = 1,
  'upheld appeal grants exactly one reassessment');
SET LOCAL ROLE authenticated;
-- Round-2 appeal cannot trigger a third assessment.
SELECT pg_temp.act(:'L1', NULL);
INSERT INTO public.uda_project_assessment_appeals(id,assessment_id,owner_id,reason)
VALUES ('30000000-0000-4000-8000-0000000000a2', '20000000-0000-4000-8000-0000000000a2', :'L1',
 'Appealing the second assessment decision purely to test that no further reassessment is granted.');
SELECT pg_temp.grant_approval('appeal_decision','30000000-0000-4000-8000-0000000000a2', :'N3', :'N5') AS ap_r2 \gset
SELECT pg_temp.act(:'N3', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.decide_uda_project_appeal('30000000-0000-4000-8000-0000000000a2','upheld_reassessment',%L,%L)$q$,
  'There must be no third assessment even when a reviewer wishes to uphold again.', :'ap_r2'), 'no reassessment beyond round 2', '55000');
-- an open appeal on the round-2 assessment blocks certification until decided (section B uses a fresh one)
SELECT public.decide_uda_project_appeal('30000000-0000-4000-8000-0000000000a2','dismissed',
  'Independent review confirmed the second assessment decision stands and the learner meets criteria.', :'ap_r2'::uuid) AS d_r2 \gset

-- ===== B. certificates ==================================================================
RESET ROLE;
UPDATE private.uda_feature_flags SET enabled = false WHERE flag_key = 'certificates';
SET LOCAL ROLE authenticated;
SELECT pg_temp.grant_approval('certificate_issuance', '20000000-0000-4000-8000-0000000000a2', :'N5', :'N6') AS ap_c1 \gset
SELECT pg_temp.act(:'N5', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.issue_uda_certificate('20000000-0000-4000-8000-0000000000a2',%L)$q$, :'ap_c1'), 'issuance disabled by default', '55000');
RESET ROLE;
UPDATE private.uda_feature_flags SET enabled = true WHERE flag_key = 'certificates';
SET LOCAL ROLE authenticated;

-- ineligible: failed/outdated assessment and merely-completed lessons
SELECT pg_temp.grant_approval('certificate_issuance', :'a1', :'N5', :'N6') AS ap_old \gset
SELECT pg_temp.act(:'N5', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.issue_uda_certificate(%L,%L)$q$, :'a1', :'ap_old'), 'superseded/failed assessment cannot be certified', '42501');
-- a CURRENT assessment whose decision was "further work required" (appeal dismissed) is not competency
SELECT pg_temp.grant_approval('certificate_issuance', :'a4', :'N5', :'N6') AS ap_a4 \gset
SELECT pg_temp.act(:'N5', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.issue_uda_certificate(%L,%L)$q$, :'a4', :'ap_a4'), 'further_work_required cannot be certified even after a dismissed appeal', '42501');
-- every rubric criterion passes, yet the independent verifier required further work: not competency
SELECT pg_temp.assess('10000000-0000-4000-8000-000000000007', :'M1', :'N1', 'further_work_required', true) AS a7 \gset
SELECT pg_temp.grant_approval('certificate_issuance', :'a7', :'N5', :'N6') AS ap_a7 \gset
SELECT pg_temp.act(:'N5', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.issue_uda_certificate(%L,%L)$q$, :'a7', :'ap_a7'), 'a verifier decision of further work blocks certification despite a passing rubric', '42501');
-- S2: assessed but never independently verified => no check row => cannot certify
SELECT pg_temp.act(:'M1', NULL);
INSERT INTO public.uda_project_rubric_assessments(id,submission_id,reviewer_id,correctness,explanation,testing,accessibility,observations)
VALUES ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002',:'M1',true,true,true,true,
 'Synthetic assessment awaiting independent verification so it cannot yet qualify.');
SELECT pg_temp.grant_approval('certificate_issuance','20000000-0000-4000-8000-000000000002', :'N5', :'N6') AS ap_s2 \gset
SELECT pg_temp.act(:'N5', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.issue_uda_certificate('20000000-0000-4000-8000-000000000002',%L)$q$, :'ap_s2'), 'unverified assessment cannot be certified', '42501');
-- L3: sufficient but account later suspended; L6: assessor's mentor role revoked; L5: staff assessor conflict
SELECT pg_temp.assess('10000000-0000-4000-8000-000000000003', :'M1', :'N1', 'evidence_sufficient', true) AS a3 \gset
SELECT pg_temp.assess('10000000-0000-4000-8000-000000000006', :'M3', :'N1', 'evidence_sufficient', true) AS a6 \gset
SELECT pg_temp.assess('10000000-0000-4000-8000-000000000005', :'N7', :'N1', 'evidence_sufficient', true) AS a5 \gset
RESET ROLE;
UPDATE public.member_profiles SET account_status='suspended' WHERE user_id = :'L3';
UPDATE private.role_assignments SET revoked_at=now() WHERE user_id = :'M3' AND role_key='verified_mentor';
SET LOCAL ROLE authenticated;
SELECT pg_temp.grant_approval('certificate_issuance', :'a3', :'N5', :'N6') AS ap_a3 \gset
SELECT pg_temp.act(:'N5', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.issue_uda_certificate(%L,%L)$q$, :'a3', :'ap_a3'), 'suspended learner cannot be certified', '42501');
SELECT pg_temp.grant_approval('certificate_issuance', :'a6', :'N5', :'N6') AS ap_a6 \gset
SELECT pg_temp.act(:'N5', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.issue_uda_certificate(%L,%L)$q$, :'a6', :'ap_a6'), 'assessor who lost mentor vetting invalidates eligibility', '42501');
-- assessor N7 (also staff) cannot issue their own assessed work, nor approve it
SELECT pg_temp.grant_approval('certificate_issuance', :'a5', :'N7', :'N6') AS ap_a5 \gset
SELECT pg_temp.act(:'N7', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.issue_uda_certificate(%L,%L)$q$, :'a5', :'ap_a5'), 'assessor cannot issue the certificate', '42501');
SELECT pg_temp.grant_approval('certificate_issuance', :'a5', :'N5', :'N7') AS ap_a5b \gset
SELECT pg_temp.act(:'N5', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.issue_uda_certificate(%L,%L)$q$, :'a5', :'ap_a5b'), 'assessor cannot approve the certificate', '42501');

-- authorization and two-person
SELECT pg_temp.act(:'L1', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.issue_uda_certificate('20000000-0000-4000-8000-0000000000a2',%L)$q$, :'ap_c1'), 'learner cannot issue own certificate', '42501');
SELECT pg_temp.act(:'N5', 1200);
SELECT pg_temp.must_fail(format($q$SELECT public.issue_uda_certificate('20000000-0000-4000-8000-0000000000a2',%L)$q$, :'ap_c1'), 'stale MFA blocks issuance', '42501');
SELECT pg_temp.act(:'N6', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.issue_uda_certificate('20000000-0000-4000-8000-0000000000a2',%L)$q$, :'ap_c1'), 'approver cannot be the issuer', '42501');
SELECT pg_temp.act(:'N5', 60);
SELECT public.issue_uda_certificate('20000000-0000-4000-8000-0000000000a2', :'ap_c1'::uuid) AS code1 \gset
SELECT pg_temp.expect(:'code1' ~ '^UDA-C-[0-9A-F]{16}$', 'certificate code format');
SELECT pg_temp.must_fail(format($q$SELECT public.issue_uda_certificate('20000000-0000-4000-8000-0000000000a2',%L)$q$, :'ap_c1'), 'issuance approval cannot be replayed', '42501');
SELECT pg_temp.grant_approval('certificate_issuance', '20000000-0000-4000-8000-0000000000a2', :'N5', :'N6') AS ap_dup \gset
SELECT pg_temp.act(:'N5', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.issue_uda_certificate('20000000-0000-4000-8000-0000000000a2',%L)$q$, :'ap_dup'), 'duplicate certificate prevented', '23505');

-- visibility and tamper resistance
SELECT pg_temp.act(:'L1', NULL);
SELECT pg_temp.expect((SELECT count(*) FROM public.uda_certificates) = 1, 'holder sees own certificate');
SELECT pg_temp.expect((SELECT count(*) FROM public.get_own_uda_certificate(:'code1') WHERE holder_name LIKE 'Synthetic Person%') = 1, 'holder can load printable details');
SELECT pg_temp.act(:'OUT', NULL);
SELECT pg_temp.expect((SELECT count(*) FROM public.uda_certificates) = 0, 'outsider sees no certificates');
SELECT pg_temp.expect((SELECT count(*) FROM public.get_own_uda_certificate(:'code1')) = 0, 'outsider cannot load another holder''s details');
SELECT pg_temp.must_fail($q$UPDATE public.uda_certificates SET status='active'$q$, 'no direct certificate update', '42501');
SELECT pg_temp.must_fail($q$DELETE FROM public.uda_certificates$q$, 'no direct certificate delete', '42501');
SELECT pg_temp.must_fail($q$INSERT INTO public.uda_certificates(certificate_code,learner_id,pathway_key,assessment_id,issued_by,approved_by)
  VALUES ('UDA-C-0000000000000000','00000000-0000-4000-8000-000000000028','web-development','20000000-0000-4000-8000-0000000000a2','00000000-0000-4000-8000-000000000028','00000000-0000-4000-8000-000000000001')$q$, 'no direct certificate insert', '42501');
SELECT pg_temp.must_fail($q$SELECT * FROM public.list_uda_certificates(10)$q$, 'learner cannot list all certificates', '42501');
RESET ROLE;
SELECT pg_temp.must_fail($q$UPDATE public.uda_certificates SET learner_id='00000000-0000-4000-8000-000000000028'$q$, 'even owner cannot reassign a certificate', '42501');
SELECT pg_temp.must_fail($q$DELETE FROM public.uda_certificates$q$, 'even owner cannot delete a certificate', '42501');
SET LOCAL ROLE authenticated;

-- public verification: privacy-conscious and flag-gated
SELECT pg_temp.anon();
SET LOCAL ROLE anon;
SELECT pg_temp.expect((SELECT count(*) FROM public.verify_uda_certificate(:'code1') WHERE status='active' AND pathway_key='web-development') = 1, 'anonymous verification of active certificate');
SELECT pg_temp.expect((SELECT count(*) FROM public.verify_uda_certificate('UDA-C-FFFFFFFFFFFFFFFF')) = 0, 'unknown code looks like not found');
SELECT pg_temp.expect((SELECT count(*) FROM public.verify_uda_certificate('x'' OR ''1''=''1')) = 0, 'malformed code is inert');
SELECT pg_temp.expect((SELECT count(*) FROM public.verify_uda_certificate(lower(:'code1'))) = 0, 'verification is exact');
SELECT pg_temp.must_fail($q$SELECT * FROM public.uda_certificates$q$, 'anon cannot read certificates table', '42501');
SELECT pg_temp.must_fail($q$SELECT * FROM public.get_own_uda_certificate('UDA-C-FFFFFFFFFFFFFFFF')$q$, 'anon cannot call holder detail function', '42501');
DO $$ DECLARE cols text; BEGIN
  SELECT string_agg(a.attname, ',' ORDER BY a.attnum) INTO cols
  FROM pg_proc p JOIN pg_type t ON t.oid = p.prorettype,
       LATERAL unnest(p.proargnames) WITH ORDINALITY AS a(attname, attnum)
  WHERE p.proname = 'verify_uda_certificate' AND p.proargnames IS NOT NULL AND a.attname <> 'p_code';
  IF cols IS DISTINCT FROM 'status,pathway_key,issued_on' THEN RAISE EXCEPTION 'Verification exposes unexpected fields: %', cols; END IF;
END $$;
RESET ROLE;
UPDATE private.uda_feature_flags SET enabled=false WHERE flag_key='certificate_verification';
SET LOCAL ROLE anon;
SELECT pg_temp.expect((SELECT count(*) FROM public.verify_uda_certificate(:'code1')) = 0, 'verification disabled by flag');
RESET ROLE;
UPDATE private.uda_feature_flags SET enabled=true WHERE flag_key='certificate_verification';
SET LOCAL ROLE authenticated;

-- disputes
SELECT pg_temp.act(:'OUT', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.raise_uda_certificate_dispute((SELECT id FROM (SELECT id FROM public.list_uda_certificates(5)) x LIMIT 1),%L)$q$,'A stranger should never be able to dispute a certificate.'),
  'strangers cannot dispute (not staff)', '42501');
SELECT pg_temp.act(:'N1', 60);
SELECT id AS cert1 FROM public.list_uda_certificates(5) WHERE certificate_code = :'code1' \gset
SELECT pg_temp.act(:'OUT', NULL);
SELECT pg_temp.must_fail(format($q$SELECT public.raise_uda_certificate_dispute(%L,'A stranger should never be able to dispute a certificate.')$q$, :'cert1'), 'strangers cannot dispute', '42501');
SELECT pg_temp.act(:'L1', NULL);
SELECT public.raise_uda_certificate_dispute(:'cert1'::uuid, 'The holder reports a mistake in the pathway shown on the issued certificate.') AS disp1 \gset
SELECT pg_temp.must_fail(format($q$SELECT public.raise_uda_certificate_dispute(%L,'A second concurrent dispute must not be allowed for the same certificate.')$q$, :'cert1'), 'one open dispute per certificate', '42501');
SELECT pg_temp.anon();
SET LOCAL ROLE anon;
SELECT pg_temp.expect((SELECT status FROM public.verify_uda_certificate(:'code1')) = 'disputed', 'public status shows disputed');
RESET ROLE; SET LOCAL ROLE authenticated;
-- resolution independence: issuer, cert approver, raiser excluded
SELECT pg_temp.grant_approval('certificate_revocation', :'disp1', :'N2', :'N3') AS ap_r1 \gset
SELECT pg_temp.act(:'N5', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.resolve_uda_certificate_dispute(%L,'dismissed','The issuer is not permitted to resolve disputes about their own issuance.',%L)$q$, :'disp1', :'ap_r1'), 'issuer cannot resolve', '42501');
SELECT pg_temp.grant_approval('certificate_revocation', :'disp1', :'N2', :'N6') AS ap_r2b \gset
SELECT pg_temp.act(:'N2', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.resolve_uda_certificate_dispute(%L,'dismissed','The certificate approver is not allowed to approve this resolution at all.',%L)$q$, :'disp1', :'ap_r2b'), 'cert approver cannot approve resolution', '42501');
SELECT public.resolve_uda_certificate_dispute(:'disp1'::uuid, 'dismissed', 'Pathway title was checked against the assessment and is correct as issued.', :'ap_r1'::uuid) AS res1 \gset
SELECT pg_temp.anon();
SET LOCAL ROLE anon;
SELECT pg_temp.expect((SELECT status FROM public.verify_uda_certificate(:'code1')) = 'active', 'dismissed dispute restores active');
RESET ROLE; SET LOCAL ROLE authenticated;
SELECT pg_temp.act(:'N1', 60);
SELECT public.raise_uda_certificate_dispute(:'cert1'::uuid, 'Staff were informed by an institution that the evidence may have been plagiarised.') AS disp2 \gset
SELECT pg_temp.grant_approval('certificate_revocation', :'disp2', :'N4', :'N3') AS ap_r3 \gset
SELECT pg_temp.act(:'N4', 60);
SELECT public.resolve_uda_certificate_dispute(:'disp2'::uuid, 'revoked', 'Evidence of plagiarism was confirmed after an independent review of the submitted work.', :'ap_r3'::uuid) AS res2 \gset
SELECT pg_temp.anon();
SET LOCAL ROLE anon;
SELECT pg_temp.expect((SELECT status FROM public.verify_uda_certificate(:'code1')) = 'revoked', 'public status shows revoked');
RESET ROLE; SET LOCAL ROLE authenticated;
SELECT pg_temp.act(:'N4', 60);
SELECT pg_temp.grant_approval('certificate_revocation', :'cert1', :'N4', :'N3') AS ap_rv \gset
SELECT pg_temp.act(:'N4', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.revoke_uda_certificate(%L,'Attempt to revoke an already revoked certificate again.',%L)$q$, :'cert1', :'ap_rv'), 'cannot revoke twice', '22023');
SELECT pg_temp.grant_approval('certificate_issuance', '20000000-0000-4000-8000-0000000000a2', :'N5', :'N6') AS ap_re \gset
SELECT pg_temp.act(:'N5', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.issue_uda_certificate('20000000-0000-4000-8000-0000000000a2',%L)$q$, :'ap_re'), 'revoked certificate cannot be quietly reissued from the same evidence', '23505');
RESET ROLE;
SELECT pg_temp.must_fail($q$UPDATE public.uda_certificates SET status='active', revoked_at=NULL, revoked_by=NULL, revocation_reason=NULL$q$, 'revoked certificate cannot be restored', '42501');
SET LOCAL ROLE authenticated;

-- direct revocation closes an open dispute (L5's work was assessed by staff member N7, who may not issue it)
SELECT pg_temp.grant_approval('certificate_issuance', :'a5', :'N5', :'N6') AS ap_l5 \gset
SELECT pg_temp.act(:'N5', 60);
SELECT public.issue_uda_certificate(:'a5'::uuid, :'ap_l5'::uuid) AS code5 \gset
SELECT pg_temp.act(:'L5', NULL);
SELECT id AS cert5 FROM public.uda_certificates WHERE certificate_code = :'code5' \gset
SELECT public.raise_uda_certificate_dispute(:'cert5'::uuid, 'The holder asks for this certificate to be withdrawn while a personal matter is resolved.') AS disp5 \gset
SELECT pg_temp.grant_approval('certificate_revocation', :'cert5', :'N4', :'N3') AS ap_rv5 \gset
SELECT pg_temp.act(:'N4', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.revoke_uda_certificate(%L,'too short',%L)$q$, :'cert5', :'ap_rv5'), 'revocation needs a recorded reason', '22023');
SELECT public.revoke_uda_certificate(:'cert5'::uuid, 'Revoked at the holder request after independent staff confirmation of identity.', :'ap_rv5'::uuid) AS revoked5 \gset
RESET ROLE;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.uda_certificates WHERE id = (SELECT id FROM public.uda_certificates WHERE learner_id='00000000-0000-4000-8000-000000000025') AND status='revoked' AND revoked_by IS NOT NULL) THEN
    RAISE EXCEPTION 'Direct revocation did not revoke';
  END IF;
  IF EXISTS (SELECT 1 FROM public.uda_certificate_disputes WHERE outcome IS NULL) THEN
    RAISE EXCEPTION 'Revocation left a dispute open';
  END IF;
END $$;
SET LOCAL ROLE authenticated;

-- ===== C. audit + staff dashboard reads ================================================
SELECT pg_temp.act(:'N1', 60);
DO $$ DECLARE n integer; BEGIN
  SELECT count(*) INTO n FROM public.list_uda_audit(500) WHERE action IN
    ('appeal.decided','certificate.issued','certificate.dispute_raised','certificate.dispute_resolved');
  IF n < 6 THEN RAISE EXCEPTION 'Appeal/certificate actions missing from audit (%)', n; END IF;
END $$;
SELECT pg_temp.expect((SELECT count(*) FROM public.list_uda_certificates(50)) = 2, 'staff certificate overview');
SELECT pg_temp.act(:'N1', 1200);
SELECT pg_temp.must_fail($q$SELECT * FROM public.list_uda_certificates(5)$q$, 'stale MFA blocks certificate overview', '42501');

ROLLBACK;
SELECT 'appeals-certificates-rls-verify: ALL ASSERTIONS PASSED' AS result;
