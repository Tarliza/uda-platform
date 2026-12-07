-- REVIEW ONLY. Requires the identity, project, appeals, private-storage,
-- removal-request, and governance review SQL. Never apply as a hosted migration.
BEGIN;

ALTER TABLE public.uda_project_evidence_deletion_requests
  DROP CONSTRAINT uda_project_evidence_deletion_requests_status_check,
  DROP CONSTRAINT uda_project_evidence_deletion_requests_submission_id_key;

ALTER TABLE public.uda_project_evidence_deletion_requests
  ADD COLUMN reviewed_by uuid REFERENCES auth.users(id),
  ADD COLUMN reviewed_at timestamptz,
  ADD COLUMN disposition_reason text,
  ADD COLUMN approval_id uuid REFERENCES private.uda_trusted_approvals(id),
  ADD COLUMN disposition_checks jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN completed_at timestamptz,
  ADD CONSTRAINT uda_evidence_removal_status_check
    CHECK (status IN ('pending_review', 'approved', 'rejected', 'completed')),
  ADD CONSTRAINT uda_evidence_removal_disposition_reason_check
    CHECK (disposition_reason IS NULL OR (
      length(trim(disposition_reason)) BETWEEN 20 AND 500
      AND disposition_reason !~ '[[:cntrl:]]'
    )),
  ADD CONSTRAINT uda_evidence_removal_disposition_state_check
    CHECK (
      (status = 'pending_review' AND reviewed_by IS NULL AND reviewed_at IS NULL
        AND disposition_reason IS NULL AND approval_id IS NULL
        AND disposition_checks = '{}'::jsonb AND completed_at IS NULL)
      OR
      (status IN ('approved', 'rejected') AND reviewed_by IS NOT NULL
        AND reviewed_at IS NOT NULL AND disposition_reason IS NOT NULL
        AND approval_id IS NOT NULL AND jsonb_typeof(disposition_checks) = 'object'
        AND completed_at IS NULL)
      OR
      (status = 'completed' AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL
        AND disposition_reason IS NOT NULL AND approval_id IS NOT NULL
        AND jsonb_typeof(disposition_checks) = 'object' AND completed_at IS NOT NULL)
    );

CREATE UNIQUE INDEX uda_evidence_removal_one_open_request
  ON public.uda_project_evidence_deletion_requests(submission_id)
  WHERE status IN ('pending_review', 'approved');
CREATE INDEX uda_evidence_removal_queue_idx
  ON public.uda_project_evidence_deletion_requests(status, requested_at)
  WHERE status IN ('pending_review', 'approved');

REVOKE SELECT ON public.uda_project_evidence_deletion_requests FROM authenticated;
GRANT SELECT (id, submission_id, owner_id, reason, status, requested_at)
  ON public.uda_project_evidence_deletion_requests TO authenticated;

DROP POLICY "owner_requests_human_review_of_own_confirmed_file"
  ON public.uda_project_evidence_deletion_requests;
CREATE POLICY "owner_requests_human_review_of_own_confirmed_file"
  ON public.uda_project_evidence_deletion_requests FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = (SELECT auth.uid()) AND status = 'pending_review'
    AND (SELECT public.uda_session_is_current())
    AND EXISTS (
      SELECT 1 FROM public.member_profiles p
      WHERE p.user_id = (SELECT auth.uid())
        AND p.account_status = 'active' AND p.is_minor = false
    )
    AND (SELECT public.uda_current_user_is_verified_adult())
    AND EXISTS (
      SELECT 1
      FROM public.uda_project_file_slots slot
      JOIN storage.objects object
        ON object.bucket_id = 'uda-project-evidence-private'
       AND object.name = slot.object_key
      WHERE slot.submission_id = public.uda_project_evidence_deletion_requests.submission_id
        AND slot.owner_id = (SELECT auth.uid())
        AND slot.confirmed_at IS NOT NULL
    )
  );

ALTER TABLE private.uda_project_file_events
  DROP CONSTRAINT uda_project_file_events_event_kind_check,
  ADD COLUMN actor_id uuid REFERENCES auth.users(id),
  ADD COLUMN approval_id uuid REFERENCES private.uda_trusted_approvals(id),
  ADD CONSTRAINT uda_project_file_events_event_kind_check
    CHECK (event_kind IN ('reserved', 'confirmed', 'deleted'));

CREATE FUNCTION private.uda_project_file_events_no_change() RETURNS trigger
LANGUAGE plpgsql SET search_path = ''
AS $file_events_append_only$
BEGIN
  RAISE EXCEPTION 'Private file events are append-only' USING ERRCODE = '42501';
END;
$file_events_append_only$;
REVOKE ALL ON FUNCTION private.uda_project_file_events_no_change()
  FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER uda_project_file_events_no_change
  BEFORE UPDATE OR DELETE ON private.uda_project_file_events
  FOR EACH ROW EXECUTE FUNCTION private.uda_project_file_events_no_change();
CREATE TRIGGER uda_project_file_events_no_truncate
  BEFORE TRUNCATE ON private.uda_project_file_events
  FOR EACH STATEMENT EXECUTE FUNCTION private.uda_project_file_events_no_change();

CREATE FUNCTION private.prevent_uda_removed_evidence_restore() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $prevent_restore$
BEGIN
  IF NEW.bucket_id = 'uda-project-evidence-private' AND EXISTS (
    SELECT 1
    FROM public.uda_project_file_slots slot
    JOIN public.uda_project_evidence_deletion_requests request
      ON request.submission_id = slot.submission_id
    WHERE slot.object_key = NEW.name
      AND request.status IN ('pending_review', 'approved', 'completed')
  ) THEN
    RAISE EXCEPTION 'Evidence under removal review cannot be restored'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$prevent_restore$;
REVOKE ALL ON FUNCTION private.prevent_uda_removed_evidence_restore()
  FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER prevent_uda_removed_evidence_restore
  BEFORE INSERT ON storage.objects
  FOR EACH ROW EXECUTE FUNCTION private.prevent_uda_removed_evidence_restore();

CREATE FUNCTION public.list_uda_evidence_removal_requests(p_limit integer DEFAULT 50)
RETURNS TABLE (
  request_id uuid, submission_id uuid, owner_id uuid, reason text,
  status text, requested_at timestamptz
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $list_removals$
DECLARE actor uuid := auth.uid();
BEGIN
  IF actor IS NULL OR NOT private.uda_is_staff(actor, ARRAY['leadership_admin']) THEN
    RAISE EXCEPTION 'Not authorized to review evidence removal' USING ERRCODE = '42501';
  END IF;
  IF NOT private.uda_mfa_fresh() THEN
    RAISE EXCEPTION 'Recent TOTP verification required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.uda_feature_enabled('evidence_removal_disposition') THEN
    RAISE EXCEPTION 'Evidence removal disposition is not enabled' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT request.id, request.submission_id, request.owner_id, request.reason,
         request.status, request.requested_at
  FROM public.uda_project_evidence_deletion_requests request
  WHERE request.status IN ('pending_review', 'approved')
  ORDER BY request.requested_at
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 100);
END;
$list_removals$;

CREATE FUNCTION public.decide_uda_evidence_removal_request(
  p_request_id uuid,
  p_disposition text,
  p_reason text,
  p_approval uuid,
  p_retention_cleared boolean,
  p_appeals_cleared boolean,
  p_safeguarding_cleared boolean,
  p_legal_hold_cleared boolean
) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $decide_removal$
DECLARE
  actor uuid := auth.uid();
  removal public.uda_project_evidence_deletion_requests%ROWTYPE;
  checks jsonb;
BEGIN
  IF actor IS NULL OR NOT private.uda_is_staff(actor, ARRAY['leadership_admin']) THEN
    RAISE EXCEPTION 'Not authorized to decide evidence removal' USING ERRCODE = '42501';
  END IF;
  IF NOT private.uda_mfa_fresh() THEN
    RAISE EXCEPTION 'Recent TOTP verification required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.uda_feature_enabled('evidence_removal_disposition') THEN
    RAISE EXCEPTION 'Evidence removal disposition is not enabled' USING ERRCODE = '42501';
  END IF;
  IF p_request_id IS NULL OR p_disposition IS NULL
     OR p_disposition NOT IN ('approved', 'rejected')
     OR p_reason IS NULL OR length(trim(p_reason)) NOT BETWEEN 20 AND 500
     OR p_reason ~ '[[:cntrl:]]'
     OR p_retention_cleared IS NULL OR p_appeals_cleared IS NULL
     OR p_safeguarding_cleared IS NULL OR p_legal_hold_cleared IS NULL THEN
    RAISE EXCEPTION 'Invalid evidence removal disposition' USING ERRCODE = '22023';
  END IF;
  SELECT request.* INTO removal
  FROM public.uda_project_evidence_deletion_requests request
  WHERE request.id = p_request_id
  FOR UPDATE;
  IF NOT FOUND OR removal.status <> 'pending_review' THEN
    RAISE EXCEPTION 'Evidence removal request is unavailable or already decided' USING ERRCODE = '42501';
  END IF;
  IF removal.owner_id = actor THEN
    RAISE EXCEPTION 'Staff may not decide removal of their own evidence' USING ERRCODE = '42501';
  END IF;

  checks := jsonb_build_object(
    'retention_cleared', p_retention_cleared,
    'appeals_cleared', p_appeals_cleared,
    'safeguarding_cleared', p_safeguarding_cleared,
    'legal_hold_cleared', p_legal_hold_cleared
  );
  IF p_disposition = 'approved' THEN
    IF p_retention_cleared IS DISTINCT FROM true
       OR p_appeals_cleared IS DISTINCT FROM true
       OR p_safeguarding_cleared IS DISTINCT FROM true
       OR p_legal_hold_cleared IS DISTINCT FROM true THEN
      RAISE EXCEPTION 'All retention, appeal, safeguarding and legal-hold checks are required'
        USING ERRCODE = '42501';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM public.uda_project_file_slots slot
      JOIN storage.objects object
        ON object.bucket_id = 'uda-project-evidence-private'
       AND object.name = slot.object_key
      WHERE slot.submission_id = removal.submission_id
        AND slot.owner_id = removal.owner_id
        AND slot.confirmed_at IS NOT NULL
    ) THEN
      RAISE EXCEPTION 'Confirmed private evidence is unavailable' USING ERRCODE = '22023';
    END IF;
    IF EXISTS (
      SELECT 1
      FROM public.uda_project_assessment_appeals appeal
      JOIN public.uda_project_independent_checks check_row
        ON check_row.assessment_id = appeal.assessment_id
      JOIN public.uda_project_rubric_assessments rubric
        ON rubric.id = check_row.assessment_id
      LEFT JOIN public.uda_project_appeal_decisions decision
        ON decision.appeal_id = appeal.id
      WHERE rubric.submission_id = removal.submission_id
        AND decision.appeal_id IS NULL
    ) THEN
      RAISE EXCEPTION 'An unresolved appeal prevents evidence removal' USING ERRCODE = '42501';
    END IF;
  END IF;

  PERFORM private.consume_uda_approval(
    p_approval, 'evidence_removal_disposition',
    p_request_id::text || ':' || p_disposition, actor
  );
  UPDATE public.uda_project_evidence_deletion_requests
  SET status = p_disposition,
      reviewed_by = actor,
      reviewed_at = now(),
      disposition_reason = trim(p_reason),
      approval_id = p_approval,
      disposition_checks = checks
  WHERE id = p_request_id AND status = 'pending_review';
  PERFORM private.uda_audit(
    actor, 'evidence.removal_decided', 'evidence_removal_request', p_request_id::text,
    jsonb_build_object('disposition', p_disposition, 'approval', p_approval, 'checks', checks)
  );
  RETURN p_disposition;
END;
$decide_removal$;

CREATE FUNCTION public.get_uda_evidence_removal_object(p_request_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $get_removal_object$
DECLARE actor uuid := auth.uid(); object_key text;
BEGIN
  IF actor IS NULL OR NOT private.uda_is_staff(actor, ARRAY['leadership_admin']) THEN
    RAISE EXCEPTION 'Not authorized to remove evidence' USING ERRCODE = '42501';
  END IF;
  IF NOT private.uda_mfa_fresh() THEN
    RAISE EXCEPTION 'Recent TOTP verification required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.uda_feature_enabled('evidence_removal_disposition') THEN
    RAISE EXCEPTION 'Evidence removal disposition is not enabled' USING ERRCODE = '42501';
  END IF;
  SELECT slot.object_key INTO object_key
  FROM public.uda_project_evidence_deletion_requests request
  JOIN public.uda_project_file_slots slot
    ON slot.submission_id = request.submission_id
   AND slot.owner_id = request.owner_id
   AND slot.confirmed_at IS NOT NULL
  WHERE request.id = p_request_id AND request.status = 'approved';
  IF object_key IS NULL OR EXISTS (
    SELECT 1 FROM public.uda_project_evidence_deletion_requests request
    WHERE request.id = p_request_id AND request.owner_id = actor
  ) THEN
    RAISE EXCEPTION 'Approved private evidence is unavailable' USING ERRCODE = '42501';
  END IF;
  RETURN object_key;
END;
$get_removal_object$;

CREATE FUNCTION public.complete_uda_evidence_removal(p_request_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $complete_removal$
DECLARE actor uuid := auth.uid(); removal public.uda_project_evidence_deletion_requests%ROWTYPE;
        object_key text; changed integer;
BEGIN
  IF actor IS NULL OR NOT private.uda_is_staff(actor, ARRAY['leadership_admin']) THEN
    RAISE EXCEPTION 'Not authorized to complete evidence removal' USING ERRCODE = '42501';
  END IF;
  IF NOT private.uda_mfa_fresh() THEN
    RAISE EXCEPTION 'Recent TOTP verification required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.uda_feature_enabled('evidence_removal_disposition') THEN
    RAISE EXCEPTION 'Evidence removal disposition is not enabled' USING ERRCODE = '42501';
  END IF;
  SELECT request.* INTO removal
  FROM public.uda_project_evidence_deletion_requests request
  WHERE request.id = p_request_id
  FOR UPDATE;
  IF NOT FOUND OR removal.status <> 'approved' THEN
    RAISE EXCEPTION 'Approved evidence removal is unavailable' USING ERRCODE = '42501';
  END IF;
  IF removal.owner_id = actor THEN
    RAISE EXCEPTION 'Staff may not complete removal of their own evidence' USING ERRCODE = '42501';
  END IF;
  SELECT slot.object_key INTO object_key
  FROM public.uda_project_file_slots slot
  WHERE slot.submission_id = removal.submission_id
    AND slot.owner_id = removal.owner_id AND slot.confirmed_at IS NOT NULL;
  IF object_key IS NULL OR EXISTS (
    SELECT 1 FROM storage.objects object
    WHERE object.bucket_id = 'uda-project-evidence-private' AND object.name = object_key
  ) THEN
    RAISE EXCEPTION 'Private Storage object has not been removed' USING ERRCODE = '42501';
  END IF;

  UPDATE public.uda_project_evidence_deletion_requests
  SET status = 'completed', completed_at = now()
  WHERE id = p_request_id AND status = 'approved';
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 1 THEN
    RAISE EXCEPTION 'Evidence removal completion did not update one request' USING ERRCODE = '42501';
  END IF;
  INSERT INTO private.uda_project_file_events(
    submission_id, owner_id, object_key, event_kind, actor_id, approval_id
  ) VALUES (
    removal.submission_id, removal.owner_id, object_key, 'deleted', actor, removal.approval_id
  );
  PERFORM private.uda_audit(
    actor, 'evidence.removal_completed', 'evidence_removal_request', p_request_id::text,
    jsonb_build_object('approval', removal.approval_id)
  );
  RETURN true;
END;
$complete_removal$;

DO $grants$
DECLARE fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.list_uda_evidence_removal_requests(integer)',
    'public.decide_uda_evidence_removal_request(uuid,text,text,uuid,boolean,boolean,boolean,boolean)',
    'public.get_uda_evidence_removal_object(uuid)',
    'public.complete_uda_evidence_removal(uuid)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated, service_role', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', fn);
  END LOOP;
END
$grants$;

COMMIT;
