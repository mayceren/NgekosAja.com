param(
    [Parameter(Mandatory=$true)][ValidatePattern('^[a-f0-9]{64}$')][string]$ApproveRemote,
    [ValidatePattern('^[a-f0-9]{64}$')][string]$ResumePreFixture,
    [ValidatePattern('^[a-f0-9]{64}$')][string]$ResumeCallbackFix
)
$ErrorActionPreference = 'Stop'
$Host.UI.RawUI.WindowTitle = 'NgekosAja - Phase 6 Stage B2 Cloud (Privat)'
if ($ResumePreFixture) { $Host.UI.RawUI.WindowTitle = 'NgekosAja - Stage B2 Cloud (Privat - Lanjutan)' }
if ($ResumeCallbackFix) { $Host.UI.RawUI.WindowTitle = 'NgekosAja - Stage B2 Cloud (Privat - Callback Diperbaiki)' }
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
# Visible terminal is intentional: the user enters hidden EXISTING passwords locally.
# Do not enable Start-Transcript. No passwords in args, environment, files or reports.
$PythonCommand = Get-Command python -ErrorAction SilentlyContinue
$PythonExecutable = if ($PythonCommand) { $PythonCommand.Source } else { Join-Path $env:LOCALAPPDATA 'Programs\Python\Python312\python.exe' }
$RunnerArguments = @('scripts/automation-stage-b-cloud-e2e.py', "--approve-remote=$ApproveRemote")
if ($ResumePreFixture) { $RunnerArguments += "--resume-pre-fixture=$ResumePreFixture" }
if ($ResumeCallbackFix) { $RunnerArguments += "--resume-callback-fix=$ResumeCallbackFix" }
& $PythonExecutable @RunnerArguments
$RunExitCode = $LASTEXITCODE
# Even a fatal interpreter exit must leave a terminal-level status. Do not turn an
# incomplete Python receipt into success or copy console output (which is private).
$ReceiptPath = Join-Path (Get-Location) 'docs/automation/stage-b/live/results.json'
if ($ResumePreFixture) { $ReceiptPath = Join-Path (Get-Location) 'docs/automation/stage-b/live/reviewed-startup-resume-results.json' }
if ($ResumeCallbackFix) { $ReceiptPath = Join-Path (Get-Location) 'docs/automation/stage-b/live/callback-fixed-results.json' }
$TerminalStatusPath = Join-Path (Get-Location) 'docs/automation/stage-b/live/terminal-status.json'
$ReceiptStatus = 'missing'
if (Test-Path -LiteralPath $ReceiptPath) {
    try { $ReceiptStatus = (Get-Content -LiteralPath $ReceiptPath -Raw | ConvertFrom-Json).status }
    catch { $ReceiptStatus = 'unreadable' }
}
$TerminalStatus = @{
    finished_at = [DateTimeOffset]::UtcNow.ToString('o')
    process_exit_code = $RunExitCode
    receipt_status = $ReceiptStatus
    completed_receipt = ($ReceiptStatus -notin @('running','missing','unreadable'))
    passwords_saved = $false
    console_transcript_saved = $false
} | ConvertTo-Json
[System.IO.File]::WriteAllText($TerminalStatusPath, $TerminalStatus, (New-Object System.Text.UTF8Encoding($false)))
Write-Host "Script selesai dengan kode: $RunExitCode"
Write-Host 'Jangan ulangi runner: fixture parsial/histori perlu diperiksa dahulu. Jangan kirim password ke chat.'
exit $RunExitCode
