\set ON_ERROR_STOP on
DO $$ BEGIN
  IF current_database() <> 'uda_ci_only' THEN
    RAISE EXCEPTION 'Evidence removal verification is disposable-database only';
  END IF;
END $$;
BEGIN;

CREATE FUNCTION pg_temp.act(uid uuid, mfa_age integer DEFAULT 30) RETURNS void
LANGUAGE plpgsql AS $act$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '', true);
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', uid::text, 'role', 'authenticated', 'session_id', uid::text, 'aal', 'aal2',
    'amr', jsonb_build_array(
      jsonb_build_object('method', 'password', 'timestamp', extract(epoch FROM now())::bigint - 1000),
      jsonb_build_object('method', 'totp', 'timestamp', extract(epoch FROM now())::bigint - mfa_age)
    )
  )::text, true);
END;
$act$;

CREATE FUNCTION pg_temp.must_fail(stmt text, label text, expected_code text DEFAULT '42501') RETURNS void
LANGUAGE plpgsql AS $must_fail$
BEGIN
  BEGIN
    EXECUTE stmt;
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE <> expected_code THEN
      RAISE EXCEPTION 'FAIL %: expected SQLSTATE %, received %', label, expected_code, SQLSTATE;
    END IF;
    RETURN;
  END;
  RAISE EXCEPTION 'FAIL %: statement unexpectedly succeeded', label;
END;
$must_fail$;
CREATE FUNCTION pg_temp.assert(condition boolean, label text) RETURNS void
LANGUAGE plpgsql AS $assert$
BEGIN
  IF condition IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'FAIL %', label;
  END IF;
END;
$assert$;

INSERT INTO auth.users(id) VALUES
  ('00000000-0000-4000-8000-0000000000d1'),
  ('00000000-0000-4000-8000-0000000000d2'),
  ('00000000-0000-4000-8000-0000000000d3'),
  ('00000000-0000-4000-8000-0000000000d4')
ON CONFLICT DO NOTHING;
INSERT INTO auth.sessions(id, user_id) VALUES
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-0000000000d1'),
  ('00000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-0000000000d2'),
  ('00000000-0000-4000-8000-0000000000d3', '00000000-0000-4000-8000-0000000000d3'),
  ('00000000-0000-4000-8000-0000000000d4', '00000000-0000-4000-8000-0000000000d4')
ON CONFLICT DO NOTHING;
INSERT INTO public.member_profiles(user_id, username, is_minor, account_status) VALUES
  ('00000000-0000-4000-8000-0000000000d1', 'remove_admin_a', false, 'active'),
  ('00000000-0000-4000-8000-0000000000d2', 'remove_admin_b', false, 'active'),
  ('00000000-0000-4000-8000-0000000000d3', 'remove_owner', false, 'active'),
  ('00000000-0000-4000-8000-0000000000d4', 'remove_outsider', false, 'active');
INSERT INTO private.member_identity(user_id, legal_name, date_of_birth, adult_verified_at, identity_verified_at) VALUES
  ('00000000-0000-4000-8000-0000000000d1', 'Synthetic Removal Admin A', '1980-01-01', now(), now()),
  ('00000000-0000-4000-8000-0000000000d2', 'Synthetic Removal Admin B', '1981-01-01', now(), now()),
  ('00000000-0000-4000-8000-0000000000d3', 'Synthetic Evidence Owner', '1982-01-01', now(), now()),
  ('00000000-0000-4000-8000-0000000000d4', 'Synthetic Evidence Outsider', '1983-01-01', now(), now());
INSERT INTO private.role_assignments(user_id, role_key, scope_type) VALUES
  ('00000000-0000-4000-8000-0000000000d1', 'leadership_admin', 'global'),
  ('00000000-0000-4000-8000-0000000000d2', 'leadership_admin', 'global');
INSERT INTO public.learner_project_submissions(
  id, learner_id, pathway_key, project_key, evidence_text, attempt_number
) VALUES (
  '10000000-0000-4000-8000-0000000000d1',
  '00000000-0000-4000-8000-0000000000d3',
  'web-development', 'first-web-page',
  'Synthetic project evidence retained as a separate submission record for deletion review.', 1
);
SET LOCAL ROLE authenticated;
SELECT pg_temp.act('00000000-0000-4000-8000-0000000000d3');
SELECT public.reserve_uda_project_file('10000000-0000-4000-8000-0000000000d1') AS object_key \gset
RESET ROLE;
INSERT INTO storage.objects(bucket_id, name)
VALUES ('uda-project-evidence-private', :'object_key');
SET LOCAL ROLE authenticated;
SELECT pg_temp.act('00000000-0000-4000-8000-0000000000d3');
SELECT public.confirm_uda_project_file('10000000-0000-4000-8000-0000000000d1');
RESET ROLE;
INSERT INTO public.uda_project_rubric_assessments(
  id, submission_id, reviewer_id, correctness, explanation, testing, accessibility, observations
) VALUES (
  '20000000-0000-4000-8000-0000000000d1',
  '10000000-0000-4000-8000-0000000000d1',
  '00000000-0000-4000-8000-0000000000d1',
  true, true, true, true, 'Synthetic assessment used only to verify appeals block evidence removal.'
);
INSERT INTO public.uda_project_independent_checks(
  assessment_id, verifier_id, decision, rationale, approval_reference
) VALUES (
  '20000000-0000-4000-8000-0000000000d1',
  '00000000-0000-4000-8000-0000000000d2',
  'evidence_sufficient',
  'Synthetic independent assessment for disposable removal authorization testing.',
  'UDA-TEST-APPEAL-0001'
);
INSERT INTO public.uda_project_assessment_appeals(assessment_id, owner_id, reason)
VALUES (
  '20000000-0000-4000-8000-0000000000d1',
  '00000000-0000-4000-8000-0000000000d3',
  'Synthetic appeal keeps the evidence protected until a separate decision is recorded.'
);
SET LOCAL ROLE authenticated;
SELECT pg_temp.act('00000000-0000-4000-8000-0000000000d3');
INSERT INTO public.uda_project_evidence_deletion_requests(
  submission_id, owner_id, reason, status
) VALUES (
  '10000000-0000-4000-8000-0000000000d1',
  '00000000-0000-4000-8000-0000000000d3',
  'Please review this synthetic private attachment for removal after all checks.',
  'pending_review'
);
SELECT id AS removal_request_id
FROM public.uda_project_evidence_deletion_requests
WHERE submission_id = '10000000-0000-4000-8000-0000000000d1' \gset
SELECT pg_temp.assert(EXISTS (
  SELECT 1 FROM storage.objects
  WHERE bucket_id = 'uda-project-evidence-private' AND name = :'object_key'
), 'the attachment remains stored after intake');
SELECT pg_temp.must_fail(
  format($q$UPDATE public.uda_project_evidence_deletion_requests SET status='approved' WHERE id=%L$q$,
    :'removal_request_id'),
  'owner cannot approve a removal request'
);

SELECT pg_temp.act('00000000-0000-4000-8000-0000000000d4');
SELECT pg_temp.assert(NOT EXISTS (
  SELECT 1 FROM public.uda_project_evidence_deletion_requests
  WHERE id = :'removal_request_id'
), 'another member cannot read a removal request');
SELECT pg_temp.must_fail(
  $q$SELECT * FROM public.list_uda_evidence_removal_requests(50)$q$,
  'nonstaff cannot read the review queue'
);

SELECT pg_temp.act('00000000-0000-4000-8000-0000000000d1');
SELECT pg_temp.must_fail(
  $q$SELECT * FROM public.list_uda_evidence_removal_requests(50)$q$,
  'review queue is disabled by default'
);
SELECT public.request_uda_approval(
  'feature_flag_change', 'evidence_removal_disposition:true'
) AS flag_approval \gset
SELECT pg_temp.act('00000000-0000-4000-8000-0000000000d2');
SELECT public.approve_uda_approval(:'flag_approval'::uuid);
SELECT pg_temp.act('00000000-0000-4000-8000-0000000000d1');
SELECT public.set_uda_feature_flag('evidence_removal_disposition', true, :'flag_approval'::uuid);
SELECT public.request_uda_approval(
  'evidence_removal_disposition', :'removal_request_id' || ':approved'
) AS disposition_approval \gset
SELECT pg_temp.act('00000000-0000-4000-8000-0000000000d2');
SELECT public.approve_uda_approval(:'disposition_approval'::uuid);
SELECT pg_temp.act('00000000-0000-4000-8000-0000000000d1');
SELECT public.list_uda_evidence_removal_requests(50);
SELECT pg_temp.must_fail(format(
  $q$SELECT public.decide_uda_evidence_removal_request(%L,'approved',
    'Synthetic disposition confirms each required evidence-removal check.',%L,
    true,true,true,false)$q$,
  :'removal_request_id', :'disposition_approval'),
  'missing legal-hold check blocks approval'
);
SELECT pg_temp.must_fail(format(
  $q$SELECT public.decide_uda_evidence_removal_request(%L,'approved',
    'Synthetic disposition confirms each required evidence-removal check.',%L,
    true,true,true,true)$q$,
  :'removal_request_id', :'disposition_approval'),
  'unresolved appeal blocks approval'
);

RESET ROLE;
INSERT INTO public.uda_project_appeal_decisions(
  appeal_id, reviewer_id, approver_id, outcome, rationale
) SELECT id,
  '00000000-0000-4000-8000-0000000000d1',
  '00000000-0000-4000-8000-0000000000d2',
  'dismissed',
  'Synthetic appeal decision satisfies the separate appeal-preservation check.'
FROM public.uda_project_assessment_appeals
WHERE assessment_id = '20000000-0000-4000-8000-0000000000d1';
SET LOCAL ROLE authenticated;
SELECT pg_temp.act('00000000-0000-4000-8000-0000000000d1');
SELECT public.decide_uda_evidence_removal_request(
  :'removal_request_id'::uuid, 'approved',
  'Synthetic disposition confirms each required evidence-removal check.',
  :'disposition_approval'::uuid, true, true, true, true
);
RESET ROLE;
SELECT pg_temp.assert(
  (SELECT status FROM public.uda_project_evidence_deletion_requests
   WHERE id = :'removal_request_id') = 'approved'
  AND EXISTS (SELECT 1 FROM storage.objects WHERE name = :'object_key'),
  'approval leaves the object stored until the operator action'
);
SET LOCAL ROLE authenticated;
SELECT pg_temp.act('00000000-0000-4000-8000-0000000000d3');
SELECT pg_temp.must_fail(
  format($q$SELECT public.get_uda_evidence_removal_object(%L)$q$, :'removal_request_id'),
  'evidence owner cannot retrieve the deletion object path'
);
SELECT pg_temp.act('00000000-0000-4000-8000-0000000000d1');
SELECT public.get_uda_evidence_removal_object(:'removal_request_id'::uuid) = :'object_key' AS exact_object_path \gset
SELECT pg_temp.assert(:'exact_object_path' = 't', 'only the exact approved object path is returned');

SELECT pg_temp.act('00000000-0000-4000-8000-0000000000d3');
WITH attempted_delete AS (
  DELETE FROM storage.objects
  WHERE bucket_id = 'uda-project-evidence-private' AND name = :'object_key'
  RETURNING 1
)
SELECT pg_temp.assert((SELECT count(*) FROM attempted_delete) = 0,
  'owner cannot directly delete a private Storage object');
RESET ROLE;
DELETE FROM storage.objects
WHERE bucket_id = 'uda-project-evidence-private' AND name = :'object_key';
SET LOCAL ROLE authenticated;
SELECT pg_temp.act('00000000-0000-4000-8000-0000000000d1');
SELECT public.complete_uda_evidence_removal(:'removal_request_id'::uuid);
RESET ROLE;
SELECT pg_temp.assert(
  (SELECT status FROM public.uda_project_evidence_deletion_requests
   WHERE id = :'removal_request_id') = 'completed'
  AND NOT EXISTS (SELECT 1 FROM storage.objects WHERE name = :'object_key')
  AND EXISTS (
    SELECT 1 FROM private.uda_project_file_events
    WHERE submission_id = '10000000-0000-4000-8000-0000000000d1'
     AND object_key = :'object_key' AND event_kind = 'deleted'
     AND actor_id = '00000000-0000-4000-8000-0000000000d1'
     AND approval_id = :'disposition_approval'
  )
  AND EXISTS (
    SELECT 1 FROM public.learner_project_submissions
    WHERE id = '10000000-0000-4000-8000-0000000000d1'
  ),
  'removal completion, attributable audit, and submission preservation'
);
SET LOCAL ROLE authenticated;
SELECT pg_temp.act('00000000-0000-4000-8000-0000000000d3');
SELECT pg_temp.must_fail(format(
  $q$INSERT INTO storage.objects(bucket_id, name) VALUES ('uda-project-evidence-private', %L)$q$,
  :'object_key'),
  'owner cannot restore removed evidence at its retained path'
);
RESET ROLE;
SELECT pg_temp.must_fail(
  $q$UPDATE private.uda_project_file_events SET event_kind='confirmed' WHERE event_kind='deleted'$q$,
  'file event history is append-only'
);

ROLLBACK;
SELECT 'PASS: owner-only intake, default-off MFA/two-person disposition, appeal/hold checks, exact private file removal, retained submission and append-only audit' AS result;
