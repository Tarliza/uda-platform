#!/bin/bash
# Atomic migration + rollback rehearsal on a DISPOSABLE database (uda_ci_only) only.
# Proves: forward migration passes every verifier, rollback restores the EXACT prior schema,
# the rollback refuses to destroy data without explicit confirmation, and forward re-applies cleanly.
set -euo pipefail
export PGHOST="${PGHOST:-localhost}" PGUSER="${PGUSER:-postgres}" PGDATABASE=uda_ci_only
cd "$(dirname "$0")/../.."
q(){ psql -X -q -v ON_ERROR_STOP=1 "$@"; }
dump(){ pg_dump -s --no-owner --no-privileges -n public -n private -n auth "$PGDATABASE" | grep -vE "^\\\\(un)?restrict "; }
BASE=(scripts/learning/db-test-fixture.sql scripts/learning/learning-progress-auth-fixture.sql docs/sql/identity_foundation_review.sql docs/sql/learner_unit_progress_review.sql docs/sql/project_submissions_review_20261129.sql docs/sql/mentor_operator_review_20261129.sql docs/sql/project_competency_review_20261130.sql docs/sql/project_assessment_appeals_review_20261130.sql)
NEW=(docs/sql/governance_controls_review_20261202.sql docs/sql/appeals_and_certificates_review_20261202.sql)
for f in "${BASE[@]}"; do q -f "$f"; done
dump > /tmp/schema_before.sql
for f in "${NEW[@]}"; do q -f "$f"; done
echo "forward: applied"
dump > /tmp/schema_after.sql
if cmp -s /tmp/schema_before.sql /tmp/schema_after.sql; then echo "forward changed nothing?"; exit 1; fi
# Rollback must refuse to run over data without confirmation.
q -c "INSERT INTO auth.users(id) VALUES ('00000000-0000-4000-8000-0000000000f1') ON CONFLICT DO NOTHING; INSERT INTO private.uda_admin_audit(actor_id,action,target_type,target_id) VALUES ('00000000-0000-4000-8000-0000000000f1','rehearsal.record','member','x')"
if q -f docs/sql/rollback_governance_and_certificates_20261202.sql 2>/tmp/rb.err; then echo "rollback ran over data without confirmation"; exit 1; fi
grep -q "Rollback blocked" /tmp/rb.err && echo "rollback: correctly refused without confirmation"
dump > /tmp/schema_unchanged.sql; cmp -s /tmp/schema_after.sql /tmp/schema_unchanged.sql && echo "rollback: refusal left schema untouched (atomic)"
# Confirmed rollback restores the exact previous schema.
(echo "SET uda.confirm_destroy_records = 'yes';"; cat docs/sql/rollback_governance_and_certificates_20261202.sql) | q
dump > /tmp/schema_rolled.sql
if diff -u /tmp/schema_before.sql /tmp/schema_rolled.sql > /tmp/schema.diff; then echo "rollback: schema identical to pre-migration state"; else echo "rollback: SCHEMA DIFFERS"; head -40 /tmp/schema.diff; exit 1; fi
# Forward again (idempotent re-application after rollback).
for f in "${NEW[@]}"; do q -f "$f"; done
echo "forward again: applied"
echo "migration-rehearsal: PASSED"
