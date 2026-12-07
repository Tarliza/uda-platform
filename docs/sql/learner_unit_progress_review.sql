-- UDA authenticated course progress — REVIEW CANDIDATE, NOT YET HOSTED.
-- For disposable PostgreSQL verification before CLI migration and owner release.
-- Actual lesson completion is self-recorded, NEVER a competency award.
BEGIN;

CREATE TABLE public.learner_unit_progress (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  pathway_key text NOT NULL,
  unit_key text NOT NULL,
  status text NOT NULL CHECK (status IN ('in_progress','completed')),
  revision bigint NOT NULL DEFAULT 0 CHECK (revision >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id,pathway_key,unit_key),
  CONSTRAINT valid_uda_foundational_unit CHECK (
    (pathway_key='web-development' AND unit_key IN
      ('intro','html-content','css-first-styles','javascript-first-interaction'))
    OR (pathway_key='python-programming' AND unit_key IN
      ('intro','strings-and-input','conditions','functions'))
    OR (pathway_key='data-analysis' AND unit_key IN
      ('intro','clean-tables','averages-and-comparisons','charts-and-reporting'))
  )
);

ALTER TABLE public.learner_unit_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learner_unit_progress FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.learner_unit_progress FROM public,anon,authenticated,service_role;
GRANT SELECT,INSERT ON public.learner_unit_progress TO authenticated;
GRANT UPDATE (status,revision) ON public.learner_unit_progress TO authenticated;

-- Check fresh database authority, not JWT user_metadata or form fields.
CREATE POLICY "active_adult_read_own_course_progress"
ON public.learner_unit_progress FOR SELECT TO authenticated
USING (
  user_id = (select auth.uid())
  AND (select public.uda_session_is_current()) AND EXISTS (
    SELECT 1 FROM public.member_profiles p
    WHERE p.user_id = (select auth.uid())
      AND p.account_status='active' AND p.is_minor=false
  )
  AND (select public.uda_current_user_is_verified_adult())
);
CREATE POLICY "active_adult_insert_own_course_progress"
ON public.learner_unit_progress FOR INSERT TO authenticated
WITH CHECK (
  user_id = (select auth.uid()) AND revision=0
  AND (select public.uda_session_is_current())
  AND EXISTS (
    SELECT 1 FROM public.member_profiles p
    WHERE p.user_id=(select auth.uid())
      AND p.account_status='active' AND p.is_minor=false
  )
  AND (select public.uda_current_user_is_verified_adult())
);
CREATE POLICY "active_adult_update_own_course_progress"
ON public.learner_unit_progress FOR UPDATE TO authenticated
USING (
  user_id=(select auth.uid())
  AND (select public.uda_session_is_current()) AND EXISTS (
    SELECT 1 FROM public.member_profiles p
    WHERE p.user_id=(select auth.uid())
      AND p.account_status='active' AND p.is_minor=false
  )
  AND (select public.uda_current_user_is_verified_adult())
)
WITH CHECK (
  user_id=(select auth.uid())
  AND (select public.uda_session_is_current()) AND EXISTS (
    SELECT 1 FROM public.member_profiles p
    WHERE p.user_id=(select auth.uid())
      AND p.account_status='active' AND p.is_minor=false
  )
  AND (select public.uda_current_user_is_verified_adult())
);

-- Reject direct Data API attempts to jump revisions, rewrite owner/course
-- identifiers or backdate updates, even if a direct REST call bypasses Next.
CREATE FUNCTION public.validate_uda_unit_progress_revision()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER
SET search_path=pg_catalog,public AS $body$
BEGIN
  IF NEW.user_id IS DISTINCT FROM OLD.user_id
    OR NEW.pathway_key IS DISTINCT FROM OLD.pathway_key
    OR NEW.unit_key IS DISTINCT FROM OLD.unit_key THEN
    RAISE EXCEPTION 'Course progress identity is immutable' USING ERRCODE='23514';
  END IF;
  IF NEW.revision <> OLD.revision + 1 THEN
    RAISE EXCEPTION 'Progress revision must increment by one' USING ERRCODE='23514';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$body$;
REVOKE ALL ON FUNCTION public.validate_uda_unit_progress_revision()
  FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER enforce_uda_unit_progress_revision
BEFORE UPDATE ON public.learner_unit_progress
FOR EACH ROW EXECUTE FUNCTION public.validate_uda_unit_progress_revision();

COMMIT;
