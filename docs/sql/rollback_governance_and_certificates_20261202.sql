-- ROLLBACK for governance_controls_review_20261202.sql and appeals_and_certificates_review_20261202.sql.
-- Review-only. Run in ONE transaction. Aborts (changing nothing) if it would destroy evidence:
--   * a second assessment round exists (cannot restore the one-assessment-per-submission rule),
--   * certificates, disputes, appeal decisions or audit history exist, unless the operator has
--     exported them and explicitly confirms with:  SET uda.confirm_destroy_records = 'yes';
BEGIN;

DO $guard$
DECLARE
  confirmed boolean := COALESCE(current_setting('uda.confirm_destroy_records', true), '') = 'yes';
BEGIN
  IF EXISTS (SELECT 1 FROM public.uda_project_rubric_assessments GROUP BY submission_id HAVING count(*) > 1) THEN
    RAISE EXCEPTION 'Rollback blocked: reassessment rounds exist. Export and resolve them first.' USING ERRCODE = '55000';
  END IF;
  IF NOT confirmed AND (
       EXISTS (SELECT 1 FROM public.uda_certificates)
    OR EXISTS (SELECT 1 FROM public.uda_certificate_disputes)
    OR EXISTS (SELECT 1 FROM public.uda_project_appeal_decisions)
    OR EXISTS (SELECT 1 FROM private.uda_admin_audit)
    OR EXISTS (SELECT 1 FROM private.uda_trusted_approvals)) THEN
    RAISE EXCEPTION 'Rollback blocked: records exist. Export them, then SET uda.confirm_destroy_records = ''yes''.' USING ERRCODE = '55000';
  END IF;
END
$guard$;

-- Appeals and certificates ------------------------------------------------------
DROP FUNCTION public.verify_uda_certificate(text);
DROP FUNCTION public.list_uda_certificate_candidates();
DROP FUNCTION public.list_uda_certificates(integer);
DROP FUNCTION public.get_own_uda_certificate(text);
DROP FUNCTION public.resolve_uda_certificate_dispute(uuid, text, text, uuid);
DROP FUNCTION public.raise_uda_certificate_dispute(uuid, text);
DROP FUNCTION public.revoke_uda_certificate(uuid, text, uuid);
DROP FUNCTION public.issue_uda_certificate(uuid, uuid);
DROP FUNCTION private.uda_certificate_eligibility(uuid);
DROP TABLE public.uda_certificate_disputes;
DROP TABLE public.uda_certificates;
DROP FUNCTION private.uda_certificate_is_tamper_proof();
DROP FUNCTION public.decide_uda_project_appeal(uuid, text, text, uuid);
DROP TRIGGER uda_enforce_distinct_verifier ON public.uda_project_independent_checks;
DROP TRIGGER uda_enforce_assessment_round ON public.uda_project_rubric_assessments;
DROP FUNCTION private.uda_enforce_distinct_verifier();
DROP FUNCTION private.uda_enforce_assessment_round();
DROP TABLE public.uda_project_reassessments;
DROP TABLE public.uda_project_appeal_decisions;
ALTER TABLE public.uda_project_rubric_assessments DROP CONSTRAINT uda_rubric_one_per_round;
ALTER TABLE public.uda_project_rubric_assessments DROP COLUMN assessment_round;
ALTER TABLE public.uda_project_rubric_assessments
  ADD CONSTRAINT uda_project_rubric_assessments_submission_id_key UNIQUE (submission_id);

-- Governance ----------------------------------------------------------------------
DROP FUNCTION public.list_uda_feature_flags();
DROP FUNCTION public.list_uda_audit(integer);
DROP FUNCTION public.list_uda_open_approvals();
DROP FUNCTION public.list_uda_accounts(integer);
DROP FUNCTION public.revoke_uda_staff_role(uuid, text, uuid);
DROP FUNCTION public.appoint_uda_staff_role(uuid, text, uuid);
DROP FUNCTION public.set_uda_account_status(uuid, text, text, uuid);
DROP FUNCTION public.verify_uda_member_adult(uuid, uuid);
DROP FUNCTION public.set_uda_feature_flag(text, boolean, uuid);
DROP FUNCTION private.consume_uda_approval(uuid, text, text, uuid);
DROP FUNCTION public.approve_uda_approval(uuid);
DROP FUNCTION public.request_uda_approval(text, text);
DROP TABLE private.uda_trusted_approvals;
DROP FUNCTION public.uda_feature_enabled(text);
DROP TABLE private.uda_feature_flags;
DROP TABLE private.uda_admin_audit;
DROP FUNCTION private.uda_audit_is_append_only();
DROP FUNCTION private.uda_audit(uuid, text, text, text, jsonb);
DROP FUNCTION private.uda_is_staff(uuid, text[]);
DROP FUNCTION private.uda_mfa_fresh();

COMMIT;
