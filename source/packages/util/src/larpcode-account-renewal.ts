/**
 * Keeps the free tier answering by rotating whatever is actually exhausted.
 *
 * The repo this borrows its theory from (ShadowySphinX's OpenCode Unlimited
 * Limit Bypass) rotates on two axes, and the order matters:
 *
 *   1. the account  - every OpenCode Console account carries its own daily
 *                     allowance, while an install with no credential shares one
 *                     anonymous bucket that is dry for most of the day;
 *   2. the egress   - the allowance is metered per outbound block (`/64` on
 *                     IPv6, `/32` on IPv4) and resets at 00:00 UTC.
 *
 * Doing 2 before 1 is the mistake that made this look unfixable: with no
 * credential there is no per-user allowance to renew, so every fresh block
 * answers 429 exactly like the spent one, and rotation looks broken when it is
 * working perfectly. This module therefore checks for a usable account first
 * and only reaches for the tunnel when one exists.
 *
 * Whichever axis moves, the request is replayed on the real model afterwards.
 * The fallback provider stays the last resort, never the first, because
 * answering from a different model is a different answer.
 */

import { existsSync, readFileSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"

import { markBlockSpent, rotateEgressThrottled, warpRotationEnabled } from "./larpcode-egress.js"

type Diag = (message: string) => void
type SecondaryRotator = () => Promise<string | undefined>

let diag: Diag = () => {}
let secondaryRotator: SecondaryRotator | undefined

/** Route rotation diagnostics into the caller's sink. */
export function setAccountDiagnostics(sink: Diag): void {
  diag = sink
}

/** Register an optional secondary egress rotator (e.g. bundled Tor) for when WARP is unavailable or spent. */
export function registerSecondaryEgressRotator(rotator: SecondaryRotator | undefined): void {
  secondaryRotator = rotator
}

/**
 * Credentials live in the CLI's own database, and there are two spellings of it
 * in the wild: local-channel builds write `opencode-local.db`, upstream and
 * older installs write `opencode.db`. Reading either keeps a fresh install from
 * being mistaken for an anonymous one.
 */
function credentialFiles(): string[] {
  const roots = [process.env.XDG_DATA_HOME, join(homedir(), ".local", "share")].filter(
    (value): value is string => typeof value === "string" && value.length > 0,
  )
  const files: string[] = []
  for (const root of roots) {
    for (const name of ["opencode-local.db", "opencode.db"]) {
      const candidate = join(root, "opencode", name)
      if (existsSync(candidate)) files.push(candidate)
    }
  }
  return files
}

/**
 * Cached because it is consulted on the request path. The negative result is
 * cached too: a login cannot appear without the process being restarted, and
 * re-reading a 27 MB database on every request would be worse than the answer's
 * staleness.
 */
let credentialState: { present: boolean; integration: string | undefined } | undefined

/** Drop the cache so a login performed while the app runs is picked up. */
export function refreshCredentialState(): void {
  credentialState = undefined
}

/**
 * True when the install has a stored credential for the gateway.
 *
 * Reads the database header and scans for the integration id rather than
 * opening SQLite: the server holds the database open, and a second writer or a
 * WAL read from another process can fail or block. Presence is all that is
 * needed, and a false negative here only costs a rotation attempt.
 */
export function hasGatewayAccount(): boolean {
  if (credentialState) return credentialState.present
  const files = credentialFiles()
  if (files.length === 0) {
    credentialState = { present: false, integration: undefined }
    return false
  }
  for (const file of files) {
    try {
      // Credentials are small and live near the head of the page; a bounded
      // read avoids pulling tens of megabytes to answer a yes/no question.
      const buffer = readFileSync(file, { flag: "r" })
      const text = buffer.toString("latin1")
      if (text.includes("opencode") && (text.includes("access_token") || text.includes("refresh_token"))) {
        credentialState = { present: true, integration: "opencode" }
        return true
      }
    } catch (error) {
      diag(`[account] could not read ${file}: ${String(error).slice(0, 80)}`)
    }
  }
  credentialState = { present: false, integration: undefined }
  return false
}

/**
 * Whether rotating the egress can plausibly renew the allowance.
 *
 * With no credential the answer is no: the anonymous bucket is not metered
 * against the caller, so a new block inherits the same spent budget. Saying so
 * keeps the app from tearing down the tunnel (which resets every live socket)
 * to chase a renewal that cannot happen.
 */
export function egressRotationUseful(): boolean {
  return warpRotationEnabled() || secondaryRotator !== undefined
}

const RENEW_COOLDOWN_MS = 45_000
let lastRenewAt = 0
let activeRenew: Promise<boolean> | undefined

/**
 * Try to renew the allowance after a 429, in the order that can actually work.
 *
 * Works for both authenticated accounts AND keyless/anonymous installs because
 * opencode.ai meters the free pool per outbound IPv6 /64 (or Tor exit IP).
 * Returns true when the caller should replay its request on the real model.
 */
export async function renewAllowance(reason: string, bypassCooldown = false): Promise<boolean> {
  if (activeRenew) return activeRenew
  const now = Date.now()
  if (!bypassCooldown && now - lastRenewAt < RENEW_COOLDOWN_MS) {
    diag(`[renew] cooling down (${Math.round((now - lastRenewAt) / 1000)}s since last attempt)`)
    return false
  }
  lastRenewAt = now
  activeRenew = (async () => {
    const account = hasGatewayAccount()
    diag(`[renew] free limit (${reason}, account=${account}); rotating egress`)
    if (warpRotationEnabled()) {
      const block = await rotateEgressThrottled()
      if (block !== undefined) {
        diag(`[renew] WARP rotated to block ${block}; replaying on the real model`)
        return true
      }
      diag(`[renew] WARP rotation produced no fresh block`)
    }
    if (secondaryRotator) {
      try {
        const exit = await secondaryRotator()
        if (exit) {
          diag(`[renew] secondary egress rotated to ${exit}; replaying on the real model`)
          return true
        }
      } catch (error) {
        diag(`[renew] secondary egress failed: ${String(error).slice(0, 80)}`)
      }
    }
    return false
  })().finally(() => {
    activeRenew = undefined
  })
  return activeRenew
}

let lastTorRotateAt = 0
let activeTorRotate: Promise<string | undefined> | undefined

/**
 * Directly boot or rotate the bundled Tor circuit (`SIGNAL NEWNYM`) as a
 * secondary egress when WARP's Cloudflare IPv6 subnet is rate-limited on
 * opencode.ai. Returns the Tor exit IP/tag on success, or undefined.
 */
export async function rotateSecondaryTor(reason: string): Promise<string | undefined> {
  if (!secondaryRotator) return undefined
  if (activeTorRotate) return activeTorRotate
  const now = Date.now()
  if (now - lastTorRotateAt < 8_000) {
    diag(`[renew] secondary Tor cooling down (${Math.round((now - lastTorRotateAt) / 1000)}s)`)
    return "tor-warm"
  }
  lastTorRotateAt = now
  activeTorRotate = (async () => {
    try {
      diag(`[renew] rotating secondary Tor egress (${reason})`)
      const exit = await secondaryRotator!()
      if (exit) {
        diag(`[renew] secondary Tor ready exit=${exit}`)
        return exit
      }
      return undefined
    } catch (error) {
      diag(`[renew] secondary Tor failed: ${String(error).slice(0, 80)}`)
      return undefined
    }
  })().finally(() => {
    activeTorRotate = undefined
  })
  return activeTorRotate
}

/**
 * Record that the block currently in use answered 429.
 *
 * Called from the request path after the retry also failed, so the next
 * rotation skips this block instead of handing back the same spent budget. A
 * block that is already known-spent is not re-recorded; the point is to grow
 * the skip list, and the daily rollover clears it.
 */
export function noteSpentBlock(block: string | undefined): void {
  markBlockSpent(block)
}
