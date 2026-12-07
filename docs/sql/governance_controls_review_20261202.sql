-- UDA GOVERNANCE CONTROLS — REVIEW-ONLY SQL. NOT applied to hosted Supabase.
-- Apply only to a disposable database until the owner approves a hosted migration.
--
-- Implements the approved governance policy at the database level:
--   * Privileged actions need a TOTP verification no older than 15 minutes (JWT aal2 + amr).
--   * Two-person authorization through single-use trusted approvals that expire after 24 hours.
--   * Every privileged action writes an append-only, attributable audit record.
--   * Feature flags default to disabled; minor private access and public registration
--     cannot be enabled by any function in this file.
--   * Private data is deny-by-default: no table here is granted to anon/authenticated.
--
-- Requires: identity_foundation_review.sql, plus the member_profiles and role_assignments it creates.
BEGIN;

-- ---------------------------------------------------------------------------
-- Shared helpers (never executable by browsers; only called by definer functions)
-- ---------------------------------------------------------------------------
CREATE FUNCTION private.uda_mfa_fresh() RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $mfa$
DECLARE
  claims jsonb;
  entry jsonb;
  stamp numeric;
  nowts numeric := extract(epoch FROM now());
BEGIN
  BEGIN
    claims := NULLIF(current_setting('request.jwt.claims', true), '')::jsonb;
  EXCEPTION WHEN others THEN
    RETURN false;
  END;
  IF claims IS NULL OR claims ->> 'aal' IS DISTINCT FROM 'aal2' THEN RETURN false; END IF;
  IF jsonb_typeof(claims -> 'amr') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
  FOR entry IN SELECT value FROM jsonb_array_elements(claims -> 'amr') LOOP
    IF jsonb_typeof(entry) = 'object'
       AND entry ->> 'method' = 'totp'
       AND (entry ->> 'timestamp') ~ '^[0-9]{9,11}$' THEN
      stamp := (entry ->> 'timestamp')::numeric;
      -- Maximum freshness 15 minutes. A timestamp in the future is rejected (30 s clock skew).
      IF stamp >= nowts - 900 AND stamp <= nowts + 30 THEN RETURN true; END IF;
    END IF;
  END LOOP;
  RETURN false;
END;
$mfa$;
REVOKE ALL ON FUNCTION private.uda_mfa_fresh() FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION private.uda_is_staff(p_user uuid, p_roles text[]) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $staff$
  SELECT p_user IS NOT NULL AND EXISTS (
    SELECT 1
    FROM private.role_assignments r
    JOIN public.member_profiles p ON p.user_id = r.user_id
    JOIN private.member_identity i ON i.user_id = r.user_id
    WHERE r.user_id = p_user
      AND r.role_key = ANY (p_roles)
      AND r.scope_type = 'global' AND r.scope_id IS NULL AND r.revoked_at IS NULL
      AND p.account_status = 'active' AND p.is_minor = false
      AND i.adult_verified_at IS NOT NULL
      AND public.uda_session_is_current()
  );
$staff$;
REVOKE ALL ON FUNCTION private.uda_is_staff(uuid, text[]) FROM PUBLIC, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Append-only administrative audit history
-- ---------------------------------------------------------------------------
CREATE TABLE private.uda_admin_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id uuid NOT NULL,
  action text NOT NULL CHECK (action ~ '^[a-z][a-z_.]{2,60}$'),
  target_type text NOT NULL CHECK (target_type ~ '^[a-z][a-z_]{1,40}$'),
  target_id text NOT NULL CHECK (length(target_id) BETWEEN 1 AND 100),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  recorded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX uda_admin_audit_recent ON private.uda_admin_audit (recorded_at DESC);
REVOKE ALL ON private.uda_admin_audit FROM PUBLIC, anon, authenticated, service_role;
ALTER TABLE private.uda_admin_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.uda_admin_audit FORCE ROW LEVEL SECURITY;

CREATE FUNCTION private.uda_audit_is_append_only() RETURNS trigger
LANGUAGE plpgsql SET search_path = ''
AS $append$
BEGIN
  RAISE EXCEPTION 'Administrative audit history is append-only' USING ERRCODE = '42501';
END;
$append$;
CREATE TRIGGER uda_admin_audit_no_change
  BEFORE UPDATE OR DELETE ON private.uda_admin_audit
  FOR EACH ROW EXECUTE FUNCTION private.uda_audit_is_append_only();
CREATE TRIGGER uda_admin_audit_no_truncate
  BEFORE TRUNCATE ON private.uda_admin_audit
  FOR EACH STATEMENT EXECUTE FUNCTION private.uda_audit_is_append_only();

CREATE FUNCTION private.uda_audit(p_actor uuid, p_action text, p_target_type text,
                                  p_target_id text, p_details jsonb DEFAULT '{}'::jsonb)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = ''
AS $audit$
  INSERT INTO private.uda_admin_audit(actor_id, action, target_type, target_id, details)
  VALUES (p_actor, p_action, p_target_type, p_target_id, COALESCE(p_details, '{}'::jsonb));
$audit$;
REVOKE ALL ON FUNCTION private.uda_audit(uuid, text, text, text, jsonb)
  FROM PUBLIC, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Feature flags: every private feature defaults to DISABLED
-- ---------------------------------------------------------------------------
CREATE TABLE private.uda_feature_flags (
  flag_key text PRIMARY KEY CHECK (flag_key ~ '^[a-z][a-z_]{2,40}$'),
  enabled boolean NOT NULL DEFAULT false,
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- These two require a later, separately approved migration that changes this constraint.
  CONSTRAINT never_enabled_by_this_release CHECK (
    enabled = false OR flag_key NOT IN ('minor_private_access', 'public_registration')
  )
);
INSERT INTO private.uda_feature_flags (flag_key) VALUES
  ('learner_sign_in'), ('cloud_progress'), ('project_submissions'), ('assessments'),
  ('appeals'), ('certificates'), ('certificate_verification'),
  ('minor_private_access'), ('public_registration'),
  ('trusted_identity_recording'), ('evidence_removal_disposition');
REVOKE ALL ON private.uda_feature_flags FROM PUBLIC, anon, authenticated, service_role;
ALTER TABLE private.uda_feature_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.uda_feature_flags FORCE ROW LEVEL SECURITY;

-- Fails closed: unknown flag or any error => false.
CREATE FUNCTION public.uda_feature_enabled(p_flag text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $flag$
  SELECT COALESCE((SELECT f.enabled FROM private.uda_feature_flags f WHERE f.flag_key = p_flag), false);
$flag$;
REVOKE ALL ON FUNCTION public.uda_feature_enabled(text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.uda_feature_enabled(text) TO anon, authenticated;

-- ---------------------------------------------------------------------------
-- Trusted approvals: two people, single use, 24-hour expiry, replay-safe
-- ---------------------------------------------------------------------------
CREATE TABLE private.uda_trusted_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action_key text NOT NULL CHECK (action_key IN (
    'staff_appointment', 'staff_revocation', 'adult_verification',
    'account_reactivation', 'feature_flag_change',
    'certificate_issuance', 'certificate_revocation', 'appeal_decision',
    'mfa_recovery', 'identity_recording', 'evidence_removal_disposition'
  )),
  target_id text NOT NULL CHECK (length(target_id) BETWEEN 1 AND 100),
  requested_by uuid NOT NULL REFERENCES auth.users(id),
  requested_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '24 hours',
  approved_by uuid REFERENCES auth.users(id),
  approved_at timestamptz,
  consumed_at timestamptz,
  CONSTRAINT two_distinct_people CHECK (approved_by IS NULL OR approved_by <> requested_by),
  CONSTRAINT approved_pair CHECK ((approved_by IS NULL) = (approved_at IS NULL)),
  CONSTRAINT consume_needs_approval CHECK (consumed_at IS NULL OR approved_at IS NOT NULL),
  CONSTRAINT lifetime_at_most_24h CHECK (expires_at <= requested_at + interval '24 hours')
);
CREATE INDEX uda_trusted_approvals_open ON private.uda_trusted_approvals (requested_at DESC)
  WHERE consumed_at IS NULL;
REVOKE ALL ON private.uda_trusted_approvals FROM PUBLIC, anon, authenticated, service_role;
ALTER TABLE private.uda_trusted_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.uda_trusted_approvals FORCE ROW LEVEL SECURITY;

CREATE FUNCTION public.request_uda_approval(p_action text, p_target text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $request$
DECLARE
  actor uuid := auth.uid();
  new_id uuid;
BEGIN
  IF actor IS NULL OR NOT private.uda_is_staff(
       actor, ARRAY['leadership_admin', 'safeguarding_officer', 'security_investigator']) THEN
    RAISE EXCEPTION 'Not authorized to request an approval' USING ERRCODE = '42501';
  END IF;
  IF NOT private.uda_mfa_fresh() THEN
    RAISE EXCEPTION 'Recent TOTP verification required' USING ERRCODE = '42501';
  END IF;
  IF p_target IS NULL OR length(p_target) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Invalid approval target' USING ERRCODE = '22023';
  END IF;
  INSERT INTO private.uda_trusted_approvals (action_key, target_id, requested_by)
  VALUES (p_action, p_target, actor)
  RETURNING id INTO new_id;
  PERFORM private.uda_audit(actor, 'approval.requested', 'approval', new_id::text,
                            jsonb_build_object('action', p_action, 'target', p_target));
  RETURN new_id;
END;
$request$;

CREATE FUNCTION public.approve_uda_approval(p_id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $approve$
DECLARE
  actor uuid := auth.uid();
  changed integer;
BEGIN
  IF actor IS NULL OR NOT private.uda_is_staff(
       actor, ARRAY['leadership_admin', 'safeguarding_officer', 'security_investigator']) THEN
    RAISE EXCEPTION 'Not authorized to approve' USING ERRCODE = '42501';
  END IF;
  IF NOT private.uda_mfa_fresh() THEN
    RAISE EXCEPTION 'Recent TOTP verification required' USING ERRCODE = '42501';
  END IF;
  UPDATE private.uda_trusted_approvals
  SET approved_by = actor, approved_at = now()
  WHERE id = p_id AND approved_by IS NULL AND consumed_at IS NULL
    AND expires_at > now() AND requested_by <> actor;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 1 THEN
    RAISE EXCEPTION 'Approval is unavailable, expired, already decided or your own request'
      USING ERRCODE = '42501';
  END IF;
  PERFORM private.uda_audit(actor, 'approval.granted', 'approval', p_id::text, '{}'::jsonb);
  RETURN true;
END;
$approve$;

-- One atomic statement. Concurrent callers serialize on the row lock; the second
-- sees consumed_at already set and matches zero rows, so an approval can never be replayed.
CREATE FUNCTION private.consume_uda_approval(p_id uuid, p_action text, p_target text, p_actor uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $consume$
DECLARE changed integer;
BEGIN
  UPDATE private.uda_trusted_approvals a
  SET consumed_at = now()
  WHERE a.id = p_id AND a.action_key = p_action AND a.target_id = p_target
    AND a.requested_by = p_actor AND a.approved_by IS NOT NULL
    AND a.consumed_at IS NULL AND a.expires_at > now()
    AND private.uda_is_staff(a.approved_by,
        ARRAY['leadership_admin', 'safeguarding_officer', 'security_investigator']);
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 1 THEN
    RAISE EXCEPTION 'A valid, unused and unexpired two-person approval is required'
      USING ERRCODE = '42501';
  END IF;
END;
$consume$;
REVOKE ALL ON FUNCTION private.consume_uda_approval(uuid, text, text, uuid)
  FROM PUBLIC, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Privileged operations
-- ---------------------------------------------------------------------------
CREATE FUNCTION public.set_uda_feature_flag(p_flag text, p_enabled boolean, p_approval uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $setflag$
DECLARE actor uuid := auth.uid(); changed integer;
BEGIN
  IF actor IS NULL OR NOT private.uda_is_staff(actor, ARRAY['leadership_admin']) THEN
    RAISE EXCEPTION 'Not authorized to change feature flags' USING ERRCODE = '42501';
  END IF;
  IF NOT private.uda_mfa_fresh() THEN
    RAISE EXCEPTION 'Recent TOTP verification required' USING ERRCODE = '42501';
  END IF;
  IF p_enabled IS NULL OR p_flag IS NULL THEN
    RAISE EXCEPTION 'Invalid flag change' USING ERRCODE = '22023';
  END IF;
  PERFORM private.consume_uda_approval(p_approval, 'feature_flag_change',
                                       p_flag || ':' || p_enabled::text, actor);
  UPDATE private.uda_feature_flags
  SET enabled = p_enabled, updated_by = actor, updated_at = now()
  WHERE flag_key = p_flag;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 1 THEN RAISE EXCEPTION 'Unknown feature flag' USING ERRCODE = '22023'; END IF;
  PERFORM private.uda_audit(actor, 'feature_flag.changed', 'feature_flag', p_flag,
                            jsonb_build_object('enabled', p_enabled, 'approval', p_approval));
  RETURN p_enabled;
END;
$setflag$;

CREATE FUNCTION public.verify_uda_member_adult(p_target uuid, p_approval uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $verify$
DECLARE actor uuid := auth.uid(); dob date; current_status text; currently_minor boolean; changed integer;
BEGIN
  IF actor IS NULL OR NOT private.uda_is_staff(actor, ARRAY['leadership_admin']) THEN
    RAISE EXCEPTION 'Not authorized to verify identity' USING ERRCODE = '42501';
  END IF;
  IF NOT private.uda_mfa_fresh() THEN
    RAISE EXCEPTION 'Recent TOTP verification required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.uda_feature_enabled('trusted_identity_recording') THEN
    RAISE EXCEPTION 'Trusted identity verification is not enabled' USING ERRCODE = '42501';
  END IF;
  IF p_target IS NULL OR p_target = actor THEN
    RAISE EXCEPTION 'A different staff member must verify this account' USING ERRCODE = '42501';
  END IF;
  SELECT p.account_status, p.is_minor INTO current_status, currently_minor
  FROM public.member_profiles p WHERE p.user_id = p_target FOR UPDATE;
  IF current_status IS DISTINCT FROM 'pending' OR currently_minor IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Only pending, unverified accounts may be adult-verified' USING ERRCODE = '42501';
  END IF;
  SELECT i.date_of_birth INTO dob FROM private.member_identity i
  WHERE i.user_id = p_target AND i.legal_name IS NOT NULL
    AND i.identity_verified_at IS NULL AND i.adult_verified_at IS NULL
  FOR UPDATE;
  IF dob IS NULL OR dob > (current_date - interval '18 years')::date THEN
    RAISE EXCEPTION 'Recorded identity evidence does not show an adult' USING ERRCODE = '22023';
  END IF;
  PERFORM private.consume_uda_approval(p_approval, 'adult_verification', p_target::text, actor);
  UPDATE private.member_identity
  SET adult_verified_at = now(), identity_verified_at = now(), updated_at = now()
  WHERE user_id = p_target;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 1 THEN
    RAISE EXCEPTION 'Verified identity record is unavailable' USING ERRCODE = '42501';
  END IF;
  UPDATE public.member_profiles
  SET is_minor = false, account_status = 'active', updated_at = now()
  WHERE user_id = p_target AND account_status = 'pending' AND is_minor = true;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 1 THEN
    RAISE EXCEPTION 'Account is no longer pending for adult verification' USING ERRCODE = '42501';
  END IF;
  PERFORM private.uda_audit(actor, 'account.adult_verified', 'member', p_target::text,
                            jsonb_build_object('approval', p_approval));
  RETURN true;
END;
$verify$;

CREATE FUNCTION public.record_uda_member_identity(
  p_target uuid, p_legal_name text, p_date_of_birth date, p_approval uuid
) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $record_identity$
DECLARE actor uuid := auth.uid(); current_status text; currently_minor boolean;
BEGIN
  IF actor IS NULL OR NOT private.uda_is_staff(actor, ARRAY['leadership_admin']) THEN
    RAISE EXCEPTION 'Not authorized to record identity' USING ERRCODE = '42501';
  END IF;
  IF NOT private.uda_mfa_fresh() THEN
    RAISE EXCEPTION 'Recent TOTP verification required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.uda_feature_enabled('trusted_identity_recording') THEN
    RAISE EXCEPTION 'Trusted identity recording is not enabled' USING ERRCODE = '42501';
  END IF;
  IF p_target IS NULL OR p_target = actor
     OR p_legal_name IS NULL OR length(trim(p_legal_name)) NOT BETWEEN 1 AND 160
     OR p_legal_name ~ '[[:cntrl:]]' OR p_date_of_birth IS NULL
     OR p_date_of_birth > (current_date - interval '18 years')::date THEN
    RAISE EXCEPTION 'Invalid adult identity record' USING ERRCODE = '22023';
  END IF;
  SELECT p.account_status, p.is_minor INTO current_status, currently_minor
  FROM public.member_profiles p WHERE p.user_id = p_target FOR UPDATE;
  IF current_status IS DISTINCT FROM 'pending' OR currently_minor IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Identity may only be recorded for a pending account' USING ERRCODE = '42501';
  END IF;
  PERFORM private.consume_uda_approval(p_approval, 'identity_recording', p_target::text, actor);
  INSERT INTO private.member_identity(user_id, legal_name, date_of_birth)
  VALUES (p_target, trim(p_legal_name), p_date_of_birth);
  PERFORM private.uda_audit(actor, 'identity.manual_recorded', 'member', p_target::text,
                            jsonb_build_object('approval', p_approval));
  RETURN true;
END;
$record_identity$;

CREATE FUNCTION public.set_uda_account_status(p_target uuid, p_status text, p_reason text,
                                              p_approval uuid DEFAULT NULL)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $status$
DECLARE actor uuid := auth.uid(); minor boolean; changed integer; revoked_sessions integer := 0;
BEGIN
  IF actor IS NULL OR NOT private.uda_is_staff(actor, ARRAY['leadership_admin', 'safeguarding_officer']) THEN
    RAISE EXCEPTION 'Not authorized to manage accounts' USING ERRCODE = '42501';
  END IF;
  IF NOT private.uda_mfa_fresh() THEN
    RAISE EXCEPTION 'Recent TOTP verification required' USING ERRCODE = '42501';
  END IF;
  IF p_target IS NULL OR p_target = actor
     OR p_status NOT IN ('active', 'restricted', 'suspended')
     OR p_reason IS NULL OR length(trim(p_reason)) NOT BETWEEN 20 AND 500
     OR p_reason ~ '[[:cntrl:]]' THEN
    RAISE EXCEPTION 'Invalid account status change' USING ERRCODE = '22023';
  END IF;
  SELECT is_minor INTO minor FROM public.member_profiles WHERE user_id = p_target;
  IF minor IS NULL THEN RAISE EXCEPTION 'Unknown account' USING ERRCODE = '22023'; END IF;
  IF p_status = 'active' THEN
    -- Reactivation needs two people. Minors never become active while private access is off.
    IF minor AND NOT public.uda_feature_enabled('minor_private_access') THEN
      RAISE EXCEPTION 'Private access for minors is disabled' USING ERRCODE = '42501';
    END IF;
    IF NOT minor AND NOT EXISTS (
         SELECT 1 FROM private.member_identity i
         WHERE i.user_id = p_target AND i.adult_verified_at IS NOT NULL) THEN
      RAISE EXCEPTION 'Adult verification required before activation' USING ERRCODE = '42501';
    END IF;
    PERFORM private.consume_uda_approval(p_approval, 'account_reactivation', p_target::text, actor);
  END IF;
  -- Suspension and restriction are deliberately single-person so staff can act immediately.
  UPDATE public.member_profiles SET account_status = p_status, updated_at = now()
  WHERE user_id = p_target;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 1 THEN RAISE EXCEPTION 'Unknown account' USING ERRCODE = '22023'; END IF;
  IF p_status IN ('restricted', 'suspended') THEN
    DELETE FROM auth.sessions WHERE user_id = p_target;
    GET DIAGNOSTICS revoked_sessions = ROW_COUNT;
  END IF;
  PERFORM private.uda_audit(actor, 'account.status_changed', 'member', p_target::text,
                            jsonb_build_object('status', p_status, 'reason', trim(p_reason),
                                               'revoked_sessions', revoked_sessions));
  RETURN p_status;
END;
$status$;

CREATE FUNCTION public.complete_uda_mfa_recovery(p_target uuid, p_approval uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $recovery$
DECLARE actor uuid := auth.uid(); approver uuid;
BEGIN
  IF actor IS NULL OR NOT private.uda_is_staff(actor, ARRAY['leadership_admin']) THEN
    RAISE EXCEPTION 'Not authorized to complete MFA recovery' USING ERRCODE = '42501';
  END IF;
  IF NOT private.uda_mfa_fresh() THEN
    RAISE EXCEPTION 'Recent TOTP verification required' USING ERRCODE = '42501';
  END IF;
  IF p_target IS NULL OR p_target = actor THEN
    RAISE EXCEPTION 'A different staff member must complete this recovery' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.member_profiles WHERE user_id = p_target) THEN
    RAISE EXCEPTION 'Unknown recovery target account' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM auth.sessions WHERE user_id = p_target) THEN
    RAISE EXCEPTION 'All target sessions must be ended before recording MFA recovery' USING ERRCODE = '42501';
  END IF;
  SELECT a.approved_by INTO approver
  FROM private.uda_trusted_approvals a
  WHERE a.id = p_approval AND a.action_key = 'mfa_recovery'
    AND a.target_id = p_target::text AND a.requested_by = actor;
  PERFORM private.consume_uda_approval(p_approval, 'mfa_recovery', p_target::text, actor);
  PERFORM private.uda_audit(
    actor, 'mfa.recovery_completed', 'member', p_target::text,
    jsonb_build_object('performed_by', actor, 'approved_by', approver, 'approval', p_approval)
  );
  RETURN true;
END;
$recovery$;

CREATE FUNCTION public.appoint_uda_staff_role(p_target uuid, p_role text, p_approval uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $appoint$
DECLARE actor uuid := auth.uid();
BEGIN
  IF actor IS NULL OR NOT private.uda_is_staff(actor, ARRAY['leadership_admin']) THEN
    RAISE EXCEPTION 'Not authorized to appoint staff' USING ERRCODE = '42501';
  END IF;
  IF NOT private.uda_mfa_fresh() THEN
    RAISE EXCEPTION 'Recent TOTP verification required' USING ERRCODE = '42501';
  END IF;
  IF p_target IS NULL OR p_target = actor
     OR p_role NOT IN ('verified_mentor', 'safeguarding_officer', 'security_investigator', 'leadership_admin') THEN
    RAISE EXCEPTION 'Invalid appointment' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
       SELECT 1 FROM public.member_profiles p
       JOIN private.member_identity i ON i.user_id = p.user_id
       WHERE p.user_id = p_target AND p.account_status = 'active' AND p.is_minor = false
         AND i.adult_verified_at IS NOT NULL) THEN
    RAISE EXCEPTION 'Only active, verified adults can hold staff roles' USING ERRCODE = '22023';
  END IF;
  PERFORM private.consume_uda_approval(p_approval, 'staff_appointment',
                                       p_target::text || ':' || p_role, actor);
  INSERT INTO private.role_assignments (user_id, role_key, scope_type, scope_id, granted_by)
  VALUES (p_target, p_role, 'global', NULL, actor);
  PERFORM private.uda_audit(actor, 'staff.appointed', 'member', p_target::text,
                            jsonb_build_object('role', p_role, 'approval', p_approval));
  RETURN true;
END;
$appoint$;

CREATE FUNCTION public.revoke_uda_staff_role(p_target uuid, p_role text, p_approval uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $revoke$
DECLARE actor uuid := auth.uid(); changed integer;
BEGIN
  IF actor IS NULL OR NOT private.uda_is_staff(actor, ARRAY['leadership_admin']) THEN
    RAISE EXCEPTION 'Not authorized to revoke staff roles' USING ERRCODE = '42501';
  END IF;
  IF NOT private.uda_mfa_fresh() THEN
    RAISE EXCEPTION 'Recent TOTP verification required' USING ERRCODE = '42501';
  END IF;
  IF p_target IS NULL OR p_target = actor THEN
    RAISE EXCEPTION 'A different staff member must revoke this role' USING ERRCODE = '42501';
  END IF;
  PERFORM private.consume_uda_approval(p_approval, 'staff_revocation',
                                       p_target::text || ':' || p_role, actor);
  UPDATE private.role_assignments
  SET revoked_at = now(), revoked_by = actor
  WHERE user_id = p_target AND role_key = p_role AND scope_type = 'global' AND revoked_at IS NULL;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 1 THEN RAISE EXCEPTION 'No active role to revoke' USING ERRCODE = '22023'; END IF;
  PERFORM private.uda_audit(actor, 'staff.revoked', 'member', p_target::text,
                            jsonb_build_object('role', p_role, 'approval', p_approval));
  RETURN true;
END;
$revoke$;

-- ---------------------------------------------------------------------------
-- Staff dashboard reads: authorized, MFA-fresh, minimal. No raw table grants.
-- Adult legal names are shown to leadership administrators only; minors: username only.
-- ---------------------------------------------------------------------------
CREATE FUNCTION public.list_uda_accounts(p_limit integer DEFAULT 100)
RETURNS TABLE (user_id uuid, username text, account_status text, is_minor boolean,
               legal_name text, adult_verified boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $accounts$
DECLARE actor uuid := auth.uid(); is_lead boolean;
BEGIN
  IF actor IS NULL OR NOT private.uda_is_staff(actor, ARRAY['leadership_admin', 'safeguarding_officer']) THEN
    RAISE EXCEPTION 'Not authorized to view accounts' USING ERRCODE = '42501';
  END IF;
  IF NOT private.uda_mfa_fresh() THEN
    RAISE EXCEPTION 'Recent TOTP verification required' USING ERRCODE = '42501';
  END IF;
  is_lead := private.uda_is_staff(actor, ARRAY['leadership_admin']);
  RETURN QUERY
  SELECT p.user_id, p.username, p.account_status, p.is_minor,
         CASE WHEN is_lead AND NOT p.is_minor THEN i.legal_name ELSE NULL END,
         (i.adult_verified_at IS NOT NULL)
  FROM public.member_profiles p
  LEFT JOIN private.member_identity i ON i.user_id = p.user_id
  ORDER BY p.created_at DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 100), 1), 200);
END;
$accounts$;

CREATE FUNCTION public.list_uda_open_approvals()
RETURNS TABLE (id uuid, action_key text, target_id text, requested_by uuid,
               requested_at timestamptz, expires_at timestamptz, approved boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $open$
DECLARE actor uuid := auth.uid();
BEGIN
  IF actor IS NULL OR NOT private.uda_is_staff(
       actor, ARRAY['leadership_admin', 'safeguarding_officer', 'security_investigator']) THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;
  IF NOT private.uda_mfa_fresh() THEN
    RAISE EXCEPTION 'Recent TOTP verification required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT a.id, a.action_key, a.target_id, a.requested_by, a.requested_at, a.expires_at,
         (a.approved_by IS NOT NULL)
  FROM private.uda_trusted_approvals a
  WHERE a.consumed_at IS NULL AND a.expires_at > now()
  ORDER BY a.requested_at DESC LIMIT 100;
END;
$open$;

CREATE FUNCTION public.list_uda_audit(p_limit integer DEFAULT 100)
RETURNS TABLE (id bigint, actor_id uuid, action text, target_type text, target_id text,
               details jsonb, recorded_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $auditlist$
DECLARE actor uuid := auth.uid();
BEGIN
  IF actor IS NULL OR NOT private.uda_is_staff(
       actor, ARRAY['leadership_admin', 'security_investigator']) THEN
    RAISE EXCEPTION 'Not authorized to read audit history' USING ERRCODE = '42501';
  END IF;
  IF NOT private.uda_mfa_fresh() THEN
    RAISE EXCEPTION 'Recent TOTP verification required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT a.id, a.actor_id, a.action, a.target_type, a.target_id, a.details, a.recorded_at
  FROM private.uda_admin_audit a
  ORDER BY a.id DESC LIMIT LEAST(GREATEST(COALESCE(p_limit, 100), 1), 500);
END;
$auditlist$;

CREATE FUNCTION public.list_uda_feature_flags()
RETURNS TABLE (flag_key text, enabled boolean, updated_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $flags$
BEGIN
  IF auth.uid() IS NULL OR NOT private.uda_is_staff(
       auth.uid(), ARRAY['leadership_admin', 'security_investigator']) THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT f.flag_key, f.enabled, f.updated_at FROM private.uda_feature_flags f ORDER BY f.flag_key;
END;
$flags$;

-- Explicit, minimal execution grants. PUBLIC and anon receive nothing here.
DO $grants$
DECLARE fn text;
BEGIN
  FOREACH fn IN ARRAY ARRAY[
    'public.request_uda_approval(text,text)',
    'public.approve_uda_approval(uuid)',
    'public.set_uda_feature_flag(text,boolean,uuid)',
    'public.verify_uda_member_adult(uuid,uuid)',
    'public.record_uda_member_identity(uuid,text,date,uuid)',
    'public.set_uda_account_status(uuid,text,text,uuid)',
    'public.complete_uda_mfa_recovery(uuid,uuid)',
    'public.appoint_uda_staff_role(uuid,text,uuid)',
    'public.revoke_uda_staff_role(uuid,text,uuid)',
    'public.list_uda_accounts(integer)',
    'public.list_uda_open_approvals()',
    'public.list_uda_audit(integer)',
    'public.list_uda_feature_flags()'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated, service_role', fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', fn);
  END LOOP;
END
$grants$;

COMMIT;
