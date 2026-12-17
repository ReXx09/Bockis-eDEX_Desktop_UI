"use strict";

const { spawn } = require("node:child_process");

const POWERSHELL_SCRIPT = `
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
[Console]::InputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -like 'IAsyncOperation*'
} | Select-Object -First 1
function Await($operation, [Type]$type) {
  $task = $asTask.MakeGenericMethod($type).Invoke($null, @($operation))
  if (-not $task.Wait(3000)) { throw 'Die Medien-App hat nicht rechtzeitig geantwortet.' }
  $task.Result
}
$managerType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]
$propertiesType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties]
$manager = Await ($managerType::RequestAsync()) $managerType
function Get-Session {
  $sessions = @($manager.GetSessions())
  $current = $manager.GetCurrentSession()
  if ($null -eq $current) {
    $current = $sessions | Where-Object { $_.GetPlaybackInfo().PlaybackStatus.ToString() -eq 'Playing' } | Select-Object -First 1
  }
  if ($null -eq $current) { $current = $sessions | Select-Object -First 1 }
  return @{ session = $current; count = $sessions.Count }
}
function Read-Thumbnail($reference) {
  if ($null -eq $reference) { return @{ mime = ''; data = '' } }
  $stream = $null
  $reader = $null
  try {
    $streamType = [Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType = WindowsRuntime]
    $stream = Await ($reference.OpenReadAsync()) $streamType
    if ($stream.Size -le 0 -or $stream.Size -gt 1048576) { return @{ mime = ''; data = '' } }
    $reader = [Windows.Storage.Streams.DataReader]::new($stream.GetInputStreamAt(0))
    $loaded = Await ($reader.LoadAsync([UInt32]$stream.Size)) ([UInt32])
    $bytes = [byte[]]::new([int]$loaded)
    $reader.ReadBytes($bytes)
    return @{ mime = [string]$stream.ContentType; data = [Convert]::ToBase64String($bytes) }
  } catch {
    return @{ mime = ''; data = '' }
  } finally {
    if ($reader) { $reader.Dispose() }
    if ($stream) { $stream.Dispose() }
  }
}
$script:thumbnailKey = ''
$script:thumbnailMime = ''
$script:thumbnailData = ''
$script:thumbnailAttemptAt = 0
function Read-Media {
  $found = Get-Session
  $session = $found.session
  if ($null -eq $session) {
    $script:thumbnailKey = ''
    $script:thumbnailMime = ''
    $script:thumbnailData = ''
    $script:thumbnailAttemptAt = 0
    return @{ session = $null }
  }
  $properties = Await ($session.TryGetMediaPropertiesAsync()) $propertiesType
  $thumbnailKey = [String]::Join([char]0, [string[]]@([string]$session.SourceAppUserModelId,
    [string]$properties.Title, [string]$properties.Artist, [string]$properties.AlbumTitle))
  $thumbnailChanged = $thumbnailKey -ne $script:thumbnailKey -or
    (-not $script:thumbnailData -and [Environment]::TickCount64 - $script:thumbnailAttemptAt -gt 5000)
  if ($thumbnailChanged) {
    $script:thumbnailKey = $thumbnailKey
    $script:thumbnailAttemptAt = [Environment]::TickCount64
    $thumbnail = Read-Thumbnail $properties.Thumbnail
    $script:thumbnailMime = $thumbnail.mime
    $script:thumbnailData = $thumbnail.data
  }
  $playback = $session.GetPlaybackInfo()
  $timeline = $session.GetTimelineProperties()
  $controls = $playback.Controls
  $coverMime = ''
  $coverData = ''
  if ($thumbnailChanged) {
    $coverMime = $script:thumbnailMime
    $coverData = $script:thumbnailData
  }
  return @{
    session = @{
      app = [string]$session.SourceAppUserModelId
      title = [string]$properties.Title
      artist = [string]$properties.Artist
      album = [string]$properties.AlbumTitle
      coverChanged = $thumbnailChanged
      coverMime = $coverMime
      coverData = $coverData
      status = $playback.PlaybackStatus.ToString()
      position = $timeline.Position.TotalSeconds
      start = $timeline.StartTime.TotalSeconds
      end = $timeline.EndTime.TotalSeconds
      playPause = [bool]$controls.IsPlayPauseToggleEnabled
      next = [bool]$controls.IsNextEnabled
      previous = [bool]$controls.IsPreviousEnabled
      seek = [bool]$controls.IsPlaybackPositionEnabled
      others = [Math]::Max(0, $found.count - 1)
    }
  }
}
function Invoke-Action($action) {
  $session = (Get-Session).session
  if ($null -eq $session) { return $false }
  if ($action.StartsWith('seek:')) {
    $seconds = 0.0
    if (-not [double]::TryParse($action.Substring(5), [Globalization.NumberStyles]::Float, [Globalization.CultureInfo]::InvariantCulture, [ref]$seconds)) {
      return $false
    }
    $operation = $session.TryChangePlaybackPositionAsync([Int64]([TimeSpan]::FromSeconds($seconds).Ticks))
  } else {
    $operation = switch ($action) {
      'playPause' { $session.TryTogglePlayPauseAsync() }
      'next' { $session.TrySkipNextAsync() }
      'previous' { $session.TrySkipPreviousAsync() }
    }
  }
  if ($null -eq $operation) { return $false }
  return [bool](Await $operation ([bool]))
}
while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  try {
    $action = $line.Trim()
    $done = if ($action -eq 'read') { $null } else { Invoke-Action $action }
    $result = Read-Media
    if ($null -ne $done) { $result.done = $done }
  } catch {
    $result = @{ error = $_.Exception.Message }
  }
  [Console]::Out.WriteLine(($result | ConvertTo-Json -Compress -Depth 5))
  [Console]::Out.Flush()
}
`;

function powershellArgs(script) {
  return [
    "-NoLogo", "-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden",
    "-EncodedCommand", Buffer.from(script, "utf16le").toString("base64")
  ];
}

function normalizeReading(value) {
  if (!value || typeof value !== "object") throw new Error("Ungültige Now-Playing-Daten");
  if (value.error) throw new Error(String(value.error).slice(0, 240));
  if (value.session == null) return { session: null };
  const session = value.session;
  const coverMime = ["image/jpeg", "image/png", "image/webp"].includes(String(session.coverMime || "").toLowerCase())
    ? String(session.coverMime).toLowerCase() : "";
  const rawCover = typeof session.coverData === "string" && session.coverData.length <= 1_400_000
    && /^[A-Za-z0-9+/]*={0,2}$/.test(session.coverData) ? session.coverData : "";
  return {
    session: {
      app: String(session.app || ""),
      title: String(session.title || ""),
      artist: String(session.artist || ""),
      album: String(session.album || ""),
      coverChanged: session.coverChanged === true,
      coverMime: coverMime && rawCover ? coverMime : "",
      coverData: coverMime && rawCover ? rawCover : "",
      status: String(session.status || "Unknown"),
      position: Number.isFinite(Number(session.position)) ? Number(session.position) : 0,
      start: Number.isFinite(Number(session.start)) ? Number(session.start) : 0,
      end: Number.isFinite(Number(session.end)) ? Number(session.end) : 0,
      playPause: session.playPause === true,
      next: session.next === true,
      previous: session.previous === true,
      seek: session.seek === true,
      others: Number.isInteger(session.others) ? Math.max(0, session.others) : 0
    }
  };
}

function createNowPlaying() {
  let child = null;
  let buffer = "";
  let pending = [];
  let restartAt = 0;

  const close = () => {
    const process = child;
    child = null;
    buffer = "";
    for (const request of pending.splice(0)) {
      clearTimeout(request.timer);
      request.reject(new Error("Now-Playing-Leser wurde beendet"));
    }
    if (process) {
      process.stdin?.end();
      process.kill();
    }
  };

  const start = () => {
    if (child) return child;
    if (Date.now() < restartAt) throw new Error("Now-Playing-Leser wird neu gestartet");
    const process = spawn("powershell.exe", powershellArgs(POWERSHELL_SCRIPT), {
      windowsHide: true,
      stdio: ["pipe", "pipe", "pipe"]
    });
    child = process;
    process.stdout.setEncoding("utf8");
    process.stdout.on("data", chunk => {
      buffer += chunk;
      let end;
      while ((end = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, end).trim();
        buffer = buffer.slice(end + 1);
        const request = pending.shift();
        if (!request || !line) continue;
        clearTimeout(request.timer);
        try { request.resolve(normalizeReading(JSON.parse(line))); }
        catch (error) { request.reject(error); }
      }
    });
    process.on("error", () => {});
    process.on("close", () => {
      if (child !== process) return;
      child = null;
      restartAt = Date.now() + 5000;
      for (const request of pending.splice(0)) {
        clearTimeout(request.timer);
        request.reject(new Error("Now-Playing-Leser wurde beendet"));
      }
    });
    return process;
  };

  const request = command => new Promise((resolve, reject) => {
    let process;
    try { process = start(); }
    catch (error) { reject(error); return; }
    const timer = setTimeout(() => {
      if (child === process) close();
      reject(new Error("Now-Playing-Leser antwortet nicht"));
    }, 8000);
    pending.push({ resolve, reject, timer });
    process.stdin.write(`${command}\n`);
  });

  return {
    read: () => request("read"),
    control: action => request(action),
    close
  };
}

function registerNowPlaying({ ipcMain, requireTrustedWindow }) {
  const reader = createNowPlaying();
  ipcMain.handle("media-now-playing", event => {
    requireTrustedWindow(event);
    return reader.read();
  });
  ipcMain.handle("media-now-playing-control", (event, action) => {
    requireTrustedWindow(event);
    const seek = typeof action === "string" && /^seek:(?:\d+(?:\.\d+)?)$/.exec(action);
    if (!["playPause", "next", "previous"].includes(action) && !seek) {
      throw new Error("Unbekannte Medienaktion");
    }
    if (seek && Number(action.slice(5)) > 86400) throw new Error("Ungültige Medienposition");
    return reader.control(action);
  });
  return { close: reader.close };
}

module.exports = { createNowPlaying, normalizeReading, powershellArgs, registerNowPlaying };
