-- REVIEW ONLY. Requires disposable Supabase with Storage API initialized.
-- NEVER apply to hosted UDA until migration drift, safeguarding and file review.
BEGIN;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES ('uda-project-evidence-private','uda-project-evidence-private',false,65536,ARRAY['text/plain'])
ON CONFLICT (id) DO NOTHING;

-- Restrict object names to <submission-uuid>/<file-uuid>.txt. A storage upload
-- is never authoritative project evidence until separately linked and audited.
-- Bucket size/MIME checks are defense-in-depth, not content scanning.
CREATE POLICY "uda_private_own_project_text_insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
 bucket_id='uda-project-evidence-private'
 AND name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.txt$'
 AND EXISTS (
   SELECT 1 FROM public.learner_project_submissions s
   WHERE s.id::text=(storage.foldername(name))[1]
     AND s.learner_id=(SELECT auth.uid())
     AND EXISTS (
       SELECT 1 FROM public.member_profiles p
       WHERE p.user_id=(SELECT auth.uid()) AND p.account_status='active' AND p.is_minor=false
     )
 )
);
CREATE POLICY "uda_private_project_evidence_authenticated_read"
ON storage.objects FOR SELECT TO authenticated
USING (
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
