# Windows build prerequisites only. No runtime components or drivers are installed here.
# Runs in the calling user's context. Winget/MSI may request UAC independently.
param([switch]$Build)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$originalPath = $env:Path
$nodeDownload = 'https://nodejs.org/en/download'
$dotnetDownload = 'https://dotnet.microsoft.com/download/dotnet/8.0'
$pythonDownload = 'https://www.python.org/downloads/windows/'
$vsDownload = 'https://visualstudio.microsoft.com/downloads/#build-tools-for-visual-studio-2022'
function Refresh-Path {
    $machine = [Environment]::GetEnvironmentVariable('Path', 'Machine')
    $user = [Environment]::GetEnvironmentVariable('Path', 'User')
    $env:Path = (@($machine, $user, $originalPath) -join ';')
    $env:Path = [Environment]::ExpandEnvironmentVariables($env:Path)
}
function Prepend-Path([string]$directory) { $env:Path = "$directory;$env:Path" }
function Candidates([string]$name, [string[]]$known) {
    @($known; (Get-Command $name -CommandType Application -All -ErrorAction SilentlyContinue | ForEach-Object Source)) |
        Where-Object { $_ -and (Test-Path -LiteralPath $_ -PathType Leaf) } | Select-Object -Unique
}
function Find-Node {
    $ErrorActionPreference = 'Continue'
    foreach ($exe in (Candidates 'node.exe' @("$env:ProgramFiles\nodejs\node.exe"))) {
        $version = & $exe -p 'process.versions.node' 2>$null
        if ($LASTEXITCODE -eq 0 -and $version -match '^\d+\.\d+\.\d+$' -and [version]$version -ge [version]'22.12.0') {
            $arch = & $exe -p 'process.arch' 2>$null
            if ($arch -eq 'x64' -and (Test-Path -LiteralPath (Join-Path (Split-Path $exe) 'npm.cmd'))) { return $exe }
        }
    }
}
function Test-X64Executable([string]$file) {
    # PE machine type: 0x8664 is AMD64. Avoid selecting an x86 dotnet host.
    $reader = $null
    try {
        $reader = [IO.BinaryReader]::new([IO.File]::OpenRead($file))
        if ($reader.ReadUInt16() -ne 0x5a4d) { return $false }
        [void]$reader.BaseStream.Seek(60, [IO.SeekOrigin]::Begin)
        $header = $reader.ReadInt32()
        [void]$reader.BaseStream.Seek($header, [IO.SeekOrigin]::Begin)
        return ($reader.ReadUInt32() -eq 0x4550 -and $reader.ReadUInt16() -eq 0x8664)
    } catch { return $false } finally { if ($reader) { $reader.Dispose() } }
}
function Find-Dotnet {
    $ErrorActionPreference = 'Continue'
    foreach ($exe in (Candidates 'dotnet.exe' @("$env:ProgramFiles\dotnet\dotnet.exe"))) {
        if (!(Test-X64Executable $exe)) { continue }
        $sdks = & $exe --list-sdks 2>$null
        if ($LASTEXITCODE -eq 0 -and ($sdks -match '^8\.\d+\.\d+\s+\[')) { return $exe }
    }
}
function Find-Python {
    $ErrorActionPreference = 'Continue'
    $launchers = @(Get-Command py.exe -CommandType Application -All -ErrorAction SilentlyContinue | ForEach-Object Source)
    foreach ($launcher in $launchers) {
        if ($launcher -like '*\Microsoft\WindowsApps\*') { continue }
        $result = & $launcher -3 -c 'import sys; print(sys.executable) if sys.version_info >= (3, 10) and sys.version_info < (3, 14) else None' 2>$null
        if ($LASTEXITCODE -eq 0 -and $result -and (Test-Path -LiteralPath $result -PathType Leaf)) { return $result }
    }
    $known = @("$env:LOCALAPPDATA\Programs\Python\Python312\python.exe", "$env:ProgramFiles\Python312\python.exe")
    foreach ($exe in (Candidates 'python.exe' $known)) {
        if ($exe -like '*\Microsoft\WindowsApps\*') { continue } # Store placeholder, not an installed interpreter
        $result = & $exe -c 'import sys; print(sys.executable) if sys.version_info >= (3, 10) and sys.version_info < (3, 14) else None' 2>$null
        if ($LASTEXITCODE -eq 0 -and $result -and (Test-Path -LiteralPath $result -PathType Leaf)) { return $result }
    }
}
# Require the default v143 toolset and its matching Spectre libraries, not just any cl.exe.
$spectreId = 'Microsoft.VisualStudio.Component.VC.Runtimes.x86.x64.Spectre'
function Find-Vs2022([switch]$Cpp) {
    $vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
    if (!(Test-Path -LiteralPath $vswhere -PathType Leaf)) { return }
    $argsList = @('-products','*','-version','[17.0,18.0)')
    if ($Cpp) { $argsList += @('-requires','Microsoft.VisualStudio.Component.VC.Tools.x86.x64','Microsoft.Component.MSBuild') }
    & $vswhere @argsList -latest -property installationPath
}
function Find-CppTools {
    $vs = Find-Vs2022 -Cpp
    if (!$vs) { return }
    if (!(Test-Path -LiteralPath (Join-Path $vs 'MSBuild\Current\Bin\MSBuild.exe'))) { return }
    $versionFile = Join-Path $vs 'VC\Auxiliary\Build\Microsoft.VCToolsVersion.default.txt'
    if (!(Test-Path -LiteralPath $versionFile)) { return }
    $version = (Get-Content -LiteralPath $versionFile -Raw).Trim()
    if ($version -notmatch '^14\.\d+\.\d+$') { return }
    $toolset = Join-Path $vs "VC\Tools\MSVC\$version"
    foreach ($file in @('bin\Hostx64\x64\cl.exe','lib\x64\libcmt.lib','lib\spectre\x64\libcmt.lib','lib\spectre\x64\libcpmt.lib')) {
        if (!(Test-Path -LiteralPath (Join-Path $toolset $file) -PathType Leaf)) {
            Write-Host "[FEHLT] MSVC $version : $file" -ForegroundColor Yellow
            return
        }
    }
    $kits = Join-Path ${env:ProgramFiles(x86)} 'Windows Kits\10'
    $sdk = Get-ChildItem -LiteralPath (Join-Path $kits 'Include') -Directory -ErrorAction SilentlyContinue | Where-Object {
        (Test-Path -LiteralPath (Join-Path $_.FullName 'um\Windows.h')) -and
        (Test-Path -LiteralPath (Join-Path $_.FullName 'ucrt\stdio.h')) -and
        (Test-Path -LiteralPath (Join-Path $kits "Lib\$($_.Name)\um\x64\kernel32.lib")) -and
        (Test-Path -LiteralPath (Join-Path $kits "Lib\$($_.Name)\ucrt\x64\ucrt.lib"))
    } | Select-Object -First 1
    if ($sdk) { return $vs }
}
function Repair-CppTools([string]$vs) {
    $setup = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\setup.exe'
    if (!(Test-Path -LiteralPath $setup -PathType Leaf)) { throw 'Visual Studio Installer fehlt. Bitte manuell reparieren.' }
    Write-Host "[FEHLT] C++ / Windows SDK / Spectre-Bibliotheken in $vs"
    if ((Read-Host 'Vorhandenes Visual Studio 2022 um fehlende C++-Komponenten erweitern? (J/N)') -notmatch '^(j|ja|y|yes)$') { throw 'Installation abgelehnt.' }
    $arguments = 'modify --installPath "' + $vs + '" --add Microsoft.VisualStudio.Component.VC.Tools.x86.x64 --add Microsoft.Component.MSBuild --add Microsoft.VisualStudio.Component.Windows11SDK.26100 --add ' + $spectreId + ' --passive --norestart'
    $result = Start-Process -FilePath $setup -ArgumentList $arguments -Verb RunAs -Wait -PassThru
    if ($result.ExitCode -in @(1641,3010)) { throw 'Visual Studio benoetigt einen Neustart. Danach Build-BOCKIS.bat erneut starten.' }
    if ($result.ExitCode -ne 0) { throw "Visual Studio Installer Rueckgabecode: $($result.ExitCode). Bitte Komponenten im Visual Studio Installer pruefen." }
    Refresh-Path
}
function Install-WithConsent([string]$label, [string]$id, [string]$url, [string[]]$extra = @()) {
    Write-Host "[FEHLT] $label" -ForegroundColor Yellow
    Write-Host "Offizieller Download: $url"
    $winget = Get-Command winget.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if (!$winget) { throw 'WinGet (App-Installer) fehlt. Bitte die genannte Abhaengigkeit manuell installieren und Build erneut starten.' }
    if ((Read-Host "Jetzt $label ueber WinGet installieren? (J/N)") -notmatch '^(j|ja|y|yes)$') { throw 'Installation abgelehnt. Build wurde nicht gestartet.' }
    & $winget.Source install --id $id --exact --source winget --accept-source-agreements --accept-package-agreements --disable-interactivity @extra
    $code = $LASTEXITCODE
    if ($code -in @(1641,3010)) { throw 'Ein Neustart ist erforderlich. Danach Build-BOCKIS.bat erneut starten.' }
    if ($code -ne 0) { Write-Host "[HINWEIS] WinGet Rueckgabecode: $code. Installation wird erneut geprueft." -ForegroundColor Yellow }
    Refresh-Path
}
try {
    Set-Location -LiteralPath $root
    if (!(Test-Path -LiteralPath 'package.json') -or !(Test-Path -LiteralPath 'package-lock.json')) { throw 'Vollstaendiges Quellprojekt fehlt.' }
    if (![Environment]::Is64BitOperatingSystem -or $env:PROCESSOR_ARCHITECTURE -ne 'AMD64') { throw 'Der lokale Build benoetigt Windows x64 und 64-Bit PowerShell.' }
    Refresh-Path
    Write-Host '[SCAN] Build-Abhaengigkeiten (nicht Endanwender-Runtimes)' -ForegroundColor Cyan
    $node = Find-Node
    if (!$node) { Install-WithConsent 'Node.js LTS (x64, mindestens 22.12)' 'OpenJS.NodeJS.LTS' $nodeDownload @('--architecture','x64'); $node = Find-Node }
    if (!$node) { throw "Node.js/npm noch nicht gefunden: $nodeDownload" }
    $sdk = Find-Dotnet
    if (!$sdk) { Install-WithConsent '.NET 8 SDK (x64)' 'Microsoft.DotNet.SDK.8' $dotnetDownload @('--architecture','x64'); $sdk = Find-Dotnet }
    if (!$sdk) { throw ".NET 8 SDK noch nicht gefunden (Runtime allein reicht nicht): $dotnetDownload" }
    $python = Find-Python
    if (!$python) { Install-WithConsent 'Python 3.12 (node-gyp)' 'Python.Python.3.12' $pythonDownload @('--architecture','x64'); $python = Find-Python }
    if (!$python) { throw "Python noch nicht gefunden: $pythonDownload" }
    $vs = Find-CppTools
    if (!$vs) {
        Write-Host 'C++ Build Tools benoetigen mehrere GB. Vorhandene Visual-Studio-Installationen koennen im Visual Studio Installer um Desktopentwicklung mit C++ und Windows SDK ergaenzt werden.'
        $existing = Find-Vs2022
        if ($existing) { Repair-CppTools $existing }
        else { Install-WithConsent 'Visual Studio 2022 Build Tools + C++ / Windows SDK / Spectre' 'Microsoft.VisualStudio.2022.BuildTools' $vsDownload @('--override',"--wait --passive --norestart --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended --add $spectreId") }
        $vs = Find-CppTools
    }
    if (!$vs) { throw "C++-Workload, passendes Windows SDK oder Spectre-Bibliotheken fehlen weiterhin. Bitte im Visual Studio Installer ergaenzen; ggf. Windows neu starten. $vsDownload" }
    $csc = Join-Path $env:SystemRoot 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
    if (!(Test-Path -LiteralPath $csc)) { $csc = Join-Path $env:SystemRoot 'Microsoft.NET\Framework\v4.0.30319\csc.exe' }
    if (!(Test-Path -LiteralPath $csc)) { throw '.NET Framework 4.x C#-Compiler fehlt. Windows-Komponenten reparieren (DISM/SFC oder Windows Update); nicht das .NET 8 SDK ersetzen.' }
    # Installers change registry PATH, not the current cmd.exe environment.
    # Keep the selected versions first, even if an old tool precedes them in PATH.
    Prepend-Path (Split-Path $node)
    Prepend-Path (Split-Path $sdk)
    $env:PYTHON = $python
    $env:NODE_GYP_FORCE_PYTHON = $python
    $env:GYP_MSVS_VERSION = '2022'
    $env:npm_config_msvs_version = '2022'
    $env:BOCKIS_VS2022_PATH = $vs
    Write-Host "[OK] Node: $node | SDK: $sdk | Python: $python | C++: $vs" -ForegroundColor Green
    if ($Build) {
        & $env:ComSpec /d /c 'Build-BOCKIS.bat --prepared'
        exit $LASTEXITCODE
    }
    exit 0
} catch {
    Write-Host "[FEHLER] $($_.Exception.Message)" -ForegroundColor Red
    if ($Build) { [void](Read-Host 'Enter zum Schliessen') }
    exit 1
}
