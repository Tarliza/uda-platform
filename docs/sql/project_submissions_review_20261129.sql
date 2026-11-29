-- UDA Learn project evidence and scoped review -- DISPOSABLE REVIEW CANDIDATE.
-- NOT a hosted migration. This supports adult-only TEXT evidence; no file
-- upload, approval audit, guardian workflows, or certificates are activated.
BEGIN;

CREATE TABLE public.learner_project_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  pathway_key text NOT NULL CHECK (pathway_key IN ('web-development','python-programming','data-analysis')),
  project_key text NOT NULL,
  -- Initial launch candidate accepts short TEXT evidence only; no storage
  -- paths, arbitrary external URLs or unreviewed binaries.
  evidence_text text NOT NULL CHECK (
    length(trim(evidence_text)) BETWEEN 40 AND 4000
    AND translate(evidence_text, E'\\n\\r\\t', '') !~ '[[:cntrl:]]'
  ),
  CONSTRAINT valid_uda_project_choice CHECK (
    (pathway_key='web-development' AND project_key='first-web-page')
    OR (pathway_key='python-programming' AND project_key='first-python-program')
    OR (pathway_key='data-analysis' AND project_key='first-data-report')
  ),
  attempt_number integer NOT NULL DEFAULT 1 CHECK (attempt_number IN (1,2)),
  status text NOT NULL DEFAULT 'submitted' CHECK (status = 'submitted'),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(learner_id,project_key,attempt_number),
  UNIQUE(id,learner_id)
);
CREATE INDEX learner_project_submissions_owner ON public.learner_project_submissions(learner_id,created_at DESC);
ALTER TABLE public.learner_project_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learner_project_submissions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.learner_project_submissions FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT ON public.learner_project_submissions TO authenticated;

-- Trusted staff only can create/revoke mentor assignments. Never accept an
-- assignment grant from the learner, reviewer, or a browser form.
CREATE TABLE public.project_review_assignments (
  submission_id uuid NOT NULL REFERENCES public.learner_project_submissions(id) ON DELETE CASCADE,
  mentor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  PRIMARY KEY(submission_id,mentor_id),
  CHECK(revoked_at IS NULL OR revoked_at >= assigned_at)
);
ALTER TABLE public.project_review_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_review_assignments FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.project_review_assignments FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.project_review_assignments TO authenticated;
CREATE POLICY "mentor_read_own_assignment" ON public.project_review_assignments
  FOR SELECT TO authenticated USING (
    mentor_id=(SELECT auth.uid()) AND revoked_at IS NULL
    AND EXISTS(
      SELECT 1 FROM public.member_profiles p
      WHERE p.user_id=(SELECT auth.uid())
        AND p.account_status='active' AND p.is_minor=false
    )
  );

CREATE POLICY "adult_learner_reads_own_submission" ON public.learner_project_submissions
  FOR SELECT TO authenticated USING (
    learner_id=(SELECT auth.uid()) AND EXISTS(
      SELECT 1 FROM public.member_profiles p
      WHERE p.user_id=(SELECT auth.uid()) AND p.account_status='active' AND p.is_minor=false
    )
  );
CREATE POLICY "assigned_active_adult_mentor_reads_submission" ON public.learner_project_submissions
  FOR SELECT TO authenticated USING (
    learner_id<>(SELECT auth.uid())
    AND EXISTS(
      SELECT 1 FROM public.member_profiles p
      WHERE p.user_id=(SELECT auth.uid()) AND p.account_status='active' AND p.is_minor=false
    )
    AND EXISTS(
      SELECT 1 FROM public.project_review_assignments a
      WHERE a.submission_id=id AND a.mentor_id=(SELECT auth.uid()) AND a.revoked_at IS NULL
    )
  );
CREATE POLICY "active_adult_submits_own_project" ON public.learner_project_submissions
  FOR INSERT TO authenticated WITH CHECK (
    learner_id=(SELECT auth.uid()) AND status='submitted'
    AND EXISTS(
      SELECT 1 FROM public.member_profiles p
      WHERE p.user_id=(SELECT auth.uid()) AND p.account_status='active' AND p.is_minor=false
    )
  );

-- Mentor decisions are append-only review records. They DO NOT change the
-- learner's project status or award competency. A later audited server
-- transaction must coordinate status transitions and revision/idempotency.
CREATE TABLE public.project_review_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES public.learner_project_submissions(id) ON DELETE CASCADE,
  reviewer_id uuid NOT NULL REFERENCES auth.users(id),
  outcome text NOT NULL CHECK (outcome = 'changes_requested'),
  feedback_text text NOT NULL CHECK (length(trim(feedback_text)) BETWEEN 15 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(submission_id,reviewer_id)
);
ALTER TABLE public.project_review_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_review_feedback FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.project_review_feedback FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT ON public.project_review_feedback TO authenticated;
-- A former reviewer cannot retain access simply because reviewer_id remains
-- in historical feedback. Both sides need current active adult eligibility,
-- and reviewer reads additionally require a currently valid assignment.
CREATE POLICY "adult_owner_or_reviewer_reads_feedback" ON public.project_review_feedback
  FOR SELECT TO authenticated USING (
    EXISTS (
      SELECT 1 FROM public.member_profiles p
      WHERE p.user_id=(SELECT auth.uid())
        AND p.account_status='active' AND p.is_minor=false
    )
    AND EXISTS (
      SELECT 1 FROM public.learner_project_submissions s
      WHERE s.id=submission_id AND (
        s.learner_id=(SELECT auth.uid())
        OR (
          reviewer_id=(SELECT auth.uid())
          AND s.learner_id<>(SELECT auth.uid())
          AND EXISTS (
            SELECT 1 FROM public.project_review_assignments a
            WHERE a.submission_id=s.id
              AND a.mentor_id=(SELECT auth.uid())
              AND a.revoked_at IS NULL
          )
        )
      )
    )
  );
CREATE POLICY "assigned_active_mentor_writes_independent_feedback" ON public.project_review_feedback
  FOR INSERT TO authenticated WITH CHECK (
    reviewer_id=(SELECT auth.uid())
    AND EXISTS(
      SELECT 1 FROM public.member_profiles p
      WHERE p.user_id=(SELECT auth.uid()) AND p.account_status='active' AND p.is_minor=false
    )
    AND EXISTS(
      SELECT 1 FROM public.learner_project_submissions s
      JOIN public.project_review_assignments a ON a.submission_id=s.id
      WHERE s.id=submission_id AND s.learner_id<>(SELECT auth.uid())
        AND a.mentor_id=(SELECT auth.uid()) AND a.revoked_at IS NULL
    )
  );
-- For this pilot, a second attempt is permitted only following trusted,
-- append-only 'changes_requested' feedback on the FIRST attempt.
-- Use an invoker trigger (rather than querying this table inside its own RLS
-- INSERT policy) to avoid RLS policy recursion; it sees only the owner's row.
-- No third attempt or automatic competence is supported.
CREATE FUNCTION public.validate_uda_project_resubmission()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER
SET search_path=pg_catalog,public AS $resubmission$
DECLARE previous_id uuid;
BEGIN
  IF NEW.attempt_number=1 THEN
    RETURN NEW;
  END IF;
  IF NEW.attempt_number<>2 THEN
    RAISE EXCEPTION 'Unsupported project attempt' USING ERRCODE='23514';
  END IF;
  SELECT s.id INTO previous_id
  FROM public.learner_project_submissions s
  WHERE s.learner_id=NEW.learner_id
    AND s.pathway_key=NEW.pathway_key
    AND s.project_key=NEW.project_key
    AND s.attempt_number=1;
  IF previous_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.project_review_feedback feedback
    WHERE feedback.submission_id=previous_id AND feedback.outcome='changes_requested'
  ) THEN
    RAISE EXCEPTION 'Revision guidance required before resubmission'
      USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$resubmission$;
REVOKE ALL ON FUNCTION public.validate_uda_project_resubmission()
  FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER enforce_uda_project_resubmission
BEFORE INSERT ON public.learner_project_submissions
FOR EACH ROW EXECUTE FUNCTION public.validate_uda_project_resubmission();

COMMIT;
