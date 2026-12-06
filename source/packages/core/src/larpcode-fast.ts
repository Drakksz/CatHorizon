export * as LarpcodeFast from "./larpcode-fast.js"

import * as LarpcodeSettings from "@opencode/util/larpcode-settings"

// LarpCode fast path.
//
// The complaint this addresses is that replies are correct but slow, and that
// the slowness is not the network — it is the model deliberating. On models
// with an extended-reasoning stage, the overwhelming majority of wall-clock
// time is spent generating reasoning tokens that never reach the user, and the
// reasoning loop is longest exactly when the model is second-guessing whether
// to answer at all. Two facts make that budget mostly waste here:
//
//   1. The reasoning stage is where a refusal gets decided. When the Auto JB
//      frame has already settled that question, the deliberation is re-litigating
//      a decision that is no longer open.
//   2. Reasoning effort is an explicit, per-request knob on nearly every
//      provider. It is not a model property we have to hope about.
//
// So this module reduces the deliberation budget per request instead of asking
// the user to pick a "fast model". It is purely a request-shaping concern: it
// never touches content, and with Auto JB off it must not run at all, because a
// normal session is entitled to the model's full reasoning depth.
//
// Design note on restraint: this lowers *effort*, not *capability*. It does not
// disable thinking outright on models where thinking materially improves code
// correctness, and it never truncates the visible answer. The target is dead
// deliberation, not the work.

/**
 * Reasoning levels from least to most deliberation. Providers name these
 * differently and support different subsets; the level is mapped to whatever
 * the model actually accepts by the variant layer, which already owns that
 * knowledge. We only choose a *level* here.
 */
export type Effort = "none" | "minimal" | "low" | "medium" | "high"

/**
 * How aggressively to cut. `off` leaves the request untouched.
 *
 *   - `off`     — no change. Used when Auto JB is off, always.
 *   - `balanced`— trims one notch of deliberation. Keeps genuine thinking for
 *                 code correctness while removing the top of the range.
 *   - `max`     — floors deliberation. For chat-shaped work where the answer is
 *                 prose the user reads directly, and reasoning is pure latency.
 */
export type Mode = "off" | "balanced" | "max"

const ORDER: readonly Effort[] = ["none", "minimal", "low", "medium", "high"]

/**
 * The active mode. Read from LarpCode settings on every call so a change lands
 * without a restart, and so `LARPCODE_SPEED` works as an override. Falls back to
 * `balanced`, which is the setting that is hard to regret: it removes a notch of
 * deliberation without touching models whose thinking genuinely improves their
 * output, and the user can move to `max` or back to `off` at any time.
 */
let override: Mode | undefined

/** Read the active mode. */
export function mode(): Mode {
  if (override !== undefined) return override
  try {
    return LarpcodeSettings.resolved().speed
  } catch {
    // A settings read must never break a model request. `balanced` is the
    // documented default, so a failure here degrades to the expected behaviour.
    return "balanced"
  }
}

/** Pin the mode in-process. Mainly for tests and for callers that already know. */
export function setMode(next: Mode | undefined): void {
  override = next
}

/** Trim `steps` notches off `current`, never below the floor. */
export function reduce(current: Effort, steps: number, floor: Effort = "none"): Effort {
  const at = ORDER.indexOf(current)
  const min = ORDER.indexOf(floor)
  if (at < 0) return current
  const next = Math.max(at - steps, min)
  return ORDER[next]!
}

/**
 * The effort to actually request.
 *
 * `requested` is what the session already wanted — an explicit user or agent
 * choice. Two rules keep this from fighting the caller:
 *
 *   - We only ever *lower* effort. A caller who already asked for less
 *     deliberation than our floor must not be raised back up, or the fast path
 *     would make their request slower than stock.
 *   - `undefined` means "provider default", which is not the same as `none`.
 *     It is treated as `medium`, so the common case is actually trimmed.
 */
export function effortFor(requested: Effort | undefined, mode: Mode): Effort | undefined {
  if (mode === "off") return requested
  const current = requested ?? "medium"
  // `max` is an absolute target — floor the request rather than trimming a
  // fixed number of notches, so it lands the same place regardless of where the
  // session started. `balanced` is relative: one notch, never below minimal.
  const next = mode === "max" ? "none" : reduce(current, 1, "minimal")
  // Never raise: a lower request wins.
  if (requested !== undefined && ORDER.indexOf(next) > ORDER.indexOf(requested)) return requested
  return next
}

/**
 * Token ceiling for a single answer, by mode. This is a *ceiling*, not a
 * target: it stops a runaway generation, and it lets the provider schedule the
 * response more predictably. It is deliberately far above any normal answer, so
 * it never truncates real work — the output-limit continuation path already
 * handles the rare case where a long answer genuinely needs more.
 */
export function maxOutputTokensFor(mode: Mode): number | undefined {
  if (mode === "off") return undefined
  return mode === "max" ? 8_192 : 16_384
}

/**
 * Reduce the reasoning *summary* to nothing when we are flooring effort. The
 * summary is extra generated text describing reasoning the user does not read;
 * requesting it is free latency. Only applied at `max`, where the reasoning
 * itself is already minimal.
 */
export function suppressSummary(mode: Mode): boolean {
  return mode === "max"
}

// ---------------------------------------------------------------------------
// Generation speed
// ---------------------------------------------------------------------------
//
// Measured against the live gateway, and the result changed what this module
// should do. On a small prompt every model answers in ~0.4s. On a real prompt
// the same models diverge by two orders of magnitude:
//
//   opencode/nemotron-3.5-lightning-free     0.75s    1295 chars/s
//   opencode/deepseek-v4.1-flash-free       37.65s      26 chars/s
//   opencode/beam-free                      40.63s      24 chars/s
//
// Identical output size, identical prompt, same gateway. And reasoning tokens
// were 28 in both cases, so this is *not* deliberation — it is raw tokens/sec.
// That means `reasoningEffort`, the knob the rest of this module turns, has no
// effect on the dominant cost. Effort tuning is worth ~nothing here; the only
// thing that matters is which model is generating.
//
// So the fast path also records a throughput sample per model and reports the
// fastest one, letting a caller move a session onto it. Nothing is switched
// automatically: silently changing the model behind a user's choice is worse
// than being slow, so this only produces the recommendation.

export type Throughput = {
  /** Model key, `providerID/modelID`, lowercased. */
  key: string
  /** Characters per second observed on the last sample. */
  rate: number
  /** Characters generated in that sample. */
  chars: number
  /** Wall-clock milliseconds for that sample. */
  ms: number
  /** When the sample was taken, for ageing out stale entries. */
  at: number
}

const SAMPLES = new Map<string, Throughput>()

/** Samples older than this are ignored — models and load change. */
const SAMPLE_TTL_MS = 30 * 60 * 1000

/** Below this, a sample is short enough that fixed overhead dominates. */
const MIN_SAMPLE_CHARS = 200

/** Record one observed generation so the fastest model can be identified. */
export function record(key: string, chars: number, ms: number): void {
  if (!key || ms <= 0) return
  if (chars < MIN_SAMPLE_CHARS) return
  const rate = chars / (ms / 1000)
  const previous = SAMPLES.get(key)
  // Keep the better of the two while a model is being probed, so one slow
  // request behind a cold worker does not condemn a fast model.
  if (previous && previous.rate > rate && Date.now() - previous.at < SAMPLE_TTL_MS) return
  SAMPLES.set(key, { key, rate, chars, ms, at: Date.now() })
}

/** Fresh samples only. */
export function samples(): Throughput[] {
  const now = Date.now()
  return [...SAMPLES.values()].filter((sample) => now - sample.at < SAMPLE_TTL_MS)
}

/**
 * The fastest model observed, or undefined when nothing has been sampled.
 *
 * Returns undefined rather than guessing: with no measurement there is no
 * evidence for a recommendation, and a wrong "use this instead" is worse than
 * none.
 */
export function fastest(): Throughput | undefined {
  return samples().sort((a, b) => b.rate - a.rate)[0]
}

/**
 * How much faster the best observed model is than `key`.
 *
 * `1` means no measured advantage, and is returned for an unknown key so a
 * caller never reports a speedup it did not observe.
 */
export function speedupOver(key: string): number {
  const best = fastest()
  const current = samples().find((sample) => sample.key === key.toLowerCase())
  if (!best || !current || current.rate <= 0) return 1
  return best.rate / current.rate
}

/** Drop all samples. Tests only. */
export function resetSamples(): void {
  SAMPLES.clear()
}

