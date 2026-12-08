export * as CatHorizonStudioMedia from "./cathorizon-studio-media.js"

import { execFile, spawn } from "node:child_process"
import fs from "node:fs"
import path from "node:path"

export type MediaSource = "auto" | "spotify" | "soundcloud"
export type MediaAction = "toggle" | "play" | "pause" | "next" | "prev" | "seek" | "launch"

export type MediaState = {
  ok: boolean
  available: boolean
  playing: boolean
  source: "spotify" | "soundcloud"
  spicetify: boolean
  appId: string
  title: string
  artist: string
  album: string
  cover: string
  position: number
  duration: number
  canSeek: boolean
  canNext: boolean
  canPrevious: boolean
  canToggle: boolean
  error?: string
}

const CACHE_TTL_MS = 2000
const PS_TIMEOUT_MS = 4500

const cache = new Map<MediaSource, { at: number; state: MediaState }>()

function cleanSource(raw: unknown): MediaSource {
  const s = typeof raw === "string" ? raw.trim().toLowerCase() : "auto"
  return s === "spotify" || s === "soundcloud" ? s : "auto"
}

function hasSpicetify(): boolean {
  if (process.platform !== "win32") return false
  const appdata = process.env.APPDATA || ""
  const local = process.env.LOCALAPPDATA || ""
  try {
    if (appdata && fs.existsSync(path.join(appdata, "spicetify", "config-xpui.ini"))) return true
    if (local && fs.existsSync(path.join(local, "spicetify", "spicetify.exe"))) return true
  } catch {
    /* ignore */
  }
  return false
}

function fallbackState(source: MediaSource, error?: string): MediaState {
  const resolved: "spotify" | "soundcloud" = source === "soundcloud" ? "soundcloud" : "spotify"
  return {
    ok: true,
    available: false,
    playing: false,
    source: resolved,
    spicetify: resolved === "spotify" && hasSpicetify(),
    appId: "",
    title: resolved === "soundcloud" ? "Abra o SoundCloud" : "Abra o Spotify ou SoundCloud",
    artist:
      resolved === "soundcloud"
        ? "Inicie uma faixa no SoundCloud (app ou navegador)."
        : "Inicie uma música no Spotify, Spicetify ou SoundCloud.",
    album: "",
    cover: "",
    position: 0,
    duration: 0,
    canSeek: false,
    canNext: false,
    canPrevious: false,
    canToggle: false,
    ...(error ? { error } : {}),
  }
}

const GSMTC_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $managerType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType=WindowsRuntime]
  $propertiesType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType=WindowsRuntime]
  $asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.IsGenericMethodDefinition -and $_.GetParameters().Count -eq 1 -and
    $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation` + "`1" + `'
  } | Select-Object -First 1
  function Await-Media($operation, [Type]$resultType) {
    $task = $asTask.MakeGenericMethod($resultType).Invoke($null, @($operation))
    if (-not $task.Wait(3500)) { throw 'Timeout aguardando sessão de mídia.' }
    return $task.Result
  }
  function Close-MediaObject($value) {
    if ($null -eq $value) { return }
    try {
      if ($value -is [System.IDisposable]) { ([System.IDisposable]$value).Dispose() }
      elseif ([System.Runtime.InteropServices.Marshal]::IsComObject($value)) {
        [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($value)
      }
    } catch {}
  }
  $manager = Await-Media ($managerType::RequestAsync()) $managerType
  $wantedSource = '__SOURCE__'
  $scWindow = $false
  try {
    $scWindow = [bool](Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -match '(?i)soundcloud' } | Select-Object -First 1)
  } catch {}
  $allSessions = @($manager.GetSessions())
  $candidates = @()
  foreach ($s in $allSessions) {
    $aumid = [string]$s.SourceAppUserModelId
    $kind = ''
    $priority = 99
    if ($aumid -match '(?i)(spotify|spicetify)') {
      $kind = 'spotify'
      $priority = 1
    } elseif ($aumid -match '(?i)(soundcloud|auryo|soundnode)') {
      $kind = 'soundcloud'
      $priority = 1
    } elseif ($aumid -match '(?i)(chrome|msedge|brave|firefox|opera|vivaldi|arc|zen|chromium)') {
      if ($wantedSource -eq 'soundcloud' -or $scWindow) {
        $kind = 'soundcloud'
        $priority = 2
      }
    }
    if (-not $kind) { continue }
    if ($wantedSource -ne 'auto' -and $kind -ne $wantedSource) { continue }
    $isPlaying = ($s.GetPlaybackInfo().PlaybackStatus.ToString() -eq 'Playing')
    $candidates += [pscustomobject]@{
      Session = $s
      Kind = $kind
      AppId = $aumid
      PlayingRank = $(if ($isPlaying) { 0 } else { 1 })
      Priority = $priority
    }
  }
  $picked = $candidates | Sort-Object PlayingRank, Priority | Select-Object -First 1
  if (-not $picked) {
    @{ ok=$true; available=$false; playing=$false; source=$(if($wantedSource -eq 'soundcloud'){'soundcloud'}else{'spotify'}); appId=''; title=''; artist=''; album=''; cover=''; position=0; duration=0; canSeek=$false; canNext=$false; canPrevious=$false; canToggle=$false } | ConvertTo-Json -Compress
    exit 0
  }
  $session = $picked.Session
  $action = '__ACTION__'
  if ($action -ne 'status') {
    $operation = switch ($action) {
      'toggle' { $session.TryTogglePlayPauseAsync() }
      'play' { $session.TryPlayAsync() }
      'pause' { $session.TryPauseAsync() }
      'next' { $session.TrySkipNextAsync() }
      'prev' { $session.TrySkipPreviousAsync() }
      'seek' {
        $timeline = $session.GetTimelineProperties()
        if (-not $session.GetPlaybackInfo().Controls.IsPlaybackPositionEnabled -or $timeline.EndTime.Ticks -le 0) {
          throw 'Seek indisponível nesta faixa.'
        }
        $first = [Math]::Max($timeline.StartTime.Ticks, $timeline.MinSeekTime.Ticks)
        $last = $timeline.EndTime.Ticks
        if ($timeline.MaxSeekTime.Ticks -gt $first) { $last = [Math]::Min($last, $timeline.MaxSeekTime.Ticks) }
        $target = [long][Math]::Max($first, [Math]::Min($last, [long]__POSITION_TICKS__))
        $session.TryChangePlaybackPositionAsync($target)
      }
    }
    if ($null -ne $operation) { [void](Await-Media $operation ([bool])) }
  }
  $properties = Await-Media ($session.TryGetMediaPropertiesAsync()) $propertiesType
  $playback = $session.GetPlaybackInfo()
  $timeline = $session.GetTimelineProperties()
  $position = [Math]::Max(0, $timeline.Position.TotalSeconds)
  if ($playback.PlaybackStatus.ToString() -eq 'Playing') {
    $position += [Math]::Max(0, ([DateTimeOffset]::Now - $timeline.LastUpdatedTime).TotalSeconds)
  }
  if ($timeline.EndTime.TotalSeconds -gt 0) { $position = [Math]::Min($position, $timeline.EndTime.TotalSeconds) }
  $cover = ''
  if ($properties.Thumbnail) {
    $stream = $null; $reader = $null
    try {
      $streamType = [Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType=WindowsRuntime]
      $stream = Await-Media ($properties.Thumbnail.OpenReadAsync()) $streamType
      $adapter = [System.IO.WindowsRuntimeStreamExtensions].GetMethods() | Where-Object {
        $_.Name -eq 'AsStream' -and $_.GetParameters().Count -eq 1 -and
        $_.GetParameters()[0].ParameterType.FullName -eq 'Windows.Storage.Streams.IRandomAccessStream'
      } | Select-Object -First 1
      $reader = $adapter.Invoke($null, @($stream))
      if ($reader.Length -gt 0 -and $reader.Length -le 262144) {
        $bytes = New-Object byte[] ([int]$reader.Length)
        $offset = 0
        while ($offset -lt $bytes.Length) {
          $read = $reader.Read($bytes, $offset, $bytes.Length - $offset)
          if ($read -le 0) { break }
          $offset += $read
        }
        $mime = ''
        if ($bytes.Length -ge 3 -and $bytes[0] -eq 255 -and $bytes[1] -eq 216 -and $bytes[2] -eq 255) { $mime = 'image/jpeg' }
        elseif ($bytes.Length -ge 8 -and [BitConverter]::ToString($bytes,0,8) -eq '89-50-4E-47-0D-0A-1A-0A') { $mime = 'image/png' }
        elseif ($bytes.Length -ge 12 -and [Text.Encoding]::ASCII.GetString($bytes,0,4) -eq 'RIFF' -and [Text.Encoding]::ASCII.GetString($bytes,8,4) -eq 'WEBP') { $mime = 'image/webp' }
        if ($mime -and $offset -eq $bytes.Length) { $cover = 'data:' + $mime + ';base64,' + [Convert]::ToBase64String($bytes) }
      }
    } catch {} finally { Close-MediaObject $reader; Close-MediaObject $stream }
  }
  $controls = $playback.Controls
  @{
    ok = $true
    available = $true
    playing = ($playback.PlaybackStatus.ToString() -eq 'Playing')
    source = $picked.Kind
    appId = $picked.AppId
    title = [string]$properties.Title
    artist = [string]$properties.Artist
    album = [string]$properties.AlbumTitle
    cover = $cover
    position = [Math]::Round($position, 2)
    duration = [Math]::Round([Math]::Max(0, $timeline.EndTime.TotalSeconds), 2)
    canSeek = ([bool]$controls.IsPlaybackPositionEnabled -and $timeline.EndTime.Ticks -gt 0)
    canNext = [bool]$controls.IsNextEnabled
    canPrevious = [bool]$controls.IsPreviousEnabled
    canToggle = ([bool]$controls.IsPlayPauseToggleEnabled -or [bool]$controls.IsPlayEnabled -or [bool]$controls.IsPauseEnabled)
  } | ConvertTo-Json -Compress
} catch {
  @{ ok=$true; available=$false; playing=$false; error='Sessão de mídia indisponível.' } | ConvertTo-Json -Compress
}
`

function runGsmtc(action: string, source: MediaSource, positionSec?: number): Promise<MediaState> {
  if (process.platform !== "win32") {
    return Promise.resolve(fallbackState(source))
  }
  const systemRoot = process.env.SystemRoot || "C:\\Windows"
  const psExe = path.join(systemRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe")
  const ticks = typeof positionSec === "number" && Number.isFinite(positionSec) && positionSec >= 0
    ? Math.round(Math.min(positionSec, 604_800) * 10_000_000)
    : 0
  const script = GSMTC_SCRIPT
    .replace("__ACTION__", action)
    .replace("__SOURCE__", source)
    .replace("__POSITION_TICKS__", String(ticks))

  return new Promise<MediaState>((resolve) => {
    execFile(
      psExe,
      ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command", script],
      {
        timeout: PS_TIMEOUT_MS,
        maxBuffer: 1024 * 1024,
        windowsHide: true,
        encoding: "utf8",
      },
      (err, stdout) => {
        if (err || !stdout) {
          resolve(fallbackState(source))
          return
        }
        try {
          const clean = stdout.replace(/^\uFEFF/, "").trim()
          const raw = JSON.parse(clean) as Record<string, unknown>
          if (!raw || typeof raw !== "object" || raw.available !== true) {
            resolve(fallbackState(source, typeof raw?.error === "string" ? raw.error : undefined))
            return
          }
          const src: "spotify" | "soundcloud" = raw.source === "soundcloud" ? "soundcloud" : "spotify"
          const cover =
            typeof raw.cover === "string" &&
            /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(raw.cover)
              ? raw.cover
              : ""
          resolve({
            ok: true,
            available: true,
            playing: Boolean(raw.playing),
            source: src,
            spicetify: src === "spotify" && hasSpicetify(),
            appId: typeof raw.appId === "string" ? raw.appId : "",
            title: typeof raw.title === "string" ? raw.title : "",
            artist: typeof raw.artist === "string" ? raw.artist : "",
            album: typeof raw.album === "string" ? raw.album : "",
            cover,
            position: typeof raw.position === "number" && Number.isFinite(raw.position) ? raw.position : 0,
            duration: typeof raw.duration === "number" && Number.isFinite(raw.duration) ? raw.duration : 0,
            canSeek: Boolean(raw.canSeek),
            canNext: Boolean(raw.canNext),
            canPrevious: Boolean(raw.canPrevious),
            canToggle: Boolean(raw.canToggle),
          })
        } catch {
          resolve(fallbackState(source))
        }
      },
    )
  })
}

function launchPlayer(source: "spotify" | "soundcloud"): void {
  if (process.platform !== "win32") return
  const explorer = path.join(process.env.SystemRoot || "C:\\Windows", "explorer.exe")
  if (source === "soundcloud") {
    const local = process.env.LOCALAPPDATA || ""
    const candidates = [
      path.join(local, "Programs", "soundcloud", "SoundCloud.exe"),
      path.join(local, "Programs", "SoundCloud", "SoundCloud.exe"),
      path.join(local, "SoundCloud", "SoundCloud.exe"),
    ]
    for (const candidate of candidates) {
      try {
        if (local && fs.existsSync(candidate) && !fs.lstatSync(candidate).isSymbolicLink()) {
          const child = spawn(candidate, [], { detached: true, stdio: "ignore", windowsHide: true })
          child.unref()
          return
        }
      } catch {
        /* ignore */
      }
    }
    const child = spawn(explorer, ["https://soundcloud.com"], { detached: true, stdio: "ignore", windowsHide: true })
    child.unref()
    return
  }
  const child = spawn(explorer, ["spotify:"], { detached: true, stdio: "ignore", windowsHide: true })
  child.unref()
}

export async function getMediaState(opts?: { source?: unknown; refresh?: boolean }): Promise<MediaState> {
  const source = cleanSource(opts?.source)
  const hit = cache.get(source)
  if (!opts?.refresh && hit && Date.now() - hit.at < CACHE_TTL_MS) {
    return hit.state
  }
  const state = await runGsmtc("status", source)
  cache.set(source, { at: Date.now(), state })
  return state
}

export async function controlMedia(input: {
  action?: unknown
  source?: unknown
  position?: unknown
}): Promise<MediaState> {
  const source = cleanSource(input.source)
  const rawAction = typeof input.action === "string" ? input.action.trim().toLowerCase() : ""
  const actionMap: Record<string, MediaAction> = {
    toggle: "toggle",
    play_pause: "toggle",
    play: "play",
    pause: "pause",
    next: "next",
    prev: "prev",
    previous: "prev",
    seek: "seek",
    launch: "launch",
    open: "launch",
  }
  const action = actionMap[rawAction]
  if (!action) {
    return { ...fallbackState(source), ok: false, error: "Ação de mídia inválida." }
  }
  if (action === "launch") {
    const prev = cache.get(source)?.state
    const target: "spotify" | "soundcloud" =
      source === "soundcloud" || (source === "auto" && prev?.source === "soundcloud") ? "soundcloud" : "spotify"
    launchPlayer(target)
    const state = await runGsmtc("status", source)
    cache.set(source, { at: Date.now(), state })
    return state
  }
  let pos: number | undefined
  if (action === "seek") {
    const n = typeof input.position === "number" ? input.position : Number(input.position)
    if (!Number.isFinite(n) || n < 0 || n > 604_800) {
      return { ...fallbackState(source), ok: false, error: "Posição de seek inválida." }
    }
    pos = n
  }
  const state = await runGsmtc(action, source, pos)
  cache.set(source, { at: Date.now(), state })
  return state
}
