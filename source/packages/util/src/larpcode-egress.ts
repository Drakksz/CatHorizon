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

import { execFile } from "node:child_process"
import { existsSync } from "node:fs"
import net from "node:net"

type Diag = (message: string) => void

let diag: Diag = () => {}

/** Route rotation diagnostics into the caller's sink. */
export function setEgressDiagnostics(sink: Diag): void {
  diag = sink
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
  return process.env.LARPCODE_WARP_PROXY || "http://127.0.0.1:40000"
}

/**
 * Return `warpProxyUrl()` when the local WarpProxy listener is accepting TCP
 * connections, or `undefined` when WARP is disconnected or in system-wide mode.
 */
export async function activeWarpProxyUrl(timeoutMs = 150): Promise<string | undefined> {
  const proxy = warpProxyUrl()
  if (!proxy || !warpRotationEnabled()) return undefined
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

/** Rotation is opt-in: a user with no WARP installed must not pay for the probe. */
export function warpRotationEnabled(): boolean {
  const flag = process.env.LARPCODE_WARP_ROTATE
  if (flag === "0" || flag === "false") return false
  return warpCli() !== undefined
}

function run(args: string[], timeoutMs: number): Promise<{ code: number; out: string }> {
  const bin = warpCli()
  if (!bin) return Promise.resolve({ code: 1, out: "warp-cli not found" })
  return new Promise((resolve) => {
    execFile(bin, args, { timeout: timeoutMs, windowsHide: true }, (error, stdout, stderr) => {
      const out = `${stdout ?? ""}${stderr ?? ""}`.trim()
      resolve({ code: error ? 1 : 0, out })
    })
  })
}

/**
 * Normalize an IPv6 address (including `::` zero-compression such as Cloudflare
 * WARP's `2a09:bac5:ca5:305a::4d1:24`) into its exact `/64` block (first 4
 * hextets). Previously `parts.length < 8` missed every `::`-compressed WARP
 * address, causing rotations on the same `/64` to look "fresh".
 */
function blockOf(address: string): string {
  const trimmed = address.trim().toLowerCase()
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

/** Address reported by the WARP proxy, or undefined when the tunnel is down. */
async function egressAddress(proxy: string): Promise<string | undefined> {
  try {
    const response = await fetch("https://api64.ipify.org", {
      proxy,
      signal: AbortSignal.timeout(15_000),
    } as RequestInit)
    if (!response.ok) return undefined
    const text = (await response.text()).trim()
    return text.length > 0 ? text : undefined
  } catch {
    return undefined
  }
}

/** The block requests are currently leaving from, for the spent-block list. */
export async function currentEgressBlock(): Promise<string | undefined> {
  const proxy = warpProxyUrl()
  if (!proxy || !warpRotationEnabled()) return undefined
  const address = await egressAddress(proxy)
  return address ? blockOf(address) : undefined
}

const ROTATE_ATTEMPTS = 2
const SETTLE_MS = 1_500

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
  if (!warpRotationEnabled()) return undefined
  rollDayIfNeeded()
  const proxy = warpProxyUrl()
  if (!proxy) return undefined
  const before = await egressAddress(proxy)
  if (before) spentBlocks.add(blockOf(before))

  for (let attempt = 1; attempt <= ROTATE_ATTEMPTS; attempt++) {
    diag(`[egress] rotate attempt ${attempt}/${ROTATE_ATTEMPTS} (spent=${spentBlocks.size})`)
    // Renew the key pair so Cloudflare assigns a different client /64 block.
    await run(["tunnel", "rotate-keys"], 15_000)
    await run(["disconnect"], 15_000)
    await new Promise((resolve) => setTimeout(resolve, 450))
    await run(["connect"], 15_000)
    // Poll rather than sleep once: the address appears a moment after connect,
    // and reading it early reports the previous block as if it were the new one.
    let after: string | undefined
    for (let poll = 0; poll < 5; poll++) {
      await new Promise((resolve) => setTimeout(resolve, Math.min(SETTLE_MS, 1_200)))
      after = await egressAddress(proxy)
      if (after && !spentBlocks.has(blockOf(after))) break
    }
    if (!after) {
      diag(`[egress] tunnel not reporting an address after attempt ${attempt}`)
      continue
    }
    const block = blockOf(after)
    if (spentBlocks.has(block)) {
      diag(`[egress] attempt ${attempt} landed on spent block ${block}`)
      continue
    }
    diag(`[egress] moved ${before ?? "unknown"} -> ${after}`)
    return block
  }

  // Every key rotation reused a spent block. Deleting the registration is the
  // only step left that cannot hand back the same one.
  diag(`[egress] key rotation exhausted; resetting the registration`)
  await run(["disconnect"], 20_000)
  await run(["registration", "delete"], 25_000)
  await new Promise((resolve) => setTimeout(resolve, 2_000))
  if ((await run(["registration", "new"], 30_000)).code !== 0) {
    diag(`[egress] could not create a replacement registration`)
    return undefined
  }
  await run(["connect"], 20_000)
  for (let poll = 0; poll < 6; poll++) {
    await new Promise((resolve) => setTimeout(resolve, SETTLE_MS))
    const after = await egressAddress(proxy)
    if (!after) continue
    const block = blockOf(after)
    if (!spentBlocks.has(block)) {
      diag(`[egress] registration reset reached ${after}`)
      return block
    }
  }
  // Everything is burnt. Recycle the oldest block rather than refusing to
  // rotate at all: a request on a known-spent block still behaves the same as
  // one on a stale address, and the daily reset is the real fix.
  diag(`[egress] every block is spent; recycling`)
  spentBlocks.clear()
  const recycled = await egressAddress(proxy)
  return recycled ? blockOf(recycled) : undefined
}

/**
 * Rotate at most once per cooldown window.
 *
 * A spent block answers instantly, so without this a session that keeps retrying
 * would cycle the tunnel on every request and cut its own streams. The window is
 * short because a spent block is common and the next one is often fine.
 */
const ROTATE_COOLDOWN_MS = 8_000
let lastRotationAt = 0
let activeRotation: Promise<string | undefined> | undefined

export async function rotateEgressThrottled(force = false): Promise<string | undefined> {
  if (activeRotation) return activeRotation
  const now = Date.now()
  if (!force && now - lastRotationAt < ROTATE_COOLDOWN_MS) {
    diag(`[egress] rotation cooling down (${Math.round((now - lastRotationAt) / 1000)}s since last)`)
    return undefined
  }
  lastRotationAt = now
  activeRotation = rotateEgress().finally(() => {
    activeRotation = undefined
  })
  return activeRotation
}

export async function forceRotateEgress(): Promise<string | undefined> {
  return rotateEgressThrottled(true)
}
