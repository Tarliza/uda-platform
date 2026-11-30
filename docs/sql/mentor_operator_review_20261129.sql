-- UDA trusted mentor administration PILOT. Disposable review-only SQL.
-- Never deploy/merge without explicit approval and human vetting procedures.
BEGIN;

CREATE TABLE private.uda_mentor_operator_decisions (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 submission_id uuid NOT NULL,
 mentor_id uuid NOT NULL,
 operator_id uuid NOT NULL,
 approval_reference text NOT NULL CHECK (approval_reference ~ '^UDA-[A-Z0-9-]{6,74} NOT NULL CHECK (action IN ('assigned','revoked')),
 reason text NOT NULL CHECK (length(trim(reason)) BETWEEN 20 AND 500),
 recorded_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON private.uda_mentor_operator_decisions
 FROM PUBLIC,anon,authenticated,service_role;
CREATE INDEX uda_mentor_operator_decisions_lookup
 ON private.uda_mentor_operator_decisions(submission_id,recorded_at);

-- This probe reveals only whether the CURRENT caller has a live, approved
-- global leadership administrator grant. A browser never selects user_id.
CREATE FUNCTION public.current_uda_mentor_operator()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $operator$
 SELECT EXISTS (
  SELECT 1 FROM private.role_assignments r
  JOIN public.member_profiles p ON p.user_id=r.user_id
  WHERE r.user_id=auth.uid()
    AND r.role_key='leadership_admin' AND r.scope_type='global'
    AND r.scope_id IS NULL AND r.revoked_at IS NULL
    AND p.account_status='active' AND p.is_minor=false
 );
$operator$;
REVOKE ALL ON FUNCTION public.current_uda_mentor_operator()
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.current_uda_mentor_operator()
 TO authenticated;

-- Narrow privileged action. No service key in the browser. This grants only
-- per-submission assignment/revocation; it CANNOT grant verified_mentor roles.
-- Existing trigger enforces vetted mentor, active adult and no self review.
CREATE FUNCTION public.operate_uda_mentor_assignment(
 p_submission_id uuid,
 p_mentor_id uuid,
 p_action text,
 p_reason text,
 p_approval_reference text
)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $operate$
DECLARE
 actor uuid := auth.uid();
 changed_rows integer;
BEGIN
 IF actor IS NULL OR NOT public.current_uda_mentor_operator() THEN
  RAISE EXCEPTION 'Not authorized to manage mentor reviews' USING ERRCODE='42501';
 END IF;
 -- Operator must not review their own submitted project or serve as the
 -- reviewer of an assignment they authorize. Human approval stays external.
 IF actor=p_mentor_id OR EXISTS (
   SELECT 1 FROM public.learner_project_submissions s
   WHERE s.id=p_submission_id AND s.learner_id=actor
 ) THEN
  RAISE EXCEPTION 'Independent staff operator required' USING ERRCODE='42501';
 END IF;
 IF p_submission_id IS NULL OR p_mentor_id IS NULL
    OR p_action NOT IN ('assigned','revoked') OR p_action IS NULL
    OR p_reason IS NULL OR length(trim(p_reason)) NOT BETWEEN 20 AND 500
    OR p_reason ~ '[[:cntrl:]]'
    OR p_approval_reference IS NULL
    OR p_approval_reference !~ '^UDA-[A-Z0-9-]{6,74}
  RAISE EXCEPTION 'Invalid mentor review operation' USING ERRCODE='22023';
 END IF;
 IF p_action='assigned' THEN
  -- Failed duplicate assignments DO NOT append operator audit entries.
  INSERT INTO public.project_review_assignments(submission_id,mentor_id)
  VALUES(p_submission_id,p_mentor_id);
 ELSE
  UPDATE public.project_review_assignments
  SET revoked_at=now()
  WHERE submission_id=p_submission_id AND mentor_id=p_mentor_id
    AND revoked_at IS NULL;
  GET DIAGNOSTICS changed_rows=ROW_COUNT;
  IF changed_rows<>1 THEN
   RAISE EXCEPTION 'No active assignment to revoke' USING ERRCODE='22023';
  END IF;
 END IF;
 INSERT INTO private.uda_mentor_operator_decisions(
   submission_id,mentor_id,operator_id,approval_reference,action,reason)
 VALUES(p_submission_id,p_mentor_id,actor,p_approval_reference,p_action,trim(p_reason));
 RETURN p_action;
END;
$operate$;
REVOKE ALL ON FUNCTION public.operate_uda_mentor_assignment(uuid,uuid,text,text,text)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.operate_uda_mentor_assignment(uuid,uuid,text,text,text)
 TO authenticated;
COMMIT;
),
 action text NOT NULL CHECK (action IN ('assigned','revoked')),
 reason text NOT NULL CHECK (length(trim(reason)) BETWEEN 20 AND 500),
 recorded_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON private.uda_mentor_operator_decisions
 FROM PUBLIC,anon,authenticated,service_role;
CREATE INDEX uda_mentor_operator_decisions_lookup
 ON private.uda_mentor_operator_decisions(submission_id,recorded_at);

-- This probe reveals only whether the CURRENT caller has a live, approved
-- global leadership administrator grant. A browser never selects user_id.
CREATE FUNCTION public.current_uda_mentor_operator()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $operator$
 SELECT EXISTS (
  SELECT 1 FROM private.role_assignments r
  JOIN public.member_profiles p ON p.user_id=r.user_id
  WHERE r.user_id=auth.uid()
    AND r.role_key='leadership_admin' AND r.scope_type='global'
    AND r.scope_id IS NULL AND r.revoked_at IS NULL
    AND p.account_status='active' AND p.is_minor=false
 );
$operator$;
REVOKE ALL ON FUNCTION public.current_uda_mentor_operator()
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.current_uda_mentor_operator()
 TO authenticated;

-- Narrow privileged action. No service key in the browser. This grants only
-- per-submission assignment/revocation; it CANNOT grant verified_mentor roles.
-- Existing trigger enforces vetted mentor, active adult and no self review.
CREATE FUNCTION public.operate_uda_mentor_assignment(
 p_submission_id uuid,
 p_mentor_id uuid,
 p_action text,
 p_reason text,
 p_approval_reference text
)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $operate$
DECLARE
 actor uuid := auth.uid();
 changed_rows integer;
BEGIN
 IF actor IS NULL OR NOT public.current_uda_mentor_operator() THEN
  RAISE EXCEPTION 'Not authorized to manage mentor reviews' USING ERRCODE='42501';
 END IF;
 -- Operator must not review their own submitted project or serve as the
 -- reviewer of an assignment they authorize. Human approval stays external.
 IF actor=p_mentor_id OR EXISTS (
   SELECT 1 FROM public.learner_project_submissions s
   WHERE s.id=p_submission_id AND s.learner_id=actor
 ) THEN
  RAISE EXCEPTION 'Independent staff operator required' USING ERRCODE='42501';
 END IF;
 IF p_submission_id IS NULL OR p_mentor_id IS NULL
    OR p_action NOT IN ('assigned','revoked') OR p_action IS NULL
    OR p_reason IS NULL OR length(trim(p_reason)) NOT BETWEEN 20 AND 500
    OR p_reason ~ '[[:cntrl:]]' THEN
  RAISE EXCEPTION 'Invalid mentor review operation' USING ERRCODE='22023';
 END IF;
 IF p_action='assigned' THEN
  -- Failed duplicate assignments DO NOT append operator audit entries.
  INSERT INTO public.project_review_assignments(submission_id,mentor_id)
  VALUES(p_submission_id,p_mentor_id);
 ELSE
  UPDATE public.project_review_assignments
  SET revoked_at=now()
  WHERE submission_id=p_submission_id AND mentor_id=p_mentor_id
    AND revoked_at IS NULL;
  GET DIAGNOSTICS changed_rows=ROW_COUNT;
  IF changed_rows<>1 THEN
   RAISE EXCEPTION 'No active assignment to revoke' USING ERRCODE='22023';
  END IF;
 END IF;
 INSERT INTO private.uda_mentor_operator_decisions(
   submission_id,mentor_id,operator_id,approval_reference,action,reason)
 VALUES(p_submission_id,p_mentor_id,actor,p_approval_reference,p_action,trim(p_reason));
 RETURN p_action;
END;
$operate$;
REVOKE ALL ON FUNCTION public.operate_uda_mentor_assignment(uuid,uuid,text,text,text)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.operate_uda_mentor_assignment(uuid,uuid,text,text,text)
 TO authenticated;
COMMIT;
 THEN
  RAISE EXCEPTION 'Invalid mentor review operation' USING ERRCODE='22023';
 END IF;
 IF p_action='assigned' THEN
  -- Failed duplicate assignments DO NOT append operator audit entries.
  INSERT INTO public.project_review_assignments(submission_id,mentor_id)
  VALUES(p_submission_id,p_mentor_id);
 ELSE
  UPDATE public.project_review_assignments
  SET revoked_at=now()
  WHERE submission_id=p_submission_id AND mentor_id=p_mentor_id
    AND revoked_at IS NULL;
  GET DIAGNOSTICS changed_rows=ROW_COUNT;
  IF changed_rows<>1 THEN
   RAISE EXCEPTION 'No active assignment to revoke' USING ERRCODE='22023';
  END IF;
 END IF;
 INSERT INTO private.uda_mentor_operator_decisions(
   submission_id,mentor_id,operator_id,approval_reference,action,reason)
 VALUES(p_submission_id,p_mentor_id,actor,p_approval_reference,p_action,trim(p_reason));
 RETURN p_action;
END;
$operate$;
REVOKE ALL ON FUNCTION public.operate_uda_mentor_assignment(uuid,uuid,text,text,text)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.operate_uda_mentor_assignment(uuid,uuid,text,text,text)
 TO authenticated;
COMMIT;
),
 action text NOT NULL CHECK (action IN ('assigned','revoked')),
 reason text NOT NULL CHECK (length(trim(reason)) BETWEEN 20 AND 500),
 recorded_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON private.uda_mentor_operator_decisions
 FROM PUBLIC,anon,authenticated,service_role;
CREATE INDEX uda_mentor_operator_decisions_lookup
 ON private.uda_mentor_operator_decisions(submission_id,recorded_at);

-- This probe reveals only whether the CURRENT caller has a live, approved
-- global leadership administrator grant. A browser never selects user_id.
CREATE FUNCTION public.current_uda_mentor_operator()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $operator$
 SELECT EXISTS (
  SELECT 1 FROM private.role_assignments r
  JOIN public.member_profiles p ON p.user_id=r.user_id
  WHERE r.user_id=auth.uid()
    AND r.role_key='leadership_admin' AND r.scope_type='global'
    AND r.scope_id IS NULL AND r.revoked_at IS NULL
    AND p.account_status='active' AND p.is_minor=false
 );
$operator$;
REVOKE ALL ON FUNCTION public.current_uda_mentor_operator()
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.current_uda_mentor_operator()
 TO authenticated;

-- Narrow privileged action. No service key in the browser. This grants only
-- per-submission assignment/revocation; it CANNOT grant verified_mentor roles.
-- Existing trigger enforces vetted mentor, active adult and no self review.
CREATE FUNCTION public.operate_uda_mentor_assignment(
 p_submission_id uuid,
 p_mentor_id uuid,
 p_action text,
 p_reason text,
 p_approval_reference text
)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $operate$
DECLARE
 actor uuid := auth.uid();
 changed_rows integer;
BEGIN
 IF actor IS NULL OR NOT public.current_uda_mentor_operator() THEN
  RAISE EXCEPTION 'Not authorized to manage mentor reviews' USING ERRCODE='42501';
 END IF;
 -- Operator must not review their own submitted project or serve as the
 -- reviewer of an assignment they authorize. Human approval stays external.
 IF actor=p_mentor_id OR EXISTS (
   SELECT 1 FROM public.learner_project_submissions s
   WHERE s.id=p_submission_id AND s.learner_id=actor
 ) THEN
  RAISE EXCEPTION 'Independent staff operator required' USING ERRCODE='42501';
 END IF;
 IF p_submission_id IS NULL OR p_mentor_id IS NULL
    OR p_action NOT IN ('assigned','revoked') OR p_action IS NULL
    OR p_reason IS NULL OR length(trim(p_reason)) NOT BETWEEN 20 AND 500
    OR p_reason ~ '[[:cntrl:]]'
    OR p_approval_reference IS NULL
    OR p_approval_reference !~ '^UDA-[A-Z0-9-]{6,74}
  RAISE EXCEPTION 'Invalid mentor review operation' USING ERRCODE='22023';
 END IF;
 IF p_action='assigned' THEN
  -- Failed duplicate assignments DO NOT append operator audit entries.
  INSERT INTO public.project_review_assignments(submission_id,mentor_id)
  VALUES(p_submission_id,p_mentor_id);
 ELSE
  UPDATE public.project_review_assignments
  SET revoked_at=now()
  WHERE submission_id=p_submission_id AND mentor_id=p_mentor_id
    AND revoked_at IS NULL;
  GET DIAGNOSTICS changed_rows=ROW_COUNT;
  IF changed_rows<>1 THEN
   RAISE EXCEPTION 'No active assignment to revoke' USING ERRCODE='22023';
  END IF;
 END IF;
 INSERT INTO private.uda_mentor_operator_decisions(
   submission_id,mentor_id,operator_id,approval_reference,action,reason)
 VALUES(p_submission_id,p_mentor_id,actor,p_approval_reference,p_action,trim(p_reason));
 RETURN p_action;
END;
$operate$;
REVOKE ALL ON FUNCTION public.operate_uda_mentor_assignment(uuid,uuid,text,text,text)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.operate_uda_mentor_assignment(uuid,uuid,text,text,text)
 TO authenticated;
COMMIT;
 THEN
  RAISE EXCEPTION 'Invalid mentor review operation' USING ERRCODE='22023';
 END IF;
 IF p_action='assigned' THEN
  -- Failed duplicate assignments DO NOT append operator audit entries.
  INSERT INTO public.project_review_assignments(submission_id,mentor_id)
  VALUES(p_submission_id,p_mentor_id);
 ELSE
  UPDATE public.project_review_assignments
  SET revoked_at=now()
  WHERE submission_id=p_submission_id AND mentor_id=p_mentor_id
    AND revoked_at IS NULL;
  GET DIAGNOSTICS changed_rows=ROW_COUNT;
  IF changed_rows<>1 THEN
   RAISE EXCEPTION 'No active assignment to revoke' USING ERRCODE='22023';
  END IF;
 END IF;
 INSERT INTO private.uda_mentor_operator_decisions(
   submission_id,mentor_id,operator_id,approval_reference,action,reason)
 VALUES(p_submission_id,p_mentor_id,actor,p_approval_reference,p_action,trim(p_reason));
 RETURN p_action;
END;
$operate$;
REVOKE ALL ON FUNCTION public.operate_uda_mentor_assignment(uuid,uuid,text,text,text)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.operate_uda_mentor_assignment(uuid,uuid,text,text,text)
 TO authenticated;
COMMIT;
