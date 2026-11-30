-- W4 private upload reservation and independent scan/rights workflow.
-- REVIEW ONLY. Disposable PostgreSQL after W1–W6, W3 acceptance and W4 portal.
-- File bytes live in a separate private quarantine bucket, NOT PostgreSQL.
begin;
create table public.works_artifact_release_controls (
 operation text primary key check(operation='private_upload'),
 enabled boolean not null default false,
 max_bytes bigint not null default 5242880 check(max_bytes between 1024 and 5242880)
);
insert into public.works_artifact_release_controls(operation,enabled)
 values ('private_upload',false);
alter table public.works_artifact_release_controls enable row level security;
revoke all on public.works_artifact_release_controls from public,anon,authenticated;

-- Scan provenance is privileged backend-only; never report "clean"
-- based on a browser claim or client-generated metadata.
create table public.works_artifact_scan_evidence (
 artifact_id uuid primary key references public.works_project_artifacts(id),
 scanner text not null check(length(scanner) between 3 and 80),
 scan_reference text not null check(length(scan_reference) between 12 and 500),
 verdict text not null check(verdict in ('clean','blocked')),
 scanned_at timestamptz not null default now()
);
alter table public.works_artifact_scan_evidence enable row level security;
revoke all on public.works_artifact_scan_evidence from public,anon,authenticated;

create function public.works_reserve_private_artifact(
 p_artifact uuid,p_project uuid,p_kind text,p_title text,
 p_mime text,p_bytes bigint
) returns table(artifact_id uuid, storage_path text, outcome text)
language plpgsql security definer set search_path=''
as $reserve$
declare caller uuid; max_bytes bigint; storage_key text;
begin
 caller:=auth.uid();
 if caller is null or p_artifact is null or p_project is null
  or p_title is null or length(pg_catalog.btrim(p_title)) not between 5 and 160
  or p_kind is null or p_kind not in ('preview','qa','handover','source')
  or p_mime is null or p_mime not in ('application/pdf','image/png','image/jpeg','text/plain')
  or p_bytes is null then
  return query select null::uuid,null::text,'invalid'::text; return;
 end if;
 select c.max_bytes into max_bytes from public.works_artifact_release_controls c
 where c.operation='private_upload' and c.enabled;
 if max_bytes is null then
  return query select null::uuid,null::text,'disabled'::text; return;
 end if;
 if p_bytes<1 or p_bytes>max_bytes then
  return query select null::uuid,null::text,'too_large'::text; return;
 end if;
 if not exists(
  select 1 from public.works_project_access a
  join public.works_projects p on p.id=a.project_id
  where a.project_id=p_project and a.user_id=caller and a.active
   and a.project_role in ('lead','contributor')
   and p.stage in ('planning','delivery','client_review')
 ) then
  return query select null::uuid,null::text,'unauthorized'::text; return;
 end if;
 if exists(select 1 from public.works_project_artifacts where id=p_artifact) then
  return query select null::uuid,null::text,'already_exists'::text; return;
 end if;
 storage_key:=p_project::text||'/'||p_artifact::text||'/file';
 insert into public.works_project_artifacts(
   id,project_id,kind,title,media_type,bytes,created_by)
 values(p_artifact,p_project,p_kind,pg_catalog.btrim(p_title),p_mime,p_bytes,caller);
 insert into public.works_project_artifact_storage(
   artifact_id,private_bucket,object_key)
 values(p_artifact,'works-private-quarantine',storage_key);
 insert into public.works_project_events(project_id,actor_id,event_type,reason)
 values(p_project,caller,'artifact_reserved',
 'Private quarantine upload reserved; scan and rights approval required');
 return query select p_artifact,storage_key,'reserved'::text;
end $reserve$;

-- Only a separate trusted scan worker with service_role credentials can
-- submit an independently obtained verdict. No browser or user-supplied
-- "scan clean" setting is accepted.
create function public.works_record_scanner_verdict(
 p_artifact uuid,p_scanner text,p_scan_reference text,p_verdict text
) returns text language plpgsql security definer set search_path=''
as $verdict$
declare project uuid;
begin
 if p_artifact is null or p_scanner is null or
  length(pg_catalog.btrim(p_scanner)) not between 3 and 80 or
  p_scan_reference is null or
  length(pg_catalog.btrim(p_scan_reference)) not between 12 and 500
  or p_verdict is null or p_verdict not in ('clean','blocked')
 then return 'invalid'; end if;
 select a.project_id into project from public.works_project_artifacts a
  where a.id=p_artifact and a.scan_status='pending' for update;
 if project is null then return 'not_pending'; end if;
 if not exists(select 1 from public.works_artifact_release_controls
   where operation='private_upload' and enabled)
 then return 'disabled'; end if;
 insert into public.works_artifact_scan_evidence(
  artifact_id,scanner,scan_reference,verdict)
 values(p_artifact,pg_catalog.btrim(p_scanner),
  pg_catalog.btrim(p_scan_reference),p_verdict);
 update public.works_project_artifacts set scan_status=p_verdict
 where id=p_artifact;
 insert into public.works_project_events(project_id,event_type,reason)
 values(project,'artifact_scanned',
 'Independent scanner recorded verdict for artifact '||p_artifact::text);
 return 'recorded';
end $verdict$;

-- Rights approval must be given by a current project lead with MFA; the
-- scanner is independent and only a clean result can become downloadable.
create function public.works_approve_artifact_rights(
 p_artifact uuid,p_reason text,p_client_share boolean default false
) returns text language plpgsql security definer set search_path=''
as $rights$
declare caller uuid; artifact record;
begin
 caller:=auth.uid();
 if caller is null or p_artifact is null or p_reason is null or
  length(pg_catalog.btrim(p_reason)) not between 12 and 500
  or p_client_share is null then return 'invalid'; end if;
 if not exists(select 1 from public.works_artifact_release_controls
  where operation='private_upload' and enabled)
 then return 'disabled'; end if;
 if coalesce(auth.jwt()->>'aal','')<>'aal2' then return 'mfa_required'; end if;
 select a.id,a.project_id,a.scan_status,a.rights_confirmed into artifact
 from public.works_project_artifacts a where a.id=p_artifact for update;
 if not found or artifact.scan_status<>'clean' then return 'not_scanned_clean'; end if;
 if artifact.rights_confirmed then return 'already_approved'; end if;
 if not exists(select 1 from public.works_project_access a
   join public.works_staff_grants g on g.user_id=a.user_id
   where a.project_id=artifact.project_id and a.user_id=caller and a.active
    and a.project_role='lead' and g.active and g.role='lead')
 then return 'unauthorized'; end if;
 if not exists(select 1 from public.works_artifact_scan_evidence e
   where e.artifact_id=p_artifact and e.verdict='clean')
 then return 'scan_evidence_missing'; end if;
 update public.works_project_artifacts
  set rights_confirmed=true,client_share_approved=p_client_share
  where id=p_artifact;
 insert into public.works_project_events(project_id,actor_id,event_type,reason)
 values(artifact.project_id,caller,'artifact_rights_approved',pg_catalog.btrim(p_reason));
 return 'approved';
end $rights$;

-- Client-visible artifact metadata uses current verified project identity
-- and explicit client-share approval. Never exposes bucket/object names.
create function public.works_list_client_artifacts(p_project uuid)
returns table(artifact_id uuid,title text,kind text,media_type text,bytes bigint)
language plpgsql stable security definer set search_path=''
as $clientfiles$
begin
 if p_project is null or not public.works_verified_client_project_visible(p_project)
 then return; end if;
 return query select a.id,a.title,a.kind,a.media_type,a.bytes
 from public.works_project_artifacts a
 join public.works_artifact_scan_evidence e
  on e.artifact_id=a.id and e.verdict='clean'
 where a.project_id=p_project and a.scan_status='clean'
  and a.rights_confirmed and a.client_share_approved;
end $clientfiles$;

revoke all on function public.works_reserve_private_artifact(uuid,uuid,text,text,text,bigint)
 from public,anon,authenticated;
revoke all on function public.works_record_scanner_verdict(uuid,text,text,text)
 from public,anon,authenticated,service_role;
revoke all on function public.works_approve_artifact_rights(uuid,text,boolean)
 from public,anon,authenticated;
revoke all on function public.works_list_client_artifacts(uuid)
 from public,anon,authenticated;
grant execute on function public.works_reserve_private_artifact(uuid,uuid,text,text,text,bigint)
 to authenticated;
grant execute on function public.works_record_scanner_verdict(uuid,text,text,text)
 to service_role;
-- Scanner worker can inspect reservation metadata but cannot alter it directly.
grant select on public.works_project_artifact_storage to service_role;
grant select on public.works_project_artifacts to service_role;
grant execute on function public.works_approve_artifact_rights(uuid,text,boolean)
 to authenticated;
grant execute on function public.works_list_client_artifacts(uuid)
 to authenticated;
commit;
