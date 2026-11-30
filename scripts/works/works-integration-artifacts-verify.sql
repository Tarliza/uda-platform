-- Disposable-only private artifact metadata tests. Never touches Supabase Storage.
do $grants$
begin
 if has_table_privilege('anon','public.works_project_artifacts','SELECT')
 or has_table_privilege('authenticated','public.works_project_artifacts','INSERT')
 or has_table_privilege('authenticated','public.works_project_artifact_storage','SELECT')
 or has_table_privilege('authenticated','public.works_project_artifact_storage','UPDATE')
 then raise exception 'Unsafe private storage permissions'; end if;
 if not (select bool_and(relrowsecurity) from pg_class
 where oid in ('public.works_project_artifacts'::regclass,
               'public.works_project_artifact_storage'::regclass))
 then raise exception 'Private artifacts missing RLS'; end if;
 raise notice 'PASS: artifact metadata and raw storage keys protected by RLS and minimum grants';
end $grants$;
insert into public.works_project_artifacts
(project_id,kind,title,media_type,bytes,scan_status,rights_confirmed,created_by)
select id,'preview','Synthetic safe preview','text/plain',320,'clean',true,
'00000000-0000-4000-8000-000000000004'::uuid
from public.works_projects where code='SYN-W4-ONE';
insert into public.works_project_artifacts
(project_id,kind,title,media_type,bytes,scan_status,rights_confirmed,created_by)
select id,'source','Pending virus scan sample','application/zip',300,'pending',true,
'00000000-0000-4000-8000-000000000004'::uuid
from public.works_projects where code='SYN-W4-ONE';
insert into public.works_project_artifacts
(project_id,kind,title,media_type,bytes,scan_status,rights_confirmed,created_by)
select id,'qa','Unverified content rights','text/plain',300,'clean',false,
'00000000-0000-4000-8000-000000000004'::uuid
from public.works_projects where code='SYN-W4-ONE';
insert into public.works_project_artifacts
(project_id,kind,title,media_type,bytes,scan_status,rights_confirmed,created_by)
select id,'preview','Different project safe file','text/plain',300,'clean',true,
'00000000-0000-4000-8000-000000000004'::uuid
from public.works_projects where code='SYN-W4-TWO';
insert into public.works_project_artifact_storage(artifact_id,private_bucket,object_key)
select id,'synthetic-private','synthetic-secret-object-key'
from public.works_project_artifacts where title='Synthetic safe preview';

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $own$
declare n integer;
begin
 select count(*) into n from public.works_project_artifacts;
 if n<>1 then raise exception 'Own-scanned artifact leak/filter failure: %',n; end if;
 raise notice 'PASS: assigned contributor sees only own clean, rights-cleared artifact';
end $own$;
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $other$
declare n integer;
begin
 select count(*) into n from public.works_project_artifacts;
 if n<>1 then raise exception 'Other project artifact isolation failed: %',n; end if;
 raise notice 'PASS: unrelated project member cannot read another client artifact metadata';
end $other$;
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $revoked$
declare n integer;
begin
 select count(*) into n from public.works_project_artifacts;
 if n<>0 then raise exception 'Inactive project user read artifact'; end if;
 raise notice 'PASS: revoked project membership denies artifact reads';
end $revoked$;
rollback;
