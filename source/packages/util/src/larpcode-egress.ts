/**
 * Egress rotation for the free pool, using Cloudflare WARP.
 *
 * The free allowance is metered on the outbound network block per UTC day, not
 * on the model or the account: a `/64` on IPv6 or a `/32` on IPv4. Once a block
 * is spent, every model in the free catalog answers 429 `FreeUsageLimitError`
 * from that block, and no client-side retry or model switch changes it. Moving
 * to a different block is the only thing that does.
 *
 * WARP is already installed and its local proxy hands out a routable IPv6
 * address, so a rotation is a disconnect/connect cycle on that proxy. The
 * technique is the one documented by ShadowySphinX's OpenCode Unlimited Limit
 * Bypass; this is an independent implementation of the same idea, and it
 * credits that project as the source of the approach.
 *
 * One thing that project's README warns about and this module has to live with:
 * WARP hands out `/64`s from a shared pool that is largely spent, so a fresh
 * address is often a spent block too. A rotation is therefore worth a few
 * attempts and no more — repeating it forever burns seconds per request without
 * buying quota, and the honest answer at that point is the fallback provider.
 */

import { existsSync } from "node:fs"
import net from "node:net"
import { policy, resolved, type Egress } from "./larpcode-settings.js"

type Diag = (message: string) => void

let diag: Diag = () => {}

/** Route rotation diagnostics into the caller's sink. */
export function setEgressDiagnostics(sink: Diag): void {
  diag = (line) => { try { sink(line) } catch { /* Diagnostics cannot break rotation. */ } }
}

/** Default install path; `warp-cli` is not on PATH unless the user added it. */
const WARP_CLI_CANDIDATES = [
  process.env.LARPCODE_WARP_CLI,
  "C:\\Program Files\\Cloudflare\\Cloudflare WARP\\warp-cli.exe",
  "/usr/bin/warp-cli",
  "/usr/local/bin/warp-cli",
].filter((value): value is string => typeof value === "string" && value.length > 0)

let cliCache: string | null | undefined

export function warpCli(): string | undefined {
  if (cliCache !== undefined) return cliCache ?? undefined
  cliCache = WARP_CLI_CANDIDATES.find((candidate) => existsSync(candidate)) ?? null
  return cliCache ?? undefined
}

export function torProxyUrl(): string {
  return process.env.LARPCODE_TOR_PROXY || "socks5h://127.0.0.1:9150"
}

/**
 * Return `torProxyUrl()` (`socks5h://127.0.0.1:9150`) when the bundled Tor
 * SOCKS5 listener is accepting TCP connections, or `undefined` when Tor is down.
 */
export async function activeTorProxyUrl(timeoutMs = 150): Promise<string | undefined> {
  const proxy = torProxyUrl()
  let host = "127.0.0.1"
  let port = 9150
  try {
    const parsed = new URL(proxy)
    host = parsed.hostname || "127.0.0.1"
    port = Number(parsed.port || 9150)
  } catch {
    /* defaults */
  }
  return new Promise((resolve) => {
    const socket = net.connect({ host, port })
    let settled = false
    const finish = (up: boolean) => {
      if (settled) return
      settled = true
      socket.destroy()
      resolve(up ? proxy : undefined)
    }
    socket.setTimeout(timeoutMs)
    socket.once("connect", () => finish(true))
    socket.once("timeout", () => finish(false))
    socket.once("error", () => finish(false))
  })
}

export function warpProxyUrl(): string | undefined {
  return process.env.LARPCODE_WARP_PROXY || process.env.CATHORIZON_WARP_PROXY || "http://127.0.0.1:40000"
}

/**
 * Return `warpProxyUrl()` when the local WarpProxy listener is accepting TCP
 * connections, or `undefined` when WARP is disconnected or in system-wide mode.
 */
export async function activeWarpProxyUrl(timeoutMs = 150): Promise<string | undefined> {
  const proxy = warpProxyUrl()
  if (!proxy) return undefined
  let host: string
  let port: number
  try {
    const parsed = new URL(proxy)
    host = parsed.hostname
    port = Number(parsed.port || (parsed.protocol === "https:" ? 443 : 80))
    if (!host || !Number.isFinite(port) || port <= 0) return undefined
  } catch {
    return undefined
  }
  return new Promise((resolve) => {
    const socket = net.connect({ host, port })
    let settled = false
    const finish = (up: boolean) => {
      if (settled) return
      settled = true
      socket.destroy()
      resolve(up ? proxy : undefined)
    }
    socket.setTimeout(timeoutMs)
    socket.once("connect", () => finish(true))
    socket.once("timeout", () => finish(false))
    socket.once("error", () => finish(false))
  })
}

const WARP_TRACE_CACHE_TTL_MS = 5_000
const WARP_TRACE_FAILURE_CACHE_TTL_MS = 1_000
let selectedWarpTraceGeneration = 0
type WarpTraceCacheEntry = {
  route: string
  expiresAt: number
  verified: boolean
  pending?: Promise<boolean>
}
const selectedWarpTraceCache = new Map<string, WarpTraceCacheEntry>()

/** Drop cached WARP health whenever the selected route may have changed. */
export function invalidateSelectedWarpTraceCache(): void {
  selectedWarpTraceGeneration++
  selectedWarpTraceCache.clear()
}

async function verifiedWarpRoute(proxy: string | undefined): Promise<boolean> {
  const route = `warp:${proxy ?? "system"}`
  const cached = selectedWarpTraceCache.get(route)
  if (cached) {
    if (cached.pending) return cached.pending
    if (Date.now() < cached.expiresAt) return cached.verified
  }
  const entry: WarpTraceCacheEntry = { route, expiresAt: Date.now() + WARP_TRACE_CACHE_TTL_MS, verified: false }
  entry.pending = (async () => {
    try {
      const { probeWarpTrace, verifiedWarpTraceIp } = await import("./larpcode-warp.js")
      return Boolean(verifiedWarpTraceIp(await probeWarpTrace({ proxyUrl: proxy ?? null })))
    } catch {
      return false
    }
  })()
  selectedWarpTraceCache.set(route, entry)
  while (selectedWarpTraceCache.size > 4) selectedWarpTraceCache.delete(selectedWarpTraceCache.keys().next().value!)
  const verified = await entry.pending
  if (selectedWarpTraceCache.get(route) === entry) {
    entry.pending = undefined
    entry.verified = verified
    entry.expiresAt = Date.now() + (verified ? WARP_TRACE_CACHE_TTL_MS : WARP_TRACE_FAILURE_CACHE_TTL_MS)
  }
  return verified
}

/** Cross-provider fallback remains controlled by both the user option and mode. */
export function freeFallbackEnabled(): boolean {
  const settings = resolved()
  return settings.freeFallback && policy(settings.mode).fallback
}

/** Run no cross-provider request when fallback is disabled. */
export async function runFreeFallback<T>(run: () => Promise<T>): Promise<T | undefined> {
  if (!freeFallbackEnabled()) return undefined
  return run()
}

/** Rotation is opt-in: a user with no WARP installed must not pay for the probe. */
export function warpRotationEnabled(): boolean {
  const flag = process.env.LARPCODE_WARP_ROTATE?.toLowerCase()
  if (flag === "0" || flag === "false" || resolved().egress !== "warp") return false
  return warpCli() !== undefined
}

/**
 * Normalize an IPv6 address (including `::` zero-compression such as Cloudflare
 * WARP's `2a09:bac5:ca5:305a::4d1:24`) into its exact `/64` block (first 4
 * hextets). Previously `parts.length < 8` missed every `::`-compressed WARP
 * address, causing rotations on the same `/64` to look "fresh".
 */
export function egressBlockForAddress(address: string): string {
  const trimmed = address.trim().toLowerCase()
  if (!net.isIP(trimmed)) return ""
  if (!trimmed.includes(":")) return trimmed
  const halves = trimmed.split("::")
  if (halves.length === 2) {
    const left = halves[0] ? halves[0].split(":").filter(Boolean) : []
    const right = halves[1] ? halves[1].split(":").filter(Boolean) : []
    const missing = Math.max(0, 8 - left.length - right.length)
    const full = [...left, ...Array.from({ length: missing }, () => "0"), ...right]
    if (full.length >= 4) {
      return full
        .slice(0, 4)
        .map((h) => h.padStart(4, "0"))
        .join(":")
    }
  }
  const parts = trimmed.split(":").filter(Boolean)
  if (parts.length >= 4) {
    return parts
      .slice(0, 4)
      .map((h) => h.padStart(4, "0"))
      .join(":")
  }
  return trimmed
}

/** The block requests are currently leaving from, for the spent-block list. */
export async function currentEgressBlock(): Promise<string | undefined> {
  if (resolved().egress !== "warp") return undefined
  const { probeWarpTrace, verifiedWarpTraceIp } = await import("./larpcode-warp.js")
  const address = verifiedWarpTraceIp(await probeWarpTrace())
  return address ? egressBlockForAddress(address) : undefined
}

/** Accept only a changed, unspent address block as a rotation result. */
export function freshEgressBlock(before: string, after: string, spent: ReadonlySet<string>): string | undefined {
  if (!net.isIP(before) || net.isIP(before) !== net.isIP(after) || before === after) return undefined
  const previous = egressBlockForAddress(before)
  const next = egressBlockForAddress(after)
  if (!previous || !next || previous === next || spent.has(next)) return undefined
  return next
}

/**
 * Blocks that answered 429. A spent block stays spent until the daily reset, so
 * re-landing on one is a wasted cycle: the tunnel is torn down, every live
 * socket is reset, and the next request is refused by the same budget. The repo
 * this technique comes from keeps the same list and only recycles it when every
 * block has been burnt, which is the behaviour here.
 */
const spentBlocks = new Set<string>()

/** Record a block as spent so a later rotation does not land on it again. */
export function markBlockSpent(block: string | undefined): void {
  if (!block) return
  spentBlocks.add(block)
}

export function spentBlockCount(): number {
  return spentBlocks.size
}

/** Clears the list, used when the UTC day rolls over and blocks refill. */
export function clearSpentBlocks(): void {
  spentBlocks.clear()
}

/** UTC day key, so a change of day drops yesterday's blacklist. */
function utcDay(): string {
  return new Date().toISOString().slice(0, 10)
}

let spentDay = utcDay()

function rollDayIfNeeded(): void {
  const today = utcDay()
  if (today !== spentDay) {
    spentDay = today
    spentBlocks.clear()
    diag(`[egress] new UTC day; spent-block list cleared`)
  }
}

/**
 * Move the tunnel to a different block.
 *
 * `tunnel rotate-keys` is the step that matters. A plain disconnect/connect
 * renews the session on the same WireGuard key and Cloudflare hands back the
 * same `/64`, which is why rotation looked like it worked while the request kept
 * being refused: the address changed in its interface id but not in the block
 * the allowance is metered on. Rotating the key pair makes Cloudflare assign a
 * new client block. A full registration reset is the fallback for when even that
 * reuses the block, and it is the only rotation that cannot reuse it.
 *
 * Returns the new block, or undefined when no attempt produced one outside the
 * spent list.
 */
export async function rotateEgress(): Promise<string | undefined> {
  const outcome = await rotateWarpOutcome()
  return outcome.status === "rotated" ? egressBlockForAddress(outcome.ip_after) : undefined
}

/**
 * Rotate at most once per cooldown window.
 *
 * A spent block answers instantly, so without this a session that keeps retrying
 * would cycle the tunnel on every request and cut its own streams. The window is
 * short because a spent block is common and the next one is often fine.
 */
export async function rotateEgressThrottled(_force = false): Promise<string | undefined> {
  // Automatic callers cannot bypass the shared cooldown or hourly ceiling.
  return rotateEgress()
}

export async function forceRotateEgress(): Promise<string | undefined> {
  return rotateEgressThrottled(true)
}

export type EgressRotationOutcome =
  | { status: "rotated"; mode: Egress; ip_before: string; ip_after: string; steps: string[] }
  | { status: "same_ip"; mode: Egress; ip_before: string; ip_after: string; steps: string[] }
  | { status: "unverified"; mode: Egress; ip_before: string | null; ip_after: string | null; steps: string[] }
  | { status: "skipped"; mode: Egress; reason: string }
  | { status: "failed"; mode: Egress; step: string; error: string; ip_before?: string | null; steps: string[] }

const rotationHistory: number[] = []
const ROTATE_COOLDOWN_MS = 45_000
let lastRotationAt = Number.NEGATIVE_INFINITY
let activeRotation: { mode: Egress; promise: Promise<EgressRotationOutcome> } | undefined
let lastOutcome: { mode: Egress; status: string; at: number } | undefined

/** Metadata only: addresses and command output never enter this public snapshot. */
export function egressRotationStatus() {
  const now = Date.now()
  while (rotationHistory.length && rotationHistory[0] <= now - 3600_000) rotationHistory.shift()
  return {
    ...(lastOutcome ? { last: { ...lastOutcome } } : {}),
    running: Boolean(activeRotation), attempts: rotationHistory.length,
    maxPerHour: Math.min(30, resolved().autoRotateMaxPerHour),
    cooldownMs: Math.max(0, ROTATE_COOLDOWN_MS - (now - lastRotationAt)),
  }
}

/** One serializer and budget for every automatic lane, including legacy entry points. */
export async function runEgressRotation(
  mode: Egress,
  rotate: () => Promise<EgressRotationOutcome>,
  automatic = true,
): Promise<EgressRotationOutcome> {
  const settings = resolved()
  const skipped = (reason: string): EgressRotationOutcome => ({ status: "skipped", mode, reason })
  if (settings.egress !== mode) return skipped("selected route differs")
  if (automatic && (!settings.autoRotate || !policy(settings.mode).rotate)) return skipped("automatic rotation disabled")
  if (automatic && mode === "warp" && /^(?:0|false)$/i.test(process.env.LARPCODE_WARP_ROTATE ?? "")) return skipped("WARP rotation disabled")
  if (activeRotation) return activeRotation.mode === mode ? activeRotation.promise : skipped("another lane is rotating")
  const now = Date.now()
  const summary = egressRotationStatus()
  if (automatic && (summary.attempts >= summary.maxPerHour || now - lastRotationAt < ROTATE_COOLDOWN_MS)) {
    return skipped(summary.attempts >= summary.maxPerHour ? "hourly rotation limit" : "rotation cooldown")
  }
  if (automatic) rotationHistory.push(now)
  invalidateSelectedWarpTraceCache()
  const promise = Promise.resolve().then(rotate).then((outcome): EgressRotationOutcome => {
    if (resolved().egress !== mode) return skipped("route changed during rotation")
    if (outcome.status === "rotated") {
      if (!net.isIP(outcome.ip_before) || net.isIP(outcome.ip_before) !== net.isIP(outcome.ip_after) || outcome.ip_before === outcome.ip_after) {
        return { status: "unverified", mode, ip_before: outcome.ip_before, ip_after: outcome.ip_after, steps: outcome.steps }
      }
      if (mode === "warp") {
        rollDayIfNeeded()
        const block = freshEgressBlock(outcome.ip_before, outcome.ip_after, spentBlocks)
        if (!block) return { ...outcome, status: "same_ip" }
        spentBlocks.add(egressBlockForAddress(outcome.ip_before))
      }
    }
    return outcome
  }).catch((): EgressRotationOutcome => ({ status: "failed", mode, step: "rotation", error: "Egress rotation failed", steps: [] }))
    .then((outcome) => {
      lastRotationAt = Date.now()
      lastOutcome = { mode, status: outcome.status, at: lastRotationAt }
      diag(`[egress] mode=${mode} post_status=${outcome.status}`)
      return outcome
    }).finally(() => {
      activeRotation = undefined
      invalidateSelectedWarpTraceCache()
    })
  activeRotation = { mode, promise }
  return promise
}

/** Canonical WARP cycle shared with the manual core reset. */
export function rotateWarpOutcome(automatic = true): Promise<EgressRotationOutcome> {
  return runEgressRotation("warp", async () => {
    const { rotateWarpEgress } = await import("./larpcode-warp.js")
    const outcome = await rotateWarpEgress({ log: (line) => diag(line) })
    if ("ip_before" in outcome) diag(`[egress] ip_before=${outcome.ip_before ?? "unknown"}`)
    if ("ip_after" in outcome) diag(`[egress] ip_after=${outcome.ip_after ?? "unknown"}`)
    return { ...outcome, mode: "warp" }
  }, automatic)
}

const infiniteProviders = new Set(["opencode", "pollinations", "beaverai", "ovhcloud", "kilo-free", "vireonix", "jarvisclaw", "apisfreellm", "miklium"])
export type EgressModel = { providerID: string; id: string; cost?: unknown }
const catalogEligibility = new Map<string, boolean>()

/** Missing pricing is accepted only for an identified catalog model. */
export function isInfiniteEgressModel(providerID: string, model: { cost?: unknown }): boolean {
  if (!infiniteProviders.has(providerID.toLowerCase())) return false
  if (model.cost === undefined || model.cost === null) return true
  const prices = Array.isArray(model.cost) ? model.cost : [model.cost]
  return prices.every((price) => {
    if (!price || typeof price !== "object") return false
    return [price.input, price.output, price.cache?.read, price.cache?.write, price.cache_read, price.cache_write]
      .every((value) => value === undefined || (typeof value === "number" && Number.isFinite(value) && value === 0))
  })
}

export function recordEgressModel(model: EgressModel, wireID = model.id): void {
  if (catalogEligibility.size > 4096) catalogEligibility.clear()
  const eligible = isInfiniteEgressModel(model.providerID, model)
  catalogEligibility.set(`${model.providerID}/${model.id}`, eligible)
  catalogEligibility.set(`${model.providerID}/${wireID}`, eligible)
}

export function isRecordedEgressModel(model: EgressModel | undefined): boolean {
  return Boolean(model && catalogEligibility.get(`${model.providerID}/${model.id}`) === true)
}

export function isInfiniteProviderID(providerID: string): boolean {
  return infiniteProviders.has(providerID.toLowerCase())
}

export function resetEgressRotationStateForTests(): void {
  rotationHistory.length = 0
  lastRotationAt = Number.NEGATIVE_INFINITY
  activeRotation = undefined
  lastOutcome = undefined
  spentBlocks.clear()
  catalogEligibility.clear()
  invalidateSelectedWarpTraceCache()
}

export async function waitForEgressRotation(): Promise<void> {
  await activeRotation?.promise
}

/** Account/billing/authentication quotas do not become IP failures. */
export function isIpWideEgressError(status: number, body: string): boolean {
  if (status !== 429 && status !== 403) return false
  if (/BudgetLimit|GoUsageLimit|billing|insufficient[_ ](?:quota|balance)|credits|account.{0,24}(?:quota|limit)|invalid.{0,8}(?:key|token)|sign up|promotion_model_limit/i.test(body)) return false
  return /FreeUsageLimit|free usage limit|(?:ip|address|network|subnet)[_ -]?(?:wide|limit|quota)|(?:quota|rate limit|limit).{0,40}(?:IP address|per IP|per network)/i.test(body)
}

const infiniteHosts = new Set(["opencode.ai", "net.beaverai.org", "text.pollinations.ai", "gen.pollinations.ai", "image.pollinations.ai", "oai.endpoints.kepler.ai.cloud.ovh.net", "api.kilo.ai", "ai-gateway.kilo.ai", "vireonix.ai", "api.vireonix.ai", "api.jarvisclaw.ai", "api.apisfreellm.com", "miklium.vercel.app"])
let torEgressFetch: ((input: Parameters<typeof fetch>[0], init?: RequestInit) => Promise<Response>) | undefined

export function registerTorEgressFetch(fetcher: typeof torEgressFetch): void {
  torEgressFetch = fetcher
}

export async function fetchSelectedEgress(
  input: Parameters<typeof fetch>[0], init?: RequestInit,
  native: (input: Parameters<typeof fetch>[0], init?: RequestInit) => Promise<Response> = fetch,
): Promise<Response> {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url
  const host = new URL(url).hostname.toLowerCase()
  const controlled = infiniteHosts.has(host) || host.endsWith(".opencode.ai") || host.endsWith(".beaverai.org")
  if (!controlled) return native(input, init)
  await waitForEgressRotation()
  if (resolved().egress === "tor") {
    if (!torEgressFetch) throw new Error("Selected Tor transport is unavailable")
    return torEgressFetch(input, { ...init, proxy: undefined } as RequestInit)
  }
  const proxy = await selectedEgressProxy(url)
  return native(input, { ...init, proxy } as RequestInit)
}

/** Resolve a selected lane without silently substituting a direct connection. */
export async function selectedEgressProxy(url: string): Promise<string | undefined> {
  const host = new URL(url).hostname.toLowerCase()
  if (!infiniteHosts.has(host) && !host.endsWith(".opencode.ai") && !host.endsWith(".beaverai.org")) return undefined
  await waitForEgressRotation()
  if (resolved().egress === "tor") {
    invalidateSelectedWarpTraceCache()
    return torProxyUrl()
  }
  const generation = selectedWarpTraceGeneration
  const configuredProxy = warpProxyUrl()
  const proxy = await activeWarpProxyUrl()
  if (!(await verifiedWarpRoute(proxy)) || generation !== selectedWarpTraceGeneration || resolved().egress !== "warp" || configuredProxy !== warpProxyUrl()) {
    throw new Error("Selected WARP route is unavailable or unverified")
  }
  return proxy // Undefined only when the system-wide WARP route itself was verified.
}
