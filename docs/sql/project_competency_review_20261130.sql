-- REVIEW-ONLY COMPETENCY EVIDENCE CANDIDATE. NOT a hosted migration.
-- Adult-only pilot; no certificates, credential issuance, or progression unlocks.
BEGIN;
CREATE TABLE public.uda_project_rubric_assessments(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL UNIQUE REFERENCES public.learner_project_submissions(id) ON DELETE CASCADE,
  reviewer_id uuid NOT NULL REFERENCES auth.users(id),
  correctness boolean NOT NULL,
  explanation boolean NOT NULL,
  testing boolean NOT NULL,
  accessibility boolean NOT NULL,
  observations text NOT NULL CHECK (length(trim(observations)) BETWEEN 40 AND 2000
    AND observations !~ '[[:cntrl:]]'),
  recommendation text NOT NULL DEFAULT 'independent_check_requested'
    CHECK (recommendation='independent_check_requested'),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.uda_project_rubric_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uda_project_rubric_assessments FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.uda_project_rubric_assessments FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT ON public.uda_project_rubric_assessments TO authenticated;
CREATE POLICY "eligible_learner_reads_own_rubric" ON public.uda_project_rubric_assessments
 FOR SELECT TO authenticated USING (
  (SELECT public.uda_session_is_current())
  AND
  EXISTS(
   SELECT 1 FROM public.learner_project_submissions s
   JOIN public.member_profiles p ON p.user_id=s.learner_id
   WHERE s.id=submission_id AND s.learner_id=(SELECT auth.uid())
    AND p.account_status='active' AND p.is_minor=false
  )
  AND (SELECT public.uda_current_user_is_verified_adult())
 );
CREATE POLICY "currently_assigned_mentor_reads_rubric" ON public.uda_project_rubric_assessments
 FOR SELECT TO authenticated USING (
  (SELECT public.uda_session_is_current())
  AND
  reviewer_id=(SELECT auth.uid()) AND (SELECT private.current_uda_verified_mentor())
  AND (SELECT public.uda_current_user_is_verified_adult())
  AND EXISTS(
   SELECT 1 FROM public.project_review_assignments a
   JOIN public.member_profiles p ON p.user_id=a.mentor_id
   WHERE a.submission_id=submission_id AND a.mentor_id=(SELECT auth.uid())
    AND a.revoked_at IS NULL AND p.account_status='active' AND p.is_minor=false
  )
 );
CREATE POLICY "assigned_verified_mentor_adds_one_independent_rubric" ON public.uda_project_rubric_assessments
 FOR INSERT TO authenticated WITH CHECK (
  (SELECT public.uda_session_is_current())
  AND
  reviewer_id=(SELECT auth.uid()) AND (SELECT private.current_uda_verified_mentor())
  AND (SELECT public.uda_current_user_is_verified_adult())
  AND EXISTS(
   SELECT 1 FROM public.project_review_assignments a
   JOIN public.learner_project_submissions s ON s.id=a.submission_id
   JOIN public.member_profiles reviewer ON reviewer.user_id=a.mentor_id
   WHERE a.submission_id=submission_id AND a.mentor_id=(SELECT auth.uid())
    AND a.revoked_at IS NULL AND s.learner_id<>(SELECT auth.uid())
    AND reviewer.account_status='active' AND reviewer.is_minor=false
  )
);
-- Do not query another member's row-protected profile from an invoker
-- policy. Return one boolean only after verifying the current leadership
-- operator and the eligible project owner, inside a trusted definer helper.
-- Neither member identities nor profile fields are exposed through this RPC.
CREATE FUNCTION private.uda_operator_can_review_submission(p_submission_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $operator_scope$
 SELECT (SELECT public.current_uda_mentor_operator())
 AND EXISTS(
   SELECT 1 FROM public.learner_project_submissions s
   JOIN public.member_profiles owner_profile ON owner_profile.user_id=s.learner_id
   JOIN private.member_identity owner_identity ON owner_identity.user_id=s.learner_id
   WHERE s.id=p_submission_id AND s.learner_id<>(SELECT auth.uid())
     AND owner_profile.account_status='active' AND owner_profile.is_minor=false
     AND owner_identity.adult_verified_at IS NOT NULL
 );
$operator_scope$;
REVOKE ALL ON FUNCTION private.uda_operator_can_review_submission(uuid)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION private.uda_operator_can_review_submission(uuid)
 TO authenticated;

CREATE POLICY "independent_operator_reads_rubric" ON public.uda_project_rubric_assessments
 FOR SELECT TO authenticated USING (
  (SELECT public.uda_session_is_current())
  AND
  reviewer_id<>(SELECT auth.uid())
  AND private.uda_operator_can_review_submission(submission_id)
);
CREATE POLICY "independent_operator_reads_submission" ON public.learner_project_submissions
 FOR SELECT TO authenticated USING (
  (SELECT public.uda_session_is_current())
  AND
  private.uda_operator_can_review_submission(id)
);
-- Immutable by design: neither authenticated nor browser roles can UPDATE/DELETE.
CREATE TABLE public.uda_project_independent_checks(
 assessment_id uuid PRIMARY KEY REFERENCES public.uda_project_rubric_assessments(id),
 verifier_id uuid NOT NULL REFERENCES auth.users(id),
 decision text NOT NULL CHECK (decision IN ('evidence_sufficient','further_work_required')),
 rationale text NOT NULL CHECK (length(trim(rationale)) BETWEEN 40 AND 2000
   AND rationale !~ '[[:cntrl:]]'),
 approval_reference text NOT NULL CHECK(approval_reference ~ '^UDA-[A-Z0-9-]{6,74}$'),
 decided_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.uda_project_independent_checks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uda_project_independent_checks FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.uda_project_independent_checks FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.uda_project_independent_checks TO authenticated;
CREATE POLICY "owner_can_read_own_independent_check" ON public.uda_project_independent_checks
 FOR SELECT TO authenticated USING (
  (SELECT public.uda_session_is_current())
  AND
  EXISTS(
   SELECT 1 FROM public.uda_project_rubric_assessments a
   JOIN public.learner_project_submissions s ON s.id=a.submission_id
   JOIN public.member_profiles p ON p.user_id=s.learner_id
   WHERE a.id=assessment_id AND s.learner_id=(SELECT auth.uid())
    AND p.account_status='active' AND p.is_minor=false
  )
  AND (SELECT public.uda_current_user_is_verified_adult())
 );
CREATE POLICY "independent_operator_reads_check" ON public.uda_project_independent_checks
 FOR SELECT TO authenticated USING (
  (SELECT public.uda_session_is_current())
  AND
  (SELECT public.current_uda_mentor_operator())
);
-- A distinct leadership operator must verify current evidence. This operation
-- is not proof of real approval; the reference must be checked outside the app.
CREATE FUNCTION public.check_uda_project_competency(
 p_assessment_id uuid, p_decision text, p_rationale text, p_approval_reference text
) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $independent$
DECLARE actor uuid := auth.uid();
BEGIN
 IF actor IS NULL OR NOT public.current_uda_mentor_operator() THEN
  RAISE EXCEPTION 'Not authorized to verify review evidence' USING ERRCODE='42501';
 END IF;
 IF p_assessment_id IS NULL OR p_decision IS NULL
    OR p_decision NOT IN ('evidence_sufficient','further_work_required')
    OR p_rationale IS NULL OR length(trim(p_rationale)) NOT BETWEEN 40 AND 2000
    OR p_rationale ~ '[[:cntrl:]]'
    OR p_approval_reference IS NULL
    OR p_approval_reference !~ '^UDA-[A-Z0-9-]{6,74}$' THEN
  RAISE EXCEPTION 'Invalid independent verification' USING ERRCODE='22023';
 END IF;
 IF NOT EXISTS(
  SELECT 1 FROM public.uda_project_rubric_assessments a
  JOIN public.learner_project_submissions s ON s.id=a.submission_id
  JOIN public.member_profiles owner ON owner.user_id=s.learner_id
  JOIN public.member_profiles reviewer ON reviewer.user_id=a.reviewer_id
  JOIN private.member_identity owner_identity ON owner_identity.user_id=owner.user_id
  JOIN private.member_identity reviewer_identity ON reviewer_identity.user_id=reviewer.user_id
  WHERE a.id=p_assessment_id
   AND a.reviewer_id<>actor AND s.learner_id<>actor
   AND owner.account_status='active' AND owner.is_minor=false
   AND reviewer.account_status='active' AND reviewer.is_minor=false
   AND owner_identity.adult_verified_at IS NOT NULL
   AND reviewer_identity.adult_verified_at IS NOT NULL
   AND EXISTS(
     SELECT 1 FROM private.role_assignments r
     WHERE r.user_id=a.reviewer_id AND r.role_key='verified_mentor'
       AND r.scope_type='global' AND r.scope_id IS NULL AND r.revoked_at IS NULL
   )
   AND EXISTS(
     SELECT 1 FROM public.project_review_assignments assn
     WHERE assn.submission_id=s.id AND assn.mentor_id=a.reviewer_id
       AND assn.revoked_at IS NULL
   )
   AND (p_decision<>'evidence_sufficient' OR
     (a.correctness AND a.explanation AND a.testing AND a.accessibility))
 ) THEN
  RAISE EXCEPTION 'A distinct eligible independent verifier is required' USING ERRCODE='42501';
 END IF;
 INSERT INTO public.uda_project_independent_checks(
  assessment_id,verifier_id,decision,rationale,approval_reference)
 VALUES(p_assessment_id,actor,p_decision,trim(p_rationale),p_approval_reference);
 RETURN true;
END;
$independent$;
REVOKE ALL ON FUNCTION public.check_uda_project_competency(uuid,text,text,text)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.check_uda_project_competency(uuid,text,text,text)
 TO authenticated;
COMMIT;
