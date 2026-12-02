$ErrorActionPreference = 'Stop'
$Host.UI.RawUI.WindowTitle = 'NgekosAja - Boost Denial Prospect Admin (Privat)'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
# Existing two development passwords only; no transcript, file, environment or args.
$NodeExecutable = (Get-Command node -ErrorAction Stop).Source
& $NodeExecutable scripts/payment-cloud-boost-denials.mjs --run-denials
Write-Host "Script selesai dengan kode: $LASTEXITCODE"
Write-Host 'Jangan mengulang tes jika ada hasil. Kirim status saja, bukan password/token.'
