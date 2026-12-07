-- Review-only, non-adjudicating learner appeal intake.
-- No decision changes, certificates, staff response or automatic appeals outcome.
BEGIN;
CREATE TABLE public.uda_project_assessment_appeals(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 assessment_id uuid NOT NULL UNIQUE
   REFERENCES public.uda_project_independent_checks(assessment_id),
 owner_id uuid NOT NULL REFERENCES auth.users(id),
 reason text NOT NULL CHECK(
   length(trim(reason)) BETWEEN 40 AND 2000
   AND reason !~ '[[:cntrl:]]'
 ),
 status text NOT NULL DEFAULT 'awaiting_independent_review'
  CHECK(status='awaiting_independent_review'),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX uda_appeal_owner_idx ON public.uda_project_assessment_appeals(owner_id,created_at);
ALTER TABLE public.uda_project_assessment_appeals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uda_project_assessment_appeals FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.uda_project_assessment_appeals
 FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT ON public.uda_project_assessment_appeals TO authenticated;
CREATE POLICY "adult_owner_reads_own_appeal"
 ON public.uda_project_assessment_appeals FOR SELECT TO authenticated
 USING(
  owner_id=(SELECT auth.uid())
  AND (SELECT public.uda_session_is_current())
  AND EXISTS(
   SELECT 1 FROM public.member_profiles p WHERE p.user_id=(SELECT auth.uid())
    AND p.account_status='active' AND p.is_minor=false
  )
  AND (SELECT public.uda_current_user_is_verified_adult())
 );
CREATE POLICY "adult_owner_appeals_own_independent_decision"
 ON public.uda_project_assessment_appeals FOR INSERT TO authenticated
 WITH CHECK(
  owner_id=(SELECT auth.uid())
  AND status='awaiting_independent_review'
  AND (SELECT public.uda_session_is_current())
  AND EXISTS(
   SELECT 1 FROM public.member_profiles p WHERE p.user_id=(SELECT auth.uid())
    AND p.account_status='active' AND p.is_minor=false
  )
  AND (SELECT public.uda_current_user_is_verified_adult())
  AND EXISTS(
   SELECT 1 FROM public.uda_project_independent_checks d
   JOIN public.uda_project_rubric_assessments rubric ON rubric.id=d.assessment_id
   JOIN public.learner_project_submissions submission
     ON submission.id=rubric.submission_id
   WHERE d.assessment_id=uda_project_assessment_appeals.assessment_id
     AND submission.learner_id=(SELECT auth.uid())
  )
 );
-- A separate eligible operator may read the queue but cannot adjudicate it,
-- approve projects, or change the submitted learner's reason through this table.
CREATE POLICY "independent_operator_reads_appeal_queue"
 ON public.uda_project_assessment_appeals FOR SELECT TO authenticated
 USING(
  (SELECT public.current_uda_mentor_operator())
  AND (SELECT public.uda_session_is_current())
  AND (SELECT public.uda_current_user_is_verified_adult())
  AND owner_id<>(SELECT auth.uid())
  AND EXISTS(
   SELECT 1 FROM public.uda_project_rubric_assessments r
   WHERE r.id=assessment_id
     AND r.reviewer_id<>(SELECT auth.uid())
     AND private.uda_operator_can_review_submission(r.submission_id)
  )
 );
-- No UPDATE / DELETE policies or privileges. A separate, audited appeals
-- adjudication service and conflict procedures require independent approval.
COMMIT;
