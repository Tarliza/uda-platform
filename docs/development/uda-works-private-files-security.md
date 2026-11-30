# UDA Works — private project files, quarantine and independent scanning

**Development-only protected Draft.** This branch stacks on PR #41 and the W1–W6 integration work. All flags are OFF and the database release control defaults OFF. The current connected Supabase project is not a staging project: **do not apply these review SQL files there**.

## Implemented

- `/api/works/projects/files/upload`: user-verified project lead/contributor only; exact trusted browser origin, bounded streaming input (5 MiB), allowlisted MIME (PDF, PNG, JPEG, UTF-8 plain text), basic file signature verification, server-generated UUID and deterministic private object path. A DB RPC reserves a quarantine record before the user-scoped Storage upload. No public path, direct account activation or elevated storage credentials.
- `docs/sql/works_private_upload_workflow_review.sql`: private reservation and release-control tables; DB release OFF by default; member-scoped storage registration, audit trail, independent service-role-only scanner verdict, and MFA AAL2 lead rights approval. Initially `scan_status=pending`, `rights_confirmed=false`, `client_share_approved=false`. A browser cannot set these values directly.
- `docs/sql/works_private_storage_supabase_review.sql`: **separate Supabase-only review** for a private 5 MiB quarantine bucket, user-scoped object upload and read policies backed by SECURITY DEFINER RLS helpers. Not compatible with plain disposable PostgreSQL (no Storage schema) and **not deployed**.
- `scripts/works/scan-private-artifact.mjs`: internal trusted worker requiring explicitly approved service-role environment, installed ClamAV, exact reserved path and byte count. File is quarantined if scanner is absent, exits unexpectedly or returns unknown result. Only a real, completed ClamAV clean verdict can progress to rights review; detected malware is marked blocked.
- `/api/works/staff/files/approve`: active lead and MFA AAL2, exact trusted Origin, independent verified scanner record and project membership. Separate explicit client-share approval.
- `/api/works/projects/files/[id]`: authenticated download, rechecking project membership, scan status and rights; client access must pass revocation-aware verified identity and per-file sharing approval. No public signed URLs, no user-supplied storage keys; downloaded bytes served as attachments with `no-store` and `nosniff`.
- Restricted staff project and client dashboards display approved file links only when the independent private-file download feature flag is enabled. The authorized lead's project detail has a small upload form when upload gates are enabled; it explicitly says uploaded files remain in quarantine.
- Automated tests: `scripts/works/works-private-upload-verify.sql` exercises DB OFF, wrong-project uploads, unique reservations, pending-file denial, service-only scan event, AAL1 rejection, independent lead approval and audit sequence. Included after earlier fixtures in the **33-file disposable SQL runner**; browser/API default-OFF test and Node static security checks included.

## Release gates: no shortcuts

These features are completely disabled unless **all** relevant browser flags and DB controls are separately enabled after review:

- `WORKS_PRIVATE_UPLOADS_ENABLED`
- `WORKS_PRIVATE_DOWNLOADS_ENABLED`
- `WORKS_PRIVATE_RIGHTS_APPROVAL_ENABLED`
- `WORKS_PRIVATE_STORAGE_DB_READY`
- `WORKS_W4_PROJECTS_ENABLED`
- `WORKS_STAFF_TRUSTED_ORIGIN`
- `WORKS_PRIVATE_SCANNER_APPROVED` (trusted offline worker only; never in public web deployment)
- Database `works_artifact_release_controls.enabled=false` until independently authorized.

**Before enabling**: run 33/33 disposable SQL fixtures, Node tests, TypeScript, lint, build, Playwright on this exact head. Separately test real Supabase Storage bucket policies, malicious files, wrong account, permission revocation, large file, MIME forgery, integrity checks, scanner crashes, races and failed cleanup using isolated non-production credentials. Verify scanner signature/database updates and restoration/retention, monitoring and safe deletion. Review ClamAV signatures and update cadence.

**Unresolved:** Actual connected isolated Supabase staging account and real scanner environment, legal approval to process client uploads, retention/deletion workflow, operating incident owner and full cross-account acceptance. No client data, production secret or paid provider must be used to shortcut this.

W6 release manifest remains **NO_GO**. Do not merge, deploy, activate, invoice or charge actual clients based on this development branch.
