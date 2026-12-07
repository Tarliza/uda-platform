-- Disposable CI-only submission and mentor review RLS acceptance.
DO $$ BEGIN
 IF current_database() <> 'uda_ci_only' THEN
   RAISE EXCEPTION 'Refuse project-review test outside uda_ci_only';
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
INSERT INTO public.member_profiles(user_id,username,account_status,is_minor) VALUES
('00000000-0000-4000-8000-000000000001','pending_review','pending',false),
('00000000-0000-4000-8000-000000000002','adult_learner','active',false),
('00000000-0000-4000-8000-000000000003','minor_review','active',true),
('00000000-0000-4000-8000-000000000004','assigned_mentor','active',false),
('00000000-0000-4000-8000-000000000005','unverified_submitter','active',false);
INSERT INTO private.member_identity(user_id,date_of_birth,adult_verified_at,identity_verified_at)
VALUES
('00000000-0000-4000-8000-000000000002','1980-01-01',now(),now()),
('00000000-0000-4000-8000-000000000004','1980-01-01',now(),now());

DO $$ BEGIN
 IF NOT (SELECT relrowsecurity AND relforcerowsecurity FROM pg_class
         WHERE oid='public.learner_project_submissions'::regclass)
   OR has_table_privilege('anon','public.learner_project_submissions','SELECT')
   OR has_table_privilege('authenticated','public.project_review_assignments','INSERT')
   OR has_table_privilege('authenticated','public.project_review_assignments','UPDATE')
   OR has_table_privilege('authenticated','public.learner_project_submissions','UPDATE')
   OR has_table_privilege('authenticated','public.project_review_feedback','UPDATE')
 THEN RAISE EXCEPTION 'Unsafe grants or RLS flags'; END IF;
END $$;

SET LOCAL ROLE authenticated;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000001');
DO $$ BEGIN
 BEGIN
  INSERT INTO public.learner_project_submissions(learner_id,pathway_key,project_key,evidence_text,attempt_number)
  VALUES('00000000-0000-4000-8000-000000000001','web-development','first-web-page','This is a disposable learner code snippet prepared for testing the safe text-only project submission workflow.',1);
  RAISE EXCEPTION 'Pending account inserted submission';
 EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
END $$;

SELECT pg_temp.act('00000000-0000-4000-8000-000000000003');
DO $$ BEGIN
 BEGIN
  INSERT INTO public.learner_project_submissions(learner_id,pathway_key,project_key,evidence_text,attempt_number)
  VALUES('00000000-0000-4000-8000-000000000003','web-development','first-web-page','This is a disposable learner code snippet prepared for testing the safe text-only project submission workflow.',1);
  RAISE EXCEPTION 'Minor inserted submission';
 EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
END $$;

SELECT pg_temp.act('00000000-0000-4000-8000-000000000005');
DO $$ DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.learner_project_submissions;
 IF n<>0 THEN RAISE EXCEPTION 'Unverified adult read private project evidence'; END IF;
 BEGIN
  INSERT INTO public.learner_project_submissions(learner_id,pathway_key,project_key,evidence_text,attempt_number)
  VALUES('00000000-0000-4000-8000-000000000005','web-development','first-web-page','This unverified adult must not submit private project evidence, even when active.',1);
  RAISE EXCEPTION 'Unverified adult inserted submission';
 EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
END $$;

SELECT pg_temp.act('00000000-0000-4000-8000-000000000002');
INSERT INTO public.learner_project_submissions
 (id,learner_id,pathway_key,project_key,evidence_text,attempt_number)
VALUES
 ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002',
  'web-development','first-web-page','This is a disposable learner code snippet prepared for testing the safe text-only project submission workflow.',1);
DO $$ DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.learner_project_submissions;
 IF n<>1 THEN RAISE EXCEPTION 'Owner cannot see submitted project'; END IF;
 BEGIN
  INSERT INTO public.learner_project_submissions(learner_id,pathway_key,project_key,evidence_text,attempt_number)
  VALUES('00000000-0000-4000-8000-000000000004','web-development','first-web-page','This is a disposable learner code snippet prepared for testing the safe text-only project submission workflow.',1);
  RAISE EXCEPTION 'Owner spoofing allowed';
 EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
 BEGIN
  INSERT INTO public.learner_project_submissions(learner_id,pathway_key,project_key,evidence_text,attempt_number)
  VALUES('00000000-0000-4000-8000-000000000002','python-programming','first-web-page',
   'This is deliberately a mismatched pathway and project combination for validation.',1);
  RAISE EXCEPTION 'Mismatched project allowed';
 EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
  INSERT INTO public.learner_project_submissions(learner_id,pathway_key,project_key,evidence_text,attempt_number)
  VALUES('00000000-0000-4000-8000-000000000002','python-programming','first-python-program','short',1);
  RAISE EXCEPTION 'Short project evidence allowed';
 EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
  INSERT INTO public.learner_project_submissions(learner_id,pathway_key,project_key,evidence_text,attempt_number)
  VALUES('00000000-0000-4000-8000-000000000002','web-development','first-web-page',
   'This is an unwanted duplicate submission that must fail without creating another record.',1);
  RAISE EXCEPTION 'Duplicate first attempt allowed';
 EXCEPTION WHEN unique_violation THEN NULL; END;
END $$;

-- Revision is blocked before a reviewer actually requests changes.
SET LOCAL ROLE authenticated;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000002');
DO $$ BEGIN
 BEGIN
  INSERT INTO public.learner_project_submissions(learner_id,pathway_key,project_key,evidence_text,attempt_number)
  VALUES('00000000-0000-4000-8000-000000000002','web-development','first-web-page',
    'This revised evidence must not be admitted before an assigned mentor requests changes.',2);
  RAISE EXCEPTION 'Ungated second attempt was allowed';
 EXCEPTION WHEN check_violation THEN NULL; END;
END $$;

-- Trusted staff must first verify a mentor's role. A privileged direct
-- insert without that grant must fail, even for an otherwise active adult.
RESET ROLE;
DO $$ BEGIN
 BEGIN
  INSERT INTO public.project_review_assignments(submission_id,mentor_id)
  VALUES('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000004');
  RAISE EXCEPTION 'Unverified mentor was assigned';
 EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
INSERT INTO private.role_assignments(user_id,role_key,scope_type)
VALUES('00000000-0000-4000-8000-000000000004','verified_mentor','global');

-- Learners cannot be assigned to review their own work even if someone later
-- gives them a trusted mentor role.
INSERT INTO private.role_assignments(user_id,role_key,scope_type)
VALUES('00000000-0000-4000-8000-000000000002','verified_mentor','global');
DO $$ BEGIN
 BEGIN
  INSERT INTO public.project_review_assignments(submission_id,mentor_id)
  VALUES('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002');
  RAISE EXCEPTION 'Learner self-assignment allowed';
 EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
INSERT INTO public.project_review_assignments(submission_id,mentor_id)
 VALUES('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000004');
DO $$ DECLARE total integer;
BEGIN
 SELECT count(*) INTO total FROM private.uda_project_review_assignment_events
 WHERE submission_id='10000000-0000-4000-8000-000000000001' AND action='assigned';
 IF total<>1 THEN RAISE EXCEPTION 'Mentor assignment audit missing'; END IF;
END $$;
SET LOCAL ROLE authenticated;

SELECT pg_temp.act('00000000-0000-4000-8000-000000000001');
DO $$ DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.learner_project_submissions;
 IF n<>0 THEN RAISE EXCEPTION 'Pending user read project'; END IF;
END $$;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000003');
DO $$ DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.learner_project_submissions;
 IF n<>0 THEN RAISE EXCEPTION 'Minor user read other project'; END IF;
END $$;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000004');
DO $$ DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.learner_project_submissions;
 IF n<>1 THEN RAISE EXCEPTION 'Assigned adult mentor cannot see project'; END IF;
END $$;
INSERT INTO public.project_review_feedback(submission_id,reviewer_id,outcome,feedback_text)
 VALUES('10000000-0000-4000-8000-000000000001',
 '00000000-0000-4000-8000-000000000004',
 'changes_requested','Please revise the project evidence before resubmitting.');

SELECT pg_temp.act('00000000-0000-4000-8000-000000000002');
DO $$ DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.project_review_feedback;
 IF n<>1 THEN RAISE EXCEPTION 'Learner could not see feedback'; END IF;
 INSERT INTO public.learner_project_submissions(learner_id,pathway_key,project_key,evidence_text,attempt_number)
 VALUES('00000000-0000-4000-8000-000000000002','web-development','first-web-page',
   'My revised HTML page now has a working button and improved keyboard focus. I tested it on a phone-width screen.',2);
 SELECT count(*) INTO n FROM public.learner_project_submissions;
 IF n<>2 THEN RAISE EXCEPTION 'Legitimate second attempt was not saved'; END IF;
 BEGIN
  INSERT INTO public.learner_project_submissions(learner_id,pathway_key,project_key,evidence_text,attempt_number)
  VALUES('00000000-0000-4000-8000-000000000002','web-development','first-web-page',
    'A duplicate second attempt should be rejected before a third record can be created.',2);
  RAISE EXCEPTION 'Duplicate second attempt accepted';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN
  INSERT INTO public.learner_project_submissions(learner_id,pathway_key,project_key,evidence_text,attempt_number)
  VALUES('00000000-0000-4000-8000-000000000002','web-development','first-web-page',
    'An unauthorized third attempt must not be inserted into the current pilot database.',3);
  RAISE EXCEPTION 'Third attempt accepted';
 EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
  INSERT INTO public.project_review_feedback(submission_id,reviewer_id,outcome,feedback_text)
   VALUES('10000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000002',
    'accepted','I am approving my own submitted project evidence.');
  RAISE EXCEPTION 'Learner self-review accepted';
 EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
END $$;

-- Revoking verified_mentor takes effect while the submission-specific
-- assignment itself remains active. A stale JWT cannot restore access.
RESET ROLE;
UPDATE private.role_assignments SET revoked_at=now()
 WHERE user_id='00000000-0000-4000-8000-000000000004'
   AND role_key='verified_mentor';
SET LOCAL ROLE authenticated;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000004');
DO $$ DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.project_review_assignments;
 IF n<>0 THEN RAISE EXCEPTION 'Revoked verified mentor can see assignments'; END IF;
 SELECT count(*) INTO n FROM public.learner_project_submissions;
 IF n<>0 THEN RAISE EXCEPTION 'Revoked verified mentor can read evidence'; END IF;
 SELECT count(*) INTO n FROM public.project_review_feedback;
 IF n<>0 THEN RAISE EXCEPTION 'Revoked verified mentor can see feedback'; END IF;
 BEGIN
  INSERT INTO public.project_review_feedback(submission_id,reviewer_id,outcome,feedback_text)
  VALUES('10000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000004','changes_requested',
  'This unauthorized review must not be created after a mentor role is revoked.');
  RAISE EXCEPTION 'Revoked verified mentor wrote feedback';
 EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
END $$;

-- Revoked assignment takes effect even if an issued JWT is unchanged.
RESET ROLE;
UPDATE public.project_review_assignments SET revoked_at=now()
 WHERE submission_id='10000000-0000-4000-8000-000000000001';
DO $$ DECLARE total integer;
BEGIN
 SELECT count(*) INTO total FROM private.uda_project_review_assignment_events
 WHERE submission_id='10000000-0000-4000-8000-000000000001' AND action='revoked';
 IF total<>1 THEN RAISE EXCEPTION 'Mentor revocation audit missing'; END IF;
END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.act('00000000-0000-4000-8000-000000000004');
DO $$ DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.learner_project_submissions;
 IF n<>0 THEN RAISE EXCEPTION 'Revoked mentor can still read project'; END IF;
 SELECT count(*) INTO n FROM public.project_review_feedback;
 IF n<>0 THEN RAISE EXCEPTION 'Revoked mentor can still read historical feedback'; END IF;
 BEGIN
  INSERT INTO public.project_review_feedback(submission_id,reviewer_id,outcome,feedback_text)
  VALUES('10000000-0000-4000-8000-000000000001',
   '00000000-0000-4000-8000-000000000004','accepted',
   'Revoked reviewer should not be able to publish this message.');
  RAISE EXCEPTION 'Revoked mentor inserted feedback';
 EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL; END;
END $$;
SET LOCAL ROLE anon;
DO $$ BEGIN
 BEGIN
  PERFORM id FROM public.learner_project_submissions;
  RAISE EXCEPTION 'Anonymous submission read allowed';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
ROLLBACK;
SELECT 'PASS: adult ownership, mentor scoping, feedback, minor/pending/anon exclusion, revocation' AS result;
