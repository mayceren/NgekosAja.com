param([Parameter(Mandatory=$true)][ValidatePattern('^[a-f0-9]{64}$')][string]$ApproveRemote)
$ErrorActionPreference = 'Stop'
$Host.UI.RawUI.WindowTitle = 'NgekosAja - B2 Deferred Confirmation (Privat)'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
# No password prompt until database clock / real48-72h / exact fixture guard passes.
$NodeExecutable = (Get-Command node -ErrorAction Stop).Source
& $NodeExecutable scripts/automation-stage-b-deferred.mjs --run-deferred "--approve-remote=$ApproveRemote"
Write-Host "Script selesai dengan kode: $LASTEXITCODE"
Write-Host 'Jika belum waktunya, tidak ada login/worker/perubahan. Jangan kirim password/token ke chat.'
