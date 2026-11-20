import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const bootstrap = readFileSync(new URL('./ci-bootstrap.sql', import.meta.url), 'utf8');
const isolation = readFileSync(new URL('./foundation-rls.test.sql', import.meta.url), 'utf8');
const workflow = readFileSync(new URL('../../.github/workflows/validate-foundation-db.yml', import.meta.url), 'utf8');

test('both SQL fixtures require the explicit disposable CI database before DDL or test writes', () => {
  for (const [name, script] of [['bootstrap', bootstrap], ['RLS checks', isolation]]) {
    const dbGuard = script.indexOf("current_database() <> 'uda_ci_only'");
    assert.ok(dbGuard > 0, name + ': expected disposable database name guard');
    assert.match(script, /DO \$\$ BEGIN[\s\S]*END \$\$;/, name + ': valid dollar-quoted PostgreSQL block');
    assert.ok(dbGuard < script.indexOf('END $$;'), name + ': guard must execute before the main SQL');
    assert.doesNotMatch(script, /DO \$ BEGIN|END \$;/, name + ': invalid SQL delimiters');
  }
  assert.ok(bootstrap.indexOf('END $$;') < bootstrap.indexOf('CREATE ROLE'), 'bootstrap guard must precede role creation');
  assert.ok(isolation.indexOf('END $$;') < isolation.indexOf('BEGIN;'), 'isolation guard must precede synthetic writes');
});

test('workflow uses temporary PostgreSQL and no live Supabase credentials', () => {
  assert.match(workflow, /image:\s*postgres:16/);
  assert.match(workflow, /POSTGRES_DB:\s*uda_ci_only/);
  assert.match(workflow, /PGDATABASE:\s*uda_ci_only/);
  assert.match(workflow, /permissions:\s*\n\s*contents:\s*read/);
  assert.doesNotMatch(workflow, /SUPABASE_SERVICE_ROLE_KEY|SUPABASE_DB_PASSWORD|SUPABASE_ACCESS_TOKEN|DATABASE_URL|db\.supabase\.co/i);
});

test('RLS fixture tests own-row isolation, protected fields and deny-by-default access', () => {
  for (const term of ['Cross-member read allowed', 'Pending member username update allowed',
    'Cross-member profile update allowed', 'Account status change was permitted',
    'Private identity was accessible', 'Private role assignments were accessible',
    'Active user could not update own username', 'Anonymous read of member profiles allowed',
    "has_column_privilege('authenticated'"]) {
    assert.ok(isolation.includes(term), 'Missing expected regression: ' + term);
  }
});
