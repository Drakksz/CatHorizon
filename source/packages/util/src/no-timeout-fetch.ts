// Bun's fetch aborts requests after its default idle deadline (about five minutes). Clients that
// hold requests open for long-running work (session waits, event streams, plugin commands,
// shell calls) opt out while keeping every other init option, including `signal`.
export const noTimeoutFetch = ((request: Parameters<typeof fetch>[0], init?: RequestInit) =>
  fetch(request, { ...init, timeout: false } as BunFetchRequestInit)) as typeof fetch

/**
 * Fetches with a timeout that ONLY guards waiting for HTTP response headers.
 * Unlike `AbortSignal.timeout(ms)` (which remains armed after headers arrive and kills
 * live SSE / reasoning streams mid-response), the header timer is cleared the instant
 * headers arrive while still forwarding any caller `signal` (e.g. user Stop button).
 */
export type FetchCall = (input: Parameters<typeof fetch>[0], init?: RequestInit) => Promise<Response>

export async function fetchWithHeadersTimeout(
  input: Parameters<typeof fetch>[0],
  init: (RequestInit & { proxy?: string; timeout?: boolean | number }) | undefined,
  headerTimeoutMs: number,
  customFetch: FetchCall = fetch,
): Promise<Response> {
  const parentSignal = init?.signal ?? undefined
  const headerAbort = new AbortController()
  const timer =
    headerTimeoutMs > 0
      ? setTimeout(() => headerAbort.abort(new Error(`Response headers timed out after ${headerTimeoutMs}ms`)), headerTimeoutMs)
      : undefined
  const signal = parentSignal ? AbortSignal.any([parentSignal, headerAbort.signal]) : headerAbort.signal
  try {
    return await customFetch(input, {
      ...init,
      signal,
      timeout: false,
    } as BunFetchRequestInit)
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}
