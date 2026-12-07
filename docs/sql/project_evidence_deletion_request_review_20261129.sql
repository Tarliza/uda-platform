-- REVIEW ONLY — this file implements request intake only; physical disposition
-- is separately defined in project_evidence_removal_operations_review_20261207.sql.
-- An owner's request is NOT permission to delete evidence, audit logs,
-- appeals or legal-hold data. Human review is mandatory before any action.
BEGIN;
CREATE TABLE public.uda_project_evidence_deletion_requests(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 submission_id uuid NOT NULL UNIQUE
   REFERENCES public.uda_project_file_slots(submission_id),
 owner_id uuid NOT NULL REFERENCES auth.users(id),
 reason text NOT NULL CHECK (
   length(trim(reason)) BETWEEN 20 AND 500
   AND reason !~ '[[:cntrl:]]'
 ),
 status text NOT NULL DEFAULT 'pending_review'
   CHECK(status='pending_review'),
 requested_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX uda_evidence_deletion_owner_idx
 ON public.uda_project_evidence_deletion_requests(owner_id,requested_at DESC);
ALTER TABLE public.uda_project_evidence_deletion_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uda_project_evidence_deletion_requests FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.uda_project_evidence_deletion_requests
 FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT,INSERT ON public.uda_project_evidence_deletion_requests TO authenticated;
CREATE POLICY "owner_reads_own_evidence_removal_request"
 ON public.uda_project_evidence_deletion_requests FOR SELECT TO authenticated
 USING(
  owner_id=(SELECT auth.uid())
  AND (SELECT public.uda_session_is_current()) AND EXISTS(
   SELECT 1 FROM public.member_profiles p
   WHERE p.user_id=(SELECT auth.uid()) AND p.account_status='active'
    AND p.is_minor=false
  )
  AND (SELECT public.uda_current_user_is_verified_adult())
 );
CREATE POLICY "owner_requests_human_review_of_own_confirmed_file"
 ON public.uda_project_evidence_deletion_requests FOR INSERT TO authenticated
 WITH CHECK(
  owner_id=(SELECT auth.uid()) AND status='pending_review'
  AND (SELECT public.uda_session_is_current())
  AND EXISTS (
   SELECT 1 FROM public.member_profiles p
   WHERE p.user_id=(SELECT auth.uid()) AND p.account_status='active'
    AND p.is_minor=false
  )
  AND (SELECT public.uda_current_user_is_verified_adult())
  AND EXISTS(
   SELECT 1 FROM public.uda_project_file_slots slot
   WHERE slot.submission_id=public.uda_project_evidence_deletion_requests.submission_id
     AND slot.owner_id=(SELECT auth.uid()) AND slot.confirmed_at IS NOT NULL
  )
 );
-- No UPDATE or DELETE policies. No Storage DELETE grants.
-- No client UPDATE/DELETE or Storage DELETE is granted here. The subsequent
-- operations review adds the separately gated, two-person disposition path.
COMMIT;
