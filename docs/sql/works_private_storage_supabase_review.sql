-- SUPABASE-ONLY REVIEW MIGRATION (NOT the 33-file disposable PG suite).
-- Requires prior W4 project and private-artifact schemas in an approved
-- isolated Supabase staging environment. No production activation.
begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('works-private-quarantine','works-private-quarantine',false,5242880,
 array['application/pdf','image/png','image/jpeg','text/plain'])
on conflict(id) do update set public=false,file_size_limit=5242880,
 allowed_mime_types=excluded.allowed_mime_types;

-- SECURITY DEFINER visibility helpers are REQUIRED: storage.objects RLS
-- normally runs as authenticated, which has no SELECT access to private
-- registry and scan-evidence tables. Do not grant direct table SELECT.
create function public.works_storage_upload_allowed(p_bucket text,p_name text)
returns boolean language plpgsql stable security definer set search_path=''
as $up$
declare caller uuid;
begin
 caller:=auth.uid();
 if caller is null or p_bucket<>'works-private-quarantine'
   or p_name is null then return false; end if;
 return exists(
  select 1 from public.works_project_artifact_storage s
  join public.works_project_artifacts artifact on artifact.id=s.artifact_id
  join public.works_project_access member on member.project_id=artifact.project_id
  join public.works_artifact_release_controls settings
   on settings.operation='private_upload' and settings.enabled
  where s.private_bucket=p_bucket and s.object_key=p_name
   and artifact.created_by=caller and artifact.scan_status='pending'
   and member.user_id=caller and member.active
   and member.project_role in ('lead','contributor')
 );
end $up$;

create function public.works_storage_read_allowed(p_bucket text,p_name text)
returns boolean language plpgsql stable security definer set search_path=''
as $down$
declare caller uuid;
begin
 caller:=auth.uid();
 if caller is null or p_bucket<>'works-private-quarantine'
   or p_name is null then return false; end if;
 return exists(
  select 1 from public.works_project_artifact_storage s
  join public.works_project_artifacts artifact on artifact.id=s.artifact_id
  join public.works_artifact_scan_evidence scan on scan.artifact_id=artifact.id
  join public.works_project_access member on member.project_id=artifact.project_id
  join public.works_artifact_release_controls settings
   on settings.operation='private_upload' and settings.enabled
  where s.private_bucket=p_bucket and s.object_key=p_name
   and artifact.scan_status='clean' and artifact.rights_confirmed
   and scan.verdict='clean' and member.user_id=caller and member.active
   and (member.project_role in ('lead','reviewer','contributor')
    or (member.project_role='client' and artifact.client_share_approved
      and public.works_verified_client_project_visible(artifact.project_id)))
 );
end $down$;

revoke all on function public.works_storage_upload_allowed(text,text)
 from public,anon,authenticated;
revoke all on function public.works_storage_read_allowed(text,text)
 from public,anon,authenticated;
grant execute on function public.works_storage_upload_allowed(text,text)
 to authenticated;
grant execute on function public.works_storage_read_allowed(text,text)
 to authenticated;

-- Registered object paths are derived server-side from project/artifact UUID.
-- No client is authorized to overwrite/update/delete uploaded objects.
create policy works_quarantine_registered_upload
 on storage.objects for insert to authenticated
 with check(public.works_storage_upload_allowed(bucket_id,name));
create policy works_quarantine_authorized_download
 on storage.objects for select to authenticated
 using(public.works_storage_read_allowed(bucket_id,name));
commit;
