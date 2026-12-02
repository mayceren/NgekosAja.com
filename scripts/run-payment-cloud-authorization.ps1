$ErrorActionPreference = 'Stop'
$Host.UI.RawUI.WindowTitle = 'NgekosAja - Prospect Admin Cloud Denial (Privat)'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
# Existing passwords only, read without echo by hiddenPrompt. No PowerShell transcript.
$NodeCommand = Get-Command node -ErrorAction SilentlyContinue
$NodeExecutable = if ($NodeCommand) { $NodeCommand.Source } else { 'C:\Program Files\nodejs\node.exe' }
& $NodeExecutable scripts/payment-cloud-authorization.mjs
$CheckExitCode = $LASTEXITCODE
Write-Host "Script selesai dengan kode: $CheckExitCode"
Write-Host 'Tidak ada invoice/settlement/fixture baru. Jangan ulangi runner utama atau provisioning.'
exit $CheckExitCode
