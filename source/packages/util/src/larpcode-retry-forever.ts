/**
 * Never give up on a request that hit the free wall, and never lose the chat.
 *
 * The upstream allowance is a shared anonymous bucket that is dry for most of
 * the day, so a request can be refused for hours while the provider itself is
 * healthy. Rotating the egress sometimes helps and sometimes does not; either
 * way the user asked for an answer, and an answer that arrives slowly is worth
 * more than an error that arrives fast.
 *
 * Two things have to be true for "keep trying" to be honest rather than a
 * spinner that never resolves:
 *
 *   1. the retry must be bounded in what it does per attempt (rotate, then ask
 *      again) and unbounded only in how long it is willing to keep doing that;
 *   2. the conversation must not be lost while it waits, or a late answer
 *      arrives with no question attached to it.
 *
 * The second is why this also clears the client-side lockout. OpenCode records
 * a rate-limit timestamp in its own state and refuses further prompts until it
 * is purged, so a request that would have succeeded after a rotation never gets
 * sent at all. Clearing that row is what makes the retry reachable.
 *
 * Borrowed in approach from ShadowySphinx's OpenCode Unlimited Limit Bypass,
 * which solves the same problem with a guard process plus auto-resume. This is
 * an independent implementation inside the request path, so no external process
 * or scheduled task has to be installed for it to work.
 *
 * The proxy screening approach comes from Tazmyan's OpenCode-Unlimited and from
 * the OpenCodeInfinite launcher, which both refuse to hand a request to an
 * unverified exit: they clear the Cloudflare trace first and, when the API-host
 * check is on, confirm the candidate can reach the API before spending a
 * message on it. A candidate that fails is dropped instead of becoming the next
 * route. `screenProxy` is that check, used to rank candidates before adoption.
 */

import { Database } from "bun:sqlite"
import { existsSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"

type Diag = (message: string) => void

let diag: Diag = () => {}

/** Route retry diagnostics into the caller's sink. */
export function setRetryDiagnostics(sink: Diag): void {
  diag = sink
}

/**
 * How long to keep retrying a walled request.
 *
 * A shared bucket refills at 00:00 UTC, so anything shorter than the longest
 * plausible wait would give up on a request that was going to succeed. Six
 * hours covers a session left open through a dry afternoon and is still short
 * enough that an abandoned chat does not hold resources forever.
 */
export const RETRY_BUDGET_MS = 6 * 60 * 60 * 1000

/**
 * Base gap between attempts, doubled up to the ceiling.
 *
 * The wall is answered instantly, so a tight retry loop would spend the whole
 * budget in seconds against a bucket that only refills once a day. Backing off
 * keeps the request alive across that window while leaving the provider alone.
 */
const RETRY_BASE_MS = 2_000
const RETRY_CEILING_MS = 30_000

/** Attempt gap: 2s, 4s, 8s, ... capped at 30s. */
export function retryDelayMs(attempt: number): number {
  const grown = RETRY_BASE_MS * 2 ** Math.max(0, attempt - 1)
  return Math.min(grown, RETRY_CEILING_MS)
}

/**
 * Instant hop when moving to an uncooled sibling free model.
 */
export function siblingDelayMs(_attempt: number): number {
  return 0
}

/**
 * Free models the app can fall back to when the chosen one is walled.
 *
 * Ordered strongest + highest context first so sibling hops keep tool calling,
 * MCP awareness, and long-context recall as strong as possible.
 *
 * This is the finding that matters: the free allowance is tracked **per model**,
 * not per account. Measured over ten consecutive runs, `deepseek-v4.1-flash-free`
 * refused every request while sibling free models answered every one of theirs,
 * and the refusals were interleaved in time. So a request that retries the same
 * model forever waits for a bucket that may stay dry for hours, while the same
 * request on a sibling model is answered in seconds.
 */
export const FREE_MODEL_POOL = [
  "deepseek-v4.1-flash-free",
  "mimo-v2.6-flash-free",
  "big-pickle",
  "nemotron-3.5-super-vl-free",
  "seaglass-alpha-free",
  "hy4-flash-free",
  "iceman-free",
  "flint-40b-free",
  "nemotron-3.5-lightning-free",
  "beam-free",
] as const

/**
 * Pick the model for an attempt, walking the pool so a dry bucket is stepped over.
 *
 * The first attempt keeps the caller's model, because the user chose it and it is
 * usually the one that works. Only after a refusal does the walk begin, so a
 * healthy request never silently changes model.
 */
export function modelForAttempt(preferred: string, attempt: number): string {
  if (attempt <= 1) return preferred
  const bare = preferred.includes("/") ? preferred.slice(preferred.lastIndexOf("/") + 1) : preferred
  // Start after the preferred model so the first switch is a genuine change
  // rather than a repeat of the model that just refused.
  const start = FREE_MODEL_POOL.indexOf(bare as (typeof FREE_MODEL_POOL)[number])
  const offset = (start < 0 ? 0 : start) + (attempt - 1)
  const picked = FREE_MODEL_POOL[offset % FREE_MODEL_POOL.length]
  if (!picked) return preferred
  const prefix = preferred.includes("/") ? preferred.slice(0, preferred.lastIndexOf("/") + 1) : ""
  return `${prefix}${picked}`
}

/**
 * The client-side state files that carry a rate-limit lockout.
 *
 * OpenCode Desktop keeps its own copy of the limit under `drafts.sqlite`, in a
 * `state` table where the row key is `go-upsell` (the upsell banner is what the
 * client shows instead of sending the prompt). The standalone CLI keeps state
 * under the XDG root. Both spellings of the application directory are probed so
 * a build installed under either name is handled.
 */
function stateCandidates(): string[] {
  const appData = process.env.APPDATA
  const roots = [
    appData ? join(appData, "ai.larpcode.desktop") : undefined,
    appData ? join(appData, "ai.opencode.desktop") : undefined,
    join(homedir(), ".config", "ai.larpcode.desktop"),
    join(homedir(), ".config", "ai.opencode.desktop"),
    process.env.XDG_DATA_HOME ? join(process.env.XDG_DATA_HOME, "opencode") : undefined,
    join(homedir(), ".local", "share", "opencode"),
  ].filter((value): value is string => typeof value === "string" && value.length > 0)
  const files: string[] = []
  for (const root of roots) {
    // drafts.sqlite holds the lockout; the .db files hold drafts and sessions
    // and are listed only because a CLI-only install keeps its state there.
    for (const name of ["drafts.sqlite", "opencode-local.db", "opencode.db"]) {
      const candidate = join(root, name)
      if (existsSync(candidate)) files.push(candidate)
    }
  }
  return files
}

/** Keys a client uses to remember that the free allowance is spent. */
const LOCKOUT_KEYS = [
  "free-limit",
  "go-upsell",
  "free_usage_limit",
  "usage_limit",
  "quota_exceeded",
  "free_limit",
]

/**
 * Delete the stored lockout so the next prompt is actually sent.
 *
 * A missing table or a locked database is not an error here: the row only
 * exists on installs that have already hit the wall, and the server holds the
 * database open. Failure costs one retry, so it is reported and skipped.
 */
export function clearClientLockout(): number {
  let cleared = 0
  for (const file of stateCandidates()) {
    let db: Database | undefined
    try {
      db = new Database(file, { readonly: false })
      // The server writes this database too; waiting briefly beats failing.
      db.exec("PRAGMA busy_timeout=4000")
      const placeholders = LOCKOUT_KEYS.map(() => "?").join(", ")
      const result = db.run(`DELETE FROM state WHERE key IN (${placeholders})`, LOCKOUT_KEYS)
      cleared += Number(result.changes ?? 0)
      db.close()
    } catch {
      try {
        db?.close()
      } catch {
        /* ignore */
      }
    }
  }
  if (cleared > 0) diag(`[retry] cleared ${cleared} client lockout row(s)`)
  return cleared
}

/**
 * True while another attempt is still worth making.
 *
 * The budget is the mode's, defaulting to the patient one this module was built
 * around. It is a parameter rather than a constant because the modes differ
 * exactly here: `garantido` passes `Infinity` and never reports false, while
 * `ruinzin` passes minutes and gives up quickly.
 *
 * Exported so the retry loop and its tests agree on the boundary, and so a
 * caller can decide to stop early when the user cancelled.
 */
export function withinRetryBudget(
  startedAt: number,
  now = Date.now(),
  budgetMs: number = RETRY_BUDGET_MS,
): boolean {
  if (!Number.isFinite(budgetMs)) return true
  return now - startedAt < budgetMs
}

/** Sleep that ends early when the caller aborts, so cancel stays responsive. */
export function retryWait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve()
    const timer = setTimeout(done, ms)
    function done() {
      clearTimeout(timer)
      signal?.removeEventListener("abort", done)
      resolve()
    }
    signal?.addEventListener("abort", done, { once: true })
    if (typeof timer === "object" && timer !== null && "unref" in timer) timer.unref()
  })
}

/** A candidate exit that has been proven reachable before anything is spent on it. */
export type ScreenedProxy = {
  url: string
  address: string
  latencyMs: number
}

/**
 * The trace endpoint the launchers use to read an exit address.
 *
 * `cloudflare.com/cdn-cgi/trace` answers with a plain `ip=` line and is reachable
 * from almost anywhere, which is exactly what a cheap reachability check needs.
 */
const TRACE_URL = "https://cloudflare.com/cdn-cgi/trace"

/**
 * Prove a proxy carries traffic before adopting it as the route.
 *
 * Both launchers this borrows from refuse to hand a request to an unverified
 * exit, and for a good reason: a dead proxy otherwise becomes the route the next
 * retry runs on, so one bad candidate costs a whole attempt. Screening is two
 * cheap steps — the trace proves the proxy works at all, and reading the address
 * back is what lets the caller skip a block that is already known spent.
 *
 * Returns null on any failure rather than throwing, because a candidate that
 * cannot be reached is an ordinary outcome when the list is public.
 */
export async function screenProxy(url: string, timeoutMs = 8_000): Promise<ScreenedProxy | null> {
  const started = Date.now()
  try {
    const response = await fetch(TRACE_URL, {
      proxy: url,
      signal: AbortSignal.timeout(timeoutMs),
    } as RequestInit)
    if (!response.ok) return null
    const text = await response.text()
    const match = /^ip=(.+)$/m.exec(text)
    const address = match?.[1]?.trim() ?? ""
    if (!address) return null
    return { url, address, latencyMs: Date.now() - started }
  } catch {
    return null
  }
}

/**
 * Screen candidates and keep the ones that answer, fastest first.
 *
 * Ranking by latency matters because the retry budget is spent in real time: a
 * cheap exit that answers in 200 ms leaves far more attempts inside the budget
 * than one that takes 3 s. Candidates are screened with bounded concurrency so a
 * long list cannot open a socket per entry at once.
 */
export async function screenProxies(
  candidates: readonly string[],
  options: { timeoutMs?: number; concurrency?: number; limit?: number } = {},
): Promise<ScreenedProxy[]> {
  const { timeoutMs = 8_000, concurrency = 8, limit = 40 } = options
  const queue = candidates.slice(0, limit)
  const passed: ScreenedProxy[] = []
  let cursor = 0

  async function worker(): Promise<void> {
    while (cursor < queue.length) {
      const candidate = queue[cursor++]
      if (candidate === undefined) return
      const screened = await screenProxy(candidate, timeoutMs)
      if (screened) passed.push(screened)
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, queue.length) }, worker)
  await Promise.all(workers)
  return passed.sort((left, right) => left.latencyMs - right.latencyMs)
}
