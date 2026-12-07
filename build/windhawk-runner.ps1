param(
  [Parameter(Mandatory = $true)]
  [string]$Installer,
  [switch]$Silent
)

$ErrorActionPreference = "Stop"
$arguments = if ($Silent) { "/S /STANDARD" } else { "" }

try {
  $process = Start-Process -FilePath $Installer -ArgumentList $arguments -PassThru
  if (-not $process.WaitForExit(120000)) {
    try { $process.Kill() } catch {}
    [Console]::Error.WriteLine("Windhawk setup timed out after 120 seconds.")
    exit 1460
  }
  exit $process.ExitCode
} catch {
  [Console]::Error.WriteLine($_.Exception.Message)
  exit 1
}
