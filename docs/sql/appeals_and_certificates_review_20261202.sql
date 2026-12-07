-- UDA APPEAL ADJUDICATION + CERTIFICATES — REVIEW-ONLY SQL. NOT applied to hosted Supabase.
-- Depends on: identity_foundation, project_submissions, mentor_operator, project_competency,
-- project_assessment_appeals and governance_controls (all *_review SQL, in that order).
--
-- Policy implemented here:
--   * An appeal is decided by an independent reviewer: not the learner, not any assessor of the
--     submission, not any earlier verifier; a different second person approves it (trusted approval).
--   * An upheld appeal authorizes ONE controlled reassessment by a different assessor and verifier.
--   * A certificate is issued only for competency evidence verified as sufficient, never because
--     lessons were marked complete, and only with two-person authorization.
--   * Certificates can be disputed and revoked; public verification reveals no personal data.
--   * Everything is disabled until the 'appeals' / 'certificates' / 'certificate_verification'
--     feature flags are enabled through the approved activation process.
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Controlled reassessment rounds on the existing assessment table
-- ---------------------------------------------------------------------------
ALTER TABLE public.uda_project_rubric_assessments
  ADD COLUMN assessment_round smallint NOT NULL DEFAULT 1 CHECK (assessment_round BETWEEN 1 AND 2);
ALTER TABLE public.uda_project_rubric_assessments
  DROP CONSTRAINT uda_project_rubric_assessments_submission_id_key;
ALTER TABLE public.uda_project_rubric_assessments
  ADD CONSTRAINT uda_rubric_one_per_round UNIQUE (submission_id, assessment_round);

-- ---------------------------------------------------------------------------
-- 2. Independent appeal decisions
-- ---------------------------------------------------------------------------
CREATE TABLE public.uda_project_appeal_decisions (
  appeal_id uuid PRIMARY KEY REFERENCES public.uda_project_assessment_appeals(id),
  reviewer_id uuid NOT NULL REFERENCES auth.users(id),
  approver_id uuid NOT NULL REFERENCES auth.users(id),
  outcome text NOT NULL CHECK (outcome IN ('upheld_reassessment', 'dismissed')),
  rationale text NOT NULL CHECK (length(trim(rationale)) BETWEEN 40 AND 2000
    AND rationale !~ '[[:cntrl:]]'),
  decided_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT two_people CHECK (reviewer_id <> approver_id)
);
ALTER TABLE public.uda_project_appeal_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uda_project_appeal_decisions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.uda_project_appeal_decisions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.uda_project_appeal_decisions TO authenticated;
CREATE POLICY "owner_reads_own_appeal_decision" ON public.uda_project_appeal_decisions
  FOR SELECT TO authenticated USING (
    (SELECT public.uda_session_is_current())
    AND
    EXISTS (
      SELECT 1 FROM public.uda_project_assessment_appeals ap
      JOIN public.member_profiles p ON p.user_id = ap.owner_id
      WHERE ap.id = appeal_id AND ap.owner_id = (SELECT auth.uid())
        AND p.account_status = 'active' AND p.is_minor = false
    )
    AND (SELECT public.uda_current_user_is_verified_adult())
  );
CREATE POLICY "staff_read_appeal_decisions" ON public.uda_project_appeal_decisions
  FOR SELECT TO authenticated USING (
    (SELECT public.uda_session_is_current())
    AND (SELECT public.current_uda_mentor_operator())
  );

CREATE TABLE public.uda_project_reassessments (
  appeal_id uuid PRIMARY KEY REFERENCES public.uda_project_appeal_decisions(appeal_id),
  submission_id uuid NOT NULL REFERENCES public.learner_project_submissions(id),
  round_authorised smallint NOT NULL CHECK (round_authorised = 2),
  authorised_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (submission_id, round_authorised)
);
ALTER TABLE public.uda_project_reassessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uda_project_reassessments FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.uda_project_reassessments FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.uda_project_reassessments TO authenticated;
CREATE POLICY "owner_or_staff_reads_reassessment" ON public.uda_project_reassessments
  FOR SELECT TO authenticated USING (
    (SELECT public.uda_session_is_current())
    AND (
      (SELECT public.current_uda_mentor_operator())
      OR EXISTS (
        SELECT 1 FROM public.learner_project_submissions s
        WHERE s.id = submission_id AND s.learner_id = (SELECT auth.uid())
          AND (SELECT public.uda_current_user_is_verified_adult())
      )
    )
  );

-- A second assessment is possible only when an upheld appeal authorized it, and never by
-- or with the same assessor/verifier as before.
CREATE FUNCTION private.uda_enforce_assessment_round() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $round$
DECLARE current_round smallint;
BEGIN
  SELECT COALESCE(max(a.assessment_round), 0) INTO current_round
  FROM public.uda_project_rubric_assessments a WHERE a.submission_id = NEW.submission_id;
  NEW.assessment_round := current_round + 1;
  IF current_round >= 1 THEN
    IF NOT EXISTS (SELECT 1 FROM public.uda_project_reassessments r
                   WHERE r.submission_id = NEW.submission_id AND r.round_authorised = NEW.assessment_round) THEN
      RAISE EXCEPTION 'This submission already has an assessment' USING ERRCODE = '23505';
    END IF;
    IF EXISTS (SELECT 1 FROM public.uda_project_rubric_assessments a
               WHERE a.submission_id = NEW.submission_id AND a.reviewer_id = NEW.reviewer_id) THEN
      RAISE EXCEPTION 'Reassessment requires a different assessor' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$round$;
REVOKE ALL ON FUNCTION private.uda_enforce_assessment_round() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER uda_enforce_assessment_round BEFORE INSERT ON public.uda_project_rubric_assessments
  FOR EACH ROW EXECUTE FUNCTION private.uda_enforce_assessment_round();

CREATE FUNCTION private.uda_enforce_distinct_verifier() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $verifier$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.uda_project_rubric_assessments new_round
    JOIN public.uda_project_rubric_assessments earlier
      ON earlier.submission_id = new_round.submission_id AND earlier.assessment_round < new_round.assessment_round
    JOIN public.uda_project_independent_checks c ON c.assessment_id = earlier.id
    WHERE new_round.id = NEW.assessment_id AND c.verifier_id = NEW.verifier_id
  ) THEN
    RAISE EXCEPTION 'Reassessment requires a different independent verifier' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$verifier$;
REVOKE ALL ON FUNCTION private.uda_enforce_distinct_verifier() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER uda_enforce_distinct_verifier BEFORE INSERT ON public.uda_project_independent_checks
  FOR EACH ROW EXECUTE FUNCTION private.uda_enforce_distinct_verifier();

CREATE FUNCTION public.decide_uda_project_appeal(
  p_appeal_id uuid, p_outcome text, p_rationale text, p_approval uuid
) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $decide$
DECLARE
  actor uuid := auth.uid();
  owner uuid; sub uuid; assessed_round smallint; approver uuid;
BEGIN
  IF actor IS NULL OR NOT private.uda_is_staff(actor, ARRAY['leadership_admin']) THEN
    RAISE EXCEPTION 'Not authorized to decide appeals' USING ERRCODE = '42501';
  END IF;
  IF NOT private.uda_mfa_fresh() THEN
    RAISE EXCEPTION 'Recent TOTP verification required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.uda_feature_enabled('appeals') THEN
    RAISE EXCEPTION 'Appeals are not enabled' USING ERRCODE = '55000';
  END IF;
  IF p_outcome NOT IN ('upheld_reassessment', 'dismissed') OR p_rationale IS NULL
     OR length(trim(p_rationale)) NOT BETWEEN 40 AND 2000 OR p_rationale ~ '[[:cntrl:]]' THEN
    RAISE EXCEPTION 'A recorded rationale of 40 to 2000 characters is required' USING ERRCODE = '22023';
  END IF;
  SELECT ap.owner_id, a.submission_id, a.assessment_round
    INTO owner, sub, assessed_round
  FROM public.uda_project_assessment_appeals ap
  JOIN public.uda_project_rubric_assessments a ON a.id = ap.assessment_id
  WHERE ap.id = p_appeal_id
    AND NOT EXISTS (SELECT 1 FROM public.uda_project_appeal_decisions d WHERE d.appeal_id = ap.id)
  FOR UPDATE OF ap;
  IF owner IS NULL THEN
    RAISE EXCEPTION 'Appeal not found or already decided' USING ERRCODE = '22023';
  END IF;
  SELECT t.approved_by INTO approver FROM private.uda_trusted_approvals t WHERE t.id = p_approval;
  -- Independence: nobody connected to the original assessment may decide OR approve.
  IF actor = owner OR approver IS NULL OR approver = owner OR EXISTS (
       SELECT 1 FROM public.uda_project_rubric_assessments a
       LEFT JOIN public.uda_project_independent_checks c ON c.assessment_id = a.id
       WHERE a.submission_id = sub
         AND (a.reviewer_id IN (actor, approver) OR c.verifier_id IN (actor, approver))
     ) THEN
    RAISE EXCEPTION 'An independent reviewer and approver are required' USING ERRCODE = '42501';
  END IF;
  IF p_outcome = 'upheld_reassessment' AND assessed_round >= 2 THEN
    RAISE EXCEPTION 'No further reassessment is available; escalate to the leadership team' USING ERRCODE = '55000';
  END IF;
  PERFORM private.consume_uda_approval(p_approval, 'appeal_decision', p_appeal_id::text, actor);
  INSERT INTO public.uda_project_appeal_decisions(appeal_id, reviewer_id, approver_id, outcome, rationale)
  VALUES (p_appeal_id, actor, approver, p_outcome, trim(p_rationale));
  IF p_outcome = 'upheld_reassessment' THEN
    INSERT INTO public.uda_project_reassessments(appeal_id, submission_id, round_authorised)
    VALUES (p_appeal_id, sub, assessed_round + 1);
  END IF;
  PERFORM private.uda_audit(actor, 'appeal.decided', 'appeal', p_appeal_id::text,
    jsonb_build_object('outcome', p_outcome, 'approver', approver));
  RETURN p_outcome;
END;
$decide$;

-- ---------------------------------------------------------------------------
-- 3. Certificates
-- ---------------------------------------------------------------------------
CREATE TABLE public.uda_certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  certificate_code text NOT NULL UNIQUE CHECK (certificate_code ~ '^UDA-C-[0-9A-F]{16}$'),
  learner_id uuid NOT NULL REFERENCES auth.users(id),
  pathway_key text NOT NULL CHECK (pathway_key IN ('web-development', 'python-programming', 'data-analysis')),
  assessment_id uuid NOT NULL UNIQUE REFERENCES public.uda_project_independent_checks(assessment_id),
  issued_by uuid NOT NULL REFERENCES auth.users(id),
  approved_by uuid NOT NULL REFERENCES auth.users(id),
  issued_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disputed', 'revoked')),
  revoked_at timestamptz,
  revoked_by uuid REFERENCES auth.users(id),
  revocation_reason text CHECK (revocation_reason IS NULL OR
    (length(trim(revocation_reason)) BETWEEN 20 AND 1000 AND revocation_reason !~ '[[:cntrl:]]')),
  CONSTRAINT two_people CHECK (issued_by <> approved_by),
  CONSTRAINT revocation_complete CHECK (
    (status = 'revoked') = (revoked_at IS NOT NULL AND revoked_by IS NOT NULL AND revocation_reason IS NOT NULL))
);
-- At most one live (active or disputed) certificate per learner and pathway.
CREATE UNIQUE INDEX uda_one_live_certificate ON public.uda_certificates (learner_id, pathway_key)
  WHERE status IN ('active', 'disputed');
ALTER TABLE public.uda_certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uda_certificates FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.uda_certificates FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.uda_certificates TO authenticated;
CREATE POLICY "adult_owner_reads_own_certificates" ON public.uda_certificates
  FOR SELECT TO authenticated USING (
    learner_id = (SELECT auth.uid())
    AND (SELECT public.uda_session_is_current())
    AND EXISTS (SELECT 1 FROM public.member_profiles p WHERE p.user_id = (SELECT auth.uid())
                AND p.account_status = 'active' AND p.is_minor = false)
    AND (SELECT public.uda_current_user_is_verified_adult())
  );

CREATE FUNCTION private.uda_certificate_is_tamper_proof() RETURNS trigger
LANGUAGE plpgsql SET search_path = ''
AS $tamper$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Certificates are never deleted' USING ERRCODE = '42501';
  END IF;
  IF NEW.id <> OLD.id OR NEW.certificate_code <> OLD.certificate_code OR NEW.learner_id <> OLD.learner_id
     OR NEW.pathway_key <> OLD.pathway_key OR NEW.assessment_id <> OLD.assessment_id
     OR NEW.issued_by <> OLD.issued_by OR NEW.approved_by <> OLD.approved_by OR NEW.issued_at <> OLD.issued_at THEN
    RAISE EXCEPTION 'Issued certificate details are immutable' USING ERRCODE = '42501';
  END IF;
  IF OLD.status = 'revoked' AND NEW.status <> 'revoked' THEN
    RAISE EXCEPTION 'A revoked certificate cannot be restored' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$tamper$;
CREATE TRIGGER uda_certificate_tamper_proof BEFORE UPDATE OR DELETE ON public.uda_certificates
  FOR EACH ROW EXECUTE FUNCTION private.uda_certificate_is_tamper_proof();

CREATE TABLE public.uda_certificate_disputes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  certificate_id uuid NOT NULL REFERENCES public.uda_certificates(id),
  raised_by uuid NOT NULL REFERENCES auth.users(id),
  reason text NOT NULL CHECK (length(trim(reason)) BETWEEN 20 AND 2000 AND reason !~ '[[:cntrl:]]'),
  raised_at timestamptz NOT NULL DEFAULT now(),
  outcome text CHECK (outcome IN ('revoked', 'dismissed')),
  resolved_by uuid REFERENCES auth.users(id),
  resolution_rationale text CHECK (resolution_rationale IS NULL OR
    (length(trim(resolution_rationale)) BETWEEN 20 AND 2000 AND resolution_rationale !~ '[[:cntrl:]]')),
  resolved_at timestamptz,
  CONSTRAINT resolved_together CHECK (
    (outcome IS NULL) = (resolved_by IS NULL AND resolution_rationale IS NULL AND resolved_at IS NULL))
);
CREATE UNIQUE INDEX uda_one_open_dispute ON public.uda_certificate_disputes (certificate_id) WHERE outcome IS NULL;
ALTER TABLE public.uda_certificate_disputes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uda_certificate_disputes FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.uda_certificate_disputes FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.uda_certificate_disputes TO authenticated;
CREATE POLICY "owner_reads_disputes_on_own_certificates" ON public.uda_certificate_disputes
  FOR SELECT TO authenticated USING (
    (SELECT public.uda_session_is_current())
    AND
    EXISTS (SELECT 1 FROM public.uda_certificates c
            WHERE c.id = certificate_id AND c.learner_id = (SELECT auth.uid()))
  );

-- Eligibility is competency only: the LATEST assessment round of the submission was verified as
-- sufficient by an independent verifier on all four rubric criteria, the assessor is still a vetted
-- mentor, the learner is an active verified adult, and no appeal is open or upheld.
CREATE FUNCTION private.uda_certificate_eligibility(p_assessment uuid)
RETURNS TABLE (learner_id uuid, pathway_key text, assessor_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $eligible$
  SELECT s.learner_id, s.pathway_key, a.reviewer_id
  FROM public.uda_project_independent_checks c
  JOIN public.uda_project_rubric_assessments a ON a.id = c.assessment_id
  JOIN public.learner_project_submissions s ON s.id = a.submission_id
  JOIN public.member_profiles p ON p.user_id = s.learner_id
  JOIN private.member_identity i ON i.user_id = s.learner_id
  JOIN public.member_profiles reviewer_profile ON reviewer_profile.user_id = a.reviewer_id
  JOIN private.member_identity reviewer_identity ON reviewer_identity.user_id = a.reviewer_id
  WHERE c.assessment_id = p_assessment
    AND c.decision = 'evidence_sufficient'
    AND a.correctness AND a.explanation AND a.testing AND a.accessibility
    AND p.account_status = 'active' AND p.is_minor = false AND i.adult_verified_at IS NOT NULL
    AND reviewer_profile.account_status = 'active' AND reviewer_profile.is_minor = false
    AND reviewer_identity.adult_verified_at IS NOT NULL
    AND a.assessment_round = (SELECT max(x.assessment_round)
                              FROM public.uda_project_rubric_assessments x WHERE x.submission_id = s.id)
    AND NOT EXISTS (SELECT 1 FROM public.uda_project_assessment_appeals ap
                    WHERE ap.assessment_id = a.id
                      AND NOT EXISTS (SELECT 1 FROM public.uda_project_appeal_decisions d
                                      WHERE d.appeal_id = ap.id AND d.outcome = 'dismissed'))
    AND EXISTS (SELECT 1 FROM private.role_assignments r
                WHERE r.user_id = a.reviewer_id AND r.role_key = 'verified_mentor'
                  AND r.scope_type = 'global' AND r.scope_id IS NULL AND r.revoked_at IS NULL);
$eligible$;
REVOKE ALL ON FUNCTION private.uda_certificate_eligibility(uuid) FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.issue_uda_certificate(p_assessment_id uuid, p_approval uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $issue$
DECLARE
  actor uuid := auth.uid();
  learner uuid; pathway text; assessor uuid; approver uuid; new_code text; tries integer := 0;
BEGIN
  IF actor IS NULL OR NOT private.uda_is_staff(actor, ARRAY['leadership_admin']) THEN
    RAISE EXCEPTION 'Not authorized to issue certificates' USING ERRCODE = '42501';
  END IF;
  IF NOT private.uda_mfa_fresh() THEN
    RAISE EXCEPTION 'Recent TOTP verification required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.uda_feature_enabled('certificates') THEN
    RAISE EXCEPTION 'Certificate issuance is not enabled' USING ERRCODE = '55000';
  END IF;
  SELECT e.learner_id, e.pathway_key, e.assessor_id INTO learner, pathway, assessor
  FROM private.uda_certificate_eligibility(p_assessment_id) e;
  IF learner IS NULL THEN
    RAISE EXCEPTION 'Documented competency evidence does not currently qualify for a certificate'
      USING ERRCODE = '42501';
  END IF;
  SELECT t.approved_by INTO approver FROM private.uda_trusted_approvals t WHERE t.id = p_approval;
  IF actor IN (learner, assessor) OR approver IS NULL OR approver IN (learner, assessor) THEN
    RAISE EXCEPTION 'Issuer and approver must be independent of the learner and assessor' USING ERRCODE = '42501';
  END IF;
  PERFORM private.consume_uda_approval(p_approval, 'certificate_issuance', p_assessment_id::text, actor);
  -- Serialize concurrent issuance for the same learner and pathway.
  PERFORM pg_advisory_xact_lock(hashtext(learner::text || ':' || pathway));
  LOOP
    new_code := 'UDA-C-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16));
    BEGIN
      INSERT INTO public.uda_certificates(certificate_code, learner_id, pathway_key, assessment_id, issued_by, approved_by)
      VALUES (new_code, learner, pathway, p_assessment_id, actor, approver);
      EXIT;
    EXCEPTION WHEN unique_violation THEN
      IF EXISTS (SELECT 1 FROM public.uda_certificates WHERE assessment_id = p_assessment_id)
         OR EXISTS (SELECT 1 FROM public.uda_certificates c WHERE c.learner_id = learner
                    AND c.pathway_key = pathway AND c.status IN ('active', 'disputed')) THEN
        RAISE EXCEPTION 'A certificate already exists for this learner and pathway' USING ERRCODE = '23505';
      END IF;
      tries := tries + 1;
      IF tries > 5 THEN RAISE; END IF;
    END;
  END LOOP;
  PERFORM private.uda_audit(actor, 'certificate.issued', 'certificate', new_code,
    jsonb_build_object('assessment', p_assessment_id, 'approver', approver));
  RETURN new_code;
END;
$issue$;

CREATE FUNCTION public.revoke_uda_certificate(p_certificate uuid, p_reason text, p_approval uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $revoke$
DECLARE actor uuid := auth.uid(); changed integer;
BEGIN
  IF actor IS NULL OR NOT private.uda_is_staff(actor, ARRAY['leadership_admin']) THEN
    RAISE EXCEPTION 'Not authorized to revoke certificates' USING ERRCODE = '42501';
  END IF;
  IF NOT private.uda_mfa_fresh() THEN
    RAISE EXCEPTION 'Recent TOTP verification required' USING ERRCODE = '42501';
  END IF;
  IF p_reason IS NULL OR length(trim(p_reason)) NOT BETWEEN 20 AND 1000 OR p_reason ~ '[[:cntrl:]]' THEN
    RAISE EXCEPTION 'A recorded reason is required' USING ERRCODE = '22023';
  END IF;
  PERFORM private.consume_uda_approval(p_approval, 'certificate_revocation', p_certificate::text, actor);
  UPDATE public.uda_certificates
  SET status = 'revoked', revoked_at = now(), revoked_by = actor, revocation_reason = trim(p_reason)
  WHERE id = p_certificate AND status IN ('active', 'disputed');
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 1 THEN RAISE EXCEPTION 'No live certificate to revoke' USING ERRCODE = '22023'; END IF;
  UPDATE public.uda_certificate_disputes
  SET outcome = 'revoked', resolved_by = actor, resolved_at = now(),
      resolution_rationale = 'Certificate revoked: ' || trim(p_reason)
  WHERE certificate_id = p_certificate AND outcome IS NULL;
  PERFORM private.uda_audit(actor, 'certificate.revoked', 'certificate', p_certificate::text,
    jsonb_build_object('reason', trim(p_reason), 'approval', p_approval));
  RETURN true;
END;
$revoke$;

CREATE FUNCTION public.raise_uda_certificate_dispute(p_certificate uuid, p_reason text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $dispute$
DECLARE actor uuid := auth.uid(); new_id uuid; owner uuid;
BEGIN
  IF actor IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  IF p_reason IS NULL OR length(trim(p_reason)) NOT BETWEEN 20 AND 2000 OR p_reason ~ '[[:cntrl:]]' THEN
    RAISE EXCEPTION 'A clear reason is required' USING ERRCODE = '22023';
  END IF;
  SELECT c.learner_id INTO owner FROM public.uda_certificates c
  WHERE c.id = p_certificate AND c.status = 'active';
  -- Only the holder or authorized MFA-verified staff may open a dispute. Third parties
  -- (employers, institutions) report through staff, so nobody can publicly flag a stranger's certificate.
  IF owner IS NULL OR NOT (
       (actor = owner AND public.uda_session_is_current()
        AND EXISTS (SELECT 1 FROM public.member_profiles p WHERE p.user_id = actor
                                  AND p.account_status = 'active' AND p.is_minor = false)
        AND public.uda_current_user_is_verified_adult())
       OR (private.uda_is_staff(actor, ARRAY['leadership_admin', 'safeguarding_officer'])
           AND private.uda_mfa_fresh())) THEN
    RAISE EXCEPTION 'Certificate not found or not permitted' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.uda_certificate_disputes(certificate_id, raised_by, reason)
  VALUES (p_certificate, actor, trim(p_reason)) RETURNING id INTO new_id;
  UPDATE public.uda_certificates SET status = 'disputed' WHERE id = p_certificate AND status = 'active';
  PERFORM private.uda_audit(actor, 'certificate.dispute_raised', 'certificate', p_certificate::text,
    jsonb_build_object('dispute', new_id));
  RETURN new_id;
END;
$dispute$;

CREATE FUNCTION public.resolve_uda_certificate_dispute(
  p_dispute uuid, p_outcome text, p_rationale text, p_approval uuid
) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $resolve$
DECLARE actor uuid := auth.uid(); cert uuid; raiser uuid; issuer uuid; approver uuid; cert_approver uuid; changed integer;
BEGIN
  IF actor IS NULL OR NOT private.uda_is_staff(actor, ARRAY['leadership_admin']) THEN
    RAISE EXCEPTION 'Not authorized to resolve disputes' USING ERRCODE = '42501';
  END IF;
  IF NOT private.uda_mfa_fresh() THEN
    RAISE EXCEPTION 'Recent TOTP verification required' USING ERRCODE = '42501';
  END IF;
  IF p_outcome NOT IN ('revoked', 'dismissed') OR p_rationale IS NULL
     OR length(trim(p_rationale)) NOT BETWEEN 20 AND 2000 OR p_rationale ~ '[[:cntrl:]]' THEN
    RAISE EXCEPTION 'Invalid dispute resolution' USING ERRCODE = '22023';
  END IF;
  SELECT d.certificate_id, d.raised_by, c.issued_by, c.approved_by
    INTO cert, raiser, issuer, cert_approver
  FROM public.uda_certificate_disputes d JOIN public.uda_certificates c ON c.id = d.certificate_id
  WHERE d.id = p_dispute AND d.outcome IS NULL FOR UPDATE OF d;
  IF cert IS NULL THEN RAISE EXCEPTION 'No open dispute' USING ERRCODE = '22023'; END IF;
  SELECT t.approved_by INTO approver FROM private.uda_trusted_approvals t WHERE t.id = p_approval;
  IF actor IN (raiser, issuer, cert_approver) OR approver IS NULL OR approver IN (raiser, issuer, cert_approver) THEN
    RAISE EXCEPTION 'Dispute must be resolved independently of the issuers and the person who raised it'
      USING ERRCODE = '42501';
  END IF;
  PERFORM private.consume_uda_approval(p_approval, 'certificate_revocation', p_dispute::text, actor);
  UPDATE public.uda_certificate_disputes
  SET outcome = p_outcome, resolved_by = actor, resolved_at = now(), resolution_rationale = trim(p_rationale)
  WHERE id = p_dispute AND outcome IS NULL;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 1 THEN RAISE EXCEPTION 'Dispute already resolved' USING ERRCODE = '22023'; END IF;
  IF p_outcome = 'revoked' THEN
    UPDATE public.uda_certificates
    SET status = 'revoked', revoked_at = now(), revoked_by = actor, revocation_reason = trim(p_rationale)
    WHERE id = cert AND status IN ('active', 'disputed');
  ELSE
    UPDATE public.uda_certificates SET status = 'active' WHERE id = cert AND status = 'disputed';
  END IF;
  PERFORM private.uda_audit(actor, 'certificate.dispute_resolved', 'certificate', cert::text,
    jsonb_build_object('dispute', p_dispute, 'outcome', p_outcome, 'approver', approver));
  RETURN p_outcome;
END;
$resolve$;

-- Public verification: no personal data. Unknown codes and a disabled feature both look identical.
CREATE FUNCTION public.verify_uda_certificate(p_code text)
RETURNS TABLE (status text, pathway_key text, issued_on date)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $verify$
  SELECT c.status, c.pathway_key, c.issued_at::date
  FROM public.uda_certificates c
  WHERE public.uda_feature_enabled('certificate_verification')
    AND p_code ~ '^UDA-C-[0-9A-F]{16}$' AND c.certificate_code = p_code;
$verify$;

-- The holder (only) may read the details printed on their own certificate.
CREATE FUNCTION public.get_own_uda_certificate(p_code text)
RETURNS TABLE (certificate_code text, pathway_key text, issued_at timestamptz, status text, holder_name text, username text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $own$
  SELECT c.certificate_code, c.pathway_key, c.issued_at, c.status, i.legal_name, p.username
  FROM public.uda_certificates c
  JOIN public.member_profiles p ON p.user_id = c.learner_id
  JOIN private.member_identity i ON i.user_id = c.learner_id
  WHERE c.learner_id = auth.uid() AND c.certificate_code = p_code
    AND p.account_status = 'active' AND p.is_minor = false
    AND i.adult_verified_at IS NOT NULL
    AND public.uda_session_is_current();
$own$;

-- Staff oversight list. Usernames only; MFA-fresh; role-scoped.
CREATE FUNCTION public.list_uda_certificates(p_limit integer DEFAULT 100)
RETURNS TABLE (id uuid, certificate_code text, username text, pathway_key text, status text,
               issued_at timestamptz, open_dispute uuid)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $listcerts$
BEGIN
  IF auth.uid() IS NULL OR NOT private.uda_is_staff(
       auth.uid(), ARRAY['leadership_admin', 'safeguarding_officer', 'security_investigator']) THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;
  IF NOT private.uda_mfa_fresh() THEN
    RAISE EXCEPTION 'Recent TOTP verification required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT c.id, c.certificate_code, p.username, c.pathway_key, c.status, c.issued_at,
         (SELECT d.id FROM public.uda_certificate_disputes d WHERE d.certificate_id = c.id AND d.outcome IS NULL)
  FROM public.uda_certificates c JOIN public.member_profiles p ON p.user_id = c.learner_id
  ORDER BY c.issued_at DESC LIMIT LEAST(GREATEST(COALESCE(p_limit, 100), 1), 200);
END;
$listcerts$;

-- Assessments that currently qualify but have no certificate yet (staff worklist).
CREATE FUNCTION public.list_uda_certificate_candidates()
RETURNS TABLE (assessment_id uuid, username text, pathway_key text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $candidates$
BEGIN
  IF auth.uid() IS NULL OR NOT private.uda_is_staff(auth.uid(), ARRAY['leadership_admin']) THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;
  IF NOT private.uda_mfa_fresh() THEN
    RAISE EXCEPTION 'Recent TOTP verification required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT c.assessment_id, p.username, e.pathway_key
  FROM public.uda_project_independent_checks c
  CROSS JOIN LATERAL private.uda_certificate_eligibility(c.assessment_id) e
  JOIN public.member_profiles p ON p.user_id = e.learner_id
  WHERE NOT EXISTS (SELECT 1 FROM public.uda_certificates x
                    WHERE x.assessment_id = c.assessment_id
                       OR (x.learner_id = e.learner_id AND x.pathway_key = e.pathway_key AND x.status IN ('active', 'disputed')))
  ORDER BY c.decided_at LIMIT 100;
END;
$candidates$;

DO $grants$
DECLARE fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.decide_uda_project_appeal(uuid,text,text,uuid)',
    'public.issue_uda_certificate(uuid,uuid)',
    'public.revoke_uda_certificate(uuid,text,uuid)',
    'public.raise_uda_certificate_dispute(uuid,text)',
    'public.resolve_uda_certificate_dispute(uuid,text,text,uuid)',
    'public.get_own_uda_certificate(text)',
    'public.list_uda_certificates(integer)',
    'public.list_uda_certificate_candidates()',
    'public.verify_uda_certificate(text)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated, service_role', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', fn);
  END LOOP;
  GRANT EXECUTE ON FUNCTION public.verify_uda_certificate(text) TO anon;
END
$grants$;

COMMIT;
