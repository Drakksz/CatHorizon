/**
 * The serial queue that keeps fallback requests one at a time.
 *
 * Pollinations' anonymous classic endpoint serves one generation per IP, so the
 * desktop's reply and title requests must not overlap. A slot is held for as long
 * as its response body is being read, and released when that body ends, errors,
 * is cancelled, or goes idle for too long.
 *
 * The idle ceiling is the point of this module. The first three releases all
 * require something to happen to the stream; a stream that simply stops arriving
 * while its consumer stops reading triggers none of them, and every later request
 * then waited behind it forever. The app showed "working" with no reply and no
 * error while the fallback provider was healthy. A ceiling turns that permanent
 * stall into one bounded wait.
 */

/**
 * How long one request may hold the slot without progress. Every chunk resets it,
 * so a long but live stream is never cut short.
 */
export const SLOT_IDLE_MS = 120_000

// Diagnostics are threaded through explicitly rather than installed by a
// module-level side effect. A bare `onSlotDiagnostics(diag)` call at import time
// is invisible to the bundler — nothing reads its result — so it was dropped
// from the compiled binary and a stuck queue left no trace in the log at all,
// which is the one situation this logging exists for.
type Diag = (message: string) => void

let diag: Diag = () => {}

/** Route slot diagnostics into the caller's sink. Called by the fetch override. */
export function setSlotDiagnostics(sink: Diag): void {
  diag = sink
}

let tail: Promise<void> = Promise.resolve()

function unref(timer: ReturnType<typeof setTimeout>) {
  if (typeof timer === "object" && timer !== null && "unref" in timer) timer.unref()
}

/**
 * Run `run` with exclusive use of the queue, handing it the release function.
 *
 * `run` may return a Response whose body is still arriving; the slot then stays
 * held until that body is consumed, so the caller must wrap streaming responses
 * with `holdSlot`. If `run` returns without holding the body, the caller is
 * expected to release it, and the ceiling covers the case where it never does.
 */
export async function withSlot(run: (release: () => void) => Promise<Response>): Promise<Response> {
  const previous = tail
  let resolveSlot!: () => void
  tail = new Promise<void>((resolve) => (resolveSlot = resolve))
  let released = false
  let guard: ReturnType<typeof setTimeout> | undefined
  const release = () => {
    if (released) return
    released = true
    if (guard) {
      clearTimeout(guard)
      guard = undefined
    }
    resolveSlot()
  }
  // The wait for the previous request is not itself a hold: the ceiling only
  // starts once this request owns the slot. Starting it before `await previous`
  // would let a queued request release a slot it never held, and the chain would
  // advance while the real owner was still streaming.
  diag(`[slot] wait`)
  await previous
  diag(`[slot] acquired`)
  guard = setTimeout(() => {
    diag(`[slot] ceiling hit (run never returned or never released)`)
    release()
  }, SLOT_IDLE_MS)
  unref(guard)
  try {
    const response = await run(release)
    diag(`[slot] run returned status=${response.status}`)
    return response
  } catch (cause) {
    diag(`[slot] run threw: ${(cause as Error).message}`)
    release()
    throw cause
  }
}

/**
 * Tie a response's slot to its body: released when the body ends, errors, is
 * cancelled, or stops producing for `SLOT_IDLE_MS`.
 */
export function holdSlot(response: Response, release: () => void): Response {
  if (!response.body) {
    release()
    return response
  }
  const reader = response.body.getReader()
  let idle: ReturnType<typeof setTimeout> | undefined
  let settled = false
  const finish = (why: string) => {
    if (settled) return
    settled = true
    if (idle) clearTimeout(idle)
    diag(`[slot] released (${why})`)
    release()
  }
  const touch = () => {
    if (idle) clearTimeout(idle)
    idle = setTimeout(() => {
      void reader.cancel("fallback stream idle").catch(() => undefined)
      finish("idle ceiling")
    }, SLOT_IDLE_MS)
    unref(idle)
  }
  touch()
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const next = await reader.read()
        if (next.done) {
          finish("body done")
          controller.close()
          return
        }
        touch()
        controller.enqueue(next.value)
      } catch (cause) {
        finish(`body error: ${(cause as Error).message}`)
        controller.error(cause)
      }
    },
    cancel(reason) {
      finish("consumer cancelled")
      return reader.cancel(reason)
    },
  })
  return new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers })
}
