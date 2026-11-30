# Full UDA Works local candidate verification. No hosted database writes.
# From repository root:
# powershell -ExecutionPolicy Bypass -File scripts/works/verify-candidate.ps1
$ErrorActionPreference='Stop'
if(-not (Test-Path 'package.json')){
 throw 'Run from the uda-platform repository root.'
}
$runner=Join-Path $PSScriptRoot 'run-disposable-acceptance.ps1'
if(-not (Test-Path $runner)){throw "Missing disposable SQL runner: $runner"}
Write-Host 'Preflight: detect PL/pgSQL record-variable/table-alias collisions'
node --test scripts/works/completion-plpgsql-collisions.test.mjs
if($LASTEXITCODE -ne 0){throw 'PL/pgSQL preflight failed; database suite not started'}
Write-Host 'Preflight: TypeScript (fail before downloading/starting PostgreSQL)'
npx --no-install tsc --noEmit
if($LASTEXITCODE -ne 0){throw 'TypeScript preflight failed; disposable database not started'}
Write-Host '1/5: Run ALL disposable PostgreSQL tests (temporary network-isolated container)'
& $runner
if(-not $?){throw 'Disposable SQL verification failed'}
$checks=@(
 @{Name='Lint'; Command='npm'; Args=@('run','lint')},
 @{Name='TypeScript'; Command='npx'; Args=@('--no-install','tsc','--noEmit')},
 @{Name='Production build'; Command='npm'; Args=@('run','build')},
 @{Name='Playwright'; Command='npx'; Args=@('--no-install','playwright','test')}
)
$i=1
foreach($check in $checks){
 $i++
 Write-Host ("{0}/5: {1}" -f $i,$check.Name)
 $command=[string]$check.Command
 $arguments=[string[]]$check.Args
 & $command @arguments
 if($LASTEXITCODE -ne 0){
  throw "$($check.Name) FAILED with exit code $LASTEXITCODE"
 }
}
Write-Host 'PASS: All requested local candidate checks reported zero process failures.'
Write-Host 'NOTE: Skipped tests and lint warnings still require review.'
Write-Host 'NOTE: This does not authorize deployment, payments, hosted migrations or live user access.'
