#!/bin/bash
# Proves a trusted approval cannot be consumed twice by concurrent requests.
# Disposable database ONLY (uda_ci_only). Requires governance_controls_review_20261202.sql applied.
set -u
export PGHOST="${PGHOST:-localhost}" PGUSER="${PGUSER:-postgres}" PGDATABASE=uda_ci_only
[ "$PGDATABASE" = "uda_ci_only" ] || { echo "refusing"; exit 2; }
A1=00000000-0000-4000-8000-0000000000a1; A2=00000000-0000-4000-8000-0000000000a2
psql -X -q -v ON_ERROR_STOP=1 <<SQL
INSERT INTO auth.users(id) VALUES ('$A1'),('$A2') ON CONFLICT DO NOTHING;
INSERT INTO auth.sessions(id,user_id) VALUES ('$A1','$A1'),('$A2','$A2') ON CONFLICT DO NOTHING;
INSERT INTO public.member_profiles(user_id,username,is_minor,account_status) VALUES
 ('$A1','race_admin_a',false,'active'),('$A2','race_admin_b',false,'active');
INSERT INTO private.member_identity(user_id,legal_name,date_of_birth,adult_verified_at,identity_verified_at) VALUES
 ('$A1','Synthetic Race A','1980-01-01',now(),now()),('$A2','Synthetic Race B','1981-01-01',now(),now());
INSERT INTO private.role_assignments(user_id,role_key,scope_type) VALUES
 ('$A1','leadership_admin','global'),('$A2','leadership_admin','global');
INSERT INTO private.uda_trusted_approvals(id,action_key,target_id,requested_by,approved_by,approved_at)
VALUES ('99999999-0000-4000-8000-000000000001','feature_flag_change','certificates:true','$A1','$A2',now());
SQL
attempt() {
  psql -X -q -t -A -v ON_ERROR_STOP=1 <<SQL 2>&1
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', jsonb_build_object('sub','$A1','session_id','$A1','aal','aal2','amr',
  jsonb_build_array(jsonb_build_object('method','totp','timestamp',extract(epoch FROM now())::bigint-30)))::text, true);
SELECT 'CONSUMED:' || public.set_uda_feature_flag('certificates', true, '99999999-0000-4000-8000-000000000001');
SELECT pg_sleep($1);
COMMIT;
SQL
}
attempt 3 > /tmp/race1.txt &  P1=$!
sleep 1
attempt 0 > /tmp/race2.txt &  P2=$!
wait $P1 $P2
ok=$(cat /tmp/race1.txt /tmp/race2.txt | grep -c "CONSUMED:true")
denied=$(cat /tmp/race1.txt /tmp/race2.txt | grep -c "valid, unused and unexpired")
echo "successes=$ok denials=$denied"
if [ "$ok" = "1" ] && [ "$denied" = "1" ]; then echo "approval-concurrency-test: PASSED (exactly one use)"; exit 0; fi
echo "approval-concurrency-test: FAILED"; cat /tmp/race1.txt /tmp/race2.txt; exit 1
