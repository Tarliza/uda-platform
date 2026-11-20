-- UDA LEARNING FOUNDATION — REVIEW-ONLY SQL, NOT A MIGRATION.
-- Apply only to an EPHEMERAL test database until policy, RLS, CLI migration
-- generation and hosted release have been explicitly authorized.
-- The private schema is not exposed through Supabase Data API.
-- No authenticated/anon/service_role data privileges are granted.
begin;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
-- Preserve existing private usage for server-owned code only if separately reviewed.
-- This review does not grant any direct table or function API access.

create table private.learning_progress (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references auth.users(id) on delete cascade,
  pathway_key text not null check (pathway_key ~ '^[a-z][a-z0-9-]{2,79}$'),
  unit_key text not null check (unit_key ~ '^[a-z][a-z0-9-]{2,79}$'),
  status text not null default 'not_started'
    check (status in ('not_started','in_progress','completed')),
  revision bigint not null default 0 check (revision >= 0),
  updated_at timestamptz not null default now(),
  unique (learner_id, pathway_key, unit_key)
);
alter table private.learning_progress enable row level security;
alter table private.learning_progress force row level security;

create table private.learning_projects (
  project_key text primary key check (project_key ~ '^[a-z][a-z0-9-]{2,79}$'),
  pathway_key text not null check (pathway_key ~ '^[a-z][a-z0-9-]{2,79}$'),
  criteria_version integer not null check (criteria_version > 0),
  approved_for_review boolean not null default false
);
alter table private.learning_projects enable row level security;
alter table private.learning_projects force row level security;

create table private.learning_submissions (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references auth.users(id) on delete cascade,
  project_key text not null references private.learning_projects(project_key),
  attempt_number integer not null check (attempt_number > 0),
  evidence_object_key text not null
    check (length(evidence_object_key) between 1 and 300
       and evidence_object_key !~ '[[:cntrl:]]'),
  status text not null default 'submitted'
    check (status in ('submitted','under_review','changes_requested','accepted')),
  revision bigint not null default 0 check (revision >= 0),
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (learner_id, project_key, attempt_number),
  unique (id, learner_id)
);
create index learning_submissions_owner_project
  on private.learning_submissions (learner_id, project_key, submitted_at desc);
alter table private.learning_submissions enable row level security;
alter table private.learning_submissions force row level security;

-- Explicit assignment is required; merely being a mentor gives no global read.
create table private.learning_review_assignments (
  submission_id uuid not null references private.learning_submissions(id) on delete cascade,
  mentor_id uuid not null references auth.users(id) on delete cascade,
  assigned_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (submission_id, mentor_id),
  check (revoked_at is null or revoked_at >= assigned_at)
);
create index learning_review_assignments_mentor
  on private.learning_review_assignments (mentor_id, submission_id)
  where revoked_at is null;
alter table private.learning_review_assignments enable row level security;
alter table private.learning_review_assignments force row level security;

create table private.learning_reviews (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references private.learning_submissions(id) on delete cascade,
  reviewer_id uuid not null references auth.users(id),
  review_outcome text not null check (review_outcome in ('changes_requested','accepted')),
  feedback_object_key text not null
    check (length(feedback_object_key) between 1 and 300
       and feedback_object_key !~ '[[:cntrl:]]'),
  created_at timestamptz not null default now()
);
create index learning_reviews_submission
  on private.learning_reviews (submission_id, created_at desc);
alter table private.learning_reviews enable row level security;
alter table private.learning_reviews force row level security;

-- Proposed *evidence-based* competency; no auto-award trigger or public badges.
create table private.learning_competencies (
  id uuid primary key default gen_random_uuid(),
  learner_id uuid not null references auth.users(id) on delete cascade,
  project_key text not null references private.learning_projects(project_key),
  submission_id uuid not null,
  verifier_id uuid not null references auth.users(id),
  criteria_version integer not null check (criteria_version > 0),
  teamwork_evidence_ref text not null
    check (length(teamwork_evidence_ref) between 1 and 300),
  verified_at timestamptz not null default now(),
  unique (learner_id, project_key, criteria_version),
  foreign key (submission_id, learner_id)
    references private.learning_submissions (id, learner_id)
);
alter table private.learning_competencies enable row level security;
alter table private.learning_competencies force row level security;

-- No public API privileges; no SELECT/INSERT/UPDATE/DELETE policies.
-- Actual server authorization, age safeguards, review independence,
-- object-storage access and immutable audit still need separate approval.
revoke all on private.learning_progress,
  private.learning_projects, private.learning_submissions,
  private.learning_review_assignments, private.learning_reviews,
  private.learning_competencies
  from public, anon, authenticated, service_role;
commit;
