-- SUPABASE-ONLY REVIEW MIGRATION (NOT disposable PostgreSQL fixture).
-- Run only against an approved isolated Supabase staging environment after
-- signed security review; never apply to the connected production project.
-- Depends on works_private_upload_workflow_review.sql and W4 project RLS.
begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('works-private-quarantine','works-private-quarantine',false,5242880,
 array['application/pdf','image/png','image/jpeg','text/plain'])
on conflict(id) do update set public=false,file_size_limit=5242880,
 allowed_mime_types=excluded.allowed_mime_types;

-- Uploads MUST be reserved first by the transactional DB function. The
-- storage key is server-derived, unique, matches the reserved artifact,
-- and the authenticated user must own that reservation and membership.
create policy works_quarantine_registered_upload
 on storage.objects for insert to authenticated with check(
 bucket_id='works-private-quarantine'
 and exists(
  select 1 from public.works_project_artifact_storage s
  join public.works_project_artifacts artifact on artifact.id=s.artifact_id
  join public.works_project_access member on member.project_id=artifact.project_id
  join public.works_artifact_release_controls settings
    on settings.operation='private_upload' and settings.enabled
  where s.private_bucket=bucket_id and s.object_key=name
   and artifact.created_by=(select auth.uid())
   and artifact.scan_status='pending'
   and member.user_id=(select auth.uid()) and member.active
   and member.project_role in ('lead','contributor')
 )
);

-- Downloads are authorized anew on every Storage request. The read is
-- blocked until an independently trusted scanner reports clean AND the
-- active lead approves rights. Client sharing separately requires current
-- verified identity and explicit per-artifact client-share approval.
create policy works_quarantine_authorized_download
 on storage.objects for select to authenticated using(
 bucket_id='works-private-quarantine'
 and exists(
  select 1 from public.works_project_artifact_storage s
  join public.works_project_artifacts artifact on artifact.id=s.artifact_id
  join public.works_artifact_scan_evidence scan
   on scan.artifact_id=artifact.id and scan.verdict='clean'
  join public.works_project_access member
   on member.project_id=artifact.project_id and member.user_id=(select auth.uid())
  join public.works_artifact_release_controls settings
   on settings.operation='private_upload' and settings.enabled
  where s.private_bucket=bucket_id and s.object_key=name
    and artifact.scan_status='clean' and artifact.rights_confirmed
    and member.active and
     (member.project_role in ('lead','reviewer','contributor')
      or (member.project_role='client' and artifact.client_share_approved
       and public.works_verified_client_project_visible(artifact.project_id)))
 )
);
-- No UPDATE/DELETE policy. Overwriting uploaded objects is forbidden;
-- incident response and retention deletion require a separate approved
-- privileged administrative procedure, not user-controlled routes.
commit;
