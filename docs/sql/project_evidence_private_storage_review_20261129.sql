-- REVIEW ONLY. Requires disposable Supabase with Storage API initialized.
-- NEVER apply to hosted UDA until migration drift, safeguarding and file review.
BEGIN;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES ('uda-project-evidence-private','uda-project-evidence-private',false,65536,ARRAY['text/plain'])
ON CONFLICT (id) DO NOTHING;

-- One database-backed, immutable file reservation for each submission attempt.
-- The unique submission_id guarantees no competing additional object paths.
CREATE TABLE public.uda_project_file_slots (
 submission_id uuid PRIMARY KEY REFERENCES public.learner_project_submissions(id) ON DELETE CASCADE,
 owner_id uuid NOT NULL REFERENCES auth.users(id),
 object_key text NOT NULL UNIQUE,
 reserved_at timestamptz NOT NULL DEFAULT now(),
 confirmed_at timestamptz,
 CONSTRAINT slot_path_matches_submission CHECK (
   object_key LIKE submission_id::text || '/%'
   AND object_key ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.txt$'
 )
);
ALTER TABLE public.uda_project_file_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uda_project_file_slots FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.uda_project_file_slots FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.uda_project_file_slots TO authenticated;
CREATE POLICY "uda_project_slot_owner_read" ON public.uda_project_file_slots
 FOR SELECT TO authenticated USING (
   owner_id=(SELECT auth.uid())
   AND (SELECT public.uda_session_is_current()) AND EXISTS(
     SELECT 1 FROM public.member_profiles p WHERE p.user_id=(SELECT auth.uid())
       AND p.account_status='active' AND p.is_minor=false
   )
   AND (SELECT public.uda_current_user_is_verified_adult())
 );

-- Append-only operational events. Stored outside the exposed public schema:
-- authenticated clients have no direct access or write privileges.
CREATE TABLE private.uda_project_file_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  submission_id uuid NOT NULL,
  owner_id uuid NOT NULL,
  object_key text NOT NULL,
  event_kind text NOT NULL CHECK (event_kind IN ('reserved','confirmed')),
  occurred_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON private.uda_project_file_events FROM PUBLIC,anon,authenticated,service_role;
CREATE INDEX uda_project_file_events_submission_idx
  ON private.uda_project_file_events(submission_id,occurred_at);

-- Trusted trigger audit is transactional with the underlying slot change.
CREATE FUNCTION private.log_uda_project_file_event()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $file_audit$
BEGIN
  INSERT INTO private.uda_project_file_events(
    submission_id,owner_id,object_key,event_kind
  ) VALUES (
    NEW.submission_id,NEW.owner_id,NEW.object_key,
    CASE WHEN TG_OP='INSERT' THEN 'reserved' ELSE 'confirmed' END
  );
  RETURN NEW;
END;
$file_audit$;
REVOKE ALL ON FUNCTION private.log_uda_project_file_event()
 FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER audit_uda_file_reservation
 AFTER INSERT ON public.uda_project_file_slots
 FOR EACH ROW EXECUTE FUNCTION private.log_uda_project_file_event();
CREATE TRIGGER audit_uda_file_confirmation
 AFTER UPDATE OF confirmed_at ON public.uda_project_file_slots
 FOR EACH ROW
 WHEN (OLD.confirmed_at IS NULL AND NEW.confirmed_at IS NOT NULL)
 EXECUTE FUNCTION private.log_uda_project_file_event();

-- SECURITY DEFINER RPC has explicit grants, trusted actor checks and a fixed
-- search path. No user-selected filenames, reviewer authority or credentials.
CREATE FUNCTION public.reserve_uda_project_file(p_submission_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $reserve_file$
DECLARE
 actor uuid := auth.uid();
 slot_key text;
BEGIN
 IF actor IS NULL OR NOT public.uda_session_is_current() OR NOT EXISTS(
   SELECT 1 FROM public.member_profiles p WHERE p.user_id=actor
     AND p.account_status='active' AND p.is_minor=false
 ) OR NOT public.uda_current_user_is_verified_adult() OR NOT EXISTS(
   SELECT 1 FROM public.learner_project_submissions s
   WHERE s.id=p_submission_id AND s.learner_id=actor
 ) THEN
   RAISE EXCEPTION 'Project file reservation denied' USING ERRCODE='42501';
 END IF;
 INSERT INTO public.uda_project_file_slots(submission_id,owner_id,object_key)
 VALUES(p_submission_id,actor,p_submission_id::text||'/'||gen_random_uuid()::text||'.txt')
 ON CONFLICT(submission_id) DO NOTHING;
 SELECT object_key INTO slot_key FROM public.uda_project_file_slots
 WHERE submission_id=p_submission_id AND owner_id=actor;
 IF slot_key IS NULL THEN RAISE EXCEPTION 'Invalid project slot' USING ERRCODE='42501'; END IF;
 RETURN slot_key;
END;
$reserve_file$;
REVOKE ALL ON FUNCTION public.reserve_uda_project_file(uuid)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.reserve_uda_project_file(uuid) TO authenticated;

-- Confirm only a real uploaded object. Failed uploads keep their original
-- reservation and can safely retry with the exact same path.
CREATE FUNCTION public.confirm_uda_project_file(p_submission_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $confirm_file$
DECLARE
 actor uuid := auth.uid();
 updated_count integer;
BEGIN
 IF actor IS NULL OR NOT public.uda_session_is_current() OR NOT EXISTS(
   SELECT 1 FROM public.member_profiles p WHERE p.user_id=actor
     AND p.account_status='active' AND p.is_minor=false
 ) OR NOT public.uda_current_user_is_verified_adult() THEN RETURN false; END IF;
 UPDATE public.uda_project_file_slots slot
 SET confirmed_at=COALESCE(slot.confirmed_at,now())
 WHERE slot.submission_id=p_submission_id AND slot.owner_id=actor
   AND EXISTS(
     SELECT 1 FROM storage.objects o
     WHERE o.bucket_id='uda-project-evidence-private' AND o.name=slot.object_key
   );
 GET DIAGNOSTICS updated_count=ROW_COUNT;
 RETURN updated_count=1;
END;
$confirm_file$;
REVOKE ALL ON FUNCTION public.confirm_uda_project_file(uuid)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.confirm_uda_project_file(uuid) TO authenticated;

-- Restrict object names to <submission-uuid>/<file-uuid>.txt. A storage upload
-- is never authoritative project evidence until separately linked and audited.
-- Bucket size/MIME checks are defense-in-depth, not content scanning.
CREATE POLICY "uda_private_own_project_text_insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
 (SELECT public.uda_session_is_current())
 AND
 bucket_id='uda-project-evidence-private'
 AND name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.txt$'
 AND EXISTS (
   SELECT 1 FROM public.learner_project_submissions s
   WHERE s.id::text=(storage.foldername(name))[1]
     AND s.learner_id=(SELECT auth.uid())
     AND EXISTS(
       SELECT 1 FROM public.uda_project_file_slots slot
       WHERE slot.submission_id=s.id AND slot.owner_id=(SELECT auth.uid())
         AND slot.object_key=name
     )
     AND EXISTS (
       SELECT 1 FROM public.member_profiles p
       WHERE p.user_id=(SELECT auth.uid()) AND p.account_status='active' AND p.is_minor=false
     )
     AND (SELECT public.uda_current_user_is_verified_adult())
 )
);
CREATE POLICY "uda_private_project_evidence_authenticated_read"
ON storage.objects FOR SELECT TO authenticated
USING (
 (SELECT public.uda_session_is_current())
 AND
 bucket_id='uda-project-evidence-private'
 AND storage.allow_any_operation(ARRAY['object.get_authenticated','object.list'])
 AND name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.txt$'
 AND EXISTS (
   SELECT 1 FROM public.learner_project_submissions s
   WHERE s.id::text=(storage.foldername(name))[1]
     AND EXISTS (
       SELECT 1 FROM public.member_profiles p
       WHERE p.user_id=(SELECT auth.uid()) AND p.account_status='active' AND p.is_minor=false
     )
     AND (SELECT public.uda_current_user_is_verified_adult())
     AND (
       s.learner_id=(SELECT auth.uid())
       OR (
         s.learner_id<>(SELECT auth.uid())
         AND (SELECT private.current_uda_verified_mentor())
         AND EXISTS (
           SELECT 1 FROM public.project_review_assignments a
           WHERE a.submission_id=s.id AND a.mentor_id=(SELECT auth.uid())
             AND a.revoked_at IS NULL
         )
       )
     )
 )
);
-- No UPDATE/DELETE policies: members cannot overwrite/remove existing files.
-- Only owner/verified reviewer may list or authenticated-download their authorized submission files.\n-- No public read or signed-URL policy for this private bucket.
COMMIT;
