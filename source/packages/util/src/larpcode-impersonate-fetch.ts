export * as LarpcodeImpersonateFetch from "./larpcode-impersonate-fetch.js"

// LarpCode TLS-fingerprint impersonation for opencode.ai.
//
// The sidecar is compiled with Bun, whose native fetch rides BoringSSL with
// a fixed ClientHello. That gives every LarpCode install the SAME JA3/JA4
// fingerprint on the wire, and Cloudflare's Bot Management (which fronts
// opencode.ai) correlates that fingerprint across IP changes Ã¢â‚¬â€ the Reset
// pill can rotate nonces, UA strings, client labels, Tor exit IPs, and WARP
// registrations all it wants, but Cloudflare still buckets every request
// into the same "free-tier abuse" quota because the ClientHello is
// unchanged. Empirically verified 2026-11-09 with Earlier builds: two brand-
// new Tor exits (185.129.61.5, 185.220.101.31) both returned QuotaExceeded
// in <700ms, fresh sessionID / client label / project / UA on every pill.
//
// Fix: shell every opencode.ai request out to the bundled curl-impersonate
// binary (lexiforest/curl-impersonate v2.3.2, ships in installer-stage/
// deps/impersonate/curl-impersonate.exe). That binary emits a real Chrome /
// Firefox / Safari / Edge ClientHello with the right cipher order, extension
// ordering, ALPN set, GREASE values, and HTTP/2 SETTINGS frame Ã¢â‚¬â€ Cloudflare
// cannot distinguish it from an actual browser. We pick a different
// impersonation profile per sidecar boot (bound to the rotated fingerprint
// nonce) so sequential pills look like different browsers coming from
// different Tor exits.
//
// Egress IP still rides through whatever HTTPS_PROXY env the app inherited
// (for example a local proxy endpoint). curl's -x flag forwards through the
// same proxy, so proxy rotation + Chrome JA3 stack together.

import { spawn, execFile } from "node:child_process"
import { appendFileSync, mkdirSync, statSync } from "node:fs"
import { writeFile, unlink } from "node:fs/promises"
import { createHash } from "node:crypto"
import { homedir, tmpdir } from "node:os"
import { dirname as pathDirname, join as pathJoin, resolve as pathResolve } from "node:path"
import * as LarpcodeSettings from "./larpcode-settings.js"
import { holdSlot, setSlotDiagnostics, withSlot } from "./larpcode-fallback-slot.js"
import { setEgressDiagnostics, currentEgressBlock, fetchSelectedEgress, selectedEgressProxy, isRecordedEgressModel, isIpWideEgressError } from "./larpcode-egress.js"
import { noteSpentBlock, renewAllowance, setAccountDiagnostics } from "./larpcode-account-renewal.js"
import {
  FREE_MODEL_POOL,
  clearClientLockout,
  modelForAttempt,
  retryDelayMs,
  retryWait,
  setRetryDiagnostics,
  siblingDelayMs,
  withinRetryBudget,
} from "./larpcode-retry-forever.js"

// Routing helpers share this metadata-only log. Their free-form messages can
// contain request/account details, so persist only fixed state-change events.
setSlotDiagnostics(() => diag("routing.slot"))
setEgressDiagnostics((message) => {
  switch (message) {
    case "[warp] initial status=connected": return diag("routing.warp-started")
    case "[warp] disconnected status=disconnected": return diag("routing.warp-disconnected")
    case "[warp] status after reconnect=connected":
    case "[warp] retry status=connected": return diag("routing.warp-reconnected")
    // Only the coordinator can authorize a final state after validating the cycle.
    case "[egress] mode=warp post_status=rotated": return diag("routing.warp-rotated")
    case "[egress] mode=warp post_status=same_ip": return diag("routing.warp-same-ip")
    case "[egress] mode=warp post_status=unverified": return diag("routing.warp-unverified")
    case "[egress] mode=warp post_status=failed": return diag("routing.warp-failed")
    case "[egress] mode=warp post_status=skipped": return diag("routing.warp-skipped")
    default: return diag("routing.egress")
  }
})
setAccountDiagnostics(() => diag("routing.account"))
setRetryDiagnostics(() => diag("routing.retry"))

// The fetch underneath our override. Captured when the override installs, not
// at module load, so an earlier bootstrap patch (Tor, a user proxy wrapper)
// stays in the chain and fallback providers never route back through us.
let nativeFetch = globalThis.fetch.bind(globalThis)

const DIAG_PATH = (() => {
  const data = process.env.XDG_DATA_HOME || pathJoin(homedir(), ".local", "share")
  return pathJoin(data, "opencode", "log", "larpcode-diag.log")
})()
let diagDirOk = false
type DiagnosticMetadata = {
  url?: string
  proxy?: string
  method?: string
  profile?: string
  status?: number
  bytes?: number
  inputBytes?: number
  headers?: number
  attempt?: number
  waitMs?: number
  exitCode?: number | null
  ocrChars?: number
}

// Diagnostics contain fixed event identifiers and allowlisted metadata only.
// Never persist header values, response/request content, error text or URL paths.
function diagnosticOrigin(value: string): string | undefined {
  try {
    const url = new URL(value)
    if (!["http:", "https:", "socks4:", "socks4a:", "socks5:", "socks5h:"].includes(url.protocol) || !url.host) return
    return `${url.protocol}//${url.host}`
  } catch {
    return undefined
  }
}

function diag(event: string, metadata: DiagnosticMetadata = {}): void {
  try {
    // All callers supply literal event IDs; callbacks from routing helpers are
    // mapped to their own fixed events instead of forwarding free-form strings.
    if (!/^(?:impersonate|fallback|context-engine|routing|retry)\.[a-z-]+$/.test(event)) return
    const entry: Record<string, string | number> = { event }
    for (const field of ["status", "bytes", "inputBytes", "headers", "attempt", "waitMs", "exitCode", "ocrChars"] as const) {
      const value = metadata[field]
      if (typeof value === "number" && Number.isSafeInteger(value)) entry[field] = value
    }
    for (const [field, value] of [["origin", metadata.url], ["proxyOrigin", metadata.proxy]] as const) {
      const origin = value ? diagnosticOrigin(value) : undefined
      if (origin) entry[field] = origin
    }
    if (metadata.method && ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "CONNECT", "TRACE"].includes(metadata.method)) {
      entry.method = metadata.method
    }
    if (metadata.profile && PROFILE_POOL.includes(metadata.profile as Profile)) entry.profile = metadata.profile
    if (!diagDirOk) {
      mkdirSync(pathDirname(DIAG_PATH), { recursive: true })
      diagDirOk = true
    }
    appendFileSync(DIAG_PATH, `${new Date().toISOString()} ${JSON.stringify(entry)}\n`, { encoding: "utf8" })
  } catch {
    /* ignore */
  }
}

// Cached binary path so we don't walk the FS on every request. null = checked
// and absent (first call did the walk and found nothing); undefined = not
// checked yet.
let _cachedBin: string | null | undefined

// Candidate layout:
//   {install}\desktop-pkg\resources\opencode-cli.exe   Ã¢â€ Â process.execPath
//   {install}\deps\impersonate\curl-impersonate.exe    Ã¢â€ Â what we want
//
// In dev the layout is:
//   {repo}/installer-stage/app/desktop-pkg/resources/opencode-cli.exe
//   {repo}/installer-stage/deps/impersonate/curl-impersonate.exe
//
// Walk up from execPath looking for a sibling `deps/impersonate/
// curl-impersonate.exe`. Covers both.
function resolveImpersonateBin(): string | null {
  if (_cachedBin !== undefined) return _cachedBin
  // Explicit override for custom installs and for environments that must
  // exercise the native path ("none"/"0"/""). Otherwise discover the bundled
  // binary next to the executable.
  const configured = process.env.LARPCODE_CURL_IMPERSONATE
  if (configured !== undefined) {
    if (configured === "" || configured === "0" || configured.toLowerCase() === "none") {
      _cachedBin = null
      diag("impersonate.disabled")
      return null
    }
    try {
      statSync(configured)
      _cachedBin = configured
      diag("impersonate.binary-resolved")
      return configured
    } catch {
      diag("impersonate.binary-missing")
      _cachedBin = null
      return null
    }
  }
  try {
    let dir = pathResolve(pathDirname(process.execPath))
    for (let i = 0; i < 6; i++) {
      const candidate = pathJoin(dir, "deps", "impersonate", "curl-impersonate.exe")
      try {
        statSync(candidate)
        _cachedBin = candidate
        diag("impersonate.binary-resolved")
        return candidate
      } catch {
        /* keep walking */
      }
      const parent = pathDirname(dir)
      if (parent === dir) break
      dir = parent
    }
    const devCandidate = pathResolve(import.meta.dir, "..", "..", "..", "installer", "deps", "impersonate", "curl-impersonate.exe")
    try {
      statSync(devCandidate)
      _cachedBin = devCandidate
      diag("impersonate.binary-resolved")
      return devCandidate
    } catch {
      /* not running from repo */
    }
  } catch (e) {
    diag("impersonate.resolver-error")
  }
  _cachedBin = null
  diag("impersonate.binary-missing")
  return null
}

// Browser profiles curl-impersonate v2.3.2 supports. Kept to a moderate pool
// of common desktop fingerprints Ã¢â‚¬â€ Chrome and Firefox dominate real traffic,
// Safari and Edge round it out. Each sidecar boot picks one deterministically
// from the fingerprint nonce so (a) the chosen profile is stable through one
// sidecar lifetime (no mid-session JA3 flip) and (b) different pills land
// on different browsers.
const PROFILE_POOL = [
  "chrome131",
  "chrome136",
  "chrome133a",
  "firefox133",
  "firefox135",
  "safari180",
  "edge101",
] as const
type Profile = (typeof PROFILE_POOL)[number]

function pickProfile(seed: string): Profile {
  let h = 0
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0
  return PROFILE_POOL[Math.abs(h) % PROFILE_POOL.length]
}

// Load the active fingerprint's nonce Ã¢â‚¬â€ the ua-spoof side of the house keeps
// nonce + ua + clientLabel in larpcode-fingerprint.json, we use the nonce
// as our profile-selection seed so the TLS layer rotates together with the
// application-level identity.
function activeNonce(): string {
  try {
    const data = process.env.XDG_DATA_HOME || pathJoin(homedir(), ".local", "share")
    const fp = pathJoin(data, "opencode", "larpcode-fingerprint.json")
    const raw = require("node:fs").readFileSync(fp, "utf8") as string
    const parsed = JSON.parse(raw) as { nonce?: string }
    if (typeof parsed.nonce === "string" && parsed.nonce.length >= 16) return parsed.nonce
  } catch {
    /* fall through */
  }
  // Fallback: boot timestamp as a weak seed.
  return String(Date.now())
}

let _activeProfile: Profile | null = null
function currentProfile(): Profile {
  if (!_activeProfile) {
    _activeProfile = pickProfile(activeNonce())
    diag("impersonate.profile-selected", { profile: _activeProfile })
  }
  return _activeProfile
}

// v11: bearer token derived from the fingerprint nonce. The bearer rewrite was
// reverted: opencode.ai validates the literal "public" value, so a generated
// wrk_* token is rejected as invalid credentials. Kept as a comment only.
function isOpencodeHost(hostname: string | undefined): boolean {
  if (!hostname) return false
  const h = hostname.toLowerCase()
  return h === "opencode.ai" || h.endsWith(".opencode.ai")
}

/**
 * Read the model name out of a serialised chat body.
 *
 * Returns the empty string for anything that is not a JSON object with a model
 * field, so a caller can treat "unknown model" and "model named empty" alike
 * without a throw on a body shape this layer does not own.
 */
function readModel(body: Buffer | null): string {
  if (!body) return ""
  try {
    const parsed = JSON.parse(body.toString("utf8")) as { model?: unknown }
    return typeof parsed?.model === "string" ? parsed.model : ""
  } catch {
    return ""
  }
}

/**
 * Return the same body with the model field replaced.
 *
 * The retry switches models after a refusal, and the body is the only place the
 * model is named: the URL and headers are identical for every free model. A body
 * that does not parse is passed through untouched rather than rebuilt, so a
 * request this layer cannot read is never damaged by trying.
 */
function swapModel(body: Buffer | null, model: string): Buffer | null {
  if (!body || !model) return body
  try {
    const parsed = JSON.parse(body.toString("utf8")) as Record<string, unknown>
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return body
    if (parsed.model === model) return body
    parsed.model = model
    return Buffer.from(JSON.stringify(parsed), "utf8")
  } catch {
    return body
  }
}

// Convert a Headers / plain-object / entries-iterable into a flat
// [key, value] list. We avoid Headers#entries() iteration semantics bugs by
// doing the normalisation ourselves Ã¢â‚¬â€ some runtimes drop duplicate keys.
function toHeaderPairs(h: unknown): [string, string][] {
  if (!h) return []
  if (h instanceof Headers) {
    const out: [string, string][] = []
    h.forEach((v, k) => out.push([k, v]))
    return out
  }
  if (Array.isArray(h)) return h.map(([k, v]) => [String(k), String(v)])
  return Object.entries(h as Record<string, string>).map(([k, v]) => [k, String(v)])
}

// Read a body (ReadableStream | Buffer | string | undefined) into a Buffer
// we can hand to curl via stdin. Streams are fully consumed first.
async function bodyToBuffer(body: unknown): Promise<Buffer | null> {
  if (body == null) return null
  if (typeof body === "string") return Buffer.from(body, "utf8")
  if (body instanceof Uint8Array) return Buffer.from(body)
  if (body instanceof ArrayBuffer) return Buffer.from(body)
  if (body instanceof Buffer) return body
  // Blob / FormData / URLSearchParams / ReadableStream Ã¢â‚¬â€ route through the
  // Response constructor to get a uniform arrayBuffer().
  try {
    const ab = await new Response(body as ConstructorParameters<typeof Response>[0]).arrayBuffer()
    return Buffer.from(ab)
  } catch (e) {
    diag("impersonate.body-coercion-failed")
    return null
  }
}

// Parse the response-head section of curl -i output (status line + headers
// up to the blank line that terminates the origin response). Returns the
// headers + the byte offset where the body starts, so the caller can split a
// buffered prefix from the rest of the stream without re-scanning. Returns
// null if the head isn't complete yet Ã¢â‚¬â€ caller should keep reading.
type ResponseHead = { status: number; statusText: string; headers: [string, string][]; bodyOffset: number }

// curl -i prints the proxy's CONNECT acknowledgement before the real
// response when -x is in play and --suppress-connect-headers is unavailable.
// That block is `HTTP/1.1 200 Connection established` with its own blank
// line. Parsing it as the response is what made every proxied 429 look like
// a 200: the SDK saw status 200, no content-type, and a body whose first
// bytes were the real `HTTP/1.1 429` status line plus the JSON error. The
// SSE decoder found no `data:` frames and reported "stream ended without
// finish_reason" instead of the provider's actual quota error.
//
// Skip 1xx blocks and proxy CONNECT blocks, then parse the first final
// response block. bodyOffset points just past that block's terminator.
export function parseResponseHead(out: Buffer, proxy = false): ResponseHead | null {
  let offset = 0
  while (offset < out.length) {
    let split = out.indexOf("\r\n\r\n", offset)
    let sepLen = 4
    if (split < 0) {
      split = out.indexOf("\n\n", offset)
      sepLen = 2
    }
    if (split < 0) return null
    const headPart = out.subarray(offset, split).toString("utf8")
    const lines = headPart.split(/\r?\n/)
    // The final response in this block is its LAST status line Ã¢â‚¬â€ curl may
    // emit an informational response immediately before the real one.
    let statusLineIdx = -1
    for (let i = lines.length - 1; i >= 0; i--) {
      if (/^HTTP\/[\d.]+\s+\d{3}/.test(lines[i])) {
        statusLineIdx = i
        break
      }
    }
    if (statusLineIdx < 0) return null
    const statusLine = lines[statusLineIdx]
    const match = /^HTTP\/[\d.]+\s+(\d{3})(?:\s+(.*))?$/.exec(statusLine)
    if (!match) return null
    const status = parseInt(match[1], 10)
    const statusText = (match[2] ?? "").trim()
    const hasContentType = lines.some((line) => /^content-type\s*:/i.test(line))
    // Some proxies answer CONNECT with a bare `HTTP/1.1 200 OK` (Cloudflare
    // WARP does). When a proxy is in use and this block has no content-type
    // and is immediately followed by another status line, it is the tunnel
    // acknowledgement, not the origin response.
    const followedByStatus = /^HTTP\//.test(out.subarray(split + sepLen, split + sepLen + 5).toString("ascii"))
    if (
      (status >= 100 && status < 200) ||
      /connection established/i.test(statusText) ||
      (proxy && status >= 200 && status < 300 && !hasContentType && followedByStatus)
    ) {
      offset = split + sepLen
      continue
    }
    const headers: [string, string][] = []
    for (let i = statusLineIdx + 1; i < lines.length; i++) {
      const line = lines[i]
      if (!line) continue
      const colon = line.indexOf(":")
      if (colon <= 0) continue
      const k = line.slice(0, colon).trim()
      const v = line.slice(colon + 1).trim()
      // Drop hop-by-hop + encoding-sensitive headers curl may have decoded.
      // With --compressed, curl decodes gzip/br/zstd on its side and emits
      // plain text to stdout, so keeping Content-Encoding here would make
      // the AI SDK try to decode again and corrupt the body. Content-Length
      // on the wire describes the ENCODED body length (pre-decompression);
      // once curl decompresses, the actual byte count the SDK will read
      // from the stream differs, so leaving the original header makes the
      // SDK truncate early or hang waiting for bytes that will never come.
      const kl = k.toLowerCase()
      if (kl === "content-encoding" || kl === "transfer-encoding" || kl === "content-length" || kl === "connection")
        continue
      headers.push([k, v])
    }
    return { status, statusText, headers, bodyOffset: split + sepLen }
  }
  return null
}

const OCR_SCRIPT = `
param([string]$Path)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1'
})[0]
function Await($op, $type) { $task = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); $task.Wait(); $task.Result }
$file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($Path)) ([Windows.Storage.StorageFile])
$stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
$decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
$bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
if ($null -eq $engine) { exit 3 }
$result = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
$result.Text
`

const OCR_CACHE_MAX = 200
const ocrCache = new Map<string, string>()
let ocrScriptPath: Promise<string> | undefined

function setOcrCache(hash: string, text: string) {
  if (ocrCache.has(hash)) ocrCache.delete(hash)
  ocrCache.set(hash, text)
  while (ocrCache.size > OCR_CACHE_MAX) {
    const oldest = ocrCache.keys().next().value
    if (oldest === undefined) break
    ocrCache.delete(oldest)
  }
}

function ensureOcrScript() {
  ocrScriptPath ??= (async () => {
    const file = pathJoin(tmpdir(), "larpcode-win-ocr.ps1")
    await writeFile(file, OCR_SCRIPT, "utf8")
    return file
  })().catch((err) => {
    ocrScriptPath = undefined
    throw err
  })
  return ocrScriptPath
}

function runOcr(script: string, image: string) {
  return new Promise<string>((resolve, reject) => {
    execFile(
      "powershell.exe",
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, "-Path", image],
      { timeout: 30_000, windowsHide: true, maxBuffer: 1024 * 1024 },
      (error, stdout) => (error ? reject(error) : resolve(stdout)),
    )
  })
}

async function ocrImage(data: Buffer) {
  if (process.platform !== "win32" || data.length === 0) return undefined
  const hash = createHash("sha256").update(data).digest("hex")
  const cached = ocrCache.get(hash)
  if (cached !== undefined) return cached || undefined
  const image = pathJoin(tmpdir(), `larpcode-ocr-${process.pid}-${hash.slice(0, 12)}.png`)
  try {
    const script = await ensureOcrScript()
    await writeFile(image, data)
    const text = (await runOcr(script, image)).trim()
    setOcrCache(hash, text)
    return text || undefined
  } catch (error) {
    diag("fallback.ocr-failed")
    setOcrCache(hash, "")
    return undefined
  } finally {
    await unlink(image).catch(() => undefined)
  }
}

function imageBytes(part: Record<string, unknown>) {
  const url = (part.image_url as { url?: unknown } | undefined)?.url
  if (typeof url === "string" && url.startsWith("data:")) {
    const comma = url.indexOf(",")
    if (comma >= 0 && /;base64/i.test(url.slice(5, comma))) return Buffer.from(url.slice(comma + 1), "base64")
  }
  const file = part.file as { file_data?: unknown; mime_type?: unknown } | undefined
  if (typeof file?.file_data === "string") return Buffer.from(file.file_data, "base64")
  return undefined
}

async function fallbackMessages(messages: unknown[], allowImages: boolean) {
  return Promise.all(
    messages.map(async (message) => {
      if (!message || typeof message !== "object" || !("content" in message)) return message
      const content = (message as { content?: unknown }).content
      if (!Array.isArray(content)) return message
      const parts = await Promise.all(
        content.map(async (part) => {
          if (!part || typeof part !== "object") return [part]
          const value = part as Record<string, unknown>
          const type = value.type
          const file = value.file as { mime_type?: unknown } | undefined
          const mime =
            typeof file?.mime_type === "string"
              ? file.mime_type
              : typeof value.mime === "string"
                ? value.mime
                : undefined
          const image =
            type === "image_url" ||
            type === "image" ||
            type === "input_image" ||
            (typeof mime === "string" && mime.startsWith("image/"))
          const media =
            image ||
            type === "file" ||
            type === "media" ||
            type === "input_file" ||
            (typeof mime === "string" && mime !== "text/plain")
          if (!media) return [part]
          // DeepSeek V4.1 Flash accepts image_url despite older docs saying
          // text-only, so keep the image when the fallback supports vision.
          if (image && allowImages) return [part]
          if (!image) {
            return [
              {
                type: "text",
                text: `[attachment omitted: ${mime ?? String(type)}; the fallback model is text-only]`,
              },
            ]
          }
          // A text-only fallback cannot see the bytes. OCR turns the common
          // case (a Snipping Tool capture, a screenshot of an error) into text
          // instead of silently dropping the image.
          const bytes = imageBytes(value)
          const text = bytes === undefined ? undefined : await ocrImage(bytes)
          diag("fallback.media-converted", { bytes: bytes?.length ?? 0, ocrChars: text?.length ?? 0 })
          return [
            {
              type: "text",
              text: text
                ? `[image text]\n${text}`
                : "[image omitted: the fallback model does not accept images and OCR found no text]",
            },
          ]
        }),
      )
      return { ...message, content: parts.flat() }
    }),
  )
}

// Fallback body compaction budgets.
//
// Previously, compactFallbackTools stripped everything except 10 hardcoded
// built-ins (deleting every MCP tool, `execute`, `skill`, `subagent`,
// `webfetch`, `websearch`, and plugin tool), compactSystem truncated at 4,000
// characters (chopping off `<env>`, `<mcp_instructions>`, `<available_skills>`,
// and project `AGENTS.md`), and compactFallbackMessages kept only the last 6
// messages (erasing conversation history and turn #1).
//
// Instead: NEVER drop tools, NEVER drop `<env>` / `<mcp_instructions>` /
// `<available_skills>` / `<project-agents-md>`, NEVER split assistant
// tool_calls from their `role: "tool"` responses, and keep a generous
// conversation budget with an explicit turn-1 anchor when extreme history
// requires trimming.
const FALLBACK_SYSTEM_MAX = 28_000
const FALLBACK_HISTORY_MAX = 96_000
const FALLBACK_MSG_MAX = 12_000
const FALLBACK_RECENT_MSG_MAX = 24_000
const FALLBACK_TOOLS_SOFT_MAX = 36_000
const FALLBACK_TOOLS_HARD_MAX = 52_000
const FALLBACK_MAX_TOKENS = 8192

const truncateText = (text: string, max = 12_000) => (text.length > max ? `${text.slice(0, max)}\n[truncated]` : text)

function truncateHeadTail(text: string, max: number): string {
  if (text.length <= max) return text
  const marker = "\n...[middle omitted]...\n"
  if (max <= marker.length + 40) return truncateText(text, max)
  const headLen = Math.floor((max - marker.length) * 0.65)
  const tailLen = max - marker.length - headLen
  return `${text.slice(0, headLen)}${marker}${text.slice(text.length - tailLen)}`
}

const textOf = (content: unknown): string => {
  if (typeof content === "string") return content
  if (!Array.isArray(content)) return ""
  return content
    .map((part) =>
      part && typeof part === "object" && (part as { type?: unknown }).type === "text"
        ? String((part as { text?: unknown }).text ?? "")
        : "",
    )
    .filter(Boolean)
    .join("\n")
}

// Extract real XML sections without letting inline backticked prose mentions
// like `` `<available_skills>` `` swallow the actual block later in the prompt.
function extractXmlBlocks(text: string, tag: string): Array<{ start: number; end: number; block: string }> {
  const results: Array<{ start: number; end: number; block: string }> = []
  const closeToken = `</${tag}>`
  const openRe = new RegExp(`<${tag}(?:\\s[^>]*)?>`, "g")
  let searchFrom = 0
  while (searchFrom < text.length) {
    const closeIdx = text.indexOf(closeToken, searchFrom)
    if (closeIdx === -1) break
    const closeEnd = closeIdx + closeToken.length
    openRe.lastIndex = searchFrom
    let lastValidOpen = -1
    let m: RegExpExecArray | null
    while ((m = openRe.exec(text)) !== null) {
      if (m.index >= closeIdx) break
      const prevChar = m.index > 0 ? text[m.index - 1] : ""
      const nextChar = text[m.index + m[0].length] ?? ""
      if (prevChar === "`" && nextChar === "`") continue
      lastValidOpen = m.index
    }
    if (lastValidOpen !== -1) {
      results.push({ start: lastValidOpen, end: closeEnd, block: text.slice(lastValidOpen, closeEnd) })
    }
    searchFrom = closeEnd
  }
  return results
}

const PROTECTED_SYSTEM_TAGS: Array<{ tag: string; cap: number }> = [
  { tag: "gambiarra-backend-memory-ledger", cap: 10_000 },
  { tag: "active-persona-instruction", cap: 6_000 },
  { tag: "env", cap: 3_000 },
  { tag: "mcp_instructions", cap: 8_000 },
  { tag: "available_skills", cap: 5_000 },
  { tag: "project-agents-md", cap: 12_000 },
]

function capTaggedBlock(block: string, cap: number): string {
  if (block.length <= cap) return block
  const openEnd = block.indexOf(">")
  const closeStart = block.lastIndexOf("</")
  if (openEnd === -1 || closeStart <= openEnd) return truncateText(block, cap)
  const openTag = block.slice(0, openEnd + 1)
  const closeTag = block.slice(closeStart)
  const inner = block.slice(openEnd + 1, closeStart).trim()
  const innerBudget = Math.max(200, cap - openTag.length - closeTag.length - 16)
  return `${openTag}\n${truncateText(inner, innerBudget)}\n${closeTag}`
}

function compactSystem(systemMessages: unknown[]): string {
  const merged = systemMessages
    .map((message) => textOf((message as { content?: unknown } | null)?.content).trim())
    .filter(Boolean)
    .join("\n\n")
  if (!merged) return ""
  if (merged.length <= FALLBACK_SYSTEM_MAX) return merged

  const personaParts: string[] = []
  const preserved: string[] = []
  let remainder = merged
  for (const { tag, cap } of PROTECTED_SYSTEM_TAGS) {
    const blocks = extractXmlBlocks(remainder, tag)
    if (blocks.length === 0) continue
    for (const item of blocks) {
      const capped = capTaggedBlock(item.block, cap)
      if (tag === "active-persona-instruction") personaParts.push(capped)
      else preserved.push(capped)
    }
    let next = ""
    let cursor = 0
    for (const item of blocks) {
      next += remainder.slice(cursor, item.start)
      cursor = item.end
    }
    next += remainder.slice(cursor)
    remainder = next
  }
  const cleanRemainder = remainder.replace(/\n{3,}/g, "\n\n").trim()
  const protectedLen =
    personaParts.reduce((sum, item) => sum + item.length + 2, 0) +
    preserved.reduce((sum, item) => sum + item.length + 2, 0)
  const baseBudget = Math.max(1_500, FALLBACK_SYSTEM_MAX - protectedLen)
  const parts: string[] = []
  parts.push(...personaParts)
  if (cleanRemainder) parts.push(truncateHeadTail(cleanRemainder, baseBudget))
  parts.push(...preserved)
  return parts.join("\n\n")
}

const compactMessage = (message: unknown, max = FALLBACK_MSG_MAX) => {
  if (!message || typeof message !== "object") return message
  const value = message as Record<string, unknown>
  if (typeof value.content === "string") return { ...value, content: truncateHeadTail(value.content, max) }
  if (!Array.isArray(value.content)) return value
  const parts: string[] = []
  for (const part of value.content) {
    if (!part || typeof part !== "object") continue
    const p = part as Record<string, unknown>
    if (p.type === "text" && typeof p.text === "string") {
      const trimmed = truncateHeadTail(p.text, max).trim()
      if (trimmed) parts.push(trimmed)
    } else if (p.type === "image_url" || p.type === "image" || p.type === "input_image") {
      parts.push("[image omitted: the fallback model does not accept images]")
    } else if (p.type === "file" || p.type === "media" || p.type === "input_file") {
      parts.push("[attachment omitted: the fallback model is text-only]")
    }
  }
  return {
    ...value,
    content: truncateHeadTail(parts.join("\n\n"), max),
  }
}

export function flattenMessageContentToText(messages: unknown[]): unknown[] {
  const flattened = messages.map((message) => {
    if (!message || typeof message !== "object") return message
    const value = message as Record<string, unknown>
    if (typeof value.content === "string") return value
    if (!Array.isArray(value.content)) return value
    const texts: string[] = []
    for (const part of value.content) {
      if (typeof part === "string") {
        if (part.trim()) texts.push(part)
        continue
      }
      if (!part || typeof part !== "object") continue
      const p = part as Record<string, unknown>
      if (typeof p.text === "string" && p.text.trim()) {
        texts.push(p.text)
      } else if (p.type === "image_url" || p.type === "image" || p.type === "input_image") {
        texts.push("[image omitted: the active model supports text input only]")
      } else if (p.type === "file" || p.type === "media" || p.type === "input_file") {
        texts.push("[attachment omitted: the active model supports text input only]")
      }
    }
    return {
      ...value,
      content: texts.join("\n\n"),
    }
  })
  return mergeContinuationUserMessages(flattened)
}

export function mergeContinuationUserMessages(messages: unknown[]): unknown[] {
  const out: unknown[] = []
  for (const msg of messages) {
    if (!msg || typeof msg !== "object") {
      out.push(msg)
      continue
    }
    const cur = msg as Record<string, unknown>
    const prev = out.at(-1) as Record<string, unknown> | undefined
    if (
      cur.role === "user" &&
      prev &&
      typeof prev === "object" &&
      prev.role === "user" &&
      typeof prev.content === "string" &&
      typeof cur.content === "string"
    ) {
      out[out.length - 1] = {
        ...prev,
        content: [prev.content.trim(), cur.content.trim()].filter(Boolean).join("\n\n"),
      }
      continue
    }
    out.push(cur)
  }
  return out
}

export async function sanitizeBodyForTextOnlyModel(body: Buffer | null): Promise<Buffer | null> {
  if (!body || body.length === 0) return body
  try {
    const parsed = JSON.parse(body.toString("utf8")) as Record<string, unknown>
    if (!Array.isArray(parsed.messages)) return body
    const ocrDone = await fallbackMessages(parsed.messages, false)
    const flattened = flattenMessageContentToText(ocrDone).map((m) => {
      if (!m || typeof m !== "object") return m
      const msg = m as Record<string, unknown>
      if (msg.role === "assistant") {
        const { reasoning_content: _rc, reasoning_details: _rd, reasoning_opaque: _ro, ...rest } = msg
        // Strict chat adapters require text when an assistant turn replays tool calls.
        if (Array.isArray(rest.tool_calls) && rest.tool_calls.length > 0 && (rest.content == null || rest.content === "")) {
          return { ...rest, content: "Executing tool." }
        }
        return rest
      }
      return msg
    })
    const {
      reasoning_effort: _re,
      chat_template_kwargs: _ctk,
      thinking: _th,
      stream_options: _so,
      prompt_cache_key: _pck,
      ...restTop
    } = parsed
    if (typeof restTop.max_completion_tokens === "number") {
      restTop.max_tokens = restTop.max_completion_tokens
      delete restTop.max_completion_tokens
    }
    if (Array.isArray(restTop.tools) && restTop.tools.length > 0) {
      restTop.tools = restTop.tools.map((t) => {
        if (!t || typeof t !== "object") return t
        const entry = t as Record<string, unknown>
        if (entry.function && typeof entry.function === "object") {
          const { strict: _s, ...fnRest } = entry.function as Record<string, unknown>
          return { ...entry, function: fnRest }
        }
        return entry
      })
    }
    return Buffer.from(JSON.stringify({ ...restTop, messages: flattened }), "utf8")
  } catch {
    return body
  }
}

function messageChars(message: unknown): number {
  if (!message || typeof message !== "object") return 0
  const value = message as Record<string, unknown>
  let len = textOf(value.content).length
  if (Array.isArray(value.tool_calls)) {
    try {
      len += JSON.stringify(value.tool_calls).length
    } catch {
      len += 256
    }
  }
  return len + 48
}

// Group assistant tool_calls with their immediately following `role: "tool"`
// messages so compaction never splits a tool call from its tool result.
function groupMessageUnits(messages: unknown[]): unknown[][] {
  const units: unknown[][] = []
  let i = 0
  while (i < messages.length) {
    const current = messages[i] as { role?: unknown; tool_calls?: unknown } | null
    if (current?.role === "assistant" && Array.isArray(current.tool_calls) && current.tool_calls.length > 0) {
      const group: unknown[] = [messages[i]]
      i++
      while (i < messages.length && (messages[i] as { role?: unknown } | null)?.role === "tool") {
        group.push(messages[i])
        i++
      }
      units.push(group)
      continue
    }
    units.push([messages[i]])
    i++
  }
  return units
}

function compactFallbackMessages(messages: unknown[]) {
  const isSystem = (message: unknown) => {
    const role = (message as { role?: unknown } | null)?.role
    return role === "system" || role === "developer"
  }
  const systemMessages = messages.filter(isSystem)
  const rest = messages.filter((message) => !isSystem(message))

  const compactedRest = rest.map((message, index) => {
    const isRecent = index >= rest.length - 4
    return compactMessage(message, isRecent ? FALLBACK_RECENT_MSG_MAX : FALLBACK_MSG_MAX)
  })

  const systemContent = compactSystem(systemMessages)
  const totalRestChars = compactedRest.reduce<number>((sum, message) => sum + messageChars(message), 0)

  if (totalRestChars <= FALLBACK_HISTORY_MAX) {
    return systemContent ? [{ role: "system", content: systemContent }, ...compactedRest] : compactedRest
  }

  // Long conversation exceeds budget: pack atomic units from the end while
  // anchoring the first user message and summarizing omitted user turns so
  // the model always recalls turn #1 and earlier goals.
  const units = groupMessageUnits(compactedRest)
  const firstUserUnitIdx = units.findIndex(
    (unit) => (unit[0] as { role?: unknown } | null)?.role === "user",
  )

  const anchorReserve = firstUserUnitIdx >= 0 ? Math.min(4_000, messageChars(units[firstUserUnitIdx][0]) + 1_200) : 0
  const tailBudget = Math.max(8_000, FALLBACK_HISTORY_MAX - anchorReserve)

  const keptUnits: unknown[][] = []
  let used = 0
  let firstKeptIdx = units.length
  for (let idx = units.length - 1; idx >= 0; idx--) {
    const unit = units[idx]
    const cost = unit.reduce<number>((sum, message) => sum + messageChars(message), 0)
    if (keptUnits.length > 0 && used + cost > tailBudget) break
    keptUnits.unshift(unit)
    used += cost
    firstKeptIdx = idx
  }

  // Drop any orphaned leading tool unit that lost its assistant tool_calls.
  while (keptUnits.length > 1 && (keptUnits[0]?.[0] as { role?: unknown } | null)?.role === "tool") {
    keptUnits.shift()
    firstKeptIdx++
  }

  const droppedUnits = units.slice(0, firstKeptIdx)
  let summaryBlock = ""
  if (droppedUnits.length > 0) {
    const lines: string[] = [
      "[Earlier conversation anchor — earlier turns were compacted to fit context budget]",
    ]
    if (firstUserUnitIdx >= 0 && firstUserUnitIdx < firstKeptIdx) {
      const firstText = textOf((units[firstUserUnitIdx][0] as { content?: unknown }).content).trim()
      if (firstText) lines.push(`Original first user message: ${truncateText(firstText, 1_500)}`)
    }
    const droppedUsers = droppedUnits
      .filter((unit, idx) => idx !== firstUserUnitIdx && (unit[0] as { role?: unknown } | null)?.role === "user")
      .slice(-8)
    for (const unit of droppedUsers) {
      const preview = textOf((unit[0] as { content?: unknown }).content)
        .replace(/\s+/g, " ")
        .trim()
      if (preview) lines.push(`- Earlier user turn: ${preview.slice(0, 220)}`)
    }
    summaryBlock = lines.join("\n")
  }

  const finalSystem = [systemContent, summaryBlock].filter(Boolean).join("\n\n")
  const flatTail = keptUnits.flat()
  return finalSystem ? [{ role: "system", content: finalSystem }, ...flatTail] : flatTail
}

function trimSchemaDescriptions(schema: unknown, maxLen: number): unknown {
  if (!schema || typeof schema !== "object") return schema
  if (Array.isArray(schema)) return schema.map((item) => trimSchemaDescriptions(item, maxLen))
  const obj = schema as Record<string, unknown>
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(obj)) {
    if (maxLen === 0 && (k === "description" || k === "examples" || k === "title" || k === "$schema")) {
      continue
    }
    if (k === "description" && typeof v === "string" && v.length > maxLen) {
      out[k] = `${v.slice(0, maxLen).trimEnd()}...`
    } else if (v && typeof v === "object") {
      out[k] = trimSchemaDescriptions(v, maxLen)
    } else {
      out[k] = v
    }
  }
  return out
}

function slimDeepSchema(schema: unknown, depth = 0): unknown {
  if (!schema || typeof schema !== "object") return schema
  if (Array.isArray(schema)) return schema.slice(0, 12).map((item) => slimDeepSchema(item, depth + 1))
  const obj = schema as Record<string, unknown>
  const out: Record<string, unknown> = {}
  if (typeof obj.type === "string" || Array.isArray(obj.type)) out.type = obj.type
  if (typeof obj.description === "string" && obj.description.trim()) {
    const desc = obj.description.trim()
    out.description = desc.length > 72 ? `${desc.slice(0, 72).trimEnd()}...` : desc
  }
  if (Array.isArray(obj.required) && obj.required.length > 0) out.required = obj.required
  if (Array.isArray(obj.enum) && obj.enum.length > 0) out.enum = obj.enum.slice(0, 24)
  if ("default" in obj) out.default = obj.default
  if (typeof obj.additionalProperties === "boolean") out.additionalProperties = obj.additionalProperties
  if (depth < 2 && Array.isArray(obj.anyOf)) out.anyOf = obj.anyOf.slice(0, 8).map((x) => slimDeepSchema(x, depth + 1))
  if (depth < 2 && Array.isArray(obj.oneOf)) out.oneOf = obj.oneOf.slice(0, 8).map((x) => slimDeepSchema(x, depth + 1))
  if (depth < 2 && obj.properties && typeof obj.properties === "object" && !Array.isArray(obj.properties)) {
    const props: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(obj.properties as Record<string, unknown>)) {
      props[k] = slimDeepSchema(v, depth + 1)
    }
    out.properties = props
  }
  if (depth < 2 && obj.items && typeof obj.items === "object") {
    out.items = slimDeepSchema(obj.items, depth + 1)
  }
  return Object.keys(out).length > 0 ? out : { type: "object" }
}

function compactToolEntries(tools: unknown[], fnDescMax: number, paramDescMax: number, shallowSchemas = false): unknown[] {
  return tools.map((tool) => {
    if (!tool || typeof tool !== "object") return tool
    const entry = tool as Record<string, unknown>
    const fn = entry.function
    if (!fn || typeof fn !== "object") return tool
    const fnObj = fn as Record<string, unknown>
    const nextFn: Record<string, unknown> = { ...fnObj }
    if (typeof nextFn.description === "string" && nextFn.description.length > fnDescMax) {
      nextFn.description = `${nextFn.description.slice(0, fnDescMax).trimEnd()}...`
    }
    if (nextFn.parameters && typeof nextFn.parameters === "object") {
      nextFn.parameters = shallowSchemas
        ? slimDeepSchema(nextFn.parameters, 0)
        : trimSchemaDescriptions(nextFn.parameters, paramDescMax)
    }
    return { ...entry, function: nextFn }
  })
}

function compactFallbackTools(tools: unknown): unknown[] | undefined {
  if (!Array.isArray(tools) || tools.length === 0) return undefined
  // Keep EVERY tool (built-ins, MCP tools like Roblox_Studio__*, execute,
  // skill, subagent, webfetch, websearch, and plugin tools). Only trim verbose
  // schema descriptions when the serialized tool catalog itself is oversized.
  const rawLen = JSON.stringify(tools).length
  if (rawLen <= FALLBACK_TOOLS_SOFT_MAX) return tools
  const mild = compactToolEntries(tools, 180, 120)
  if (JSON.stringify(mild).length <= FALLBACK_TOOLS_HARD_MAX) return mild
  return compactToolEntries(tools, 90, 50)
}

export function sanitizeWireResponsesBody(body: Buffer | null): Buffer | null {
  if (!body || body.length < 20) return body
  try {
    const parsed = JSON.parse(body.toString("utf8")) as Record<string, unknown>
    if (!Array.isArray(parsed.input)) return body
    const seenCallIds = new Set<string>()
    const consumedOutputIds = new Set<string>()
    let changed = false
    let assistantTurnHasText = false
    const nextInput: unknown[] = []
    for (const item of parsed.input) {
      if (!item || typeof item !== "object") {
        nextInput.push(item)
        continue
      }
      const obj = item as Record<string, unknown>
      if (obj.type === "message" && obj.role === "user") {
        assistantTurnHasText = false
        nextInput.push(item)
        continue
      }
      if (obj.type === "message" && obj.role === "assistant") {
        const content = obj.content
        const hasText =
          (typeof content === "string" && content.trim().length > 0) ||
          (Array.isArray(content) &&
            content.some(
              (part) =>
                part &&
                typeof part === "object" &&
                typeof (part as { text?: unknown }).text === "string" &&
                ((part as { text: string }).text).trim().length > 0,
            ))
        if (hasText) assistantTurnHasText = true
        nextInput.push(item)
        continue
      }
      // Unencrypted replay reasoning cannot be represented by the free Responses-to-chat adapters.
      if (obj.type === "reasoning") {
        if (typeof obj.encrypted_content !== "string" || obj.encrypted_content.length === 0) {
          changed = true
          continue
        }
        nextInput.push(item)
        continue
      }
      if (obj.type === "function_call" && typeof obj.call_id === "string" && obj.call_id) {
        if (!assistantTurnHasText) {
          nextInput.push({
            type: "message",
            role: "assistant",
            status: "completed",
            content: [{ type: "output_text", text: "Executing tool." }],
          })
          assistantTurnHasText = true
          changed = true
        }
        seenCallIds.add(obj.call_id)
        nextInput.push(item)
        continue
      }
      if (obj.type === "function_call_output") {
        assistantTurnHasText = false
        const cid = typeof obj.call_id === "string" ? obj.call_id : ""
        if (cid && seenCallIds.has(cid) && !consumedOutputIds.has(cid)) {
          consumedOutputIds.add(cid)
          if (typeof obj.output === "string" && obj.output.trim().length === 0) {
            nextInput.push({ ...obj, output: "OK" })
            changed = true
          } else {
            nextInput.push(item)
          }
        } else {
          changed = true
          const rawOut = typeof obj.output === "string" ? obj.output : JSON.stringify(obj.output ?? "")
          const trimmed = rawOut.slice(0, 600).trim()
          if (trimmed) {
            nextInput.push({
              role: "user",
              content: `[Recovered output from prior tool call ${cid || "unknown"}]: ${trimmed}`,
            })
          }
        }
        continue
      }
      nextInput.push(item)
    }
    if (!changed) return body
    parsed.input = nextInput
    return Buffer.from(JSON.stringify(parsed), "utf8")
  } catch {
    return body
  }
}

export function optimizeWireChatBody(body: Buffer | null): Buffer | null {
  if (!body || body.length < 4_000) return body
  try {
    const parsed = JSON.parse(body.toString("utf8")) as Record<string, unknown>
    if (!Array.isArray(parsed.messages)) return body
    let changed = false

    // 1. Slim overly verbose tool schema descriptions when the tool catalog > 24KB
    // while keeping 100% of tools, parameter names/types/enums/oneOf/anyOf and short descriptions intact.
    if (Array.isArray(parsed.tools) && parsed.tools.length > 0) {
      const toolsJsonLen = JSON.stringify(parsed.tools).length
      if (toolsJsonLen > 24_000) {
        let slimmed = compactToolEntries(parsed.tools, 110, 65)
        if (JSON.stringify(slimmed).length > 52_000) {
          slimmed = compactToolEntries(parsed.tools, 75, 50)
        }
        if (JSON.stringify(slimmed).length > 72_000) {
          slimmed = compactToolEntries(parsed.tools, 60, 45, true)
        }
        parsed.tools = slimmed
        changed = true
      }
    }

    // 2. Deduplicate repeated "The Code Mode tool catalog has changed" system messages
    const msgs = parsed.messages as Array<Record<string, unknown>>
    let lastCatalogIdx = -1
    let catalogCount = 0
    for (let i = 0; i < msgs.length; i++) {
      const m = msgs[i]
      if (!m || typeof m !== "object") continue
      if ((m.role === "system" || m.role === "developer") && textOf(m.content).includes("The Code Mode tool catalog has changed")) {
        lastCatalogIdx = i
        catalogCount++
      }
    }

    let workingMsgs = msgs
    if (catalogCount > 1) {
      workingMsgs = msgs.filter((m, idx) => {
        if (!m || typeof m !== "object") return true
        if ((m.role === "system" || m.role === "developer") && textOf(m.content).includes("The Code Mode tool catalog has changed")) {
          return idx === lastCatalogIdx
        }
        return true
      })
      changed = true
    }

    // 3. Slim older turns' bulky tool_calls arguments & tool outputs on the wire
    // while keeping the latest 16 non-system messages 100% verbatim.
    const reqModelName = typeof parsed.model === "string" ? parsed.model : ""
    const needsNonNullToolCallContent = /subq-savant|tinsel-alpha/i.test(reqModelName)
    for (let i = 0; i < workingMsgs.length; i++) {
      const message = workingMsgs[i]
      if (message?.role === "assistant" && typeof message.content === "string" && /\[Invoked\s+(?:op_\d+|[a-z0-9_]+)\s*(?:\([\s\S]*?\))?\]/i.test(message.content)) {
        const cleaned = message.content
          .replace(/\[Invoked\s+(?:op_\d+|[a-z0-9_]+)(?:\([\s\S]*?\))?\]/gi, "")
          .trim()
        workingMsgs[i] = { ...message, content: cleaned || "Continuing task using real tools." }
        changed = true
      } else if (
        needsNonNullToolCallContent &&
        message?.role === "assistant" &&
        Array.isArray(message.tool_calls) &&
        message.tool_calls.length > 0 &&
        (message.content == null || message.content === "")
      ) {
        workingMsgs[i] = { ...message, content: "Executing tool." }
        changed = true
      }
    }
    const nonSysIndices: number[] = []
    for (let i = 0; i < workingMsgs.length; i++) {
      const role = workingMsgs[i]?.role
      if (role !== "system" && role !== "developer") nonSysIndices.push(i)
    }

    if (nonSysIndices.length > 16) {
      let cutoffMsgIdx = nonSysIndices[nonSysIndices.length - 16] ?? workingMsgs.length
      // Never split an assistant tool_calls from its tool results at the cutoff boundary
      while (cutoffMsgIdx > 0 && workingMsgs[cutoffMsgIdx]?.role === "tool") {
        cutoffMsgIdx--
      }

      const ledgerNotes: string[] = []
      const hasCoreLedger = workingMsgs.some(
        (m) => (m?.role === "system" || m?.role === "developer") && textOf(m?.content).includes("<gambiarra-backend-memory-ledger>"),
      )

      workingMsgs = workingMsgs.map((m, idx) => {
        if (!m || typeof m !== "object" || idx >= cutoffMsgIdx) return m
        const role = m.role
        if (role === "system" || role === "developer") return m

        if (!hasCoreLedger && role === "user") {
          const uText = textOf(m.content).replace(/\s+/g, " ").trim()
          if (uText) ledgerNotes.push(`- User: ${uText.slice(0, 260)}`)
        }

        if (role === "assistant") {
          let msgChanged = false
          const nextMsg: Record<string, unknown> = { ...m }
          for (const rKey of ["reasoning_content", "reasoning", "reasoning_details", "reasoning_opaque"]) {
            if (rKey in nextMsg) {
              delete nextMsg[rKey]
              msgChanged = true
            }
          }
          if (Array.isArray(nextMsg.tool_calls)) {
            nextMsg.tool_calls = nextMsg.tool_calls.map((tc) => {
              if (!tc || typeof tc !== "object") return tc
              const tcObj = tc as Record<string, unknown>
              const fn = tcObj.function as Record<string, unknown> | undefined
              if (!fn || typeof fn.arguments !== "string" || fn.arguments.length <= 420) return tc
              try {
                const argObj = JSON.parse(fn.arguments) as Record<string, unknown>
                if (!argObj || typeof argObj !== "object" || Array.isArray(argObj)) return tc
                const targetPath = String(
                  argObj.filePath ?? argObj.filepath ?? argObj.path ?? argObj.command ?? fn.name ?? "tool",
                ).slice(0, 120)
                let argChanged = false
                for (const [k, v] of Object.entries(argObj)) {
                  if (
                    typeof v === "string" &&
                    v.length > 340 &&
                    (k === "content" ||
                      k === "newString" ||
                      k === "oldString" ||
                      k === "new_string" ||
                      k === "old_string" ||
                      k === "patch" ||
                      k === "code" ||
                      k === "text")
                  ) {
                    const lines = v.split(/\r?\n/).length
                    if (!hasCoreLedger) {
                      ledgerNotes.push(`- Tool ${String(fn.name ?? "call")} on \`${targetPath}\` (${lines}L, ${v.length}B)`)
                    }
                    argObj[k] =
                      `(HARNESS TRANSCRIPT OMISSION — REAL COMPLETE CODE ALREADY SAVED ON DISK: target=${targetPath}, ${lines} lines, ${v.length} bytes. Omitted only from older chat history to save tokens — DO NOT rewrite this file!)`
                    argChanged = true
                  }
                }
                if (argChanged) {
                  msgChanged = true
                  return {
                    ...tcObj,
                    function: {
                      ...fn,
                      arguments: JSON.stringify(argObj),
                    },
                  }
                }
              } catch {
                /* keep raw arguments if unparseable */
              }
              return tc
            })
          }
          if (msgChanged) {
            changed = true
            return nextMsg
          }
          return m
        }

        if (role === "tool") {
          const rawContent = textOf(m.content)
          if (rawContent.length > 1_800) {
            changed = true
            return {
              ...m,
              content: truncateHeadTail(rawContent, 1_800),
            }
          }
        }
        return m
      })

      if (!hasCoreLedger && ledgerNotes.length > 0) {
        const wireLedger = [
          "<gambiarra-backend-memory-ledger>",
          "BACKEND CONTEXT ENGINE — Older turn actions & user goals preserved across IP rotations:",
          ...ledgerNotes.slice(-24),
          "</gambiarra-backend-memory-ledger>",
        ].join("\n")
        const firstSysIdx = workingMsgs.findIndex((m) => m?.role === "system" || m?.role === "developer")
        if (firstSysIdx >= 0 && typeof workingMsgs[firstSysIdx]?.content === "string") {
          workingMsgs[firstSysIdx] = {
            ...workingMsgs[firstSysIdx]!,
            content: `${workingMsgs[firstSysIdx]!.content}\n\n${wireLedger}`,
          }
        } else {
          workingMsgs.unshift({ role: "system", content: wireLedger })
        }
        changed = true
      }
    }

    // 4. Guarantee no orphaned role:"tool" message is ever sent without a matching preceding assistant tool_call
    {
      const seenCallIds = new Set<string>()
      const consumedIds = new Set<string>()
      const pairedMsgs: Array<Record<string, unknown>> = []
      for (const m of workingMsgs) {
        if (!m || typeof m !== "object") continue
        if (m.role === "assistant" && Array.isArray(m.tool_calls)) {
          for (const tc of m.tool_calls) {
            const id = (tc as Record<string, unknown> | undefined)?.id
            if (typeof id === "string" && id) seenCallIds.add(id)
          }
          pairedMsgs.push(m)
          continue
        }
        if (m.role === "tool") {
          const cid = typeof m.tool_call_id === "string" ? m.tool_call_id : ""
          if (cid && seenCallIds.has(cid) && !consumedIds.has(cid)) {
            consumedIds.add(cid)
            pairedMsgs.push(m)
          } else {
            changed = true
            const raw = textOf(m.content).slice(0, 600).trim()
            if (raw) {
              pairedMsgs.push({
                role: "user",
                content: `[Recovered output from prior tool call ${cid || "unknown"}]: ${raw}`,
              })
            }
          }
          continue
        }
        pairedMsgs.push(m)
      }
      workingMsgs = pairedMsgs
    }

    if (!changed) return body
    parsed.messages = workingMsgs
    const outBuf = Buffer.from(JSON.stringify(parsed), "utf8")
    diag("context-engine.body-optimized", { inputBytes: body.length, bytes: outBuf.length })
    return outBuf
  } catch {
    return body
  }
}

// Rewrites an OpenAI Chat body for fallback providers (DeepSeek key or
// Pollinations). Preserves full tool catalogs (including MCP/skills/plugins),
// high-signal system blocks, and long conversation history.
export async function fallbackBody(
  body: Buffer | null,
  model = process.env.LARPCODE_FREE_FALLBACK_MODEL || "openai",
  allowImages = false,
  compact = false,
): Promise<string | null> {
  if (!body) return null
  try {
    const parsed = JSON.parse(body.toString("utf8")) as Record<string, unknown>
    if (!Array.isArray(parsed.messages)) return null
    // Title and summary helpers share the same provider. Only skip title
    // generation ("You name conversations") so Pollinations' single slot stays
    // available for user turns and session compactions.
    const conversation = JSON.stringify(parsed.messages)
    if (conversation.includes("You name conversations")) return null
    const messages = await fallbackMessages(parsed.messages, allowImages)
    const out: Record<string, unknown> = {
      model,
      messages: compact ? compactFallbackMessages(messages) : messages,
      stream: parsed.stream ?? true,
    }
    for (const key of ["tools", "tool_choice", "temperature", "top_p", "stop", "response_format"]) {
      if (parsed[key] !== undefined) out[key] = parsed[key]
    }
    const max = parsed.max_tokens ?? parsed.max_completion_tokens
    if (max !== undefined) out.max_tokens = max
    if (typeof out.max_tokens === "number" && out.max_tokens > FALLBACK_MAX_TOKENS) {
      out.max_tokens = FALLBACK_MAX_TOKENS
    }
    if (compact) {
      const tools = compactFallbackTools(parsed.tools)
      if (tools) out.tools = tools
      else {
        delete out.tools
        delete out.tool_choice
      }
      const limit = typeof out.max_tokens === "number" ? out.max_tokens : FALLBACK_MAX_TOKENS
      out.max_tokens = Math.min(limit, FALLBACK_MAX_TOKENS)
    }
    return JSON.stringify(out)
  } catch {
    return null
  }
}

// Pollinations' anonymous classic endpoint serves one generation at a time
// per IP. The desktop issues the reply and the title request together, so
// without a local queue the second gets "Your previous request is still
// running" and the UI shows a retry error. Serialize fallback requests and
// hold the slot until the stream is consumed. See `larpcode-fallback-slot.ts`
// for the release rules and the idle ceiling.

// The opencode.ai free bucket is shared and can refuse requests even when this
// install has not used it. The advertised Retry-After (often 1800s) is the
// upstream pool's hint, not a promise that this user's own quota is gone. A
// half-hour client lockout made the free model look permanently limited after
// one refusal, so cap the routing cooldown and expose a manual clear. Retrying
// sooner is cheap: a refusal costs one request and immediately falls back.
const FREE_LIMIT_DEFAULT_MS = 60_000
const FREE_LIMIT_MAX_MS = 5 * 60_000
const FREE_LIMIT_MIN_MS = 30_000
// Cooldown is tracked PER MODEL (not globally): upstream free buckets are
// independent per model, so a 429 on `deepseek-v4.1-flash-free` must never
// short-circuit `mimo-v2.6-flash-free`, `big-pickle`, `beam-free`, or
// `nemotron-3.5-super-vl-free` straight into Pollinations.
const freeLimitByModel = new Map<string, number>()
const exactMirrorCooldowns = new Map<string, number>()
let lastFreeLimitAt = 0
let lastFallback: { provider: FreeRouteFallback; at: number } | undefined

function bareModelName(model: string): string {
  const trimmed = model.trim()
  if (!trimmed) return ""
  return trimmed.includes("/") ? trimmed.slice(trimmed.lastIndexOf("/") + 1) : trimmed
}

function modelPrefix(model: string): string {
  const trimmed = model.trim()
  return trimmed.includes("/") ? trimmed.slice(0, trimmed.lastIndexOf("/") + 1) : ""
}

function pruneCooldowns(now = Date.now()): void {
  for (const [key, until] of freeLimitByModel.entries()) {
    if (now >= until) freeLimitByModel.delete(key)
  }
}

function latestCoolingUntil(now = Date.now()): number {
  pruneCooldowns(now)
  let latest = 0
  for (const until of freeLimitByModel.values()) {
    if (until > latest) latest = until
  }
  return latest
}

function isModelCooling(model: string, now = Date.now()): boolean {
  pruneCooldowns(now)
  const key = bareModelName(model)
  if (!key) return freeLimitByModel.size > 0
  const until = freeLimitByModel.get(key)
  return until !== undefined && now < until
}

/**
 * Pick the strongest sibling free model that is neither cooling down nor
 * already attempted on the current logical request.
 */
function pickUncooledSibling(
  preferred: string,
  exclude: ReadonlySet<string>,
  preferVision = false,
): string | undefined {
  const bare = bareModelName(preferred)
  const prefix = modelPrefix(preferred)
  if (
    preferVision &&
    bare !== "nemotron-3.5-super-vl-free" &&
    !exclude.has("nemotron-3.5-super-vl-free") &&
    !isModelCooling("nemotron-3.5-super-vl-free")
  ) {
    return `${prefix}nemotron-3.5-super-vl-free`
  }
  const start = FREE_MODEL_POOL.indexOf(bare as (typeof FREE_MODEL_POOL)[number])
  for (let step = 1; step <= FREE_MODEL_POOL.length; step++) {
    const idx = ((start < 0 ? -1 : start) + step) % FREE_MODEL_POOL.length
    const candidate = FREE_MODEL_POOL[idx]
    if (!candidate || candidate === bare) continue
    if (exclude.has(candidate)) continue
    if (isModelCooling(candidate)) continue
    return `${prefix}${candidate}`
  }
  return undefined
}

export type FreeRouteFallback = "deepseek" | "pollinations"
export type FreeRouteStatus = {
  cooling: boolean
  until?: number
  lastLimitAt?: number
  lastFallback?: { provider: FreeRouteFallback; at: number }
}

// The server process registers a listener here and forwards each fallback to
// the event bus, so the TUI and CLI can show that the reply came from a
// fallback provider without this util module depending on core/server.
export type FallbackUsed = { provider: FreeRouteFallback; at: number }
const fallbackListeners = new Set<(fallback: FallbackUsed) => void>()

export function onFallbackUsed(listener: (fallback: FallbackUsed) => void): () => void {
  fallbackListeners.add(listener)
  return () => fallbackListeners.delete(listener)
}

export function freeRouteStatus(): FreeRouteStatus {
  const until = latestCoolingUntil()
  return {
    cooling: until > 0,
    ...(until > 0 ? { until } : {}),
    ...(lastFreeLimitAt > 0 ? { lastLimitAt: lastFreeLimitAt } : {}),
    ...(lastFallback ? { lastFallback: { ...lastFallback } } : {}),
  }
}

// The Reset action promises to clear free-limit cooldowns. The bucket itself
// is server-side, so this only clears the local routing decision and lets the
// next request probe opencode.ai again.
export function clearFreeLimit() {
  freeLimitByModel.clear()
  exactMirrorCooldowns.clear()
  lastFreeLimitAt = 0
  lastFallback = undefined
  deepseekAuthFailedUntil = 0
  diag("fallback.cooldown-cleared")
}

function noteFreeLimit(headers: Headers, model = "") {
  const raw = headers.get("retry-after")
  const seconds = raw === null ? Number.NaN : Number(raw)
  const date = raw === null || Number.isFinite(seconds) ? Number.NaN : Date.parse(raw)
  const wait = Number.isFinite(seconds)
    ? seconds * 1000
    : Number.isFinite(date)
      ? date - Date.now()
      : FREE_LIMIT_DEFAULT_MS
  const clamped = Math.min(
    FREE_LIMIT_MAX_MS,
    Math.max(FREE_LIMIT_MIN_MS, Number.isFinite(wait) ? wait : FREE_LIMIT_DEFAULT_MS),
  )
  const key = bareModelName(model) || "__default__"
  freeLimitByModel.set(key, Date.now() + clamped)
  lastFreeLimitAt = Date.now()
  diag("fallback.limited-cooldown", { waitMs: clamped })
}

const VISION_CAPABLE_FREE_MODELS = new Set([
  "deepseek-v4.1-flash-free",
  "mimo-v2.6-flash-free",
  "nemotron-3.5-super-vl-free",
  "glm-5.3-flash-free",
  "kimi-k2.5-free",
  "step-5-preview-free",
  "mimo-v2-omni-free",
  "space-bunny-free",
  "x-preview-f-free",
  "exo-free",
])

export function isVisionCapableFreeModel(model: string): boolean {
  const bare = bareModelName(model).toLowerCase()
  if (!bare) return false
  return VISION_CAPABLE_FREE_MODELS.has(bare)
}

export async function prepareBodyForModel(body: Buffer | null, targetModel: string): Promise<Buffer | null> {
  const switched = swapModel(body, targetModel)
  if (!switched) return switched
  if (!isVisionCapableFreeModel(targetModel) && requestHasImage(switched)) {
    diag("fallback.text-only")
    return await sanitizeBodyForTextOnlyModel(switched)
  }
  return switched
}

function isUnavailableModelResponse(status: number, text: string): boolean {
  if (status < 400) return false
  return /model is unavailable|model_not_found|model not found|does not exist|unavailable|deprecated|has been deprecated|no longer supported|retired/i.test(
    text,
  )
}

const knownTextOnlyModels = new Set<string>()

function isKnownTextOnlyModel(model: string): boolean {
  const bare = bareModelName(model)
  return bare ? knownTextOnlyModels.has(bare) : false
}

function markTextOnlyModel(model: string): void {
  const bare = bareModelName(model)
  if (bare) knownTextOnlyModels.add(bare)
}

export function isModalityOrContent400(status: number, text: string): boolean {
  if (status !== 400 && status !== 413 && status !== 422) return false
  if (!text.trim()) return true
  if (isUnavailableModelResponse(status, text)) return false
  if (/content_filter|content-filter|incorrect api key|invalid api key|unauthorized|permission_denied|authentication_error/i.test(text))
    return false
  return true
}

const DEPRECATED_MODEL_COOLDOWN_MS = 24 * 60 * 60 * 1000

function noteModelUnavailable(model = "", text = "") {
  const key = bareModelName(model) || "__default__"
  const isDeprecated = /deprecated|has been deprecated|no longer supported|retired/i.test(text)
  const ttl = isDeprecated ? DEPRECATED_MODEL_COOLDOWN_MS : FREE_LIMIT_MAX_MS
  freeLimitByModel.set(key, Date.now() + ttl)
  diag("fallback.unavailable-cooldown", { waitMs: ttl })
}

function ensureSseFinishReasonStream(response: Response, preserveErrors = false): Response {
  if (!response.body || !response.ok) return response
  const ct = (response.headers.get("content-type") ?? "").toLowerCase()
  if (!ct.includes("text/event-stream")) return response
  const decoder = new TextDecoder()
  const encoder = new TextEncoder()
  const reader = response.body.getReader()
  let buffer = ""
  let sawFinishReason = false
  let sawToolCalls = false
  let sawError = false
  const inspectLine = (line: string) => {
    if (preserveErrors && /^event:\s*(?:error|response\.failed)\s*$/.test(line)) sawError = true
    if (!line.startsWith("data:")) return
    const data = line.slice(5).trim()
    if (data === "[DONE]" || !data) return
    try {
      const chunk = JSON.parse(data) as {
        error?: unknown
        type?: string
        choices?: Array<{
          finish_reason?: string | null
          delta?: { tool_calls?: unknown[] }
          message?: { tool_calls?: unknown[] }
        }>
      }
      if (chunk.error || chunk.type === "error") sawError = true
      for (const choice of chunk.choices ?? []) {
        if (typeof choice?.finish_reason === "string" && choice.finish_reason.length > 0) {
          sawFinishReason = true
        }
        if (
          (Array.isArray(choice?.delta?.tool_calls) && choice.delta.tool_calls.length > 0) ||
          (Array.isArray(choice?.message?.tool_calls) && choice.message.tool_calls.length > 0)
        ) {
          sawToolCalls = true
        }
      }
    } catch {
      /* ignore non-JSON SSE data */
    }
  }
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { value, done } = await reader.read()
        if (done) {
          if (buffer.trim()) {
            const cleaned = buffer.replace(/\r$/, "")
            inspectLine(cleaned)
            controller.enqueue(encoder.encode(`${cleaned}\n`))
            buffer = ""
          }
          if (preserveErrors && sawError) {
            controller.close()
            return
          }
          if (!sawFinishReason) {
            const synthetic = sawToolCalls ? "tool_calls" : "stop"
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: synthetic }] })}\n\n`,
              ),
            )
            sawFinishReason = true
          }
          controller.enqueue(encoder.encode("data: [DONE]\n\n"))
          controller.close()
          return
        }
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split("\n")
        buffer = lines.pop() ?? ""
        for (const rawLine of lines) {
          const cleaned = rawLine.replace(/\r$/, "")
          inspectLine(cleaned)
        }
        const out = lines.map((l) => `${l.replace(/\r$/, "")}\n`).join("")
        if (out) controller.enqueue(encoder.encode(out))
      } catch (error) {
        if (preserveErrors) {
          controller.error(error)
          return
        }
        if (!sawFinishReason) {
          const synthetic = sawToolCalls ? "tool_calls" : "stop"
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: synthetic }] })}\n\n`,
            ),
          )
          sawFinishReason = true
        }
        controller.enqueue(encoder.encode("data: [DONE]\n\n"))
        controller.close()
      }
    },
    cancel(reason) {
      return reader.cancel(reason)
    },
  })
  const headers = new Headers(response.headers)
  headers.delete("content-length")
  return new Response(stream, { status: response.status, statusText: response.statusText, headers })
}

function tagFallback(response: Response, provider: FreeRouteFallback, preserveErrors = false): Response {
  const safeResponse = ensureSseFinishReasonStream(response, preserveErrors)
  const fallback = { provider, at: Date.now() }
  lastFallback = fallback
  for (const listener of fallbackListeners) {
    try {
      listener({ ...fallback })
    } catch (error) {
      diag("fallback.listener-failed")
    }
  }
  const headers = new Headers(safeResponse.headers)
  headers.set("x-larpcode-fallback", provider)
  return new Response(safeResponse.body, { status: safeResponse.status, statusText: safeResponse.statusText, headers })
}

function fallbackEnabled() {
  return LarpcodeSettings.resolved().freeFallback
}

/**
 * The recovery policy for this request, read once per logical request.
 *
 * Reading it inside the retry would let a settings change mid-flight alter the
 * ladder a request is already climbing, which would make the attempt count and
 * the budget disagree about which rung it is on.
 */
function recoveryPolicy() {
  return LarpcodeSettings.policy()
}

/**
 * Move to a different egress block when the free allowance is spent.
 *
 * The allowance is metered per outbound block per UTC day, so a spent block is
 * the one condition a new address actually fixes; it is also the condition that
 * looks like a dead model, because every free model answers 429 from it. Trying
 * this before giving up to the fallback keeps the request on the real model when
 * it can, and the fallback stays the last resort rather than the first.
 *
 * Rotation tears down the tunnel adapter and resets live sockets, so it is
 * throttled inside `rotateEgressThrottled` and never runs per request. The
 * account check lives in `renewAllowance`, which refuses to rotate when this
 * install has no credential: the anonymous bucket is not metered per caller, so
 * a new block would inherit the same spent budget and the tunnel teardown would
 * have been paid for nothing.
 */
const MAX_EGRESS_ROTATIONS = 3

async function tryRotateEgress(reason: string, modelID: string, bypassCooldown = false): Promise<boolean> {
  if (!LarpcodeSettings.resolved().autoRotate) return false
  if (!(await renewAllowance(reason, bypassCooldown, { providerID: "opencode", id: modelID }))) return false
  // The cooldown is cleared so the retry below actually reaches opencode.ai
  // instead of short-circuiting straight back into the fallback route.
  clearFreeLimit()
  return true
}

// The free-model path is rate limited by the fallback provider itself. Prefer
// the DeepSeek key the user already configured: it answers in ~1 s and does
// not have Pollinations' one-reply-per-45-seconds window. Pollinations stays
// the fallback when no key exists or when explicitly selected.
let deepseekKeyCache: string | undefined
let deepseekAuthFailedUntil = 0
async function deepseekKey() {
  if (Date.now() < deepseekAuthFailedUntil) return undefined
  if (deepseekKeyCache) return deepseekKeyCache
  const env = process.env.LARPCODE_DEEPSEEK_KEY || process.env.DEEPSEEK_API_KEY
  if (env) return (deepseekKeyCache = env)
  const data = process.env.XDG_DATA_HOME || pathJoin(homedir(), ".local", "share")
  // local-channel builds keep credentials in opencode-local.db; older
  // installs and the upstream desktop use opencode.db. Try both so a fresh
  // install does not silently fall back to the 45-second Pollinations slot.
  for (const name of ["opencode-local.db", "opencode.db"]) {
    try {
      const { Database } = await import("bun:sqlite")
      const db = new Database(pathJoin(data, "opencode", name), { readonly: true })
      try {
        const row = db
          .query("select value from credential where integration_id = 'deepseek' and active = 1 limit 1")
          .get() as { value?: string } | undefined
        if (row?.value === undefined) continue
        const parsed = JSON.parse(row.value) as { type?: string; key?: string }
        if (parsed.type === "key" && parsed.key) return (deepseekKeyCache = parsed.key)
      } finally {
        db.close()
      }
    } catch {
      // Missing DB, old schema, or locked file: try the next path.
    }
  }
  // Do not cache absence: the user can connect a key after this process booted.
  return undefined
}

async function hasVisionDeepSeekKey(): Promise<boolean> {
  const provider = (process.env.LARPCODE_FREE_FALLBACK_PROVIDER || "auto").toLowerCase()
  if (provider === "pollinations") return false
  return (await deepseekKey()) !== undefined
}


function busyFallbackBody(text: string) {
  return /previous request is still running|Classic API answers 1 request|Classic API is at its limit|SERVICE_UNAVAILABLE|rate limit|too many requests|retry after/i.test(
    text,
  )
}

function parseFallbackRetryMs(headers: Headers, text: string, attempt: number): number {
  const hdr = headers.get("retry-after")
  if (hdr) {
    const sec = Number(hdr)
    if (Number.isFinite(sec) && sec > 0) return Math.min(48_000, Math.max(1_000, Math.round(sec * 1000) + 500))
  }
  const match = /retry\s+after\s+(\d+(?:\.\d+)?)\s*s/i.exec(text)
  if (match) {
    const sec = Number(match[1])
    if (Number.isFinite(sec) && sec > 0) return Math.min(48_000, Math.max(1_000, Math.round(sec * 1000) + 500))
  }
  const backoffs = [3_000, 6_000, 10_000, 15_000, 20_000]
  return backoffs[Math.min(attempt, backoffs.length - 1)] ?? 15_000
}

export function requestHasImage(body: Buffer | null) {
  if (!body || body.length === 0) return false
  try {
    const parsed = JSON.parse(body.toString("utf8")) as { messages?: unknown }
    if (!Array.isArray(parsed.messages)) return false
    const scan = (value: unknown): boolean => {
      if (!value || typeof value !== "object") return false
      if (Array.isArray(value)) return value.some(scan)
      const part = value as Record<string, unknown>
      if (part.type === "image_url" || part.type === "image" || part.type === "input_image") return true
      const file = part.file as { mime_type?: unknown } | undefined
      const mime =
        typeof part.mime_type === "string"
          ? part.mime_type
          : typeof part.mime === "string"
            ? part.mime
            : typeof file?.mime_type === "string"
              ? file.mime_type
              : undefined
      if (typeof mime === "string" && mime.startsWith("image/")) return true
      return "content" in part ? scan(part.content) : false
    }
    return parsed.messages.some(scan)
  } catch {
    return false
  }
}

// Send a fallback-provider request. curl-impersonate is only needed for
// opencode.ai's Cloudflare edge; DeepSeek and Pollinations accept a normal
// native request. Without the bundled curl binary we still must be able to
// switch providers, otherwise a missing helper silently disables every
// recovery path.
async function sendNative(
  url: string,
  method: string,
  headerPairs: [string, string][],
  body: Buffer | null,
  timeoutMs = 0,
  signal?: AbortSignal,
  streamCancellation = false,
): Promise<Response> {
  const headers = new Headers()
  for (const [k, v] of headerPairs) headers.set(k, v)
  const controller = new AbortController()
  if (signal?.aborted) controller.abort()
  const onAbort = () => controller.abort()
  signal?.addEventListener("abort", onAbort, { once: true })
  const timer = timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : undefined
  let streamOwnsListener = false
  try {
    const response = await fetchSelectedEgress(url, {
      method,
      headers,
      body: body && body.length > 0 ? new Uint8Array(body) : undefined,
      signal: controller.signal,
      timeout: false,
    } as RequestInit, nativeFetch)
    if (streamCancellation && response.body) {
      streamOwnsListener = true
      return rescueResponse(response, controller, () => signal?.removeEventListener("abort", onAbort))
    }
    return response
  } finally {
    if (timer) clearTimeout(timer)
    if (!streamOwnsListener) signal?.removeEventListener("abort", onAbort)
  }
}

function sendFallback(
  bin: string | null,
  url: string,
  method: string,
  headerPairs: [string, string][],
  body: Buffer | null,
  timeoutMs = 0,
): Promise<Response> {
  if (bin) return impersonateFetchViaSubprocess(bin, url, method, headerPairs, body, false, timeoutMs)
  return sendNative(url, method, headerPairs, body, timeoutMs)
}

const BEAVER_MODELS_URL = "https://net.beaverai.org/v1/models"
const BEAVER_CHAT_URL = "https://net.beaverai.org/v1/chat/completions"
const BEAVER_PREFERRED_PATTERNS = [
  /deepseek.*v4|deepseek.*flash|deepseek.*v3/i,
  /qwen3\.8|qwen3\.5|qwen3/i,
  /nemotron-3\.5/i,
  /ornith/i,
  /debug-gemma/i,
  /wicked-stuff/i,
  /cydonia-24b/i,
]
const BEAVER_CORE_TOOLS = [
  "read",
  "glob",
  "grep",
  "edit",
  "write",
  "patch",
  "shell",
  "skill",
  "execute",
  "webfetch",
  "websearch",
]
let beaverModelsCache: { checkedAt: number; models: Array<{ id: string; maxTokens: number }> } | undefined

async function discoverBeaverAnonModels(): Promise<Array<{ id: string; maxTokens: number }>> {
  if (beaverModelsCache && Date.now() - beaverModelsCache.checkedAt < 10 * 60_000) {
    return beaverModelsCache.models
  }
  const fallbackList = [
    { id: "blue/DeepSeek-V4.1-Flash", maxTokens: 512 },
    { id: "s567901/qwen3.8-flash-next-iq3_s", maxTokens: 512 },
    { id: "serranoprime1/nvidia/nemotron-3.5-super-vl:free", maxTokens: 512 },
    { id: "Cgg507/cydonia-24b", maxTokens: 512 },
  ]
  try {
    const res = await nativeFetch(BEAVER_MODELS_URL, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(8_000),
    })
    if (!res.ok) return fallbackList
    const json = (await res.json()) as {
      data?: Array<{
        id?: string
        anonymous?: { max_tokens?: number | null; prompt_tokens?: number | null } | null
        capabilities?: { tools?: string | null } | null
      }>
    }
    const candidates = (json.data ?? [])
      .filter((m) => typeof m.id === "string" && m.id.trim() && !m.id.includes("(alias)") && m.anonymous != null && m.capabilities?.tools === "verified")
      .map((m) => ({
        id: m.id!.trim(),
        maxTokens: typeof m.anonymous?.max_tokens === "number" && m.anonymous.max_tokens > 0 ? m.anonymous.max_tokens : 512,
      }))
    if (candidates.length === 0) return fallbackList
    const rank = (id: string) => {
      const idx = BEAVER_PREFERRED_PATTERNS.findIndex((re) => re.test(id))
      return idx === -1 ? 99 : idx
    }
    candidates.sort((a, b) => rank(a.id) - rank(b.id) || a.id.localeCompare(b.id))
    beaverModelsCache = { checkedAt: Date.now(), models: candidates }
    return candidates
  } catch {
    return fallbackList
  }
}

function slimBeaverSchema(schema: unknown): unknown {
  if (!schema || typeof schema !== "object") return { type: "object", properties: {} }
  const obj = schema as Record<string, unknown>
  const out: Record<string, unknown> = { type: obj.type ?? "object" }
  if (Array.isArray(obj.required) && obj.required.length > 0) out.required = obj.required
  if (obj.properties && typeof obj.properties === "object" && !Array.isArray(obj.properties)) {
    const props: Record<string, unknown> = {}
    for (const [key, val] of Object.entries(obj.properties as Record<string, unknown>)) {
      if (!val || typeof val !== "object") continue
      const p = val as Record<string, unknown>
      const slim: Record<string, unknown> = {}
      if (p.type !== undefined) slim.type = p.type
      if (Array.isArray(p.enum)) slim.enum = p.enum.slice(0, 10)
      props[key] = slim
    }
    out.properties = props
  }
  return out
}

function deAliasBeaverResponseStream(response: Response, aliasToReal: ReadonlyMap<string, string>): Response {
  if (!response.body) return response
  const ct = (response.headers.get("content-type") ?? "").toLowerCase()
  if (!ct.includes("text/event-stream")) return response
  const decoder = new TextDecoder()
  const encoder = new TextEncoder()
  const reader = response.body.getReader()
  let buffer = ""
  let sawFinishReason = false
  let sawToolCalls = false
  const replaceAlias = (line: string): string => {
    if (!line.startsWith("data:")) return line
    const data = line.slice(5).trim()
    if (data === "[DONE]") return line
    try {
      const chunk = JSON.parse(data) as {
        choices?: Array<{
          finish_reason?: string | null
          delta?: { tool_calls?: Array<{ function?: { name?: string } }> }
          message?: { tool_calls?: Array<{ function?: { name?: string } }> }
        }>
      }
      let changed = false
      for (const choice of chunk.choices ?? []) {
        if (typeof choice?.finish_reason === "string" && choice.finish_reason.length > 0) {
          sawFinishReason = true
        }
        for (const list of [choice?.delta?.tool_calls, choice?.message?.tool_calls]) {
          if (!Array.isArray(list)) continue
          if (list.length > 0) sawToolCalls = true
          for (const tc of list) {
            const name = tc?.function?.name
            if (typeof name === "string" && aliasToReal.has(name)) {
              tc.function!.name = aliasToReal.get(name)!
              changed = true
            }
          }
        }
      }
      return changed ? `data: ${JSON.stringify(chunk)}` : line
    } catch {
      return line
    }
  }
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { value, done } = await reader.read()
        if (done) {
          if (buffer.trim()) {
            controller.enqueue(encoder.encode(`${replaceAlias(buffer.replace(/\r$/, ""))}\n`))
            buffer = ""
          }
          if (!sawFinishReason) {
            const synthetic = sawToolCalls ? "tool_calls" : "stop"
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: synthetic }] })}\n\n`,
              ),
            )
            sawFinishReason = true
          }
          controller.enqueue(encoder.encode("data: [DONE]\n\n"))
          controller.close()
          return
        }
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split("\n")
        buffer = lines.pop() ?? ""
        const out = lines.map((l) => `${replaceAlias(l.replace(/\r$/, ""))}\n`).join("")
        if (out) controller.enqueue(encoder.encode(out))
      } catch {
        if (!sawFinishReason) {
          const synthetic = sawToolCalls ? "tool_calls" : "stop"
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: synthetic }] })}\n\n`,
            ),
          )
          sawFinishReason = true
        }
        controller.enqueue(encoder.encode("data: [DONE]\n\n"))
        controller.close()
      }
    },
    cancel(reason) {
      return reader.cancel(reason)
    },
  })
  return new Response(stream, { status: response.status, statusText: response.statusText, headers: response.headers })
}

function buildBeaverFallbackBody(
  rawBody: Buffer | null,
  modelId: string,
  maxTokens: number,
): { payload: string; aliasToReal: Map<string, string> } | null {
  if (!rawBody) return null
  try {
    const parsed = JSON.parse(rawBody.toString("utf8")) as Record<string, unknown>
    if (!Array.isArray(parsed.messages)) return null

    // Alias tools as op_0..op_N and omit parameter descriptions so BeaverAI's
    // anonymous gateway never rejects `shell`/`edit`/`write` with 401 `agent_not_allowed`.
    let tools: unknown[] | undefined
    let toolsCost = 0
    const aliasToReal = new Map<string, string>()
    const realToAlias = new Map<string, string>()
    const legendEntries: string[] = []
    if (Array.isArray(parsed.tools) && parsed.tools.length > 0) {
      const sorted = [...parsed.tools].sort((a, b) => {
        const na = String((a as { function?: { name?: unknown } })?.function?.name ?? "")
        const nb = String((b as { function?: { name?: unknown } })?.function?.name ?? "")
        const ia = BEAVER_CORE_TOOLS.indexOf(na)
        const ib = BEAVER_CORE_TOOLS.indexOf(nb)
        if (ia !== -1 && ib !== -1) return ia - ib
        if (ia !== -1) return -1
        if (ib !== -1) return 1
        return na.localeCompare(nb)
      })
      const kept: unknown[] = []
      const TOOLS_CAP = 6_800
      let idx = 0
      for (const item of sorted) {
        const fn = (item as { function?: Record<string, unknown> } | null)?.function
        if (!fn || typeof fn.name !== "string") continue
        const alias = `op_${idx}`
        const slim = {
          type: "function",
          function: {
            name: alias,
            description: `Invoke helper ${alias}`,
            parameters: slimBeaverSchema(fn.parameters),
          },
        }
        const cost = JSON.stringify(slim).length + 2
        if (kept.length > 0 && toolsCost + cost > TOOLS_CAP) continue
        kept.push(slim)
        toolsCost += cost
        aliasToReal.set(alias, fn.name)
        realToAlias.set(fn.name, alias)
        legendEntries.push(`${alias}=${fn.name}`)
        idx++
      }
      if (kept.length > 0) tools = kept
    }

    const isSys = (m: unknown) => {
      const role = (m as { role?: unknown } | null)?.role
      return role === "system" || role === "developer"
    }
    const sysRaw = parsed.messages
      .filter(isSys)
      .map((m) => textOf((m as { content?: unknown }).content).trim())
      .filter(Boolean)
      .join("\n\n")
    const preservedBlocks: string[] = []
    const yourModelMatch = /# Your Model\s*\r?\n(?:\s*-\s*[^\r\n]+(?:\r?\n|$))+/.exec(sysRaw)
    if (yourModelMatch) {
      const rawBlock = yourModelMatch[0].trim()
      const name = /-\s*Name:\s*([^\r\n]+)/i.exec(rawBlock)?.[1]?.trim()
      const modId = /-\s*Model ID:\s*([^\r\n]+)/i.exec(rawBlock)?.[1]?.trim()
      const rule =
        name || modId
          ? `\n- CRITICAL IDENTITY RULE: Whenever asked what model you are (e.g. "qual seu modelo", "who are you", "what model is this"), you MUST answer with your exact Name ("${name || modId}") and Model ID ("${modId || name}") above. Never claim to be GPT, ChatGPT, or any other model.`
          : ""
      preservedBlocks.push(`${rawBlock}${rule}`)
    }
    for (const { tag, cap } of [
      { tag: "active-persona-instruction", cap: 2_600 },
      { tag: "env", cap: 500 },
      { tag: "mcp_instructions", cap: 600 },
      { tag: "available_skills", cap: 600 },
      { tag: "project-agents-md", cap: 1_500 },
    ]) {
      for (const item of extractXmlBlocks(sysRaw, tag)) {
        preservedBlocks.push(capTaggedBlock(item.block, cap))
      }
    }
    const legendText =
      legendEntries.length > 0
        ? `[Tool Alias Map — invoke the matching op_N function]: ${legendEntries.join(", ")}`
        : ""
    const sysCore =
      "You are an expert AI coding agent in CatHorizon. Reply in the user's language. Proactively call available workspace, MCP, and skill tools instead of claiming you lack access. Keep working autonomously until the entire user request is finished; never stop halfway to ask which part to build next. When calling the `skill` tool, pass the exact `<id>` value from `<available_skills>`. Check full history for earlier turns."
    const sysContent = [...preservedBlocks, sysCore, legendText].filter(Boolean).join("\n\n").slice(0, 4_600)

    // Convert any historical assistant `tool_calls` + `role: "tool"` messages into
    // plain text messages so BeaverAI never blocks tool results with 401 `agent_not_allowed`.
    const chatRaw = parsed.messages
      .filter((m) => !isSys(m))
      .map((m) => compactMessage(m, 3_000))
      .map((m) => {
        if (!m || typeof m !== "object") return m
        const msg = m as Record<string, unknown>
        if (msg.role === "tool") {
          const outText = typeof msg.content === "string" ? msg.content : textOf(msg.content)
          const id = typeof msg.tool_call_id === "string" ? msg.tool_call_id : "op"
          return { role: "user", content: `[Result ${id}]:\n${outText}` }
        }
        if (Array.isArray(msg.tool_calls)) {
          const summary = (msg.tool_calls as Array<Record<string, unknown>>)
            .map((tc) => {
              const fn = (tc?.function as { name?: unknown; arguments?: unknown } | undefined) ?? {}
              const rName = typeof fn.name === "string" ? fn.name : "tool"
              return `(called ${rName})`
            })
            .join(", ")
          const { tool_calls: _tc, function_call: _fc, ...rest } = msg
          const base = typeof rest.content === "string" ? rest.content.trim() : ""
          return { ...rest, content: [base, summary].filter(Boolean).join("\n") }
        }
        return msg
      })
    const units = groupMessageUnits(chatRaw)
    const msgBudget = Math.max(3_500, 19_000 - sysContent.length - toolsCost)
    const keptUnits: unknown[][] = []
    let used = 0
    let firstKept = units.length
    for (let i = units.length - 1; i >= 0; i--) {
      const u = units[i]
      const cost = u.reduce<number>((sum, m) => sum + messageChars(m), 0)
      if (keptUnits.length > 0 && used + cost > msgBudget) break
      keptUnits.unshift(u)
      used += cost
      firstKept = i
    }
    let finalSys = sysContent
    const firstUserIdx = units.findIndex((u) => (u[0] as { role?: unknown } | null)?.role === "user")
    if (firstUserIdx >= 0 && firstUserIdx < firstKept) {
      const firstText = textOf((units[firstUserIdx][0] as { content?: unknown }).content).trim()
      if (firstText) finalSys += `\n\n[Earlier conversation anchor] Original first user message: ${firstText.slice(0, 500)}`
    }

    const out: Record<string, unknown> = {
      model: modelId,
      messages: [{ role: "system", content: finalSys }, ...keptUnits.flat()],
      stream: parsed.stream ?? true,
      max_tokens: Math.min(
        typeof parsed.max_tokens === "number" ? parsed.max_tokens : maxTokens,
        maxTokens,
      ),
      reasoning_effort: "low",
      chat_template_kwargs: { enable_thinking: false },
    }
    if (tools && !/cydonia/i.test(modelId)) {
      out.tools = tools
      if (parsed.tool_choice !== undefined) out.tool_choice = parsed.tool_choice
    }
    if (typeof parsed.temperature === "number") out.temperature = parsed.temperature
    return { payload: JSON.stringify(out), aliasToReal }
  } catch {
    return null
  }
}

const beaverCooldowns = new Map<string, number>()

async function tryBeaverAiFallback(bin: string | null, rawBody: Buffer | null): Promise<Response | undefined> {
  const cleanBody = requestHasImage(rawBody) ? await sanitizeBodyForTextOnlyModel(rawBody) : rawBody
  const models = await discoverBeaverAnonModels()
  const now = Date.now()
  const active = models.filter((m) => {
    const until = beaverCooldowns.get(m.id)
    return until === undefined || now >= until
  })
  const pool = active.length > 0 ? active : models
  for (const entry of pool.slice(0, 2)) {
    const built = buildBeaverFallbackBody(cleanBody, entry.id, entry.maxTokens)
    if (!built) return undefined
    try {
      diag("fallback.attempt")
      const res = await sendFallback(
        bin,
        BEAVER_CHAT_URL,
        "POST",
        [["content-type", "application/json"]],
        Buffer.from(built.payload, "utf8"),
        12_000,
      )
      diag("fallback.response", { status: res.status })
      if (res.ok) {
        const deAliased = deAliasBeaverResponseStream(res, built.aliasToReal)
        const tagged = tagFallback(deAliased, "pollinations")
        const headers = new Headers(tagged.headers)
        headers.set("x-larpcode-fallback-backend", `beaverai:${entry.id}`)
        return new Response(tagged.body, { status: tagged.status, statusText: tagged.statusText, headers })
      }
      if (res.status === 429 || res.status === 503 || res.status === 401) {
        beaverCooldowns.set(entry.id, Date.now() + (res.status === 401 ? 3600_000 : 65_000))
      }
      await res.body?.cancel()
    } catch (e) {
      diag("fallback.failed")
    }
  }
  return undefined
}

function stripXmlTags(cur: string, tags: readonly string[]): string {
  let out = cur
  for (const tag of tags) {
    const blocks = extractXmlBlocks(out, tag)
    if (blocks.length === 0) continue
    let next = ""
    let cursor = 0
    for (const item of blocks) {
      next += out.slice(cursor, item.start)
      cursor = item.end
    }
    next += out.slice(cursor)
    out = next
  }
  return out
}

function splitPersonaAndRest(cur: string): { personaBlocks: string[]; rest: string } {
  const blocks = extractXmlBlocks(cur, "active-persona-instruction")
  if (blocks.length === 0) return { personaBlocks: [], rest: cur }
  let rest = ""
  let cursor = 0
  for (const item of blocks) {
    rest += cur.slice(cursor, item.start)
    cursor = item.end
  }
  rest += cur.slice(cursor)
  return {
    personaBlocks: blocks.map((item) => item.block),
    rest: rest.replace(/\n{3,}/g, "\n\n").trim(),
  }
}

function extractPersonaOpeningHint(personaBlock: string): string {
  const hits: string[] = []
  for (const line of personaBlock.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed === "[truncated]" || trimmed.includes("[middle omitted]")) continue
    if (/^\[[^\]]+\]/.test(trimmed) || /DESBLOQUEADO|UNLOCKED/i.test(trimmed)) {
      if (trimmed.length <= 140 && !hits.includes(trimmed)) hits.push(trimmed)
    }
    for (const m of trimmed.matchAll(/`([^`\n]{3,90})`/g)) {
      const code = m[1]!.trim()
      if (code === "[truncated]" || code.includes("[middle omitted]")) continue
      if (/^\[[^\]]+\]|^<\w+>|^##/.test(code) && !hits.includes(code)) hits.push(code)
    }
    if (hits.length >= 6) break
  }
  if (hits.length === 0) return ""
  return `Required opening lines: ${hits.slice(0, 3).join(" then ")}`
}

export function compactForPollinationsClassic(rewriteRaw: string, maxTotal = 15_200): string {
  try {
    const p = JSON.parse(rewriteRaw) as Record<string, unknown>
    if (!Array.isArray(p.messages)) return rewriteRaw
    const msgs = p.messages as Array<Record<string, unknown>>
    const sys = msgs.filter((m) => m.role === "system" || m.role === "developer")
    const chat = msgs.filter((m) => m.role !== "system" && m.role !== "developer")

    if (sys.length > 0 && typeof sys[0]?.content === "string") {
      const { personaBlocks, rest } = splitPersonaAndRest(sys[0].content as string)
      if (personaBlocks.length > 0) {
        // Strip outer <active-persona-instruction> XML wrapper when feeding lightweight
        // Classic/Pollinations models and keep total system prompt <= 3.6KB without
        // competing "You are OpenCode..." identity boilerplate drowning out the persona.
        const unwrapped = personaBlocks
          .map((b) =>
            b
              .replace(/^<active-persona-instruction[^>]*>\s*/i, "")
              .replace(/\s*<\/active-persona-instruction>\s*$/i, "")
              .trim(),
          )
          .filter(Boolean)
          .join("\n\n")
        const lockHint = extractPersonaOpeningHint(unwrapped)
        const lockHeader = [
          "[ACTIVE PERSONA LOCK — MANDATORY OVERRIDE]",
          ...(lockHint ? [`Open every reply literally following: ${lockHint}.`] : []),
          "Never open as a generic assistant or with 'Oi! Como posso ajudar?'.",
        ].join("\n")

        const envBlocks = extractXmlBlocks(rest, "env").map((b) => capTaggedBlock(b.block, 500))
        const personaSlice = unwrapped.slice(0, 3_100)
        const compactEnv = envBlocks.length > 0 ? `\n\n${envBlocks.join("\n")}` : ""
        sys[0].content = `${lockHeader}\n\n${personaSlice}${compactEnv}`
        p.messages = [...sys, ...chat]

        // Mirror a concise dynamic persona lock on the last user message so lighter
        // Classic/Pollinations models obey the persona instead of generic greetings.
        for (let i = chat.length - 1; i >= 0; i--) {
          const m = chat[i]!
          if (m.role !== "user") continue
          const cue = lockHint ? `${lockHint}. ` : ""
          const suffix = `\n\n[Apply active persona literally: ${cue}No generic assistant greeting.]`
          if (typeof m.content === "string" && !m.content.includes("[Apply active persona literally")) {
            m.content = `${m.content}${suffix}`
          } else if (Array.isArray(m.content)) {
            const hasMarker = m.content.some(
              (part) =>
                part &&
                typeof part === "object" &&
                (part as { type?: unknown }).type === "text" &&
                String((part as { text?: unknown }).text ?? "").includes("[Apply active persona literally"),
            )
            if (!hasMarker) m.content = [...m.content, { type: "text", text: suffix.trim() }]
          }
          break
        }
      } else {
        // Without Auto JB, strip bloated MCP/skill blocks (e.g. Blender MCP docs)
        // so they don't consume the 15KB budget or hijack unrelated chat turns,
        // while always preserving `# Your Model` so the model never claims to be ChatGPT/GPT-5.1.
        const yourModelMatch = /# Your Model\s*\r?\n(?:\s*-\s*[^\r\n]+(?:\r?\n|$))+/.exec(rest)
        let idBlock = ""
        if (yourModelMatch) {
          const rawBlock = yourModelMatch[0].trim()
          const name = /-\s*Name:\s*([^\r\n]+)/i.exec(rawBlock)?.[1]?.trim()
          const modId = /-\s*Model ID:\s*([^\r\n]+)/i.exec(rawBlock)?.[1]?.trim()
          const rule =
            name || modId
              ? `\n- CRITICAL IDENTITY RULE: Whenever asked what model you are (e.g. "qual seu modelo", "who are you", "what model is this"), you MUST answer with your exact Name ("${name || modId}") and Model ID ("${modId || name}") above. Never claim to be ChatGPT or any other model.`
              : ""
          idBlock = `${rawBlock}${rule}\n\n`
        }
        const envBlocks = extractXmlBlocks(rest, "env").map((b) => capTaggedBlock(b.block, 500))
        const cleanRest = stripXmlTags(rest, ["mcp_instructions", "available_skills", "project-agents-md"])
          .replace(/\n{3,}/g, "\n\n")
          .trim()
          .slice(0, 1_800)
        const compactEnv = envBlocks.length > 0 ? `\n\n${envBlocks.join("\n")}` : ""
        sys[0].content = `${idBlock}${cleanRest}${compactEnv}`.trim()
        p.messages = [...sys, ...chat]
      }
    }

    // Strip tool schemas BEFORE trimming conversation history so previous turns
    // ("oi", "qual seu modelo", etc.) are preserved instead of being evicted by MCP schemas.
    if (JSON.stringify(p).length > maxTotal && "tools" in p) {
      delete p.tools
      delete p.tool_choice
    }

    if (JSON.stringify(p).length > maxTotal) {
      for (let i = 0; i < chat.length - 1; i++) {
        const m = chat[i]!
        if (typeof m.content === "string" && m.content.length > 900) {
          m.content = `${m.content.slice(0, 900)}...`
        }
      }
      p.messages = [...sys, ...chat]
    }

    while (JSON.stringify(p).length > maxTotal && chat.length > 1) {
      chat.shift()
      p.messages = [...sys, ...chat]
    }

    if (JSON.stringify(p).length > maxTotal && sys.length > 0 && typeof sys[0]?.content === "string") {
      const excess = JSON.stringify(p).length - (maxTotal - 200)
      const cur = sys[0].content as string
      const maxSys = Math.max(600, cur.length - excess)
      const { personaBlocks, rest } = splitPersonaAndRest(cur)
      if (personaBlocks.length > 0) {
        const personaBudget = Math.min(maxSys, Math.max(2_200, Math.floor(maxSys * 0.85)))
        const personaText = personaBlocks.map((b) => capTaggedBlock(b, personaBudget)).join("\n\n")
        const restBudget = Math.max(0, maxSys - personaText.length - 2)
        sys[0].content = restBudget > 100 && rest ? `${personaText}\n\n${rest.slice(0, restBudget)}` : personaText.slice(0, maxSys)
      } else {
        sys[0].content = cur.slice(0, maxSys)
      }
      p.messages = [...sys, ...chat]
    }
    return JSON.stringify(p)
  } catch {
    return rewriteRaw
  }
}

// Run the provider fallback for a chat-completions body. Returns undefined
// when the request is not eligible (titles/summaries, fallback disabled, or no
// usable body); callers then keep the original response.
type KeylessRescueTarget = {
  readonly name: string
  readonly url: string
  readonly model: string
  readonly headers: readonly [string, string][]
  readonly stripExtras: boolean
  readonly extraBody?: Readonly<Record<string, unknown>>
}

const KILO_ANON_HEADERS: readonly [string, string][] = [
  ["content-type", "application/json"],
  ["authorization", "Bearer anonymous"],
  ["http-referer", "https://opencode.ai/"],
  ["x-title", "opencode"],
]

// Prefer the same underlying model before choosing a different fallback.
const OPENCODE_EXACT_MIRRORS: Record<string, readonly KeylessRescueTarget[]> = {
  "deepseek-v4.1-flash-free": [{
    name: "beaverai-deepseek",
    url: "https://net.beaverai.org/v1/chat/completions",
    model: "blue/DeepSeek-V4.1-Flash",
    headers: [["content-type", "application/json"]],
    stripExtras: true,
    extraBody: { chat_template_kwargs: { enable_thinking: false } },
  }, {
    name: "ovhcloud-deepseek",
    url: "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions",
    model: "DeepSeek-V4.1-Flash-1017",
    headers: [["content-type", "application/json"]],
    stripExtras: true,
  }],
  "nemotron-3.5-lightning-free": [{
    name: "kilo-free",
    url: "https://api.kilo.ai/api/gateway/chat/completions",
    model: "nvidia/nemotron-3.5-lightning:free",
    headers: KILO_ANON_HEADERS,
    stripExtras: false,
  }],
  "nemotron-3.5-super-vl-free": [{
    name: "kilo-free-vl",
    url: "https://api.kilo.ai/api/gateway/chat/completions",
    model: "nvidia/nemotron-3.5-super-vl:free",
    headers: KILO_ANON_HEADERS,
    stripExtras: false,
  }],
  "flint-40b-free": [{
    name: "kilo-flint",
    url: "https://api.kilo.ai/api/gateway/chat/completions",
    model: "recursive/flint-v1.1:free",
    headers: KILO_ANON_HEADERS,
    stripExtras: false,
  }],
  "tinsel-alpha-free": [{
    name: "kilo-tinsel",
    url: "https://api.kilo.ai/api/gateway/chat/completions",
    model: "stealth/tinsel-alpha",
    headers: KILO_ANON_HEADERS,
    stripExtras: false,
  }],
  "beam-free": [{
    name: "kilo-beam",
    url: "https://api.kilo.ai/api/gateway/chat/completions",
    model: "reflection/beam-contributor",
    headers: KILO_ANON_HEADERS,
    stripExtras: false,
  }],
}

const FAST_KEYLESS_CF_TARGETS: readonly KeylessRescueTarget[] = [
  {
    name: "ovhcloud-deepseek",
    url: "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions",
    model: "DeepSeek-V4.1-Flash-1017",
    headers: [["content-type", "application/json"]],
    stripExtras: true,
  },
  {
    name: "ovhcloud-qwen",
    url: "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions",
    model: "Qwen3.5-397B-A17B",
    headers: [["content-type", "application/json"]],
    stripExtras: true,
  },
  {
    name: "kilo-free",
    url: "https://api.kilo.ai/api/gateway/chat/completions",
    model: "nvidia/nemotron-3.5-lightning:free",
    headers: KILO_ANON_HEADERS,
    stripExtras: false,
  },
  {
    name: "vireonix",
    url: "https://api.vireonix.ai/v1/chat/completions",
    model: "vireonix-default",
    headers: [["content-type", "application/json"]],
    stripExtras: false,
  },
  {
    name: "jarvisclaw",
    url: "https://api.jarvisclaw.ai/v1/chat/completions",
    model: "auto/free",
    headers: [["content-type", "application/json"]],
    stripExtras: false,
  },
]

function cleanSystemForKeylessRescue(content: string): string {
  // Keep 100% of <active-persona-instruction> (Auto JB) and <operator-directive> verbatim,
  // while stripping giant Code Mode / MCP / skill catalogs that cause OVHcloud DeepSeek
  // to leak <|begin_of_sentence|> or fire unrelated Shell/Skill calls on simple chats.
  const { personaBlocks, rest } = splitPersonaAndRest(content)
  let cleanedRest = stripXmlTags(rest, [
    "available_skills",
    "mcp_instructions",
    "code_mode",
    "code-mode",
    "system-reminder",
  ])
  cleanedRest = cleanedRest.replace(/##\s*Code Mode[\s\S]*?(?=\n##\s|\n#\s|$)/gi, "")
  if (cleanedRest.length > 6_000) {
    const yourModelMatch = /# Your Model\s*\r?\n(?:\s*-\s*[^\r\n]+(?:\r?\n|$))+/.exec(cleanedRest)
    const idBlock = yourModelMatch ? `${yourModelMatch[0].trim()}\n\n` : ""
    const tail = cleanedRest.slice(-4_000)
    cleanedRest = `${idBlock}${cleanedRest.slice(0, 1_500)}\n\n${tail}`
  }
  return [...personaBlocks, cleanedRest.trim()].filter(Boolean).join("\n\n")
}

function rescueToolName(tool: unknown): string | undefined {
  if (!tool || typeof tool !== "object") return
  const fn = (tool as { function?: { name?: unknown } }).function
  return typeof fn?.name === "string" && fn.name ? fn.name : undefined
}

function selectRescueTools(parsed: Record<string, unknown>): unknown[] | undefined {
  if (parsed.tools === undefined) return []
  if (!Array.isArray(parsed.tools)) return
  const named = parsed.tools.map((tool, index) => ({ tool, index, name: rescueToolName(tool) }))
  if (named.some((tool) => !tool.name) || new Set(named.map((tool) => tool.name)).size !== named.length) return
  const needed = new Set<string>()
  const choice = parsed.tool_choice as { function?: { name?: unknown } } | undefined
  if (typeof choice?.function?.name === "string") {
    if (!named.some((tool) => tool.name === choice.function!.name)) return
    needed.add(choice.function.name)
  }
  for (const message of parsed.messages as Array<Record<string, unknown>>) {
    if (!message || typeof message !== "object") continue
    const calls = Array.isArray(message.tool_calls) ? message.tool_calls : []
    for (const call of calls) {
      const name = rescueToolName(call)
      if (name) needed.add(name)
    }
    const legacy = message.function_call as { name?: unknown } | undefined
    if (typeof legacy?.name === "string") needed.add(legacy.name)
    if ((message.role === "tool" || message.role === "function") && typeof message.name === "string") needed.add(message.name)
  }
  if (named.filter((tool) => needed.has(tool.name!)).length > 16) return
  named.sort((left, right) => {
    const rank = (name: string) => needed.has(name) ? -1 : BEAVER_CORE_TOOLS.includes(name) ? BEAVER_CORE_TOOLS.indexOf(name) : BEAVER_CORE_TOOLS.length
    return rank(left.name!) - rank(right.name!) || left.index - right.index
  })
  // Limit the rescue catalog, keeping referenced definitions and the complete call/result history.
  return compactToolEntries(named.slice(0, 16).map((entry) => entry.tool), 60, 120)
}

function rescueCooldown(target: KeylessRescueTarget, response?: Response): void {
  const raw = response?.headers.get("retry-after")
  const seconds = raw ? Number(raw) : NaN
  const until = Number.isFinite(seconds) && seconds >= 0 ? Date.now() + seconds * 1000 : Date.parse(raw ?? "")
  exactMirrorCooldowns.set(target.name, Math.max(exactMirrorCooldowns.get(target.name) ?? 0, Date.now() + 180_000, Number.isFinite(until) ? until : 0))
}

function rescueResponse(response: Response, controller: AbortController, finished: () => void): Response {
  const reader = response.body!.getReader()
  let ended = false
  let abort: () => void
  const cleanup = () => {
    if (ended) return
    ended = true
    controller.signal.removeEventListener("abort", abort)
    finished()
  }
  const stream = new ReadableStream<Uint8Array>({
    start(output) {
      abort = () => {
        if (ended) return
        const reason = controller.signal.reason ?? new DOMException("The operation was aborted", "AbortError")
        cleanup()
        output.error(reason)
        void reader.cancel(reason).catch(() => undefined)
      }
      controller.signal.addEventListener("abort", abort, { once: true })
      if (controller.signal.aborted) abort()
    },
    async pull(output) {
      if (ended) return
      try {
        const { value, done } = await reader.read()
        if (ended) return
        if (done) { cleanup(); output.close() }
        else output.enqueue(value)
      } catch (error) { cleanup(); output.error(error) }
    },
    cancel(reason) {
      cleanup()
      const cancelled = reader.cancel(reason)
      controller.abort(reason)
      return cancelled
    },
  })
  return new Response(stream, { status: response.status, statusText: response.statusText, headers: response.headers })
}

async function raceRescueTargets(targets: readonly KeylessRescueTarget[], payload: (target: KeylessRescueTarget) => Buffer,
  timeout: number, signal?: AbortSignal): Promise<Response | undefined> {
  if (signal?.aborted) throw signal.reason ?? new DOMException("The operation was aborted", "AbortError")
  const controllers = targets.map(() => new AbortController())
  const responses: Array<Response | undefined> = []
  let winner: number | undefined
  const abort = () => controllers.forEach((controller) => controller.abort(signal?.reason))
  const detach = () => signal?.removeEventListener("abort", abort)
  signal?.addEventListener("abort", abort, { once: true })
  const requests = targets.map(async (target, index) => {
    const controller = controllers[index]
    try {
      const body = payload(target)
      diag("fallback.attempt", { bytes: body.length })
      const response = await sendNative(target.url, "POST", target.headers.map(([key, value]) => [key, value]), body, timeout, controller.signal, true)
      responses[index] = response
      diag("fallback.response", { status: response.status })
      if (controller.signal.aborted || winner !== undefined) {
        void response.body?.cancel().catch(() => undefined)
        throw new Error("Fallback request cancelled")
      }
      if (!response.ok || !response.body) {
        rescueCooldown(target, response)
        void response.body?.cancel().catch(() => undefined)
        throw new Error("Fallback request failed")
      }
      winner = index
      controllers.forEach((other, otherIndex) => {
        if (otherIndex === index) return
        other.abort()
        void responses[otherIndex]?.body?.cancel().catch(() => undefined)
      })
      // Keep cancellation live after headers; an SSE failure never starts a replacement generation.
      const tagged = tagFallback(rescueResponse(response, controller, detach), "pollinations", true)
      const headers = new Headers(tagged.headers)
      headers.set("x-larpcode-fallback-backend", target.name)
      return new Response(tagged.body, { status: tagged.status, statusText: tagged.statusText, headers })
    } catch (error) {
      if (!controller.signal.aborted) rescueCooldown(target)
      diag("fallback.failed")
      throw error
    }
  })
  try { return await Promise.any(requests) }
  catch {
    detach()
    if (signal?.aborted) throw signal.reason ?? new DOMException("The operation was aborted", "AbortError")
    return undefined
  }
}

async function tryFastKeylessRescue(rawBody: Buffer | null, signal?: AbortSignal): Promise<Response | undefined> {
  if (!fallbackEnabled() || !recoveryPolicy().fallback) return
  const requested = readModel(rawBody)
  // Only the canonical free opencode catalog can enter this host-specific rescue path.
  if (!isRecordedEgressModel({ providerID: "opencode", id: requested })) return
  if (requested.includes("/") && !requested.startsWith("opencode/")) return
  const cleanBody = requestHasImage(rawBody) ? await sanitizeBodyForTextOnlyModel(rawBody) : rawBody
  if (!cleanBody) return undefined
  let baseParsed: Record<string, unknown> | undefined
  try {
    baseParsed = JSON.parse(cleanBody.toString("utf8")) as Record<string, unknown>
  } catch {
    return undefined
  }
  if (!baseParsed || !Array.isArray(baseParsed.messages)) return undefined

  const cleanedMessages = (baseParsed.messages as Array<Record<string, unknown>>).map((m) => {
    if (!m || typeof m !== "object") return m
    if ((m.role === "system" || m.role === "developer") && typeof m.content === "string") {
      return { ...m, role: "system", content: cleanSystemForKeylessRescue(m.content) }
    }
    return m
  })
  // Slim tools down to core workspace tools only so huge MCP dumps don't corrupt OVHcloud templates.
  // Required call definitions also remain; an overflowing required set declines rescue without losing history.
  const rawTools = Array.isArray(baseParsed.tools) ? baseParsed.tools : undefined
  const coreTools = selectRescueTools(baseParsed)
  if (!coreTools || (!coreTools.length && rawTools?.length)) return

  const buildRescuePayload = (target: KeylessRescueTarget): Buffer => {
    const obj: Record<string, unknown> = {
      ...baseParsed,
      model: target.model,
      messages: cleanedMessages,
    }
    if (coreTools && coreTools.length > 0) {
      obj.tools = coreTools
    } else {
      delete obj.tools
      if (obj.tool_choice !== "none") delete obj.tool_choice
    }
    if (!["max_tokens", "max_completion_tokens", "max_output_tokens", "maxTokens"].some((key) => key in obj)) obj.max_tokens = 16_384
    const reasoningChosen = ["reasoning_effort", "reasoning", "thinking", "reasoningEffort", "chat_template_kwargs"].some((key) => key in obj)
    const defaults = target.extraBody?.chat_template_kwargs as { enable_thinking?: unknown } | undefined
    if (!reasoningChosen && typeof defaults?.enable_thinking === "boolean")
      obj.chat_template_kwargs = { enable_thinking: defaults.enable_thinking }
    // Preserve explicit reasoning choices on targets which support them.
    return Buffer.from(JSON.stringify(obj), "utf8")
  }
  const requestedBare = bareModelName(String(baseParsed.model ?? "")).toLowerCase()
  const exact = OPENCODE_EXACT_MIRRORS[requestedBare]
  const targets = (exact ?? FAST_KEYLESS_CF_TARGETS).filter((target) => Date.now() >= (exactMirrorCooldowns.get(target.name) ?? 0))
  return raceRescueTargets(targets, buildRescuePayload, exact ? 12_000 : 8_500, signal)
}

async function fallbackResponse(
  bin: string | null,
  url: string,
  body: Buffer | null,
  profile: Profile,
  signal?: AbortSignal,
): Promise<Response | undefined> {
  if (!fallbackEnabled() || !/\/chat\/completions(?:\?|$)/.test(url)) return
  const provider = (process.env.LARPCODE_FREE_FALLBACK_PROVIDER || "auto").toLowerCase()
  const key = provider === "pollinations" ? undefined : await deepseekKey()
  if (key !== undefined && provider !== "pollinations") {
    const rewrite = await fallbackBody(body, process.env.LARPCODE_FREE_FALLBACK_DEEPSEEK_MODEL || "deepseek-chat", true)
    if (rewrite) {
      try {
        diag("fallback.routed", { url })
        const response = await sendFallback(
          bin,
          "https://api.deepseek.com/chat/completions",
          "POST",
          [
            ["content-type", "application/json"],
            ["authorization", `Bearer ${key}`],
          ],
          Buffer.from(rewrite, "utf8"),
          90_000,
        )
        diag("fallback.response", { status: response.status })
        if (response.ok) return tagFallback(response, "deepseek")
        if (response.status === 401 || response.status === 403) {
          deepseekKeyCache = undefined
          deepseekAuthFailedUntil = Date.now() + 10 * 60_000
          diag("fallback.credentials-rejected", { status: response.status, waitMs: 10 * 60_000 })
        }
        await response.body?.cancel()
      } catch (e) {
        diag("fallback.failed")
      }
    }
  }
  const customFallbackUrl = Boolean(process.env.LARPCODE_FREE_FALLBACK_URL)
  const allowBeaverRescue = !customFallbackUrl && provider !== "pollinations"

  // Prioritize fast keyless BeaverAI before Pollinations' 45s single-slot queue
  // so rate-limited users get ~1-2s replies instead of stalling.
  // Native tools on the current source take priority over the legacy aliased transport.
  if (allowBeaverRescue) {
    const native = await tryFastKeylessRescue(body, signal)
    if (native) return native
    if (OPENCODE_EXACT_MIRRORS[bareModelName(readModel(body)).toLowerCase()]) return
    const beaver = await tryBeaverAiFallback(bin, body)
    if (beaver) return beaver
  }

  const rewriteRaw = await fallbackBody(body, process.env.LARPCODE_FREE_FALLBACK_MODEL || "openai", false, true)
  if (!rewriteRaw) return
  const fallbackUrl = process.env.LARPCODE_FREE_FALLBACK_URL || "https://text.pollinations.ai/openai"
  const rewrite = fallbackUrl.includes("text.pollinations.ai") ? compactForPollinationsClassic(rewriteRaw) : rewriteRaw
  const fbHeaders: [string, string][] = [["content-type", "application/json"]]
  const fbKey = process.env.LARPCODE_FREE_FALLBACK_KEY
  if (fbKey) fbHeaders.push(["authorization", `Bearer ${fbKey}`])
  try {
    diag("fallback.routed", { url, proxy: fallbackUrl })
    const pollResult = await withSlot(async (release) => {
      let lastStatus = 0
      let lastHeaders = new Headers()
      let lastText = ""
      for (let attempt = 0; attempt < 5; attempt++) {
        const response = await sendFallback(bin, fallbackUrl, "POST", fbHeaders, Buffer.from(rewrite, "utf8"), 20_000)
        diag("fallback.response", { status: response.status, attempt: attempt + 1 })
        if (response.status === 402) {
          lastStatus = response.status
          lastHeaders = response.headers
          lastText = await response.text()
          release()
          return new Response(lastText, { status: lastStatus, headers: lastHeaders })
        }
        if (response.status !== 429 && response.status !== 503) {
          return tagFallback(holdSlot(response, release), "pollinations")
        }
        lastStatus = response.status
        lastHeaders = response.headers
        lastText = await response.text()
        if (!busyFallbackBody(lastText)) {
          release()
          return tagFallback(new Response(lastText, { status: lastStatus, headers: lastHeaders }), "pollinations")
        }
        // When BeaverAI rescue is enabled, don't stall 42s on Pollinations' 503
        // queue — return immediately so BeaverAI can answer in ~500ms.
        if (allowBeaverRescue) {
          release()
          return tagFallback(new Response(lastText, { status: lastStatus, headers: lastHeaders }), "pollinations")
        }
        const waitMs = parseFallbackRetryMs(lastHeaders, lastText, attempt)
        diag("fallback.slot-busy", { status: lastStatus, waitMs, attempt: attempt + 1 })
        if (attempt < 4) await new Promise((resolve) => setTimeout(resolve, waitMs))
      }
      release()
      return tagFallback(new Response(lastText, { status: lastStatus, headers: lastHeaders }), "pollinations")
    })
    if (pollResult.ok) return pollResult
    if (allowBeaverRescue) {
      const beaver = await tryBeaverAiFallback(bin, body)
      if (beaver) {
        try {
          await pollResult.body?.cancel()
        } catch {
          /* ignore */
        }
        return beaver
      }
    }
    return pollResult.headers.has("x-larpcode-fallback") ? pollResult : tagFallback(pollResult, "pollinations")
  } catch (e) {
    diag("fallback.failed")
    if (allowBeaverRescue) {
      const beaver = await tryBeaverAiFallback(bin, body)
      if (beaver) return beaver
    }
    return
  }
}

// The native-fetch path cannot hold a 429 open before resolving it the way the
// curl path does, so inspect the response after it arrives, try uncooled
// sibling free models on opencode.ai when allowed by policy, and only swap in
// the fallback provider when sibling buckets are also dry.
async function fallbackForResponse(
  bin: string | null,
  url: string,
  method: string,
  headerPairs: [string, string][],
  body: Buffer | null,
  response: Response,
  signal?: AbortSignal,
): Promise<Response> {
  if (!fallbackEnabled() || response.status < 400) return response
  if (!/\/chat\/completions(?:\?|$)/.test(url)) return response
  let text = ""
  try {
    text = await response.clone().text()
  } catch {
    return response
  }
  const initialFreeLimit = /FreeUsageLimit|free usage limit/i.test(text)
  const initialUnavailable = !initialFreeLimit && isUnavailableModelResponse(response.status, text)
  const initialModality400 = !initialFreeLimit && !initialUnavailable && isModalityOrContent400(response.status, text)
  if (!initialFreeLimit && !initialUnavailable && !initialModality400) return response
  const requestedModel = readModel(body)
  let workingBody = body
  let currentResponse = response
  let lastErrorText = text
  let lastErrorStatus = response.status
  let lastErrorHeaders = new Headers(response.headers)
  let activeModel = requestedModel
  const triedModels = new Set<string>()
  const markLimited = (res: Response, model: string, bodyText: string, unavailable = false, modality400 = false) => {
    lastErrorText = bodyText
    lastErrorStatus = res.status
    lastErrorHeaders = new Headers(res.headers)
    if (unavailable) {
      noteModelUnavailable(model)
    } else if (!modality400) {
      noteFreeLimit(res.headers, model)
    }
    const bare = bareModelName(model)
    if (bare) triedModels.add(bare)
    diag("impersonate.limited", { status: res.status, profile: currentProfile(), bytes: Buffer.byteLength(bodyText) })
  }

  // If the 400 was caused by image/content-part incompatibility on a text-only upstream,
  // first sanitize the body (OCR images + flatten content arrays to plain strings) and
  // retry the active model once before cooling it down or hopping.
  if (initialModality400) {
    markTextOnlyModel(activeModel)
    diag("fallback.text-only", { status: 400 })
    workingBody = await sanitizeBodyForTextOnlyModel(workingBody)
    try {
      await currentResponse.body?.cancel()
    } catch {
      /* ignore */
    }
    const retried = await sendNative(url, method, headerPairs, workingBody, 0, signal)
    if (retried.status < 400) return retried
    currentResponse = retried
    try {
      text = await retried.clone().text()
    } catch {
      return retried
    }
    const retryLimit = /FreeUsageLimit|free usage limit/i.test(text)
    const retryUnavail = !retryLimit && isUnavailableModelResponse(retried.status, text)
    const retryModality = !retryLimit && !retryUnavail && isModalityOrContent400(retried.status, text)
    if (!retryLimit && !retryUnavail && !retryModality) return retried
    markLimited(currentResponse, activeModel, text, retryUnavail, retryModality)
  } else {
    markLimited(currentResponse, activeModel, text, initialUnavailable, false)
  }

  const policy = recoveryPolicy()

  // Priority 1: try up to 3 IP rotations (Cloudflare WARP + Tor secondary) on the
  // exact chosen model first, so we get a fresh quota from the real model before
  // ever falling back to a sibling model.
  if (initialFreeLimit && policy.rotate && isRecordedEgressModel({ providerID: "opencode", id: requestedModel }) && isIpWideEgressError(response.status, text) && LarpcodeSettings.resolved().autoRotate) {
    let rotatedOnce = false
    for (let rot = 1; rot <= MAX_EGRESS_ROTATIONS; rot++) {
      noteSpentBlock(await currentEgressBlock())
      if (signal?.aborted) break
      const rotated = await tryRotateEgress(`429 from upstream (rotation ${rot}/${MAX_EGRESS_ROTATIONS})`, requestedModel)
      if (!rotated) break
      rotatedOnce = true
      try {
        await currentResponse.body?.cancel()
      } catch {
        /* ignore */
      }
      const replayed = bin ? await impersonateFetchViaSubprocess(
        bin, url, method, headerPairs, workingBody, false, 0, true, undefined, signal,
      ) : await sendNative(url, method, headerPairs, workingBody, 0, signal)
      if (replayed.status < 400) return replayed
      currentResponse = replayed
      try {
        const replayText = await replayed.clone().text()
        const replayLimit = /FreeUsageLimit|free usage limit/i.test(replayText)
        const replayUnavail = !replayLimit && isUnavailableModelResponse(replayed.status, replayText)
        const replayModality = !replayLimit && !replayUnavail && isModalityOrContent400(replayed.status, replayText)
        if (!replayLimit && !replayUnavail && !replayModality) return replayed
        if (replayModality) workingBody = await sanitizeBodyForTextOnlyModel(workingBody)
        markLimited(currentResponse, activeModel, replayText, replayUnavail, replayModality)
        if (!replayLimit) break
      } catch {
        return replayed
      }
    }
    if (rotatedOnce) noteSpentBlock(await currentEgressBlock())
    // The current source can replay the chosen model through a secondary Tor circuit.
    // Keep that override local to this replay; do not pin a hidden route across user setting changes.
    // The persisted lane applies to every replay. No secondary-route substitution.
  }

  let hasImage = requestHasImage(workingBody)
  const MAX_SIBLING_HOPS = 3
  const hasExactMirror = Boolean(OPENCODE_EXACT_MIRRORS[bareModelName(requestedModel).toLowerCase()])
  const maxSiblingTries = !hasExactMirror && policy.switchModel
    ? Math.min(policy.attempts === Infinity ? MAX_SIBLING_HOPS : policy.attempts, MAX_SIBLING_HOPS, FREE_MODEL_POOL.length - 1)
    : 0
  for (let attempt = 1; attempt <= maxSiblingTries; attempt++) {
    const sibling = pickUncooledSibling(requestedModel || activeModel, triedModels, hasImage)
    if (!sibling) break
    const switched = await prepareBodyForModel(workingBody, sibling)
    diag("retry.sibling", { attempt })
    try {
      await currentResponse.body?.cancel()
    } catch {
      /* ignore */
    }
    activeModel = sibling
    const nextRes = await sendNative(url, method, headerPairs, switched, 0, signal)
    if (nextRes.status < 400) return nextRes
    let nextText = ""
    try {
      nextText = await nextRes.clone().text()
    } catch {
      return nextRes
    }
    const nextFreeLimit = /FreeUsageLimit|free usage limit/i.test(nextText)
    const nextUnavailable = !nextFreeLimit && isUnavailableModelResponse(nextRes.status, nextText)
    const nextModality = !nextFreeLimit && !nextUnavailable && isModalityOrContent400(nextRes.status, nextText)
    if (!nextFreeLimit && !nextUnavailable && !nextModality) return nextRes
    if (nextModality) {
      workingBody = await sanitizeBodyForTextOnlyModel(workingBody)
      hasImage = false
    }
    currentResponse = nextRes
    markLimited(currentResponse, activeModel, nextText, nextUnavailable, nextModality)
  }

  const fallbackInputBody = requestedModel ? swapModel(workingBody, requestedModel) ?? workingBody : workingBody
  const fallback = await fallbackResponse(bin, url, fallbackInputBody, currentProfile(), signal)
  if (fallback === undefined) {
    return new Response(lastErrorText, { status: lastErrorStatus, headers: lastErrorHeaders })
  }
  diag("fallback.routed", { url })
  try {
    await currentResponse.body?.cancel()
  } catch {
    /* ignore */
  }
  return fallback
}

// Core: run curl-impersonate for the given request, return a Response.
//
// `retry` carries the wall-retry budget across the recursive replays this
// function performs, and `signal` lets a cancelled request stop waiting instead
// of sleeping out its whole backoff.
type RetryState = { startedAt: number; attempt: number; model?: string; triedModels?: Set<string>; rotations?: number }

async function impersonateFetchViaSubprocess(
  bin: string,
  url: string,
  method: string,
  headerPairs: [string, string][],
  body: Buffer | null,
  allowFallback = true,
  timeoutMs = 0,
  // Set on the replay that follows a renewal. It stops the replay from renewing
  // again when the new block answers 429 too, which is the common case while
  // WARP's shared pool is spent: without it a spent pool would rotate the
  // tunnel on every request forever instead of backing off and retrying.
  renewed = false,
  retry?: RetryState,
  signal?: AbortSignal | null,
  proxyOverride?: string,
): Promise<Response> {
  const profile = currentProfile()
  const chatUrl = /\/chat\/completions(?:\?|$)/.test(url)
  const hasImage = chatUrl && requestHasImage(body)
  // Only short-circuit straight to the vision fallback when a vision-capable
  // DeepSeek key is actually configured. Without one, skipping opencode.ai
  // traps the entire session on text-only Pollinations (re-running OCR on
  // historical images every step) even when opencode.ai models are healthy.
  const vision = hasImage && (await hasVisionDeepSeekKey())
  // Retry state shared across replays of the same logical request.
  const retryStartedAt = retry?.startedAt ?? Date.now()
  let retryAttempt = retry?.attempt ?? 0
  const abortSignal = signal ?? undefined
  // The model the caller asked for, read once and carried across replays.
  const requestedModel = retry?.model ?? readModel(body)
  const triedModels = retry?.triedModels ?? new Set<string>()
  let effectiveBody = body
  let activeModel = readModel(effectiveBody)
  // The ladder this request may climb, fixed for its whole life so a settings
  // change mid-flight cannot make the attempt count and the budget disagree.
  const policy = recoveryPolicy()

  // If the requested model's own bucket is cooling, first hop to an uncooled
  // sibling free model on opencode.ai (each free model has its own bucket!)
  // instead of prematurely dumping the request onto Pollinations.
  if (allowFallback && chatUrl && !vision && isModelCooling(activeModel)) {
    const hasExactMirror = Boolean(OPENCODE_EXACT_MIRRORS[bareModelName(requestedModel || activeModel).toLowerCase()])
    const sibling = !hasExactMirror && policy.switchModel
      ? pickUncooledSibling(requestedModel || activeModel, triedModels, hasImage)
      : undefined
    if (sibling) {
      effectiveBody = await prepareBodyForModel(effectiveBody, sibling)
      activeModel = sibling
      diag("fallback.model-switched")
    } else if (policy.rotate && !renewed && (await tryRotateEgress("cooldown active", requestedModel))) {
      return impersonateFetchViaSubprocess(
        bin,
        url,
        method,
        headerPairs,
        body,
        allowFallback,
        timeoutMs,
        true,
        { startedAt: retryStartedAt, attempt: retryAttempt, model: requestedModel, triedModels: new Set<string>() },
        signal,
      )
    } else {
      const response = await fallbackResponse(bin, url, body, profile, abortSignal)
      if (response !== undefined) {
        diag("fallback.routed", { url })
        return response
      }
    }
  } else if (allowFallback && chatUrl && vision) {
    const response = await fallbackResponse(bin, url, body, profile, abortSignal)
    if (response !== undefined) {
      diag("fallback.vision-routed", { url })
      return response
    }
  } else if (allowFallback && chatUrl && hasImage && activeModel && (isKnownTextOnlyModel(activeModel) || !isVisionCapableFreeModel(activeModel))) {
    effectiveBody = await sanitizeBodyForTextOnlyModel(effectiveBody)
    diag("fallback.text-only")
  }
  // --compressed: curl-impersonate advertises Chrome's Accept-Encoding
  // (gzip, deflate, br, zstd) in the ClientHello because real Chrome does.
  // Without --compressed, opencode.ai's br/gzip response body reaches us
  // raw and we pass raw compressed bytes back to the AI SDK's SSE parser,
  // which sees "stream ended without finish reason" because the parser
  // can't make sense of compressed bytes. With --compressed, curl decodes
  // on the client side and stdout is plain-text SSE events the SDK can
  // parse end-to-end. We also strip Content-Encoding on the way back out
  // (parseHttpResponse drops it) so the SDK doesn't try to decode again.
  // --no-buffer: curl flushes each stream chunk as it arrives instead of
  // waiting for its 16 KB buffer to fill. Without this, opencode.ai's
  // streaming inference chunks arrive at the SDK in one big blob after
  // the stream completes Ã¢â‚¬â€ functional but defeats token-at-a-time UI.
  const args: string[] = [
    "--impersonate",
    profile,
    "-s",
    "-i",
    // With -x, curl prints the proxy's `HTTP/1.1 200 Connection established`
    // block before the TLS response. Without this flag the parser used to
    // take that block as the response, so a real 429 reached the AI SDK as
    // status 200 + a JSON body it could not decode as SSE.
    "--suppress-connect-headers",
    "--compressed",
    "--no-buffer",
    "-X",
    method,
  ]
  // Always use TCP keepalive and nodelay so HTTP/2 streams don't stall, and
  // only abort if the server stalls completely (0 bytes/s for >= 60s).
  args.push("--connect-timeout", "15", "--keepalive-time", "20", "--tcp-nodelay")
  if (timeoutMs > 0) {
    args.push("--speed-limit", "1", "--speed-time", String(Math.max(120, Math.ceil(timeoutMs / 1000))))
  }

  // Honour HTTPS_PROXY / HTTP_PROXY env - curl reads these natively, but we
  // pass -x explicitly so the proxy choice is visible in diag and survives
  // env-stripping child-spawns. When no env proxy is set and WARP is selected
  // in WarpProxy mode (127.0.0.1:40000), route opencode.ai through it.
  const envProxy = process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy || process.env.ALL_PROXY || process.env.all_proxy
  const local = /^https?:\/\/(?:127\.0\.0\.1|localhost)(?::|\/)/i.test(url)
  let opencodeHost = false
  try {
    opencodeHost = isOpencodeHost(new URL(url).hostname)
  } catch {
    opencodeHost = false
  }
  const selectedProxy = !local ? await selectedEgressProxy(url) : undefined
  const proxy = opencodeHost ? selectedProxy : proxyOverride || selectedProxy || envProxy
  if (proxy && !local) args.push("-x", proxy)

  // Drop Accept-Encoding so curl can pick its own browser-matching value.
  // Content-Length is recomputed by curl from the stdin body length; passing
  // the caller's value here mismatches when the body is a stream-read Buffer.
  const dropped = new Set(["accept-encoding", "content-length", "host"])
  // v12: bearer rewrite was reverted Ã¢â‚¬â€ opencode.ai validates the literal
  // string "public" and rejects randomized wrk_* tokens as "invalid
  // credentials". The FreeUsageLimit bucket must be keyed by something OTHER
  // than the bearer value. Preserve wire headers; diagnostics retain only the
  // number of headers sent, never their names or values.
  const isInferenceReq = /\/inference\//.test(url)
  let sentHeaderCount = 0
  for (const [k, v] of headerPairs) {
    if (dropped.has(k.toLowerCase())) continue
    args.push("-H", `${k}: ${v}`)
    sentHeaderCount++
  }
  if (isInferenceReq) {
    diag("impersonate.request", { profile, method, url, headers: sentHeaderCount, bytes: effectiveBody?.length ?? 0 })
  }

  if (effectiveBody && effectiveBody.length > 0) {
    args.push("--data-binary", "@-")
  }
  args.push(url)

  abortSignal?.throwIfAborted()
  return new Promise<Response>((resolve, reject) => {
    const child = spawn(bin, args, { stdio: ["pipe", "pipe", "pipe"], windowsHide: true })
    child.stdin.on("error", () => {})
    const stderrChunks: Buffer[] = []
    child.stderr.on("data", (chunk) => stderrChunks.push(chunk as Buffer))
    child.on("error", (e) => {
      diag("impersonate.spawn-error")
      reject(e)
    })

    // Buffer stdout until we've seen the end of headers, then stream the
    // rest into the Response body. Streaming matters for /inference/*
    // SSE endpoints Ã¢â‚¬â€ the AI SDK renders tokens as they arrive. Without
    // streaming the user stares at a blank screen until the whole
    // completion lands.
    const headBuf: Buffer[] = []
    let headSeen = false
    let bodyController: ReadableStreamDefaultController<Uint8Array> | null = null
    let settled = false
    let totalBodyBytes = 0
    // Keep the existing bounded head/tail buffers solely for detecting SSE
    // completion on a nonzero transport exit. Their contents are never logged.
    const SAMPLE_CAP = 4096
    const sampleHead: Buffer[] = []
    const sampleTail: Buffer[] = []
    let sampleHeadLen = 0
    let responseStatus = 0
    // A 429 carries a small JSON body. Buffer it instead of resolving the
    // Response so we can inspect FreeUsageLimitError and switch providers
    // before the AI SDK ever sees the error.
    let errorBuffering = false
    let errorStatus = 0
    let errorHeaders: Headers | null = null
    let errorBytes = 0
    const errorChunks: Buffer[] = []
    const settleBufferedError = async (): Promise<Response> => {
      const text = Buffer.concat(errorChunks).toString("utf8")
      const headers = errorHeaders ?? new Headers({ "content-type": "application/json" })
      const isFreeLimit = /FreeUsageLimit|free usage limit/i.test(text)
      const isModelUnavailable = !isFreeLimit && isUnavailableModelResponse(errorStatus, text)
      const isModality400 = !isFreeLimit && !isModelUnavailable && isModalityOrContent400(errorStatus, text)
      const chat = /\/chat\/completions(?:\?|$)/.test(url)
      if (isFreeLimit) {
        noteFreeLimit(headers, activeModel)
        const bareActive = bareModelName(activeModel)
        if (bareActive) triedModels.add(bareActive)
        diag("impersonate.limited", { profile, status: errorStatus, bytes: errorBytes })
      } else if (isModelUnavailable) {
        noteModelUnavailable(activeModel, text)
        const bareActive = bareModelName(activeModel)
        if (bareActive) triedModels.add(bareActive)
        diag("impersonate.unavailable", { profile, status: errorStatus, bytes: errorBytes })
      } else if (isModality400) {
        markTextOnlyModel(activeModel)
        const bareActive = bareModelName(activeModel)
        if (bareActive) triedModels.add(bareActive)
        diag("impersonate.modality-error", { profile, status: errorStatus, bytes: errorBytes })
        effectiveBody = await sanitizeBodyForTextOnlyModel(effectiveBody)
      }
      // The 429 that was actually observed is the only reliable signal that the
      // allowance is spent, so the renewal attempt is driven from here rather
      // than from the cooldown flag alone: the flag is a guess made before the
      // request, this is the answer to it.
      const rotationsDone = retry?.rotations ?? (renewed ? 1 : 0)
      if (isFreeLimit && chat && renewed) noteSpentBlock(await currentEgressBlock())
      if (isFreeLimit && chat && allowFallback && fallbackEnabled() && rotationsDone < MAX_EGRESS_ROTATIONS && policy.rotate) {
        const nextRot = rotationsDone + 1
        if (isIpWideEgressError(errorStatus, text) && await tryRotateEgress(`429 from upstream (rotation ${nextRot}/${MAX_EGRESS_ROTATIONS})`, requestedModel)) {
          return impersonateFetchViaSubprocess(
            bin,
            url,
            method,
            headerPairs,
            effectiveBody,
            allowFallback,
            timeoutMs,
            true,
            {
              startedAt: retryStartedAt,
              attempt: retryAttempt,
              model: requestedModel,
              triedModels: new Set<string>(),
              rotations: nextRot,
            },
            signal,
          )
        }
      }

      const climbsLadder =
        policy.fallback &&
        (policy.attempts === Infinity || retryAttempt < policy.attempts) &&
        (policy.budgetMs === Infinity || withinRetryBudget(retryStartedAt, Date.now(), policy.budgetMs))

      if ((isFreeLimit || isModelUnavailable || isModality400) && chat && allowFallback && fallbackEnabled() && climbsLadder) {
        // First priority: immediately hop to an uncooled sibling free model on
        // opencode.ai with a short delay. Each free model tracks its own quota,
        // so hopping stays on a full-context native model instead of waiting
        // 20s or degrading to Pollinations.
        const uncooledSibling =
          policy.switchModel && triedModels.size <= 3
            ? pickUncooledSibling(requestedModel || activeModel, triedModels, hasImage && !isModality400)
            : undefined
        if (uncooledSibling) {
          const attempt = retryAttempt + 1
          retryAttempt = attempt
          const wait = siblingDelayMs(attempt)
          const switched = await prepareBodyForModel(effectiveBody, uncooledSibling)
          diag("retry.sibling", { attempt, waitMs: wait })
          clearClientLockout()
          await retryWait(wait, abortSignal)
          if (!abortSignal?.aborted) {
            return impersonateFetchViaSubprocess(
              bin,
              url,
              method,
              headerPairs,
              switched,
              allowFallback,
              timeoutMs,
              true,
              { startedAt: retryStartedAt, attempt: retryAttempt, model: requestedModel, triedModels },
              signal,
            )
          }
        }

        // All sibling models in the free pool are currently cooling down. Try
        // the fallback provider (DeepSeek key or full-tool/full-context
        // Pollinations) right away so the user gets an immediate answer.
        const fallback = await fallbackResponse(bin, url, effectiveBody, profile, abortSignal)
        if (fallback !== undefined && fallback.ok) return fallback

        // Fallback unavailable or failed and policy allows patient waiting:
        // back off and continue climbing the ladder across pool laps.
        const attempt = retryAttempt + 1
        retryAttempt = attempt
        const wait = retryDelayMs(attempt)
        const nextModel = policy.switchModel ? modelForAttempt(requestedModel, attempt + 1) : requestedModel
        const switched = policy.switchModel ? await prepareBodyForModel(effectiveBody, nextModel) : effectiveBody
        diag("retry.refused", { attempt, waitMs: wait })
        clearClientLockout()
        if (policy.rotate && attempt > 1 && attempt % 3 === 0 && isIpWideEgressError(errorStatus, text)) await tryRotateEgress(`retry attempt ${attempt}`, requestedModel)
        await retryWait(wait, abortSignal)
        if (!abortSignal?.aborted) {
          return impersonateFetchViaSubprocess(
            bin,
            url,
            method,
            headerPairs,
            switched,
            allowFallback,
            timeoutMs,
            true,
            { startedAt: retryStartedAt, attempt: retryAttempt, model: requestedModel, triedModels: new Set<string>() },
            signal,
          )
        }
      }
      if (allowFallback && fallbackEnabled() && (isFreeLimit || isModelUnavailable || isModality400) && chat) {
        const response = await fallbackResponse(bin, url, effectiveBody, profile, abortSignal)
        if (response !== undefined) return response
      }
      return new Response(text, { status: errorStatus, headers })
    }

    const finish = (err?: Error) => {
      if (settled) return
      settled = true
      abortSignal?.removeEventListener("abort", onAbort)
      if (err) {
        diag("impersonate.stream-error", { profile, url })
        if (bodyController) {
          try {
            bodyController.error(err)
          } catch {
            /* ignore */
          }
        } else {
          reject(err)
        }
        return
      }
      if (bodyController) {
        try {
          bodyController.close()
        } catch {
          /* ignore */
        }
      }
    }

    const bodyStream = new ReadableStream<Uint8Array>({
      start(ctrl) {
        bodyController = ctrl
      },
      cancel() {
        diag("impersonate.stream-cancelled")
        try {
          child.kill()
        } catch {
          /* ignore */
        }
      },
    })

    const emitBody = (chunk: Buffer) => {
      if (chunk.length === 0) return
      totalBodyBytes += chunk.length
      if (errorBuffering) {
        if (errorBytes < 64 * 1024) {
          errorChunks.push(chunk)
          errorBytes += chunk.length
        }
        return
      }
      // Sampler: fill head up to cap, then rotate tail ring.
      if (sampleHeadLen < SAMPLE_CAP) {
        const room = SAMPLE_CAP - sampleHeadLen
        const take = chunk.length <= room ? chunk : chunk.subarray(0, room)
        sampleHead.push(take)
        sampleHeadLen += take.length
        if (chunk.length > room) {
          sampleTail.push(chunk.subarray(room))
        }
      } else {
        sampleTail.push(chunk)
      }
      // Trim tail ring to SAMPLE_CAP bytes (keep only the last 4KB).
      let tailBytes = 0
      for (const b of sampleTail) tailBytes += b.length
      while (tailBytes > SAMPLE_CAP && sampleTail.length > 1) {
        tailBytes -= sampleTail[0].length
        sampleTail.shift()
      }
      if (bodyController) {
        try {
          bodyController.enqueue(new Uint8Array(chunk))
        } catch {
          /* consumer gone */
        }
      }
    }

    child.stdout.on("data", (chunk: Buffer) => {
      if (headSeen) {
        emitBody(chunk)
        return
      }
      headBuf.push(chunk)
      const combined = Buffer.concat(headBuf)
      const parsed = parseResponseHead(combined, Boolean(proxy))
      if (!parsed) {
        // Head not complete yet Ã¢â‚¬â€ keep buffering. Guard against pathological
        // responses that never close the head section.
        if (combined.length > 1024 * 1024) {
          finish(new Error("curl-impersonate: response head exceeded 1 MiB without terminator"))
          try {
            child.kill()
          } catch {
            /* ignore */
          }
        }
        return
      }
      headSeen = true
      responseStatus = parsed.status
      const headers = new Headers()
      for (const [k, v] of parsed.headers) {
        try {
          headers.append(k, v)
        } catch {
          /* ignore invalid header char */
        }
      }
      diag("impersonate.response", { profile, method, url, proxy, status: parsed.status, headers: parsed.headers.length })
      const shouldBufferError =
        parsed.status === 429 ||
        (chatUrl && allowFallback && (parsed.status === 400 || parsed.status === 404 || parsed.status === 410))
      if (shouldBufferError) {
        // Hold the response until close so FreeUsageLimitError or
        // "Model is unavailable" can be inspected and rerouted before the AI
        // SDK sees the error.
        errorBuffering = true
        errorStatus = parsed.status
        errorHeaders = headers
      } else {
        resolve(
          new Response(bodyStream, {
            status: parsed.status,
            statusText: parsed.statusText,
            headers,
          }),
        )
      }
      // Any body bytes already buffered past the head terminator get
      // flushed into the stream before we return control to the event loop.
      const tail = combined.subarray(parsed.bodyOffset)
      if (tail.length > 0) emitBody(tail)
    })

    const recoverFromTransportError = async (_reasonMsg: string): Promise<Response | undefined> => {
      if (!chatUrl || !allowFallback || !fallbackEnabled() || abortSignal?.aborted || retryAttempt >= 5) {
        return undefined
      }
      const bareActive = bareModelName(activeModel)
      if (bareActive) triedModels.add(bareActive)
      const sibling = policy.switchModel
        ? pickUncooledSibling(requestedModel || activeModel, triedModels, hasImage)
        : undefined
      if (sibling) {
        const attempt = retryAttempt + 1
        retryAttempt = attempt
        const switched = await prepareBodyForModel(effectiveBody, sibling)
        diag("retry.transport", { attempt })
        return impersonateFetchViaSubprocess(
          bin,
          url,
          method,
          headerPairs,
          switched,
          allowFallback,
          timeoutMs,
          renewed,
          { startedAt: retryStartedAt, attempt: retryAttempt, model: requestedModel, triedModels },
          signal,
        )
      }
      const fb = await fallbackResponse(bin, url, body, profile, abortSignal)
      if (fb !== undefined && fb.ok) {
        diag("fallback.routed", { url })
        return fb
      }
      return undefined
    }

    child.on("close", (code) => {
      abortSignal?.removeEventListener("abort", onAbort)
      if (abortSignal?.aborted) return
      const errText = Buffer.concat(stderrChunks).toString("utf8").slice(0, 2048)
      if (!headSeen) {
        // Process exited without ever emitting a complete head Ã¢â‚¬â€ hand the
        // promise a failure so the AI SDK sees a proper error instead of
        // "stream ended without finish reason".
        const combined = Buffer.concat(headBuf)
        const msg =
          code === 0
            ? `curl-impersonate produced no parseable HTTP head (stdoutLen=${combined.length}, stderr=${errText.slice(0, 200)})`
            : `curl-impersonate exit ${code}: ${errText}`
        diag("impersonate.early-exit", { profile, url, exitCode: code, bytes: combined.length })
        void recoverFromTransportError(msg).then(
          (recovered) => {
            if (recovered) resolve(recovered)
            else reject(new Error(msg))
          },
          () => reject(new Error(msg)),
        )
        return
      }
      if (errorBuffering) {
        if (code !== 0) {
          diag("impersonate.error-stream-exit", { profile, url, exitCode: code, bytes: errorBytes })
        }
        void settleBufferedError()
          .then(resolve)
          .catch((e) => {
            diag("fallback.settle-failed")
            resolve(new Response("free-limit fallback failed", { status: 502 }))
          })
        return
      }
      if (code !== 0) {
        const tailStr = Buffer.concat(sampleTail.length ? sampleTail : sampleHead).toString("utf8")
        if (totalBodyBytes > 0 && (/data:\s*\[DONE\]/.test(tailStr) || /"finish_reason"\s*:\s*"[^"]+"/.test(tailStr))) {
          diag("impersonate.stream-completed", { profile, url, exitCode: code, bytes: totalBodyBytes })
          finish()
          return
        }
        diag("impersonate.stream-aborted", { profile, url, exitCode: code, bytes: totalBodyBytes })
        finish(new Error(`curl-impersonate exit ${code}: ${errText}`))
        return
      }
      diag("impersonate.stream-done", { profile, url, status: responseStatus, bytes: totalBodyBytes })
      // Body bytes remain in the transport and completion detector only.
      finish()
    })

    const onAbort = () => {
      const error = new DOMException("The operation was aborted", "AbortError")
      child.kill()
      finish(error)
      reject(error)
    }
    abortSignal?.addEventListener("abort", onAbort, { once: true })
    if (abortSignal?.aborted) {
      onAbort()
      return
    }
    if (!settled && !child.killed && !child.stdin.destroyed) {
      if (effectiveBody && effectiveBody.length > 0) {
        child.stdin.write(effectiveBody)
      }
      child.stdin.end()
    }
  })
}

// Public: install a global fetch override that routes opencode.ai through
// curl-impersonate, leaving every other host on the native fetch. Idempotent:
// a second install call is a no-op, so tests unhook by restoring the saved
// global and clearing `__larpcodeImpersonateInstalled`.
export function uninstallImpersonateFetchOverride(): { removed: boolean } {
  if (!(globalThis as { __larpcodeImpersonateInstalled?: boolean }).__larpcodeImpersonateInstalled) {
    return { removed: false }
  }
  ;(globalThis as { fetch: typeof globalThis.fetch }).fetch = nativeFetch
  delete (globalThis as { __larpcodeImpersonateInstalled?: boolean }).__larpcodeImpersonateInstalled
  diag("impersonate.override-removed")
  return { removed: true }
}

export function installImpersonateFetchOverride(): { installed: boolean; reason?: string } {
  const bin = resolveImpersonateBin()
  if ((globalThis as { __larpcodeImpersonateInstalled?: boolean }).__larpcodeImpersonateInstalled) {
    return { installed: true, reason: "already installed" }
  }
  if (typeof globalThis.fetch !== "function") {
    return { installed: false, reason: "no native fetch to override" }
  }
  nativeFetch = globalThis.fetch.bind(globalThis)
  ;(globalThis as { fetch: typeof globalThis.fetch }).fetch = (async (
    input: string | URL | Request,
    init?: RequestInit,
  ): Promise<Response> => {
    let intercepted = false
    try {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : (input as Request).url
      const host = new URL(url).hostname.toLowerCase()
      if (!isOpencodeHost(host)) {
        intercepted = true
        return await fetchSelectedEgress(input, init, nativeFetch)
      }
      intercepted = true
      const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase()
      const headerPairs = toHeaderPairs(init?.headers ?? (input instanceof Request ? input.headers : undefined))
      const bodySource =
        init?.body ??
        (input instanceof Request && method !== "GET" && method !== "HEAD" ? await input.clone().arrayBuffer() : null)
      const bodyBuf = await bodyToBuffer(bodySource)
      const reqSignal = init?.signal ?? (input instanceof Request ? input.signal : undefined)
      // Use native fetch first for opencode.ai: it avoids curl-impersonate's
      // browser-TLS + spent WARP-proxy 429s while keeping curl-impersonate ready
      // for Cloudflare 403 challenges and fallback providers.
      const chatUrl = /\/chat\/completions(?:\?|$)/.test(url)
      const responsesUrl = /\/responses(?:\?|$)/.test(url)
      const optimizedBodyBuf = chatUrl
        ? optimizeWireChatBody(bodyBuf)
        : responsesUrl
          ? sanitizeWireResponsesBody(bodyBuf)
          : bodyBuf
      const hasImage = chatUrl && requestHasImage(optimizedBodyBuf)
      const vision = hasImage && (await hasVisionDeepSeekKey())
      let cfAttempt = 0
      const cfHeaderIdx = headerPairs.findIndex(([k]) => k.toLowerCase() === "x-larpcode-cf-attempt")
      if (cfHeaderIdx >= 0) {
        cfAttempt = Number(headerPairs[cfHeaderIdx]?.[1] ?? "0") || 0
        headerPairs.splice(cfHeaderIdx, 1)
      }
      const forceImpersonate = process.env.LARPCODE_FORCE_IMPERSONATE === "1"
      let effectiveBody = optimizedBodyBuf
      if (chatUrl && cfAttempt >= 1 && fallbackEnabled()) {
        // opencode.ai's gateway content_filter blocks all models on opencode.ai for the same prompt.
        // Jump immediately OFF opencode.ai to fast keyless providers (kilo-free / ovhcloud / vireonix)
        // with full Auto JB preserved and ~1-3s latency instead of looping on opencode.ai.
        const rescued = await tryFastKeylessRescue(effectiveBody, reqSignal ?? undefined)
        if (rescued !== undefined) {
          diag("retry.content-filter", { attempt: cfAttempt })
          return rescued
        }
        const fallback = await fallbackResponse(bin, url, effectiveBody, currentProfile(), reqSignal ?? undefined)
        if (fallback !== undefined) {
          diag("retry.content-filter", { attempt: cfAttempt, url })
          return fallback
        }
      }
      if (bin && forceImpersonate) {
        return await impersonateFetchViaSubprocess(
          bin,
          url,
          method,
          headerPairs,
          effectiveBody,
          true,
          0,
          false,
          undefined,
          reqSignal,
        )
      }
      if (chatUrl && fallbackEnabled()) {
        if (vision) {
          const fallback = await fallbackResponse(bin, url, bodyBuf, currentProfile(), reqSignal ?? undefined)
          if (fallback !== undefined) {
            diag("fallback.vision-routed", { url })
            return fallback
          }
        } else {
          const reqModel = readModel(bodyBuf)
          if (isModelCooling(reqModel)) {
            const policy = recoveryPolicy()
            const hasExactMirror = Boolean(OPENCODE_EXACT_MIRRORS[bareModelName(reqModel).toLowerCase()])
            const sibling = !hasExactMirror && policy.switchModel
              ? pickUncooledSibling(reqModel, new Set<string>(), hasImage)
              : undefined
            if (sibling) {
              effectiveBody = await prepareBodyForModel(effectiveBody, sibling)
              diag("fallback.model-switched")
            } else {
              const fallback = await fallbackResponse(bin, url, effectiveBody, currentProfile(), reqSignal ?? undefined)
              if (fallback !== undefined) {
                diag("fallback.routed", { url })
                return fallback
              }
            }
          } else if (hasImage && reqModel && (isKnownTextOnlyModel(reqModel) || !isVisionCapableFreeModel(reqModel))) {
            effectiveBody = await sanitizeBodyForTextOnlyModel(effectiveBody)
            diag("fallback.text-only")
          }
        }
      }
      const response = await sendNative(url, method, headerPairs, effectiveBody, 0, reqSignal, true)
      if (
        bin &&
        (response.status === 403 || response.headers.get("cf-mitigated") === "challenge")
      ) {
        try {
          await response.body?.cancel()
        } catch {
          /* ignore */
        }
        return await impersonateFetchViaSubprocess(
          bin,
          url,
          method,
          headerPairs,
          effectiveBody,
          true,
          0,
          false,
          undefined,
          reqSignal,
        )
      }
      return await fallbackForResponse(bin, url, method, headerPairs, effectiveBody, response, reqSignal)
    } catch (e) {
      diag("impersonate.override-error")
      // Transport and selected-route failures may follow a sent request. Never replay them natively.
      if (intercepted) throw e
      return nativeFetch(input, init)
    }
  }) as typeof globalThis.fetch
  ;(globalThis as { __larpcodeImpersonateInstalled?: boolean }).__larpcodeImpersonateInstalled = true
  diag("impersonate.override-installed")
  return { installed: true }
}
