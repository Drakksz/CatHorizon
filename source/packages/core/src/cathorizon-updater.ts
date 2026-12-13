export * as CatHorizonUpdater from "./cathorizon-updater.js"

import { createHash } from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { Global } from "@opencode/util/global"

export const DEFAULT_UPDATE_REPO = "Drakksz/CatHorizon"
export const SETUP_ASSET_NAME = "CatHorizon-Setup.exe"
export const RELEASE_MANIFEST_NAME = "release.json"
export const CHECKSUMS_ASSET_NAME = "SHA256SUMS"
export const MIN_SETUP_BYTES = 1024
export const MAX_SETUP_BYTES = 1024 * 1024 * 1024 // 1 GiB upper bound for CatHorizon-Setup.exe
export const MAX_MANIFEST_BYTES = 1024 * 1024
export const MAX_CHECKSUMS_BYTES = 128 * 1024
export const MAX_REDIRECTS = 5

export const ALLOWED_GITHUB_HOSTS: ReadonlySet<string> = new Set([
  "api.github.com",
  "github.com",
  "release-assets.githubusercontent.com",
  "objects.githubusercontent.com",
  "github-releases.githubusercontent.com",
])

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>

export type VerifiedUpdateMetadata = {
  version: string
  file: typeof SETUP_ASSET_NAME
  sha256: string
  size: number
  repo: string
  verifiedAt: string
}

export type ReleaseManifestSummary = {
  version: string
  setupSize: number
  setupSha256: string
}

export type UpdateStatus = {
  ok: boolean
  repo: string
  currentVersion: string
  busy: boolean
  available: boolean
  ready: boolean
  latestVersion: string | null
  releaseUrl: string | null
  setupSize: number | null
  setupSha256: string | null
  stagedPath: string | null
  verified: VerifiedUpdateMetadata | null
  checkedAt: string | null
  message: string
  error?: string
}

export type UpdaterOptions = {
  repo?: string
  currentVersion?: string
  cacheDir?: string
  fetchImpl?: FetchLike
  timeoutMs?: number
  downloadTimeoutMs?: number
  allowSameVersion?: boolean
}

type CachedReleaseCheck = {
  repo: string
  version: string
  tag: string
  releaseUrl: string
  setupUrl: string
  setupSize: number
  setupSha256: string
  checkedAt: string
  available: boolean
  error?: string
}

let busy = false
let lastCheck: CachedReleaseCheck | null = null

export function resetUpdaterStateForTests(): void {
  busy = false
  lastCheck = null
}

export function isValidRepoName(value: string): boolean {
  return /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9_.-]{1,100}$/.test(value)
}

export function parseSemver(value: string): [number, number, number] | null {
  const cleaned = String(value ?? "")
    .trim()
    .replace(/^v/, "")
    .split("+")[0]
    .split("-")[0]
  const match = /^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/.exec(cleaned)
  if (!match) return null
  const parts: [number, number, number] = [Number(match[1]), Number(match[2]), Number(match[3])]
  if (parts.some((n) => !Number.isSafeInteger(n) || n > 65535)) return null
  return parts
}

export function isStrictVersionString(value: string): boolean {
  return /^[0-9]+\.[0-9]+\.[0-9]+([.-][A-Za-z0-9]+)?$/.test(value) && value.length <= 64 && parseSemver(value) !== null
}

export function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a)
  const pb = parseSemver(b)
  if (!pa || !pb) throw new Error(`Invalid semantic version comparison: ${a} vs ${b}`)
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1
  }
  return 0
}

export function isNewerVersion(latest: string, current: string): boolean {
  const latestTuple = parseSemver(latest)
  const currentTuple = parseSemver(current)
  if (!latestTuple || !currentTuple) return false
  return compareSemver(latest, current) > 0
}

export function isAllowedGitHubUrl(raw: string): boolean {
  if (!raw || raw.length > 4096 || /[\u0000-\u001f\u007f]/.test(raw)) return false
  let parsed: URL
  try {
    parsed = new URL(raw)
  } catch {
    return false
  }
  if (parsed.protocol !== "https:") return false
  if (parsed.username !== "" || parsed.password !== "") return false
  if (parsed.port !== "" && parsed.port !== "443") return false
  return ALLOWED_GITHUB_HOSTS.has(parsed.hostname.toLowerCase())
}

export function resolveUpdatesRoot(cacheDir?: string): string {
  const base =
    cacheDir ??
    process.env.CATHORIZON_UPDATE_CACHE_DIR ??
    process.env.XDG_CACHE_HOME ??
    Global.Path.cache
  return path.join(base, "updates")
}

function assertNoSymlinks(targetPath: string, stopAt?: string): void {
  const resolved = path.resolve(targetPath)
  const boundary = stopAt ? path.resolve(stopAt) : undefined
  const chain: string[] = []
  let cursor = resolved
  while (true) {
    chain.push(cursor)
    if (boundary && cursor.toLowerCase() === boundary.toLowerCase()) break
    const parent = path.dirname(cursor)
    if (parent === cursor) break
    cursor = parent
  }
  for (const current of chain.reverse()) {
    try {
      const stat = fs.lstatSync(current)
      if (stat.isSymbolicLink()) {
        throw new Error(`Symlink refused in update path: ${current}`)
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException)?.code === "ENOENT") continue
      throw error
    }
  }
}

export function parseSha256Sums(text: string): Map<string, string> {
  const map = new Map<string, string>()
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith("#")) continue
    const match = /^([0-9a-fA-F]{64})\s+\*?(.+?)$/.exec(line)
    if (!match) throw new Error("Invalid SHA256SUMS line format")
    const digest = match[1].toLowerCase()
    const file = path.posix.basename(match[2].trim().replace(/\\/g, "/"))
    const existing = map.get(file)
    if (existing && existing !== digest) {
      throw new Error(`Conflicting SHA256SUMS entries for ${file}`)
    }
    map.set(file, digest)
  }
  return map
}

export function validateReleaseManifest(data: unknown, expectedTag: string): ReleaseManifestSummary {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("release.json must be a JSON object")
  }
  const obj = data as Record<string, unknown>
  if (obj.name !== "CatHorizon") {
    throw new Error("release.json product name must be CatHorizon")
  }
  const version = typeof obj.version === "string" ? obj.version.trim() : ""
  if (!isStrictVersionString(version)) {
    throw new Error("release.json version is invalid")
  }
  if (expectedTag !== `v${version}`) {
    throw new Error(`release.json version (${version}) does not match release tag (${expectedTag})`)
  }
  if (!Array.isArray(obj.artifacts) || obj.artifacts.length === 0) {
    throw new Error("release.json artifacts list is missing")
  }

  const setupArtifacts = obj.artifacts.filter((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return false
    const record = item as Record<string, unknown>
    const candidate = typeof record.path === "string" ? record.path : typeof record.name === "string" ? record.name : ""
    const base = path.posix.basename(candidate.replace(/\\/g, "/"))
    return base === SETUP_ASSET_NAME
  })
  if (setupArtifacts.length !== 1) {
    throw new Error(`release.json must declare exactly one ${SETUP_ASSET_NAME} artifact`)
  }
  const setup = setupArtifacts[0] as Record<string, unknown>
  const size = setup.size
  if (typeof size !== "number" || !Number.isInteger(size) || size < MIN_SETUP_BYTES || size > MAX_SETUP_BYTES) {
    throw new Error("release.json setup size is invalid")
  }
  const sha256 = typeof setup.sha256 === "string" ? setup.sha256.trim().toLowerCase() : ""
  if (!/^[0-9a-f]{64}$/.test(sha256)) {
    throw new Error("release.json setup SHA-256 is invalid")
  }
  return { version, setupSize: size, setupSha256: sha256 }
}

export function crossVerifyReleaseChecksums(manifest: ReleaseManifestSummary, sha256SumsText: string): void {
  const sums = parseSha256Sums(sha256SumsText)
  const fromSums = sums.get(SETUP_ASSET_NAME)
  if (!fromSums) {
    throw new Error(`SHA256SUMS is missing ${SETUP_ASSET_NAME}`)
  }
  if (fromSums !== manifest.setupSha256) {
    throw new Error("SHA-256 mismatch between release.json and SHA256SUMS")
  }
}

export function validatePe64Buffer(bytes: Uint8Array): boolean {
  if (bytes.length < 64) return false
  if (bytes[0] !== 0x4d || bytes[1] !== 0x5a) return false // MZ
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const peOffset = view.getUint32(60, true)
  if (peOffset < 64 || peOffset + 26 > bytes.length) return false
  if (
    bytes[peOffset] !== 0x50 ||
    bytes[peOffset + 1] !== 0x45 ||
    bytes[peOffset + 2] !== 0x00 ||
    bytes[peOffset + 3] !== 0x00
  ) {
    return false
  }
  // Machine AMD64 = 0x8664 (LE: 0x64, 0x86), OptionalHeader Magic PE32+ = 0x020b (LE: 0x0b, 0x02)
  const machine = view.getUint16(peOffset + 4, true)
  const optionalMagic = view.getUint16(peOffset + 24, true)
  return machine === 0x8664 && optionalMagic === 0x020b
}

export function validatePe64File(filePath: string): boolean {
  let fd: number | undefined
  try {
    const stat = fs.statSync(filePath)
    if (!stat.isFile() || stat.size < 90) return false
    fd = fs.openSync(filePath, "r")
    const dos = Buffer.alloc(64)
    if (fs.readSync(fd, dos, 0, 64, 0) !== 64) return false
    if (dos[0] !== 0x4d || dos[1] !== 0x5a) return false
    const peOffset = dos.readUInt32LE(60)
    if (peOffset < 64 || peOffset + 26 > stat.size) return false
    const pe = Buffer.alloc(26)
    if (fs.readSync(fd, pe, 0, 26, peOffset) !== 26) return false
    const machine = pe.readUInt16LE(4)
    const optionalMagic = pe.readUInt16LE(24)
    return (
      pe[0] === 0x50 &&
      pe[1] === 0x45 &&
      pe[2] === 0x00 &&
      pe[3] === 0x00 &&
      machine === 0x8664 &&
      optionalMagic === 0x020b
    )
  } catch {
    return false
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd)
      } catch {
        /* ignore */
      }
    }
  }
}

export async function fetchGitHubStrict(
  initialUrl: string,
  options: {
    fetchImpl?: FetchLike
    timeoutMs?: number
    accept?: string
    userAgentVersion?: string
    signal?: AbortSignal
  } = {},
): Promise<Response> {
  const fetcher = options.fetchImpl ?? fetch
  const timeoutMs = options.timeoutMs ?? 20_000
  let currentUrl = initialUrl

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!isAllowedGitHubUrl(currentUrl)) {
      throw new Error(`URL outside allowed GitHub HTTPS hosts: ${currentUrl}`)
    }
    const headers: Record<string, string> = {
      "User-Agent": `CatHorizon/${options.userAgentVersion ?? "0.2.0"}`,
      "Cache-Control": "no-cache",
    }
    const parsedHost = new URL(currentUrl).hostname.toLowerCase()
    if (parsedHost === "api.github.com") {
      headers.Accept = options.accept ?? "application/vnd.github+json"
      headers["X-GitHub-Api-Version"] = "2022-11-28"
    } else if (options.accept) {
      headers.Accept = options.accept
    }

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    const signal = options.signal ? AbortSignal.any([options.signal, controller.signal]) : controller.signal
    let response: Response
    try {
      response = await fetcher(currentUrl, {
        method: "GET",
        headers,
        redirect: "manual",
        signal,
      })
    } finally {
      clearTimeout(timer)
    }

    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location")
      try {
        await response.body?.cancel()
      } catch {
        /* ignore */
      }
      if (!location) throw new Error("GitHub redirect missing Location header")
      if (hop === MAX_REDIRECTS) throw new Error(`Too many GitHub redirects (max ${MAX_REDIRECTS})`)
      const nextUrl = new URL(location, currentUrl).toString()
      if (!isAllowedGitHubUrl(nextUrl)) {
        throw new Error(`Redirect outside allowed GitHub HTTPS hosts rejected`)
      }
      currentUrl = nextUrl
      continue
    }

    return response
  }

  throw new Error(`Too many GitHub redirects (max ${MAX_REDIRECTS})`)
}

async function readBoundedText(response: Response, limitBytes: number, label: string): Promise<string> {
  if (!response.ok) {
    throw new Error(`${label} returned HTTP ${response.status}`)
  }
  const contentLength = Number(response.headers.get("content-length") ?? "0")
  if (Number.isFinite(contentLength) && contentLength > limitBytes) {
    throw new Error(`${label} exceeded ${limitBytes} bytes`)
  }
  if (!response.body) {
    const text = await response.text()
    if (Buffer.byteLength(text, "utf8") > limitBytes) {
      throw new Error(`${label} exceeded ${limitBytes} bytes`)
    }
    return text
  }
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (!value) continue
      total += value.byteLength
      if (total > limitBytes) {
        await reader.cancel()
        throw new Error(`${label} exceeded ${limitBytes} bytes`)
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c.buffer, c.byteOffset, c.byteLength))).toString("utf8")
}

function readStagedVerified(
  updatesRoot: string,
  repo: string,
  currentVersion: string,
): { stagedPath: string; verified: VerifiedUpdateMetadata } | null {
  try {
    if (!fs.existsSync(updatesRoot)) return null
    assertNoSymlinks(updatesRoot)
    const entries = fs.readdirSync(updatesRoot, { withFileTypes: true })
    const candidates: Array<{ version: string; stagedPath: string; verified: VerifiedUpdateMetadata }> = []
    for (const entry of entries) {
      if (!entry.isDirectory() || !isStrictVersionString(entry.name)) continue
      const dir = path.join(updatesRoot, entry.name)
      const verifiedPath = path.join(dir, "verified.json")
      const setupPath = path.join(dir, SETUP_ASSET_NAME)
      if (!fs.existsSync(verifiedPath) || !fs.existsSync(setupPath)) continue
      assertNoSymlinks(verifiedPath, updatesRoot)
      assertNoSymlinks(setupPath, updatesRoot)
      const metaRaw = JSON.parse(fs.readFileSync(verifiedPath, "utf8")) as Partial<VerifiedUpdateMetadata>
      if (
        metaRaw.version !== entry.name ||
        metaRaw.file !== SETUP_ASSET_NAME ||
        typeof metaRaw.repo !== "string" ||
        metaRaw.repo.toLowerCase() !== repo.toLowerCase() ||
        typeof metaRaw.sha256 !== "string" ||
        !/^[0-9a-f]{64}$/.test(metaRaw.sha256) ||
        typeof metaRaw.size !== "number" ||
        !Number.isInteger(metaRaw.size) ||
        metaRaw.size < MIN_SETUP_BYTES ||
        metaRaw.size > MAX_SETUP_BYTES ||
        typeof metaRaw.verifiedAt !== "string"
      ) {
        continue
      }
      const stat = fs.statSync(setupPath)
      if (!stat.isFile() || stat.size !== metaRaw.size) continue
      candidates.push({
        version: entry.name,
        stagedPath: setupPath,
        verified: {
          version: metaRaw.version,
          file: SETUP_ASSET_NAME,
          sha256: metaRaw.sha256,
          size: metaRaw.size,
          repo: metaRaw.repo,
          verifiedAt: metaRaw.verifiedAt,
        },
      })
    }
    candidates.sort((a, b) => compareSemver(b.version, a.version))
    const best = candidates.find((c) => isNewerVersion(c.version, currentVersion))
    return best ? { stagedPath: best.stagedPath, verified: best.verified } : null
  } catch {
    return null
  }
}

export function resolveCurrentProductVersion(override?: string): string {
  if (override && parseSemver(override)) return override.trim().replace(/^v/, "")
  const envVersion = process.env.CATHORIZON_VERSION
  if (envVersion && parseSemver(envVersion)) return envVersion.trim().replace(/^v/, "")
  try {
    const versionFile = path.resolve(import.meta.dir, "..", "..", "..", "VERSION")
    if (fs.existsSync(versionFile)) {
      const content = fs.readFileSync(versionFile, "utf8").trim()
      if (parseSemver(content)) return content
    }
  } catch {
    /* ignore */
  }
  return "0.1.3"
}

export function getUpdateStatus(options: UpdaterOptions = {}): UpdateStatus {
  const repo = options.repo && isValidRepoName(options.repo) ? options.repo : DEFAULT_UPDATE_REPO
  const currentVersion = resolveCurrentProductVersion(options.currentVersion)
  const updatesRoot = resolveUpdatesRoot(options.cacheDir)
  const staged = readStagedVerified(updatesRoot, repo, currentVersion)
  const cached = lastCheck && lastCheck.repo.toLowerCase() === repo.toLowerCase() ? lastCheck : null

  const latestVersion = staged?.verified.version ?? cached?.version ?? null
  const available = Boolean(staged) || (latestVersion !== null && isNewerVersion(latestVersion, currentVersion))
  const ready = Boolean(staged)
  return {
    ok: cached?.error ? false : true,
    repo,
    currentVersion,
    busy,
    available,
    ready,
    latestVersion,
    releaseUrl: cached?.releaseUrl ?? (latestVersion ? `https://github.com/${repo}/releases/tag/v${latestVersion}` : null),
    setupSize: staged?.verified.size ?? cached?.setupSize ?? null,
    setupSha256: staged?.verified.sha256 ?? cached?.setupSha256 ?? null,
    stagedPath: staged?.stagedPath ?? null,
    verified: staged?.verified ?? null,
    checkedAt: cached?.checkedAt ?? null,
    message: ready
      ? `CatHorizon v${staged!.verified.version} verificado e pronto para instalar.`
      : available
        ? `Nova versão disponível: CatHorizon v${latestVersion}.`
        : cached?.error
          ? cached.error
          : cached
            ? `CatHorizon v${currentVersion} está atualizado.`
            : "Nenhuma verificação realizada nesta sessão.",
    ...(cached?.error ? { error: cached.error } : {}),
  }
}

function extractReleaseAssets(
  release: unknown,
  repo: string,
): { tag: string; releaseUrl: string; manifestUrl: string; checksumsUrl: string; setupUrl: string } {
  if (!release || typeof release !== "object" || Array.isArray(release)) {
    throw new Error("GitHub release payload must be an object")
  }
  const obj = release as Record<string, unknown>
  if (obj.draft === true || obj.prerelease === true) {
    throw new Error("Latest GitHub release must be public and stable (not draft/prerelease)")
  }
  const tag = typeof obj.tag_name === "string" ? obj.tag_name.trim() : ""
  if (!/^v[0-9]+\.[0-9]+\.[0-9]+([.-][A-Za-z0-9]+)?$/.test(tag) || !parseSemver(tag)) {
    throw new Error(`Invalid GitHub release tag: ${tag}`)
  }
  if (!Array.isArray(obj.assets)) {
    throw new Error("GitHub release assets list is missing")
  }
  const found: Record<string, string> = {}
  for (const requiredName of [RELEASE_MANIFEST_NAME, CHECKSUMS_ASSET_NAME, SETUP_ASSET_NAME]) {
    const matches = obj.assets.filter(
      (item): item is Record<string, unknown> =>
        Boolean(item && typeof item === "object" && !Array.isArray(item) && (item as Record<string, unknown>).name === requiredName),
    )
    if (matches.length !== 1) {
      throw new Error(`Release ${tag} must publish exactly one ${requiredName}`)
    }
    const url = typeof matches[0].browser_download_url === "string" ? matches[0].browser_download_url.trim() : ""
    const expectedUrl = `https://github.com/${repo}/releases/download/${tag}/${requiredName}`
    if (!isAllowedGitHubUrl(url) || url.toLowerCase() !== expectedUrl.toLowerCase()) {
      throw new Error(`Asset ${requiredName} URL does not belong to ${repo} release ${tag}`)
    }
    found[requiredName] = url
  }
  const htmlUrl =
    typeof obj.html_url === "string" && isAllowedGitHubUrl(obj.html_url)
      ? obj.html_url
      : `https://github.com/${repo}/releases/tag/${tag}`
  return {
    tag,
    releaseUrl: htmlUrl,
    manifestUrl: found[RELEASE_MANIFEST_NAME],
    checksumsUrl: found[CHECKSUMS_ASSET_NAME],
    setupUrl: found[SETUP_ASSET_NAME],
  }
}

export async function checkForUpdate(options: UpdaterOptions = {}): Promise<UpdateStatus> {
  const repo = options.repo && isValidRepoName(options.repo) ? options.repo : DEFAULT_UPDATE_REPO
  const currentVersion = resolveCurrentProductVersion(options.currentVersion)
  if (busy) {
    return { ...getUpdateStatus(options), ok: false, message: "Uma verificação/download de atualização já está em andamento." }
  }
  busy = true
  const checkedAt = new Date().toISOString()
  try {
    const latestRes = await fetchGitHubStrict(`https://api.github.com/repos/${repo}/releases/latest`, {
      fetchImpl: options.fetchImpl,
      timeoutMs: options.timeoutMs ?? 20_000,
      userAgentVersion: currentVersion,
    })
    const latestText = await readBoundedText(latestRes, MAX_MANIFEST_BYTES, "GitHub releases/latest")
    const releaseJson = JSON.parse(latestText) as unknown
    const assets = extractReleaseAssets(releaseJson, repo)

    const [manifestRes, sumsRes] = await Promise.all([
      fetchGitHubStrict(assets.manifestUrl, {
        fetchImpl: options.fetchImpl,
        timeoutMs: options.timeoutMs ?? 20_000,
        accept: "application/json",
        userAgentVersion: currentVersion,
      }),
      fetchGitHubStrict(assets.checksumsUrl, {
        fetchImpl: options.fetchImpl,
        timeoutMs: options.timeoutMs ?? 20_000,
        accept: "text/plain",
        userAgentVersion: currentVersion,
      }),
    ])
    const manifestText = await readBoundedText(manifestRes, MAX_MANIFEST_BYTES, RELEASE_MANIFEST_NAME)
    const sumsText = await readBoundedText(sumsRes, MAX_CHECKSUMS_BYTES, CHECKSUMS_ASSET_NAME)
    const manifest = validateReleaseManifest(JSON.parse(manifestText) as unknown, assets.tag)
    crossVerifyReleaseChecksums(manifest, sumsText)

    const available = isNewerVersion(manifest.version, currentVersion)
    lastCheck = {
      repo,
      version: manifest.version,
      tag: assets.tag,
      releaseUrl: assets.releaseUrl,
      setupUrl: assets.setupUrl,
      setupSize: manifest.setupSize,
      setupSha256: manifest.setupSha256,
      checkedAt,
      available,
    }
    busy = false
    return getUpdateStatus(options)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    lastCheck = {
      repo,
      version: "",
      tag: "",
      releaseUrl: `https://github.com/${repo}/releases`,
      setupUrl: "",
      setupSize: 0,
      setupSha256: "",
      checkedAt,
      available: false,
      error: message,
    }
    busy = false
    return {
      ...getUpdateStatus(options),
      ok: false,
      latestVersion: null,
      available: false,
      message: `Falha ao verificar atualizações: ${message}`,
      error: message,
    }
  } finally {
    busy = false
  }
}

export async function downloadUpdate(options: UpdaterOptions = {}): Promise<UpdateStatus> {
  const repo = options.repo && isValidRepoName(options.repo) ? options.repo : DEFAULT_UPDATE_REPO
  const currentVersion = resolveCurrentProductVersion(options.currentVersion)

  if (busy) {
    return { ...getUpdateStatus(options), ok: false, message: "Uma operação de atualização já está em andamento." }
  }

  // Ensure we have a fresh verified release check first.
  if (!lastCheck || lastCheck.repo.toLowerCase() !== repo.toLowerCase() || !lastCheck.setupUrl || lastCheck.error) {
    const checked = await checkForUpdate(options)
    if (!checked.ok) return checked
  }

  const target = lastCheck
  if (!target || !target.version || !target.setupUrl) {
    return { ...getUpdateStatus(options), ok: false, message: "Nenhuma release válida encontrada para download." }
  }
  if (!target.available && !options.allowSameVersion) {
    return {
      ...getUpdateStatus(options),
      ok: true,
      message: `CatHorizon v${currentVersion} já está na versão mais recente (v${target.version}).`,
    }
  }

  busy = true
  const updatesRoot = resolveUpdatesRoot(options.cacheDir)
  const versionDir = path.join(updatesRoot, target.version)
  const partPath = path.join(versionDir, `${SETUP_ASSET_NAME}.part`)
  const finalPath = path.join(versionDir, SETUP_ASSET_NAME)
  const verifiedTmp = path.join(versionDir, "verified.json.tmp")
  const verifiedPath = path.join(versionDir, "verified.json")

  try {
    assertNoSymlinks(updatesRoot)
    fs.mkdirSync(versionDir, { recursive: true })
    assertNoSymlinks(versionDir, updatesRoot)

    const downloadTimeoutMs = options.downloadTimeoutMs ?? 5 * 60_000
    const idleTimeoutMs = Math.max(50, Math.min(downloadTimeoutMs, 60_000))
    const downloadAbort = new AbortController()
    const response = await fetchGitHubStrict(target.setupUrl, {
      fetchImpl: options.fetchImpl,
      timeoutMs: downloadTimeoutMs,
      accept: "application/octet-stream",
      userAgentVersion: currentVersion,
      signal: downloadAbort.signal,
    })
    if (!response.ok) {
      throw new Error(`${SETUP_ASSET_NAME} download returned HTTP ${response.status}`)
    }
    const headerLen = Number(response.headers.get("content-length") ?? "0")
    if (Number.isFinite(headerLen) && headerLen > 0 && headerLen !== target.setupSize) {
      throw new Error(`Download Content-Length (${headerLen}) does not match release.json size (${target.setupSize})`)
    }

    assertNoSymlinks(partPath, updatesRoot)
    const hash = createHash("sha256")
    let received = 0
    const fd = fs.openSync(partPath, "w")
    try {
      if (response.body) {
        const reader = response.body.getReader()
        try {
          while (true) {
            let chunkTimer: ReturnType<typeof setTimeout> | undefined
            const readResult = await Promise.race([
              reader.read(),
              new Promise<never>((_, reject) => {
                chunkTimer = setTimeout(() => {
                  downloadAbort.abort()
                  void reader.cancel().catch(() => undefined)
                  reject(new Error(`Download stalled for ${idleTimeoutMs}ms`))
                }, idleTimeoutMs)
              }),
            ]).finally(() => {
              if (chunkTimer !== undefined) clearTimeout(chunkTimer)
            })
            const { done, value } = readResult
            if (done) break
            if (!value || value.byteLength === 0) continue
            received += value.byteLength
            if (received > target.setupSize) {
              await reader.cancel()
              throw new Error("Download exceeded release.json expected size")
            }
            hash.update(value)
            fs.writeSync(fd, value)
          }
        } finally {
          reader.releaseLock()
        }
      } else {
        let bodyTimer: ReturnType<typeof setTimeout> | undefined
        const buffer = await Promise.race([
          response.arrayBuffer(),
          new Promise<never>((_, reject) => {
            bodyTimer = setTimeout(() => {
              downloadAbort.abort()
              reject(new Error(`Download timed out after ${downloadTimeoutMs}ms`))
            }, downloadTimeoutMs)
          }),
        ]).finally(() => {
          if (bodyTimer !== undefined) clearTimeout(bodyTimer)
        })
        const bytes = new Uint8Array(buffer)
        received = bytes.byteLength
        if (received > target.setupSize) {
          throw new Error("Download exceeded release.json expected size")
        }
        hash.update(bytes)
        fs.writeSync(fd, bytes)
      }
      fs.fsyncSync(fd)
    } finally {
      fs.closeSync(fd)
    }

    const digest = hash.digest("hex")
    if (received !== target.setupSize) {
      throw new Error(`Downloaded size (${received}) does not match expected size (${target.setupSize})`)
    }
    if (digest !== target.setupSha256) {
      throw new Error("Downloaded CatHorizon-Setup.exe SHA-256 does not match release.json / SHA256SUMS")
    }
    if (!validatePe64File(partPath)) {
      throw new Error("Downloaded CatHorizon-Setup.exe is not a valid Windows x64 PE32+ executable")
    }

    assertNoSymlinks(finalPath, updatesRoot)
    fs.renameSync(partPath, finalPath)

    const verifiedMeta: VerifiedUpdateMetadata = {
      version: target.version,
      file: SETUP_ASSET_NAME,
      sha256: digest,
      size: received,
      repo,
      verifiedAt: new Date().toISOString(),
    }
    assertNoSymlinks(verifiedTmp, updatesRoot)
    assertNoSymlinks(verifiedPath, updatesRoot)
    fs.writeFileSync(verifiedTmp, JSON.stringify(verifiedMeta, null, 2) + "\n", "utf8")
    fs.renameSync(verifiedTmp, verifiedPath)

    busy = false
    return {
      ...getUpdateStatus(options),
      ok: true,
      ready: true,
      stagedPath: finalPath,
      verified: verifiedMeta,
      message: `CatHorizon v${target.version} baixado e verificado (SHA-256 + PE32+ x64).`,
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    busy = false
    return {
      ...getUpdateStatus(options),
      ok: false,
      message: `Falha ao baixar/verificar atualização: ${message}`,
      error: message,
    }
  } finally {
    try {
      if (fs.existsSync(partPath)) fs.unlinkSync(partPath)
    } catch {
      /* ignore */
    }
    try {
      if (fs.existsSync(verifiedTmp)) fs.unlinkSync(verifiedTmp)
    } catch {
      /* ignore */
    }
    busy = false
  }
}
