-- Disposable database ONLY. Synthetic users only. Everything rolls back.
\set ON_ERROR_STOP on
DO $$ BEGIN
  IF current_database() <> 'uda_ci_only' THEN
    RAISE EXCEPTION 'Refusing to run governance tests outside disposable CI';
  END IF;
END $$;
BEGIN;

-- ---- helpers (session-local) ------------------------------------------------
CREATE FUNCTION pg_temp.act(uid uuid, mfa_age integer DEFAULT NULL) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE claims jsonb;
BEGIN
  claims := jsonb_build_object(
    'sub', uid::text, 'role', 'authenticated', 'session_id', uid::text
  );
  IF mfa_age IS NOT NULL THEN
    claims := claims || jsonb_build_object('aal', 'aal2', 'amr', jsonb_build_array(
      jsonb_build_object('method', 'password', 'timestamp', extract(epoch FROM now())::bigint - 100000),
      jsonb_build_object('method', 'totp', 'timestamp', extract(epoch FROM now())::bigint - mfa_age)));
  ELSE
    claims := claims || jsonb_build_object('aal', 'aal1');
  END IF;
  PERFORM set_config('request.jwt.claim.sub', '', true);
  PERFORM set_config('request.jwt.claims', claims::text, true);
END $$;

CREATE FUNCTION pg_temp.must_fail(stmt text, label text, code text DEFAULT NULL) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE stmt;
  EXCEPTION WHEN OTHERS THEN
    IF code IS NOT NULL AND SQLSTATE <> code THEN
      RAISE EXCEPTION 'FAIL %: expected SQLSTATE % but got % (%)', label, code, SQLSTATE, SQLERRM;
    END IF;
    RETURN;
  END;
  RAISE EXCEPTION 'FAIL %: statement unexpectedly succeeded', label;
END $$;

-- ---- synthetic population ---------------------------------------------------
INSERT INTO auth.users(id) VALUES
 ('00000000-0000-4000-8000-0000000000a1'), ('00000000-0000-4000-8000-0000000000a2'),
 ('00000000-0000-4000-8000-0000000000a3'), ('00000000-0000-4000-8000-0000000000b1'),
 ('00000000-0000-4000-8000-0000000000c1'), ('00000000-0000-4000-8000-0000000000c2'),
 ('00000000-0000-4000-8000-0000000000c3'), ('00000000-0000-4000-8000-0000000000c4'),
 ('00000000-0000-4000-8000-0000000000c5'), ('00000000-0000-4000-8000-0000000000c6');
INSERT INTO auth.sessions(id, user_id) SELECT id, id FROM auth.users;
INSERT INTO public.member_profiles(user_id, username, is_minor, account_status) VALUES
 ('00000000-0000-4000-8000-0000000000a1', 'gov_admin_a',   false, 'active'),
 ('00000000-0000-4000-8000-0000000000a2', 'gov_admin_b',   false, 'active'),
 ('00000000-0000-4000-8000-0000000000a3', 'gov_admin_c',   false, 'active'),
 ('00000000-0000-4000-8000-0000000000b1', 'gov_safeguard', false, 'active'),
 ('00000000-0000-4000-8000-0000000000c1', 'gov_pending',   true,  'pending'),
 ('00000000-0000-4000-8000-0000000000c2', 'gov_learner',   false, 'active'),
 ('00000000-0000-4000-8000-0000000000c3', 'gov_minor',     true,  'active'),
 ('00000000-0000-4000-8000-0000000000c4', 'gov_underage',  true,  'pending'),
 ('00000000-0000-4000-8000-0000000000c5', 'gov_unverified',false, 'active'),
 ('00000000-0000-4000-8000-0000000000c6', 'gov_identity_pending',true, 'pending');
INSERT INTO private.member_identity(user_id, legal_name, date_of_birth, adult_verified_at, identity_verified_at) VALUES
 ('00000000-0000-4000-8000-0000000000a1', 'Synthetic Admin A',   '1980-01-01', now(), now()),
 ('00000000-0000-4000-8000-0000000000a2', 'Synthetic Admin B',   '1981-01-01', now(), now()),
 ('00000000-0000-4000-8000-0000000000a3', 'Synthetic Admin C',   '1982-01-01', now(), now()),
 ('00000000-0000-4000-8000-0000000000b1', 'Synthetic Safeguard', '1983-01-01', now(), now()),
 ('00000000-0000-4000-8000-0000000000c1', 'Synthetic Pending',   '1990-01-01', NULL, NULL),
 ('00000000-0000-4000-8000-0000000000c2', 'Synthetic Learner',   '1991-01-01', now(), now()),
 ('00000000-0000-4000-8000-0000000000c3', 'Synthetic Minor',     (current_date - interval '15 years')::date, NULL, NULL),
 ('00000000-0000-4000-8000-0000000000c4', 'Synthetic Underage',  (current_date - interval '16 years')::date, NULL, NULL),
 ('00000000-0000-4000-8000-0000000000c5', 'Synthetic Unverified','1992-01-01', NULL, NULL);
INSERT INTO private.role_assignments(user_id, role_key, scope_type) VALUES
 ('00000000-0000-4000-8000-0000000000a1', 'leadership_admin', 'global'),
 ('00000000-0000-4000-8000-0000000000a2', 'leadership_admin', 'global'),
 ('00000000-0000-4000-8000-0000000000a3', 'leadership_admin', 'global'),
 ('00000000-0000-4000-8000-0000000000b1', 'safeguarding_officer', 'global');

\set A1 '00000000-0000-4000-8000-0000000000a1'
\set A2 '00000000-0000-4000-8000-0000000000a2'
\set A3 '00000000-0000-4000-8000-0000000000a3'
\set SG '00000000-0000-4000-8000-0000000000b1'
\set PENDING '00000000-0000-4000-8000-0000000000c1'
\set LEARNER '00000000-0000-4000-8000-0000000000c2'
\set MINOR '00000000-0000-4000-8000-0000000000c3'
\set UNDERAGE '00000000-0000-4000-8000-0000000000c4'
\set UNVERIFIED '00000000-0000-4000-8000-0000000000c5'
\set ID_PENDING '00000000-0000-4000-8000-0000000000c6'
INSERT INTO auth.sessions(id, user_id) VALUES
 ('00000000-0000-4000-8000-0000000000c9', :'LEARNER');

-- ---- 1. every private feature defaults to disabled; forbidden flags cannot be enabled ----
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM private.uda_feature_flags WHERE enabled) THEN
    RAISE EXCEPTION 'A feature flag is enabled by default';
  END IF;
  IF (SELECT count(*) FROM private.uda_feature_flags) < 11 THEN
    RAISE EXCEPTION 'Expected feature flags are missing';
  END IF;
  IF public.uda_feature_enabled('trusted_identity_recording')
     OR public.uda_feature_enabled('evidence_removal_disposition') THEN
    RAISE EXCEPTION 'Sensitive identity/removal operations must default off';
  END IF;
END $$;
SELECT pg_temp.must_fail($q$UPDATE private.uda_feature_flags SET enabled=true WHERE flag_key='minor_private_access'$q$,
  'minor_private_access cannot be enabled', '23514');
SELECT pg_temp.must_fail($q$UPDATE private.uda_feature_flags SET enabled=true WHERE flag_key='public_registration'$q$,
  'public_registration cannot be enabled', '23514');

-- ---- 2. deny-by-default privileges ----------------------------------------------
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['private.uda_feature_flags','private.uda_trusted_approvals','private.uda_admin_audit'] LOOP
    IF has_table_privilege('authenticated', t, 'SELECT,INSERT,UPDATE,DELETE')
       OR has_table_privilege('anon', t, 'SELECT,INSERT,UPDATE,DELETE')
       OR has_table_privilege('service_role', t, 'SELECT,INSERT,UPDATE,DELETE') THEN
      RAISE EXCEPTION 'Browser/service role has direct privilege on %', t;
    END IF;
  END LOOP;
  IF has_function_privilege('anon', 'public.request_uda_approval(text,text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.set_uda_feature_flag(text,boolean,uuid)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.list_uda_audit(integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Anonymous role can execute a privileged function';
  END IF;
  IF has_function_privilege('authenticated', 'private.consume_uda_approval(uuid,text,text,uuid)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'private.uda_mfa_fresh()', 'EXECUTE') THEN
    RAISE EXCEPTION 'Internal helpers are executable by browsers';
  END IF;
  IF NOT has_function_privilege('anon', 'public.uda_feature_enabled(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Flag probe must be callable';
  END IF;
END $$;

SET LOCAL ROLE authenticated;

-- ---- 3. MFA freshness: aal1, missing amr, wrong method, stale, future, boundaries ----
SELECT pg_temp.act(:'A1', NULL);
SELECT pg_temp.must_fail($q$SELECT public.request_uda_approval('feature_flag_change','certificates:true')$q$,
  'aal1 session rejected', '42501');
SELECT set_config('request.jwt.claims', jsonb_build_object(
  'sub', :'A1', 'session_id', :'A1', 'aal', 'aal2')::text, true);
SELECT pg_temp.must_fail($q$SELECT public.request_uda_approval('feature_flag_change','certificates:true')$q$,
  'aal2 without amr rejected', '42501');
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'A1', 'aal', 'aal2',
  'session_id', :'A1',
  'amr', jsonb_build_array(jsonb_build_object('method','password','timestamp', extract(epoch FROM now())::bigint)))::text, true);
SELECT pg_temp.must_fail($q$SELECT public.request_uda_approval('feature_flag_change','certificates:true')$q$,
  'aal2 with password only rejected', '42501');
SELECT pg_temp.act(:'A1', 901);
SELECT pg_temp.must_fail($q$SELECT public.request_uda_approval('feature_flag_change','certificates:true')$q$,
  'TOTP older than 15 minutes rejected', '42501');
SELECT pg_temp.act(:'A1', -3600);
SELECT pg_temp.must_fail($q$SELECT public.request_uda_approval('feature_flag_change','certificates:true')$q$,
  'future-dated TOTP rejected', '42501');
SELECT pg_temp.act(:'A1', 880);
SELECT public.request_uda_approval('feature_flag_change','boundary:true') IS NOT NULL AS ok_880s \gset
-- a non-numeric / malformed timestamp is rejected
SELECT set_config('request.jwt.claims', jsonb_build_object('sub', :'A1', 'aal', 'aal2',
  'session_id', :'A1',
  'amr', jsonb_build_array(jsonb_build_object('method','totp','timestamp','not-a-number')))::text, true);
SELECT pg_temp.must_fail($q$SELECT public.request_uda_approval('feature_flag_change','certificates:true')$q$,
  'malformed TOTP timestamp rejected', '42501');

-- ---- 4. non-staff and wrong-role actors ------------------------------------------
SELECT pg_temp.act(:'LEARNER', 60);
SELECT pg_temp.must_fail($q$SELECT public.request_uda_approval('feature_flag_change','certificates:true')$q$, 'learner cannot request approvals', '42501');
SELECT pg_temp.must_fail($q$SELECT public.set_uda_feature_flag('certificates', true, gen_random_uuid())$q$, 'learner cannot set flags', '42501');
SELECT pg_temp.must_fail($q$SELECT * FROM public.list_uda_audit(10)$q$, 'learner cannot read audit', '42501');
SELECT pg_temp.must_fail($q$SELECT * FROM public.list_uda_accounts(10)$q$, 'learner cannot list accounts', '42501');
SELECT pg_temp.act(:'MINOR', 60);
SELECT pg_temp.must_fail($q$SELECT public.request_uda_approval('feature_flag_change','certificates:true')$q$, 'minor cannot request approvals', '42501');
SELECT pg_temp.act(:'SG', 60);
SELECT pg_temp.must_fail($q$SELECT public.set_uda_feature_flag('certificates', true, gen_random_uuid())$q$, 'safeguarding officer cannot set flags', '42501');
SELECT pg_temp.must_fail($q$SELECT * FROM public.list_uda_audit(10)$q$, 'safeguarding officer cannot read audit', '42501');

-- ---- 5. two-person flow: self-approval, unapproved use, wrong requester, replay ----
SELECT pg_temp.act(:'A1', 60);
SELECT public.request_uda_approval('feature_flag_change', 'certificates:true') AS ap1 \gset
SELECT pg_temp.must_fail(format($q$SELECT public.approve_uda_approval(%L)$q$, :'ap1'), 'requester cannot approve own request', '42501');
SELECT pg_temp.must_fail(format($q$SELECT public.set_uda_feature_flag('certificates', true, %L)$q$, :'ap1'), 'unapproved approval cannot be consumed', '42501');
SELECT pg_temp.act(:'A2', 60);
SELECT public.approve_uda_approval(:'ap1'::uuid) AS approved \gset
SELECT pg_temp.must_fail(format($q$SELECT public.approve_uda_approval(%L)$q$, :'ap1'), 'approval cannot be approved twice', '42501');
SELECT pg_temp.must_fail(format($q$SELECT public.set_uda_feature_flag('certificates', true, %L)$q$, :'ap1'), 'approver cannot consume requester approval', '42501');
SELECT pg_temp.act(:'A1', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.set_uda_feature_flag('certificates', false, %L)$q$, :'ap1'), 'approval bound to its exact target', '42501');
SELECT pg_temp.must_fail(format($q$SELECT public.set_uda_feature_flag('minor_private_access', true, %L)$q$, :'ap1'), 'approval cannot be reused for another flag', '42501');
SELECT pg_temp.act(:'A1', 1000);
SELECT pg_temp.must_fail(format($q$SELECT public.set_uda_feature_flag('certificates', true, %L)$q$, :'ap1'), 'consumption needs fresh MFA', '42501');
SELECT pg_temp.act(:'A1', 60);
SELECT public.set_uda_feature_flag('certificates', true, :'ap1'::uuid) AS flag_on \gset
SELECT pg_temp.must_fail(format($q$SELECT public.set_uda_feature_flag('certificates', true, %L)$q$, :'ap1'), 'approval cannot be replayed', '42501');
RESET ROLE;
DO $$ BEGIN
  IF NOT public.uda_feature_enabled('certificates') THEN RAISE EXCEPTION 'Flag not enabled after valid approval'; END IF;
  IF public.uda_feature_enabled('no_such_flag') THEN RAISE EXCEPTION 'Unknown flag must fail closed'; END IF;
END $$;
-- Forbidden flags stay off even with a valid two-person approval.
SET LOCAL ROLE authenticated;
SELECT pg_temp.act(:'A1', 60);
SELECT public.request_uda_approval('feature_flag_change', 'public_registration:true') AS ap2 \gset
SELECT pg_temp.act(:'A2', 60);
SELECT public.approve_uda_approval(:'ap2'::uuid) AS a2ok \gset
SELECT pg_temp.act(:'A1', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.set_uda_feature_flag('public_registration', true, %L)$q$, :'ap2'), 'public registration cannot be enabled by this release', '23514');

-- ---- 6. expiry (24 hours) and approver demotion ------------------------------------
SELECT public.request_uda_approval('feature_flag_change', 'appeals:true') AS ap3 \gset
SELECT pg_temp.act(:'A2', 60);
SELECT public.approve_uda_approval(:'ap3'::uuid) AS a3ok \gset
RESET ROLE;
UPDATE private.uda_trusted_approvals
SET requested_at = now() - interval '25 hours', expires_at = now() - interval '1 hour'
WHERE id = :'ap3';
SET LOCAL ROLE authenticated;
SELECT pg_temp.act(:'A1', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.set_uda_feature_flag('appeals', true, %L)$q$, :'ap3'), 'expired approval rejected', '42501');
SELECT pg_temp.act(:'A3', 60);
SELECT public.request_uda_approval('feature_flag_change', 'cloud_progress:true') AS ap4 \gset
SELECT pg_temp.act(:'A2', 60);
SELECT public.approve_uda_approval(:'ap4'::uuid) AS a4ok \gset
RESET ROLE;
UPDATE private.role_assignments SET revoked_at = now() WHERE user_id = :'A2' AND role_key = 'leadership_admin';
SET LOCAL ROLE authenticated;
SELECT pg_temp.act(:'A3', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.set_uda_feature_flag('cloud_progress', true, %L)$q$, :'ap4'), 'approval void once approver loses staff role', '42501');
SELECT pg_temp.must_fail(format($q$SELECT public.approve_uda_approval(%L)$q$, :'ap4'), 'revoked staff cannot approve', '42501');
RESET ROLE;
UPDATE private.role_assignments SET revoked_at = NULL WHERE user_id = :'A2' AND role_key = 'leadership_admin';
SET LOCAL ROLE authenticated;

-- ---- 7. manual identity recording and adult verification ---------------------------
SELECT pg_temp.act(:'A1', 60);
SELECT public.request_uda_approval('feature_flag_change', 'trusted_identity_recording:true') AS identity_flag_approval \gset
SELECT pg_temp.act(:'A2', 60);
SELECT public.approve_uda_approval(:'identity_flag_approval'::uuid) AS identity_flag_approved \gset
SELECT pg_temp.act(:'A1', 60);
SELECT public.set_uda_feature_flag('trusted_identity_recording', true, :'identity_flag_approval'::uuid);

SELECT public.request_uda_approval('identity_recording', :'ID_PENDING') AS identity_approval \gset
SELECT pg_temp.must_fail(format(
  $q$SELECT public.record_uda_member_identity(%L,'Synthetic Pending Adult','1980-01-01',%L)$q$,
  :'ID_PENDING', :'identity_approval'),
  'identity record needs a second approver', '42501');
SELECT pg_temp.act(:'A2', 60);
SELECT public.approve_uda_approval(:'identity_approval'::uuid) AS identity_approved \gset
SELECT pg_temp.act(:'A1', 60);
SELECT pg_temp.must_fail(format(
  $q$SELECT public.record_uda_member_identity(%L,'Synthetic Pending Adult','2015-01-01',%L)$q$,
  :'ID_PENDING', :'identity_approval'),
  'underage identity cannot be recorded through adult workflow', '22023');
SELECT pg_temp.act(:'A1', 60);
SELECT public.record_uda_member_identity(
  :'ID_PENDING'::uuid, 'Synthetic Pending Adult', '1980-01-01'::date, :'identity_approval'::uuid
);
RESET ROLE;
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.member_profiles p
    JOIN private.member_identity i USING (user_id)
    WHERE p.user_id = '00000000-0000-4000-8000-0000000000c6'
      AND p.account_status = 'pending' AND p.is_minor = true
      AND i.legal_name = 'Synthetic Pending Adult'
      AND i.date_of_birth = '1980-01-01'
      AND i.identity_verified_at IS NULL AND i.adult_verified_at IS NULL
  ) THEN RAISE EXCEPTION 'Identity recording must not verify or activate an account'; END IF;
END $$;

SET LOCAL ROLE authenticated;
SELECT pg_temp.act(:'A1', 60);
SELECT public.request_uda_approval('adult_verification', :'ID_PENDING') AS adult_verification_approval \gset
SELECT pg_temp.act(:'A2', 60);
SELECT public.approve_uda_approval(:'adult_verification_approval'::uuid) AS adult_verification_approved \gset
SELECT pg_temp.act(:'A1', 60);
SELECT public.verify_uda_member_adult(:'ID_PENDING'::uuid, :'adult_verification_approval'::uuid);
RESET ROLE;
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.member_profiles p
    JOIN private.member_identity i USING (user_id)
    WHERE p.user_id = '00000000-0000-4000-8000-0000000000c6'
      AND p.account_status = 'active' AND p.is_minor = false
      AND i.adult_verified_at IS NOT NULL AND i.identity_verified_at IS NOT NULL
  ) THEN RAISE EXCEPTION 'Separately approved adult verification did not activate account'; END IF;
END $$;

SET LOCAL ROLE authenticated;
SELECT pg_temp.act(:'SG', 60);
SELECT public.set_uda_account_status(
  :'ID_PENDING'::uuid, 'suspended',
  'Synthetic suspension proves identity review cannot restore account access.', NULL
);
SELECT pg_temp.act(:'A1', 60);
SELECT public.request_uda_approval('adult_verification', :'ID_PENDING') AS suspended_adult_approval \gset
SELECT pg_temp.act(:'A2', 60);
SELECT public.approve_uda_approval(:'suspended_adult_approval'::uuid) AS suspended_adult_approved \gset
SELECT pg_temp.act(:'A1', 60);
SELECT pg_temp.must_fail(format(
  $q$SELECT public.verify_uda_member_adult(%L, %L)$q$,
  :'ID_PENDING', :'suspended_adult_approval'),
  'adult verification cannot reactivate a suspended account', '42501');
RESET ROLE;
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.member_profiles
    WHERE user_id = '00000000-0000-4000-8000-0000000000c6'
      AND account_status = 'suspended' AND is_minor = false
  ) OR EXISTS (
    SELECT 1 FROM auth.sessions WHERE user_id = '00000000-0000-4000-8000-0000000000c6'
  ) THEN RAISE EXCEPTION 'Adult verification changed suspension or restored sessions'; END IF;
END $$;

SET LOCAL ROLE authenticated;
SELECT pg_temp.act(:'A1', 60);
SELECT public.request_uda_approval('adult_verification', :'PENDING') AS ap5 \gset
SELECT pg_temp.must_fail(format($q$SELECT public.verify_uda_member_adult(%L, %L)$q$, :'PENDING', :'ap5'), 'adult verification needs a second person', '42501');
SELECT pg_temp.act(:'A2', 60);
SELECT public.approve_uda_approval(:'ap5'::uuid) AS a5ok \gset
SELECT pg_temp.act(:'A1', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.verify_uda_member_adult(%L, %L)$q$, :'A1', :'ap5'), 'staff cannot verify themselves', '42501');
SELECT public.verify_uda_member_adult(:'PENDING'::uuid, :'ap5'::uuid) AS verified \gset
SELECT public.request_uda_approval('adult_verification', :'UNDERAGE') AS ap6 \gset
SELECT pg_temp.act(:'A2', 60);
SELECT public.approve_uda_approval(:'ap6'::uuid) AS a6ok \gset
SELECT pg_temp.act(:'A1', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.verify_uda_member_adult(%L, %L)$q$, :'UNDERAGE', :'ap6'), 'evidence showing a minor cannot be verified as an adult', '22023');
RESET ROLE;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.member_profiles p JOIN private.member_identity i USING (user_id)
    WHERE p.user_id = '00000000-0000-4000-8000-0000000000c1' AND p.account_status='active' AND p.is_minor=false AND i.adult_verified_at IS NOT NULL) THEN
    RAISE EXCEPTION 'Verified adult was not activated';
  END IF;
  IF EXISTS (SELECT 1 FROM public.member_profiles WHERE user_id='00000000-0000-4000-8000-0000000000c4' AND (account_status<>'pending' OR is_minor=false)) THEN
    RAISE EXCEPTION 'Underage account changed state';
  END IF;
END $$;
SET LOCAL ROLE authenticated;

-- ---- 8. staff appointment and revocation (two-person) ---------------------------------
SELECT pg_temp.act(:'A1', 60);
SELECT public.request_uda_approval('staff_appointment', :'LEARNER' || ':verified_mentor') AS ap7 \gset
SELECT pg_temp.must_fail(format($q$SELECT public.appoint_uda_staff_role(%L,'verified_mentor',%L)$q$, :'LEARNER', :'ap7'), 'appointment without second approver rejected', '42501');
SELECT pg_temp.act(:'A2', 60);
SELECT public.approve_uda_approval(:'ap7'::uuid) AS a7ok \gset
SELECT pg_temp.act(:'A1', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.appoint_uda_staff_role(%L,'leadership_admin',%L)$q$, :'LEARNER', :'ap7'), 'approval bound to the requested role', '42501');
SELECT pg_temp.must_fail(format($q$SELECT public.appoint_uda_staff_role(%L,'verified_mentor',%L)$q$, :'MINOR', :'ap7'), 'minor cannot be appointed', '22023');
SELECT pg_temp.must_fail(format($q$SELECT public.appoint_uda_staff_role(%L,'platform_owner',%L)$q$, :'LEARNER', :'ap7'), 'unknown role rejected', '22023');
SELECT public.appoint_uda_staff_role(:'LEARNER'::uuid, 'verified_mentor', :'ap7'::uuid) AS appointed \gset
SELECT pg_temp.must_fail(format($q$SELECT public.appoint_uda_staff_role(%L,'verified_mentor',%L)$q$, :'LEARNER', :'ap7'), 'appointment approval cannot be replayed', '42501');
SELECT public.request_uda_approval('staff_appointment', :'A1' || ':leadership_admin') AS ap8 \gset
SELECT pg_temp.act(:'A2', 60);
SELECT public.approve_uda_approval(:'ap8'::uuid) AS a8ok \gset
SELECT pg_temp.act(:'A1', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.appoint_uda_staff_role(%L,'leadership_admin',%L)$q$, :'A1', :'ap8'), 'self-appointment rejected', '22023');
SELECT public.request_uda_approval('staff_appointment', :'MINOR' || ':verified_mentor') AS ap9 \gset
SELECT pg_temp.act(:'A2', 60);
SELECT public.approve_uda_approval(:'ap9'::uuid) AS a9ok \gset
SELECT pg_temp.act(:'A1', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.appoint_uda_staff_role(%L,'verified_mentor',%L)$q$, :'MINOR', :'ap9'), 'minor cannot hold a staff role', '22023');
SELECT public.request_uda_approval('staff_appointment', :'UNVERIFIED' || ':verified_mentor') AS ap10 \gset
SELECT pg_temp.act(:'A2', 60);
SELECT public.approve_uda_approval(:'ap10'::uuid) AS a10ok \gset
SELECT pg_temp.act(:'A1', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.appoint_uda_staff_role(%L,'verified_mentor',%L)$q$, :'UNVERIFIED', :'ap10'), 'unverified adult cannot hold a staff role', '22023');
SELECT public.request_uda_approval('staff_revocation', :'LEARNER' || ':verified_mentor') AS ap11 \gset
SELECT pg_temp.act(:'A2', 60);
SELECT public.approve_uda_approval(:'ap11'::uuid) AS a11ok \gset
SELECT pg_temp.act(:'A1', 60);
SELECT public.revoke_uda_staff_role(:'LEARNER'::uuid, 'verified_mentor', :'ap11'::uuid) AS revoked \gset
SELECT pg_temp.must_fail(format($q$SELECT public.revoke_uda_staff_role(%L,'verified_mentor',%L)$q$, :'LEARNER', :'ap11'), 'revocation approval cannot be replayed', '42501');
RESET ROLE;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM private.role_assignments WHERE user_id='00000000-0000-4000-8000-0000000000c2' AND role_key='verified_mentor' AND revoked_at IS NULL) THEN
    RAISE EXCEPTION 'Mentor role still active after revocation';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM private.role_assignments WHERE user_id='00000000-0000-4000-8000-0000000000c2' AND role_key='verified_mentor' AND revoked_by='00000000-0000-4000-8000-0000000000a1') THEN
    RAISE EXCEPTION 'Revocation is not attributable';
  END IF;
END $$;
SET LOCAL ROLE authenticated;

-- ---- 9. role escalation by direct table access is impossible --------------------------
SELECT pg_temp.act(:'LEARNER', 60);
SELECT pg_temp.must_fail($q$INSERT INTO private.role_assignments(user_id,role_key,scope_type) VALUES ('00000000-0000-4000-8000-0000000000c2','leadership_admin','global')$q$, 'learner cannot self-grant roles', '42501');
SELECT pg_temp.must_fail($q$UPDATE public.member_profiles SET account_status='active', is_minor=false WHERE user_id='00000000-0000-4000-8000-0000000000c2'$q$, 'learner cannot edit status/age columns', '42501');
SELECT pg_temp.must_fail($q$SELECT * FROM private.uda_trusted_approvals$q$, 'learner cannot read approvals', '42501');

-- ---- 10. account suspension / reactivation ----------------------------------------------
SELECT pg_temp.act(:'SG', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.set_uda_account_status(%L,'suspended','short',NULL)$q$, :'LEARNER'), 'reason must be meaningful', '22023');
SELECT pg_temp.must_fail(format($q$SELECT public.set_uda_account_status(%L,'suspended','Safeguarding concern recorded under case SG-0001',NULL)$q$, :'SG'), 'staff cannot suspend themselves', '22023');
SELECT public.set_uda_account_status(:'LEARNER'::uuid, 'suspended', 'Safeguarding concern recorded under case SG-0001', NULL) AS suspended \gset
SELECT pg_temp.must_fail(format($q$SELECT public.set_uda_account_status(%L,'active','Concern resolved after independent review SG-0001',NULL)$q$, :'LEARNER'), 'reactivation without approval rejected', '42501');
SELECT public.request_uda_approval('account_reactivation', :'LEARNER') AS ap12 \gset
SELECT pg_temp.act(:'A1', 60);
SELECT public.approve_uda_approval(:'ap12'::uuid) AS a12ok \gset
SELECT pg_temp.act(:'SG', 60);
SELECT public.set_uda_account_status(:'LEARNER'::uuid, 'active', 'Concern resolved after independent review SG-0001', :'ap12'::uuid) AS reactivated \gset
SELECT pg_temp.must_fail(format($q$SELECT public.set_uda_account_status(%L,'active','Concern resolved after independent review SG-0001',%L)$q$, :'LEARNER', :'ap12'), 'reactivation approval cannot be replayed', '42501');
SELECT pg_temp.act(:'LEARNER', 60);
DO $$ BEGIN
  IF public.uda_session_is_current() THEN
    RAISE EXCEPTION 'A session revoked by suspension became valid after reactivation';
  END IF;
  IF public.current_uda_mentor_operator() THEN
    RAISE EXCEPTION 'A revoked session regained privileged staff access';
  END IF;
  IF EXISTS (SELECT 1 FROM public.member_profiles WHERE user_id=auth.uid()) THEN
    RAISE EXCEPTION 'A revoked session can read its profile after reactivation';
  END IF;
END $$;
SELECT pg_temp.act(:'SG', 60);
RESET ROLE;
INSERT INTO auth.sessions(id, user_id)
VALUES ('00000000-0000-4000-8000-0000000000c9', :'LEARNER');
SET LOCAL ROLE authenticated;
SELECT pg_temp.act(:'SG', 60);
SELECT public.set_uda_account_status(:'LEARNER'::uuid, 'restricted',
  'Synthetic restriction test for session invalidation', NULL);
RESET ROLE;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM auth.sessions WHERE user_id='00000000-0000-4000-8000-0000000000c2') THEN
    RAISE EXCEPTION 'Restriction did not revoke every GoTrue session';
  END IF;
END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.act(:'SG', 60);
-- Minor accounts cannot be activated while private minor access is disabled, even with approval.
SELECT public.request_uda_approval('account_reactivation', :'UNDERAGE') AS ap13 \gset
SELECT pg_temp.act(:'A1', 60);
SELECT public.approve_uda_approval(:'ap13'::uuid) AS a13ok \gset
SELECT pg_temp.act(:'SG', 60);
SELECT pg_temp.must_fail(format($q$SELECT public.set_uda_account_status(%L,'active','Attempted activation of a minor account for testing',%L)$q$, :'UNDERAGE', :'ap13'), 'minor cannot be activated while access disabled', '42501');
SELECT pg_temp.act(:'A1', 60);
SELECT public.request_uda_approval('account_reactivation', :'UNVERIFIED') AS ap14 \gset
SELECT pg_temp.act(:'A2', 60);
SELECT public.approve_uda_approval(:'ap14'::uuid) AS a14ok \gset
SELECT pg_temp.act(:'SG', 60);
SELECT public.request_uda_approval('account_reactivation', :'UNVERIFIED') AS ap14b \gset
SELECT pg_temp.must_fail(format($q$SELECT public.set_uda_account_status(%L,'active','Activation without verified identity should fail',%L)$q$, :'UNVERIFIED', :'ap14b'), 'unverified adult cannot be activated', '42501');

-- ---- 11. dashboard reads: role-scoped, MFA-fresh, privacy preserving ---------------------
SELECT pg_temp.act(:'SG', 1000);
SELECT pg_temp.must_fail($q$SELECT * FROM public.list_uda_accounts(10)$q$, 'stale MFA cannot list accounts', '42501');
SELECT pg_temp.act(:'SG', 60);
DO $$ DECLARE leaked integer; BEGIN
  SELECT count(*) INTO leaked FROM public.list_uda_accounts(100) WHERE legal_name IS NOT NULL;
  IF leaked <> 0 THEN RAISE EXCEPTION 'Safeguarding officer can see legal names'; END IF;
END $$;
SELECT pg_temp.act(:'A1', 60);
DO $$ DECLARE minors_with_name integer; adults_with_name integer; BEGIN
  SELECT count(*) INTO minors_with_name FROM public.list_uda_accounts(100) WHERE is_minor AND legal_name IS NOT NULL;
  SELECT count(*) INTO adults_with_name FROM public.list_uda_accounts(100) WHERE NOT is_minor AND legal_name IS NOT NULL;
  IF minors_with_name <> 0 THEN RAISE EXCEPTION 'A minor legal name was exposed'; END IF;
  IF adults_with_name = 0 THEN RAISE EXCEPTION 'Leadership cannot see adult names'; END IF;
END $$;

-- ---- 12. audit history is attributable, complete and immutable ----------------------------
SELECT pg_temp.act(:'A1', 60);
SELECT public.request_uda_approval('mfa_recovery', :'UNVERIFIED') AS ap15 \gset
SELECT pg_temp.act(:'A2', 60);
SELECT public.approve_uda_approval(:'ap15'::uuid) AS a15ok \gset
SELECT pg_temp.act(:'A1', 60);
SELECT pg_temp.must_fail(
  format($q$SELECT public.complete_uda_mfa_recovery(%L,%L)$q$, :'UNVERIFIED', :'ap15'),
  'MFA recovery cannot be recorded while target sessions remain', '42501'
);
RESET ROLE;
DELETE FROM auth.sessions WHERE user_id = :'UNVERIFIED'::uuid;
SET LOCAL ROLE authenticated;
SELECT pg_temp.act(:'A1', 60);
SELECT public.complete_uda_mfa_recovery(:'UNVERIFIED'::uuid, :'ap15'::uuid);
DO $$ DECLARE n integer; BEGIN
  SELECT count(*) INTO n FROM public.list_uda_audit(500)
  WHERE action = 'feature_flag.changed' AND actor_id = '00000000-0000-4000-8000-0000000000a1';
  IF n <> 2 THEN RAISE EXCEPTION 'Expected both approved flag changes in the audit (%)', n; END IF;
  SELECT count(*) INTO n FROM public.list_uda_audit(500)
  WHERE action = 'feature_flag.changed' AND target_id = 'trusted_identity_recording'
    AND actor_id = '00000000-0000-4000-8000-0000000000a1';
  IF n <> 1 THEN RAISE EXCEPTION 'Trusted identity flag change is not audited exactly once (%)', n; END IF;
  SELECT count(*) INTO n FROM public.list_uda_audit(500) WHERE action IN ('staff.appointed','staff.revoked','account.adult_verified','account.status_changed','approval.requested','approval.granted');
  IF n < 10 THEN RAISE EXCEPTION 'Privileged actions missing from audit (%)', n; END IF;
  SELECT count(*) INTO n FROM public.list_uda_audit(500)
  WHERE action = 'account.status_changed' AND target_id = '00000000-0000-4000-8000-0000000000c2'
    AND details ->> 'revoked_sessions' = '2';
  IF n <> 1 THEN RAISE EXCEPTION 'Suspension did not audit all revoked sessions (%)', n; END IF;
  SELECT count(*) INTO n FROM public.list_uda_audit(500)
  WHERE action = 'mfa.recovery_completed'
    AND target_id = '00000000-0000-4000-8000-0000000000c5'
    AND actor_id = '00000000-0000-4000-8000-0000000000a1'
    AND details ->> 'performed_by' = '00000000-0000-4000-8000-0000000000a1'
    AND details ->> 'approved_by' = '00000000-0000-4000-8000-0000000000a2'
    AND recorded_at IS NOT NULL;
  IF n <> 1 THEN RAISE EXCEPTION 'MFA recovery is missing its attributable audit entry (%)', n; END IF;
END $$;
RESET ROLE;
SELECT pg_temp.must_fail($q$UPDATE private.uda_admin_audit SET action='account.forged'$q$, 'audit rows cannot be edited even by owner', '42501');
SELECT pg_temp.must_fail($q$DELETE FROM private.uda_admin_audit$q$, 'audit rows cannot be deleted', '42501');
SELECT pg_temp.must_fail($q$TRUNCATE private.uda_admin_audit$q$, 'audit table cannot be truncated', '42501');
-- failed attempts must not leave approvals consumed or flags changed
DO $$ BEGIN
  IF public.uda_feature_enabled('appeals') OR public.uda_feature_enabled('cloud_progress') THEN
    RAISE EXCEPTION 'A rejected approval still changed a flag';
  END IF;
END $$;

ROLLBACK;
SELECT 'governance-rls-verify: ALL ASSERTIONS PASSED' AS result;
