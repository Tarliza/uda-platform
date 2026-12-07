-- Only for an isolated PostgreSQL test container. Never run against hosted Supabase.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create schema auth;
create table auth.users(id uuid primary key);
create table auth.sessions(
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade
);
insert into auth.users(id) values
('00000000-0000-4000-8000-000000000001'),
('00000000-0000-4000-8000-000000000002'),
('00000000-0000-4000-8000-000000000003'),
('00000000-0000-4000-8000-000000000004');
