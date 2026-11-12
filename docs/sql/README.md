# Hosted development SQL drafts

This directory contains **review drafts**, not Supabase CLI-generated migrations. The project cannot yet run the local Supabase stack on the user's limited connection.

- `identity_foundation_review.sql`: conservative, deny-by-default schema for a no-real-data development project; requires explicit review before application.
- `identity_foundation_verify.sql`: read-only permission/metadata checks for after application.

**Critical:** Do not paste the earlier identity foundation SQL from chat; its cross-member profile policy did not meet our security requirements. This revision limits profile reading to the owning user and stores legal identity outside the exposed schema.

### Workflow exception

The user approved temporarily using the hosted UDA Supabase database as a **development** target because Docker image downloads are not viable on their connection. GitHub remains the design record. Keep Supabase GitHub integration *Deploy to production* disabled. When CLI/local development becomes possible, reconcile any direct SQL changes, migration history (including the prior RLS-helper permission fix) and Git before deploying further migrations.

**Still unimplemented:** account creation, registration and age/guardian verification, profile directory access, activity-based viewer checks, email verification, MFA, role delegation/revocation authorization, confidential Works audit and security responses, institutional/club data. No real users or public enrollment until these are ready.

After SQL application, verify via `identity_foundation_verify.sql`, Supabase security advisors, inspection of Data API settings, and actual distinct authenticated-JWT negative/positive tests. Passing schema/permission metadata checks does **not** prove all RLS behavior.
