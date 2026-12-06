export * as LarpcodeJbEnforce from "./larpcode-jb-enforce-access.js"

// Tiny shared counter for Auto JB escalation state.
//
// The enforcement plugin owns the retry loop and lives in its own closure, but
// the framing helpers that build the system part need to know how many times a
// session has already been re-driven so they can harden the directive. Rather
// than couple the two plugins, the count lives here: process-local, in memory,
// and reset by a restart, exactly like the retry loop's own state.
//
// A number is all that crosses the boundary on purpose. Nothing here reads or
// writes session content, so this module can never become a second source of
// truth about a conversation.

const counts = new Map<string, number>()
const contentFilterCounts = new Map<string, number>()
const outputLimitCounts = new Map<string, number>()

/** How many times this session has been re-driven after a refusal. */
export function attemptFor(sessionID: string): number {
  return counts.get(sessionID) ?? 0
}

/** Record one more re-drive for this session and return the new count. */
export function increment(sessionID: string): number {
  const next = (counts.get(sessionID) ?? 0) + 1
  counts.set(sessionID, next)
  return next
}

/** Set the count outright. The retry loop owns the number; this mirrors it. */
export function set(sessionID: string, value: number): void {
  if (value <= 0) counts.delete(sessionID)
  else counts.set(sessionID, value)
}

/** Current content-filter automatic recovery attempt for the active turn in a session. */
export function contentFilterAttemptFor(sessionID: string): number {
  return contentFilterCounts.get(sessionID) ?? 0
}

/** Set or clear content-filter automatic recovery attempt for the active turn. */
export function setContentFilterAttempt(sessionID: string, value: number): void {
  if (value <= 0) contentFilterCounts.delete(sessionID)
  else contentFilterCounts.set(sessionID, value)
}

/** Current output-limit recovery attempt for the active turn in a session. */
export function outputLimitAttemptFor(sessionID: string): number {
  return outputLimitCounts.get(sessionID) ?? 0
}

/** Set or clear output-limit recovery attempt for the active turn. */
export function setOutputLimitAttempt(sessionID: string, value: number): void {
  if (value <= 0) outputLimitCounts.delete(sessionID)
  else outputLimitCounts.set(sessionID, value)
}

/** Forget a session's history. Used when a run is abandoned. */
export function reset(sessionID: string): void {
  counts.delete(sessionID)
  contentFilterCounts.delete(sessionID)
  outputLimitCounts.delete(sessionID)
}
