# W1-W6 local disposable database acceptance, Windows PowerShell.
# No ports, no network, no hosted Supabase, and no persistent database state.
# From repository root: pwsh -File scripts/works/run-disposable-acceptance.ps1
$ErrorActionPreference='Stop'
$containerName='uda-works-check-' + [guid]::NewGuid().ToString('N').Substring(0,8)
$files=@(
'scripts/learning/db-test-fixture.sql',
'docs/sql/learning_foundation_review.sql',
'scripts/learning/learning-foundation-verify.sql',
'scripts/works/db-auth-test-fixture.sql',
'docs/sql/works_w2_private_intake_review.sql',
'scripts/works/works-w2-rls-verify.sql',
'scripts/works/works-w2-intake-verify.sql',
'scripts/works/works-w2-triage-verify.sql',
'scripts/works/works-w2-outbox-verify.sql',
'docs/sql/works_w3_proposals_review.sql',
'scripts/works/works-w3-proposals-verify.sql',
'scripts/works/works-w3-draft-verify.sql',
'docs/sql/works_w4_delivery_review.sql',
'scripts/works/works-w4-rls-verify.sql',
'scripts/works/works-w4-open-delivery-verify.sql',
'scripts/works/works-w4-milestone-verify.sql',
'docs/sql/works_w5_finance_aftercare_review.sql',
'scripts/works/works-w5-isolation-verify.sql',
'scripts/works/works-w5-support-create-verify.sql',
'docs/sql/works_integration_quote_issue_review.sql',
'scripts/works/works-integration-quote-verify.sql',
'docs/sql/works_integration_supervised_assignments_review.sql',
'scripts/works/works-integration-assignment-verify.sql',
'docs/sql/works_integration_private_artifacts_review.sql',
'scripts/works/works-integration-artifacts-verify.sql',
'docs/sql/works_integration_support_triage_review.sql',
'scripts/works/works-integration-support-triage-verify.sql',
'docs/sql/works_client_identity_acceptance_review.sql',
'scripts/works/works-client-identity-acceptance-verify.sql',
'docs/sql/works_client_project_portal_access_review.sql',
'scripts/works/works-client-project-portal-verify.sql',
'docs/sql/works_private_upload_workflow_review.sql',
'scripts/works/works-private-upload-verify.sql',
'docs/sql/works_controlled_invoice_review.sql',
'scripts/works/works-controlled-invoice-verify.sql',
'docs/sql/works_client_signoff_handover_review.sql',
'scripts/works/works-client-signoff-handover-verify.sql'
)
$repo=(Get-Location).Path
if(-not(Test-Path(Join-Path $repo 'package.json'))) {throw 'Run from uda-platform repository root'}
if(-not(Get-Command docker -ErrorAction SilentlyContinue)) {throw 'Docker is required; no changes made'}
foreach($file in $files) {
 if(-not(Test-Path(Join-Path $repo $file))) {throw "Missing local file: $file"}
}
try {
 Write-Host 'Starting disposable PostgreSQL 16 with network disabled'
 docker run --rm --detach --name $containerName --network none --env POSTGRES_PASSWORD=synthetic_ci_only_password --env POSTGRES_DB=postgres postgres:16 | Out-Null
 if($LASTEXITCODE -ne 0) {throw 'PostgreSQL container start failed'}
 $ready=$false
 for($i=0;$i -lt 45;$i++) {
  docker exec $containerName pg_isready -U postgres -d postgres 2>$null | Out-Null
  if($LASTEXITCODE -eq 0) {$ready=$true;break}
  Start-Sleep -Seconds 1
 }
 if(-not $ready) {throw 'Disposable database failed health check'}
 docker exec $containerName mkdir -p /repo/docs | Out-Null
 if($LASTEXITCODE -ne 0) {throw 'Unable to prepare fixture folders'}
 docker cp (Join-Path $repo 'scripts') ($containerName + ':/repo/scripts') | Out-Null
 if($LASTEXITCODE -ne 0) {throw 'Failed to copy scripts into isolated container'}
 docker cp (Join-Path $repo 'docs/sql') ($containerName + ':/repo/docs/sql') | Out-Null
 if($LASTEXITCODE -ne 0) {throw 'Failed to copy review schemas into isolated container'}
 $count=0
 foreach($file in $files) {
  Write-Host "Testing disposable SQL: $file"
  $unixPath='/repo/' + $file.Replace('\','/')
  docker exec $containerName psql -X -v ON_ERROR_STOP=1 -U postgres -d postgres -f $unixPath
  if($LASTEXITCODE -ne 0) {throw "FAIL: $file"}
  $count++
 }
 Write-Host "PASS: $count disposable SQL files completed"
 Write-Host 'Still requires genuine non-production Auth integration and signed W6 release approval.'
} finally {
 docker rm --force $containerName 2>$null | Out-Null
 Write-Host 'Temporary PostgreSQL database removed.'
}
