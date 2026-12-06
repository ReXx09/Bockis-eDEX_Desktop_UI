# Read-only diagnostic. Run from the repository root; no driver installation or security changes.
$ErrorActionPreference = 'Stop'
$helper = Join-Path $PSScriptRoot 'build\hardware-monitor\BockisHardwareMonitor.exe'
$isElevated = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
$mode = if ($isElevated) { 'Admin' } else { 'Normal' }
$report = Join-Path $PSScriptRoot "Hardware-Diagnose-$mode.txt"
& {
  'BOCKIS hardware diagnostic'
  'Administrator: ' + ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
  'PawnIO service:'
  Get-Service -Name PawnIO -ErrorAction SilentlyContinue | Select-Object Name,Status,StartType | Format-List | Out-String
  'Helper present: ' + (Test-Path -LiteralPath $helper -PathType Leaf)
  if (!(Test-Path -LiteralPath $helper -PathType Leaf)) { 'Build helper first: npm run build-hardware-monitor'; return }
  $p = New-Object System.Diagnostics.Process
  $p.StartInfo.FileName = $helper
  $p.StartInfo.UseShellExecute = $false
  $p.StartInfo.RedirectStandardInput = $true
  $p.StartInfo.RedirectStandardOutput = $true
  $p.StartInfo.RedirectStandardError = $true
  $p.StartInfo.CreateNoWindow = $true
  try {
    [void]$p.Start()
    $stderr = $p.StandardError.ReadToEndAsync()
    $p.StandardInput.WriteLine('{"id":"diagnose","type":"scan"}')
    $p.StandardInput.Flush()
    $line = $p.StandardOutput.ReadLineAsync()
    if (!$line.Wait(45000)) { 'Helper scan timed out'; return }
    if (!$line.Result) { 'Helper returned no JSON'; return }
    $data = $line.Result | ConvertFrom-Json
    $data | Select-Object state,pawnIoInstalled,pawnIoVersion,pawnIoService,elevated,error,sampleAt | Format-List | Out-String
    if ($data.hwinfo) { "HWiNFO Gadget:"; $data.hwinfo | ConvertTo-Json -Depth 6 }
    $data.sensors | Where-Object { $_.sensorType -eq 'Temperature' -or ($_.rootHardwareType -eq 'Cpu' -and $_.sensorType -eq 'Clock') } | Select-Object rootHardwareType,rootHardwareName,sensorName,id,value,unit | Format-Table -AutoSize | Out-String -Width 240
  } catch { 'Error: ' + $_.Exception.Message }
  finally {
    try { if (!$p.HasExited) { $p.StandardInput.WriteLine('{"type":"stop"}'); $p.StandardInput.Close(); if (!$p.WaitForExit(3000)) { $p.Kill(); $p.WaitForExit() } }; if ($stderr -and $stderr.Wait(1000)) { 'Helper stderr: ' + $stderr.Result } } catch { 'Cleanup: ' + $_.Exception.Message }
    $p.Dispose()
  }
} | Out-File -LiteralPath $report -Encoding utf8 -Width 240
Write-Host "Report: $report"
