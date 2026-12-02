# Offline OCR only. Raw recognized text stays in the ignored audit workspace.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime] | Out-Null
[Windows.Storage.Streams.IRandomAccessStream,Windows.Storage.Streams,ContentType=WindowsRuntime] | Out-Null
[Windows.Graphics.Imaging.BitmapDecoder,Windows.Graphics.Imaging,ContentType=WindowsRuntime] | Out-Null
[Windows.Graphics.Imaging.SoftwareBitmap,Windows.Graphics.Imaging,ContentType=WindowsRuntime] | Out-Null
[Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime] | Out-Null
[Windows.Media.Ocr.OcrResult,Windows.Foundation,ContentType=WindowsRuntime] | Out-Null
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.IsGenericMethodDefinition -and $_.GetParameters().Count -eq 1 -and $_.GetGenericArguments().Count -eq 1 } | Select-Object -First 1
function Wait-WinRt($operation, $type) {
  $task = $asTask.MakeGenericMethod($type).Invoke($null, @($operation))
  $task.Wait()
  return $task.Result
}
$base = Join-Path $PWD '.database-test/security-audit'
$manifest = Get-Content -Raw -LiteralPath (Join-Path $base 'media-manifest.json') | ConvertFrom-Json
$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
if ($null -eq $engine) { throw 'Offline Windows OCR unavailable' }
$results = @()
foreach ($entry in $manifest) {
  $parts = @()
  $errorCode = $null
  try {
    foreach ($part in $entry.parts) {
      $file = Wait-WinRt ([Windows.Storage.StorageFile]::GetFileFromPathAsync([IO.Path]::GetFullPath($part))) ([Windows.Storage.StorageFile])
      $stream = Wait-WinRt ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
      try {
        $decoder = Wait-WinRt ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
        $bitmap = Wait-WinRt ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
        try {
          $result = Wait-WinRt ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
          $parts += $result.Text
        } finally { $bitmap.Dispose() }
      } finally { $stream.Dispose() }
    }
  } catch { $errorCode = 'OCR_FAILED' }
  $results += [PSCustomObject]@{ blob=$entry.blob; files=$entry.files; text=($parts -join "`n"); error=$errorCode }
}
$json = ConvertTo-Json -InputObject @($results) -Depth 8
[IO.File]::WriteAllText((Join-Path $base 'ocr-private.json'), $json, [Text.UTF8Encoding]::new($false))
[PSCustomObject]@{ images=$results.Count; failed=@($results | Where-Object error).Count; textPrinted=$false; offline=$true } | ConvertTo-Json -Compress
