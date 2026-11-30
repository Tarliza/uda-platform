-- W3->W4 integration: independent issue approval, immutable quotation issuance.
-- REVIEW-ONLY. Apply after W2–W5 SQL in disposable PostgreSQL only.
begin;
create table public.works_proposal_issue_reviews (
 proposal_id uuid primary key,
 scope_digest text not null,
 reviewer_id uuid not null references auth.users(id),
 reason text not null check(length(reason) between 12 and 500),
 reviewed_at timestamptz not null default now(),
 foreign key (proposal_id,scope_digest)
  references public.works_proposals(id,scope_digest)
);
alter table public.works_proposal_issue_reviews enable row level security;
revoke all on public.works_proposal_issue_reviews from public,anon,authenticated;

-- A distinct active reviewer verifies the exact draft. This only authorizes
-- later controlled issuance; it does not contact any client or create a contract.
create function public.works_review_proposal_for_issue(
 p_proposal uuid,p_expected_digest text,p_reason text
) returns text language plpgsql security definer set search_path=''
as $review$
declare caller uuid; p record;
begin
 caller:=auth.uid();
 if caller is null or p_proposal is null or p_expected_digest is null
   or p_reason is null or length(pg_catalog.btrim(p_reason)) not between 12 and 500
 then return 'invalid'; end if;
 if not exists(select 1 from public.works_staff_grants
   where user_id=caller and active=true and role='reviewer')
 then return 'unauthorized'; end if;
 select id,created_by,scope_digest,status,valid_until into p
 from public.works_proposals where id=p_proposal for update;
 if not found or p.status<>'draft' or p.scope_digest<>p_expected_digest
   or p.valid_until<current_date then return 'stale_or_ineligible'; end if;
 if p.created_by=caller then return 'self_review_denied'; end if;
 insert into public.works_proposal_issue_reviews(proposal_id,scope_digest,reviewer_id,reason)
 values(p.id,p.scope_digest,caller,pg_catalog.btrim(p_reason))
 on conflict(proposal_id) do nothing;
 if not found then return 'already_reviewed'; end if;
 insert into public.works_proposal_events(proposal_id,actor_id,action,reason)
 values(p.id,caller,'issue_reviewed',pg_catalog.btrim(p_reason));
 return 'reviewed';
end $review$;

-- Lead issuance requires an independently reviewed exact digest.
-- Client receipt/identity & written acceptance remain separately OFF.
create function public.works_issue_reviewed_proposal(
 p_proposal uuid,p_expected_digest text,p_reason text
) returns text language plpgsql security definer set search_path=''
as $issue$
declare caller uuid; p record;
begin
 caller:=auth.uid();
 if caller is null or p_proposal is null or p_expected_digest is null
    or p_reason is null or length(pg_catalog.btrim(p_reason)) not between 12 and 500
 then return 'invalid'; end if;
 if not exists(select 1 from public.works_staff_grants
  where user_id=caller and active=true and role='lead')
 then return 'unauthorized'; end if;
 select p1.id,p1.enquiry_id,p1.status,p1.scope_digest,p1.valid_until
 into p from public.works_proposals p1 where p1.id=p_proposal for update;
 if not found or p.status<>'draft' or p.scope_digest<>p_expected_digest
   or p.valid_until<current_date then return 'stale_or_ineligible'; end if;
 if not exists(select 1 from public.works_enquiries
   where id=p.enquiry_id and stage in ('feasibility','proposal'))
 then return 'invalid_stage'; end if;
 if not exists(select 1 from public.works_proposal_issue_reviews r
  join public.works_staff_grants g on g.user_id=r.reviewer_id
  where r.proposal_id=p.id and r.scope_digest=p.scope_digest
    and r.reviewer_id<>caller and g.active=true and g.role='reviewer')
 then return 'independent_review_missing'; end if;
 -- There can only be one currently issued quote per enquiry. Supersede earlier
 -- issued versions; accepted contracts are NOT silently overwritten.
 update public.works_proposals set status='superseded'
  where enquiry_id=p.enquiry_id and id<>p.id and status='issued';
 update public.works_proposals
   set status='issued',issued_at=pg_catalog.now() where id=p.id;
 insert into public.works_proposal_events(proposal_id,actor_id,action,reason)
 values(p.id,caller,'issued',pg_catalog.btrim(p_reason));
 return 'issued';
end $issue$;

-- Update the constrained event enum to record independent review.
alter table public.works_proposal_events
 drop constraint works_proposal_events_action_check;
alter table public.works_proposal_events
 add constraint works_proposal_events_action_check
 check(action in ('draft_created','issue_reviewed','issued',
 'acceptance_recorded','declined','expired','superseded'));

revoke all on function public.works_review_proposal_for_issue(uuid,text,text)
 from public,anon,authenticated;
revoke all on function public.works_issue_reviewed_proposal(uuid,text,text)
 from public,anon,authenticated;
grant execute on function public.works_review_proposal_for_issue(uuid,text,text)
 to authenticated;
grant execute on function public.works_issue_reviewed_proposal(uuid,text,text)
 to authenticated;
commit;
