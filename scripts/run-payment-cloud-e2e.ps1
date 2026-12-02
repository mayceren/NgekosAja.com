param([Parameter(Mandatory=$true)][ValidatePattern('^[a-f0-9]{64}$')][string]$ApproveRemote)
$ErrorActionPreference = 'Stop'
$Host.UI.RawUI.WindowTitle = 'NgekosAja - Phase 5 Cloud E2E (Privat)'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
# Run only AFTER the exact fixture plan is approved. Passwords are read by getpass,
# never by PowerShell, command arguments, an environment variable or a transcript.
# Use a private terminal without transcript/recording. Hidden input is enforced in Python.
$PythonCommand = Get-Command python -ErrorAction SilentlyContinue
$PythonExecutable = if ($PythonCommand) { $PythonCommand.Source } else { Join-Path $env:LOCALAPPDATA 'Programs\Python\Python312\python.exe' }
& $PythonExecutable scripts/payment-cloud-e2e.py "--approve-remote=$ApproveRemote"
$TestExitCode = $LASTEXITCODE
Write-Host "Script selesai dengan kode: $TestExitCode"
Write-Host 'Jangan ulangi apply/test bila ada fixture atau transaksi parsial. Periksa results.json terlebih dahulu.'
exit $TestExitCode
