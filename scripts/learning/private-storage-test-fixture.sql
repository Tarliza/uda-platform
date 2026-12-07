\set ON_ERROR_STOP on
DO $$ BEGIN
  IF current_database() <> 'uda_ci_only' THEN
    RAISE EXCEPTION 'Storage test fixture is disposable-database only';
  END IF;
END $$;

CREATE SCHEMA storage;
CREATE TABLE storage.buckets (
  id text PRIMARY KEY,
  name text NOT NULL,
  public boolean NOT NULL,
  file_size_limit bigint,
  allowed_mime_types text[]
);
CREATE TABLE storage.objects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_id text NOT NULL REFERENCES storage.buckets(id),
  name text NOT NULL,
  UNIQUE (bucket_id, name)
);
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
GRANT USAGE ON SCHEMA storage TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON storage.objects TO authenticated;

CREATE FUNCTION storage.foldername(p_name text) RETURNS text[]
LANGUAGE sql IMMUTABLE SET search_path = ''
AS $foldername$
  SELECT string_to_array(p_name, '/');
$foldername$;
REVOKE ALL ON FUNCTION storage.foldername(text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION storage.foldername(text) TO authenticated;

CREATE FUNCTION storage.allow_any_operation(p_operations text[]) RETURNS boolean
LANGUAGE sql STABLE SET search_path = ''
AS $allow_operation$
  SELECT true;
$allow_operation$;
REVOKE ALL ON FUNCTION storage.allow_any_operation(text[]) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION storage.allow_any_operation(text[]) TO authenticated;
