# Dedicated local Supabase staging ONLY. No production or hosted network queries.
# Requires a separate local CLI stack with project_id = "uda-works-staging".
# Usage from repository root:
# powershell -ExecutionPolicy Bypass -File scripts/works/provision-local-staging.ps1 -StagingFolder "C:\...\uda-works-staging"
param([Parameter(Mandatory=$true)][string]$StagingFolder)
$ErrorActionPreference='Stop'
$repo=(Get-Location).Path
if(-not(Test-Path (Join-Path $repo 'package.json'))){throw 'Run from uda-platform repository root'}
$folder=(Resolve-Path $StagingFolder).Path
if((Split-Path -Leaf $folder) -ne 'uda-works-staging'){
 throw 'REFUSED: separate folder must be exactly named uda-works-staging'
}
$config=Join-Path $folder 'supabase/config.toml'
if(-not(Test-Path $config)){throw 'REFUSED: Supabase CLI config.toml missing from staging folder'}
if(-not((Get-Content $config -Raw) -match '(?m)^project_id\s*=\s*["'']uda-works-staging["'']\s*$')){
 throw 'REFUSED: project_id must exactly equal uda-works-staging'
}
$container='supabase_db_uda-works-staging'
$running=@(docker ps --format '{{.Names}}')
if($LASTEXITCODE -ne 0 -or $container -notin $running){
 throw "REFUSED: dedicated local database container $container is not running"
}
$existing=(& docker exec $container psql -X -At -v ON_ERROR_STOP=1 -U postgres -d postgres -c "select count(*) from information_schema.tables where table_schema='public' and table_name like 'works_%'") -join ''
if($LASTEXITCODE -ne 0 -or $existing.Trim() -ne '0'){
 throw "REFUSED: staging database is not a clean Works sandbox ($existing existing tables)"
}
$schemas=@(
 'docs/sql/works_w2_private_intake_review.sql',
 'docs/sql/works_w3_proposals_review.sql',
 'docs/sql/works_w4_delivery_review.sql',
 'docs/sql/works_w5_finance_aftercare_review.sql',
 'docs/sql/works_integration_quote_issue_review.sql',
 'docs/sql/works_integration_supervised_assignments_review.sql',
 'docs/sql/works_integration_private_artifacts_review.sql',
 'docs/sql/works_integration_support_triage_review.sql',
 'docs/sql/works_client_identity_acceptance_review.sql',
 'docs/sql/works_client_project_portal_access_review.sql',
 'docs/sql/works_private_upload_workflow_review.sql',
 'docs/sql/works_controlled_invoice_review.sql',
 'docs/sql/works_client_signoff_handover_review.sql',
 'docs/sql/works_private_storage_supabase_review.sql'
)
foreach($file in $schemas){
 $source=Join-Path $repo $file
 if(-not(Test-Path $source)){throw "Missing schema $file"}
}
foreach($file in $schemas){
 Write-Host "Applying reviewed Works schema locally: $file"
 $full=Join-Path $repo $file
 $target='/tmp/'+(Split-Path -Leaf $file)
 & docker cp $full ("${container}:"+$target) | Out-Null
 if($LASTEXITCODE -ne 0){throw "Local Docker copy failed: $file"}
 & docker exec $container psql -X -v ON_ERROR_STOP=1 -U postgres -d postgres -f $target | Out-Null
 if($LASTEXITCODE -ne 0){throw "Local staging schema failed: $file"}
}
# Force local REST schema cache to see newly created security-tested tables.
& docker exec $container psql -X -v ON_ERROR_STOP=1 -U postgres -d postgres -c "NOTIFY pgrst, 'reload schema';" | Out-Null
if($LASTEXITCODE -ne 0){throw 'Could not reload local PostgREST schema'}
Start-Sleep -Seconds 2
Push-Location $folder
try{
 $envLines=@(& npx --yes supabase@2.39.2 status -o env)
 if($LASTEXITCODE -ne 0){throw 'Could not read local staging Supabase status'}
 $values=@{}
 foreach($line in $envLines){
  if($line -match '^([A-Z_]+)=(.+)$'){
   $values[$matches[1]]=$matches[2].Trim().Trim('"').Trim("'")
  }
 }
 if(-not $values['API_URL'] -or -not $values['ANON_KEY'] -or -not $values['SERVICE_ROLE_KEY']){
  throw 'Missing required LOCAL API_URL/ANON_KEY/SERVICE_ROLE_KEY'
 }
 $uri=[uri]$values['API_URL']
 if($uri.Scheme -ne 'http' -or $uri.Host -notin @('127.0.0.1','localhost')){
  throw 'REFUSED: staging API is not loopback'
 }
 $env:UDA_LOCAL_API_URL=$values['API_URL']
 $env:UDA_LOCAL_ANON_KEY=$values['ANON_KEY']
 $env:UDA_LOCAL_SERVICE_ROLE_KEY=$values['SERVICE_ROLE_KEY']
 $env:UDA_LOCAL_RLS_TEST_CONFIRM='synthetic-only'
 Push-Location $repo
 try {
  node scripts/works/verify-real-local-auth.mjs
  if($LASTEXITCODE -ne 0){throw 'Real local Auth/RLS verification failed'}
 }finally{Pop-Location}
}finally{
 Pop-Location
 Remove-Item Env:UDA_LOCAL_API_URL -ErrorAction SilentlyContinue
 Remove-Item Env:UDA_LOCAL_ANON_KEY -ErrorAction SilentlyContinue
 Remove-Item Env:UDA_LOCAL_SERVICE_ROLE_KEY -ErrorAction SilentlyContinue
 Remove-Item Env:UDA_LOCAL_RLS_TEST_CONFIRM -ErrorAction SilentlyContinue
}
Write-Host 'PASS: real local Auth/RLS integration verified in separate staging instance'
Write-Host 'No hosted Supabase project or live payment provider was contacted.'
