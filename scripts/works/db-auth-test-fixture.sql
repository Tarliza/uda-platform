-- Disposable PostgreSQL fixture only; run after scripts/learning/db-test-fixture.sql.
-- Mimics Supabase auth.uid() for RLS tests without altering hosted auth.
create or replace function auth.uid() returns uuid
language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to authenticated, anon;
grant execute on function auth.uid() to authenticated, anon;
