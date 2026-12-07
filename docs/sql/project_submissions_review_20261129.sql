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

-- A narrowly scoped role probe is permitted inside RLS policies.
-- No private table SELECT grants or service credentials are exposed to users.
-- This SECURITY DEFINER helper only answers whether the CURRENT authenticated
-- account has an unrevoked verified_mentor grant from trusted staff.
GRANT USAGE ON SCHEMA private TO authenticated;
CREATE FUNCTION private.current_uda_verified_mentor()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = ''
AS $mentor_role$
  SELECT EXISTS (
    SELECT 1 FROM private.role_assignments r
    JOIN public.member_profiles p ON p.user_id = r.user_id
    JOIN private.member_identity i ON i.user_id = r.user_id
    WHERE r.user_id = (SELECT auth.uid())
      AND r.role_key = 'verified_mentor'
      AND r.scope_type = 'global'
      AND r.scope_id IS NULL
      AND r.revoked_at IS NULL
      AND p.account_status = 'active' AND p.is_minor = false
      AND i.adult_verified_at IS NOT NULL
      AND public.uda_session_is_current()
  );
$mentor_role$;
REVOKE ALL ON FUNCTION private.current_uda_verified_mentor()
  FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION private.current_uda_verified_mentor()
  TO authenticated;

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
-- Even trusted writers must not assign an unvetted mentor, learner to
-- themself, inactive account or an unapproved minor.
-- Neither browser nor authenticated role receives INSERT/UPDATE privilege.
CREATE FUNCTION private.validate_uda_review_assignment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = '' AS $assignment$
DECLARE owner_id uuid;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.revoked_at IS NOT NULL
       OR NEW.revoked_at IS NULL
       OR NEW.submission_id IS DISTINCT FROM OLD.submission_id
       OR NEW.mentor_id IS DISTINCT FROM OLD.mentor_id
       OR NEW.assigned_at IS DISTINCT FROM OLD.assigned_at THEN
      RAISE EXCEPTION 'Review assignments may only be revoked, never reassigned or restored'
        USING ERRCODE='23514';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.revoked_at IS NOT NULL THEN
    RAISE EXCEPTION 'New review assignment must be unrevoked'
      USING ERRCODE='23514';
  END IF;
  SELECT s.learner_id INTO owner_id
  FROM public.learner_project_submissions s
  WHERE s.id=NEW.submission_id;
  IF owner_id IS NULL OR owner_id=NEW.mentor_id OR NOT EXISTS (
    SELECT 1 FROM public.member_profiles p
    JOIN private.member_identity i ON i.user_id = p.user_id
    WHERE p.user_id=owner_id AND p.account_status='active' AND p.is_minor=false
      AND i.adult_verified_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Invalid learner review assignment'
      USING ERRCODE='23514';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.member_profiles p
    JOIN private.role_assignments r ON r.user_id=p.user_id
    JOIN private.member_identity i ON i.user_id=p.user_id
    WHERE p.user_id=NEW.mentor_id
      AND p.account_status='active' AND p.is_minor=false
      AND i.adult_verified_at IS NOT NULL
      AND r.role_key='verified_mentor' AND r.scope_type='global'
      AND r.scope_id IS NULL AND r.revoked_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Reviewer requires active verified mentor grant'
      USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$assignment$;
REVOKE ALL ON FUNCTION private.validate_uda_review_assignment()
  FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER enforce_uda_review_assignment
BEFORE INSERT OR UPDATE ON public.project_review_assignments
FOR EACH ROW EXECUTE FUNCTION private.validate_uda_review_assignment();

-- Assignment and revocation are sensitive operator events. The private audit
-- record is append-only and unavailable to ordinary Auth/REST clients.
CREATE TABLE private.uda_project_review_assignment_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 submission_id uuid NOT NULL,
 mentor_id uuid NOT NULL,
 action text NOT NULL CHECK (action IN ('assigned','revoked')),
 recorded_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON private.uda_project_review_assignment_events
 FROM PUBLIC,anon,authenticated,service_role;
CREATE INDEX uda_review_assignment_audit_idx
 ON private.uda_project_review_assignment_events(submission_id,recorded_at);
CREATE FUNCTION private.audit_uda_review_assignment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $assignment_audit$
BEGIN
 INSERT INTO private.uda_project_review_assignment_events(submission_id,mentor_id,action)
 VALUES(NEW.submission_id,NEW.mentor_id,
   CASE WHEN TG_OP='INSERT' THEN 'assigned' ELSE 'revoked' END);
 RETURN NEW;
END;
$assignment_audit$;
REVOKE ALL ON FUNCTION private.audit_uda_review_assignment()
 FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER audit_uda_review_assignment_create
 AFTER INSERT ON public.project_review_assignments FOR EACH ROW
 EXECUTE FUNCTION private.audit_uda_review_assignment();
CREATE TRIGGER audit_uda_review_assignment_revoke
 AFTER UPDATE OF revoked_at ON public.project_review_assignments FOR EACH ROW
 WHEN(OLD.revoked_at IS NULL AND NEW.revoked_at IS NOT NULL)
 EXECUTE FUNCTION private.audit_uda_review_assignment();

ALTER TABLE public.project_review_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_review_assignments FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.project_review_assignments FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.project_review_assignments TO authenticated;
CREATE POLICY "mentor_read_own_assignment" ON public.project_review_assignments
  FOR SELECT TO authenticated USING (
    mentor_id=(SELECT auth.uid()) AND revoked_at IS NULL
    AND (SELECT public.uda_session_is_current())
    AND (SELECT private.current_uda_verified_mentor())
    AND EXISTS(
      SELECT 1 FROM public.member_profiles p
      WHERE p.user_id=(SELECT auth.uid())
        AND p.account_status='active' AND p.is_minor=false
    )
    AND (SELECT public.uda_current_user_is_verified_adult())
  );

CREATE POLICY "adult_learner_reads_own_submission" ON public.learner_project_submissions
  FOR SELECT TO authenticated USING (
    learner_id=(SELECT auth.uid())
    AND (SELECT public.uda_session_is_current()) AND EXISTS(
      SELECT 1 FROM public.member_profiles p
      WHERE p.user_id=(SELECT auth.uid()) AND p.account_status='active' AND p.is_minor=false
    )
    AND (SELECT public.uda_current_user_is_verified_adult())
  );
CREATE POLICY "assigned_active_adult_mentor_reads_submission" ON public.learner_project_submissions
  FOR SELECT TO authenticated USING (
    learner_id<>(SELECT auth.uid())
    AND (SELECT public.uda_session_is_current())
    AND (SELECT private.current_uda_verified_mentor())
    AND EXISTS(
      SELECT 1 FROM public.member_profiles p
      WHERE p.user_id=(SELECT auth.uid()) AND p.account_status='active' AND p.is_minor=false
    )
    AND (SELECT public.uda_current_user_is_verified_adult())
    AND EXISTS(
      SELECT 1 FROM public.project_review_assignments a
      WHERE a.submission_id=id AND a.mentor_id=(SELECT auth.uid()) AND a.revoked_at IS NULL
    )
  );
CREATE POLICY "active_adult_submits_own_project" ON public.learner_project_submissions
  FOR INSERT TO authenticated WITH CHECK (
    learner_id=(SELECT auth.uid()) AND status='submitted'
    AND (SELECT public.uda_session_is_current())
    AND EXISTS(
      SELECT 1 FROM public.member_profiles p
      WHERE p.user_id=(SELECT auth.uid()) AND p.account_status='active' AND p.is_minor=false
    )
    AND (SELECT public.uda_current_user_is_verified_adult())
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
    (SELECT public.uda_session_is_current())
    AND
    EXISTS (
      SELECT 1 FROM public.member_profiles p
      WHERE p.user_id=(SELECT auth.uid())
        AND p.account_status='active' AND p.is_minor=false
    )
    AND (SELECT public.uda_current_user_is_verified_adult())
    AND EXISTS (
      SELECT 1 FROM public.learner_project_submissions s
      WHERE s.id=submission_id AND (
        s.learner_id=(SELECT auth.uid())
        OR (
          reviewer_id=(SELECT auth.uid())
          AND s.learner_id<>(SELECT auth.uid())
          AND (SELECT private.current_uda_verified_mentor())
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
    AND (SELECT public.uda_session_is_current())
    AND (SELECT private.current_uda_verified_mentor())
    AND EXISTS(
      SELECT 1 FROM public.member_profiles p
      WHERE p.user_id=(SELECT auth.uid()) AND p.account_status='active' AND p.is_minor=false
    )
    AND (SELECT public.uda_current_user_is_verified_adult())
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
