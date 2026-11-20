-- Isolated verification of schema structure, hard denies and integrity checks.
-- Run AFTER synthetic role/auth fixture + docs/sql/learning_foundation_review.sql.
do $test$
declare
  tbl text;
  a uuid := '00000000-0000-4000-8000-000000000001';
  b uuid := '00000000-0000-4000-8000-000000000002';
  mentor uuid := '00000000-0000-4000-8000-000000000003';
  verifier uuid := '00000000-0000-4000-8000-000000000004';
  sub_a uuid;
  sub_b uuid;
  failures integer := 0;
begin
  foreach tbl in array array[
    'learning_progress','learning_projects','learning_submissions',
    'learning_review_assignments','learning_reviews','learning_competencies'
  ] loop
    if not exists (
      select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='private' and c.relname=tbl
      and c.relrowsecurity and c.relforcerowsecurity
    ) then raise exception 'RLS or FORCE RLS missing for %', tbl; end if;
    if has_table_privilege('anon', 'private.'||tbl, 'SELECT')
      or has_table_privilege('authenticated', 'private.'||tbl, 'SELECT')
      or has_table_privilege('authenticated', 'private.'||tbl, 'INSERT')
      or has_table_privilege('authenticated', 'private.'||tbl, 'UPDATE')
      or has_table_privilege('service_role', 'private.'||tbl, 'SELECT')
    then raise exception 'unexpected API grant on %', tbl; end if;
  end loop;
  if has_schema_privilege('anon','private','USAGE')
    or has_schema_privilege('authenticated','private','USAGE')
  then raise exception 'private schema API usage leaked'; end if;

  insert into private.learning_projects(project_key,pathway_key,criteria_version)
    values ('first-page','web-development',1);
  insert into private.learning_progress(learner_id,pathway_key,unit_key,status)
    values (a,'web-development','html-intro','in_progress');

  begin
    insert into private.learning_progress(learner_id,pathway_key,unit_key)
      values (a,'web-development','html-intro');
    failures := failures + 1;
  exception when unique_violation then null; end;

  begin
    insert into private.learning_progress(learner_id,pathway_key,unit_key,revision)
      values (b,'web-development','html-intro',-1);
    failures := failures + 1;
  exception when check_violation then null; end;

  insert into private.learning_submissions
    (learner_id,project_key,attempt_number,evidence_object_key)
    values (a,'first-page',1,'safe/a/first.html') returning id into sub_a;
  insert into private.learning_submissions
    (learner_id,project_key,attempt_number,evidence_object_key)
    values (b,'first-page',1,'safe/b/first.html') returning id into sub_b;

  begin
    insert into private.learning_submissions
      (learner_id,project_key,attempt_number,evidence_object_key)
      values (a,'first-page',1,'duplicate.html');
    failures := failures + 1;
  exception when unique_violation then null; end;

  begin
    insert into private.learning_submissions
      (learner_id,project_key,attempt_number,evidence_object_key)
      values (a,'first-page',2,'invalid'||chr(10)||'newline');
    failures := failures + 1;
  exception when check_violation then null; end;

  insert into private.learning_review_assignments(submission_id,mentor_id)
    values (sub_a,mentor);
  begin
    insert into private.learning_review_assignments
      (submission_id,mentor_id) values (sub_a,mentor);
    failures := failures + 1;
  exception when unique_violation then null; end;

  insert into private.learning_reviews
    (submission_id,reviewer_id,review_outcome,feedback_object_key)
    values (sub_a,mentor,'changes_requested','feedback/revision-1');

  begin
    insert into private.learning_reviews
      (submission_id,reviewer_id,review_outcome,feedback_object_key)
      values (sub_a,mentor,'automatically_approved','feedback/wrong');
    failures := failures + 1;
  exception when check_violation then null; end;

  -- Cross-learner proof must never attach B's accepted submission to A.
  begin
    insert into private.learning_competencies
      (learner_id,project_key,submission_id,verifier_id,criteria_version,teamwork_evidence_ref)
      values (a,'first-page',sub_b,verifier,1,'team/1');
    failures := failures + 1;
  exception when foreign_key_violation then null; end;

  insert into private.learning_competencies
    (learner_id,project_key,submission_id,verifier_id,criteria_version,teamwork_evidence_ref)
    values (a,'first-page',sub_a,verifier,1,'team/1');
  begin
    insert into private.learning_competencies
      (learner_id,project_key,submission_id,verifier_id,criteria_version,teamwork_evidence_ref)
      values (a,'first-page',sub_a,verifier,1,'team/2');
    failures := failures + 1;
  exception when unique_violation then null; end;

  if failures <> 0 then raise exception '% invalid inserts unexpectedly accepted', failures; end if;
  raise notice 'PASS: six private tables, denies, RLS, constraints and learner linkage';
end $test$;
