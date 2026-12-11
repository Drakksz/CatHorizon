/** Bounded metadata caches shared by the public JB and Marketplace catalogs. */
export type RefreshStatus = {
  status: "bundled" | "updated" | "not_modified" | "cached" | "stale" | "backoff"
  automatic: true
  checkedAt: number | null
  nextCheckAt: number
  retryAt: number | null
  error: { code: string; message: string } | null
}

export class CatalogError extends Error {
  constructor(readonly code: "upstream_failed" | "invalid_catalog" | "not_found", message: string, readonly retryAt?: number) {
    super(message)
    this.name = "CatalogError"
  }
}

type Loaded<T> = { data: T; etag?: string; unchanged?: boolean }
type Entry<T> = {
  data?: T
  etag?: string
  checkedAt: number | null
  expiresAt: number
  retryAt: number | null
  failures: number
  error: RefreshStatus["error"]
  active?: { controller: AbortController; waiters: Set<symbol>; promise: Promise<Loaded<T>> }
}

export class MetadataCache<T> {
  private entries = new Map<string, Entry<T>>()
  constructor(readonly ttlMs: number, private limit = 16) {}

  peek(key: string): T | undefined { return this.entries.get(key)?.data }

  status(key: string): RefreshStatus {
    const entry = this.entries.get(key)
    return this.describe(entry, entry?.error ? "stale" : entry?.checkedAt === null || !entry ? "bundled" : "cached")
  }

  private describe(entry: Entry<T> | undefined, status: RefreshStatus["status"]): RefreshStatus {
    return { status, automatic: true, checkedAt: entry?.checkedAt ?? null,
      nextCheckAt: entry?.retryAt ?? entry?.expiresAt ?? 0,
      retryAt: entry?.retryAt ?? null, error: entry?.error ? { ...entry.error } : null }
  }

  async read(key: string, load: (input: { previous?: T; etag?: string; signal: AbortSignal }) => Promise<Loaded<T>>,
    options: { signal?: AbortSignal; refresh?: boolean; seed?: T } = {}): Promise<{ data: T; refresh: RefreshStatus }> {
    options.signal?.throwIfAborted()
    let entry = this.entries.get(key)
    if (!entry) {
      for (const [id, value] of this.entries) {
        if (this.entries.size < this.limit) break
        if (!value.active) this.entries.delete(id)
      }
      if (this.entries.size >= this.limit) throw new CatalogError("upstream_failed", "Catalog request capacity reached")
      entry = { data: options.seed, checkedAt: null, expiresAt: 0, retryAt: null, failures: 0, error: null }
      this.entries.set(key, entry)
    }
    if (entry.retryAt && Date.now() < entry.retryAt) {
      if (entry.data === undefined) throw new CatalogError("upstream_failed", "Catalog refresh is waiting for its retry window", entry.retryAt)
      return { data: entry.data, refresh: this.describe(entry, "backoff") }
    }
    if (entry.data !== undefined && !entry.error && Date.now() < entry.expiresAt && !options.refresh)
      return { data: entry.data, refresh: this.describe(entry, "cached") }

    if (!entry.active) {
      const controller = new AbortController()
      const current = entry
      const promise = Promise.resolve().then(() => {
        controller.signal.throwIfAborted()
        return load({ previous: current.data, etag: current.etag, signal: controller.signal })
      })
        .then((result) => {
          controller.signal.throwIfAborted()
          current.data = result.data
          current.etag = result.etag
          current.checkedAt = Date.now()
          current.expiresAt = current.checkedAt + this.ttlMs
          current.retryAt = null
          current.failures = 0
          current.error = null
          return result
        }).catch((error: unknown) => {
          if (controller.signal.aborted) throw controller.signal.reason
          const failure = error instanceof CatalogError ? error : new CatalogError("upstream_failed", "Catalog refresh failed or timed out")
          current.error = { code: failure.code, message: failure.message }
          current.failures++
          current.retryAt = Math.max(failure.retryAt ?? 0, Date.now() + Math.min(300_000, 5_000 * 2 ** Math.min(6, current.failures - 1)))
          throw failure
        }).finally(() => { if (current.active?.controller === controller) current.active = undefined })
      entry.active = { controller, waiters: new Set(), promise }
    }
    const active = entry.active
    const waiter = Symbol()
    active.waiters.add(waiter)
    try {
      const result = await new Promise<Loaded<T>>((resolve, reject) => {
        const abort = () => {
          active.waiters.delete(waiter)
          if (active.waiters.size === 0) {
            active.controller.abort()
            if (entry.active === active) entry.active = undefined
          }
          reject(options.signal!.reason)
        }
        options.signal?.addEventListener("abort", abort, { once: true })
        active.promise.then(resolve, reject).finally(() => options.signal?.removeEventListener("abort", abort))
        if (options.signal?.aborted) abort()
      })
      return { data: result.data, refresh: this.describe(entry, result.unchanged ? "not_modified" : "updated") }
    } catch (error) {
      if (options.signal?.aborted || active.controller.signal.aborted) throw error
      if (entry.data === undefined) throw error
      return { data: entry.data, refresh: this.describe(entry, "stale") }
    } finally { active.waiters.delete(waiter) }
  }

  clear(): void {
    for (const entry of this.entries.values()) entry.active?.controller.abort()
    this.entries.clear()
  }
}

/** Never forward browser headers, ambient Marketplace keys or cookies. */
export async function catalogDocument(url: string, input: {
  signal?: AbortSignal; etag?: string; accept?: string; apiKey?: string; maxBytes?: number
} = {}) {
  const target = new URL(url)
  if (target.protocol !== "https:" || !["api.github.com", "gambiarraapi.cloud"].includes(target.hostname)
    || target.username || target.password || target.hash)
    throw new CatalogError("invalid_catalog", "Catalog destination is not allowed")
  const headers = new Headers({ accept: input.accept ?? "application/json", "user-agent": "CatHorizon-Public-Catalog" })
  if (input.etag) headers.set("if-none-match", input.etag)
  if (input.apiKey) headers.set("authorization", `Bearer ${input.apiKey}`)
  const signal = input.signal ? AbortSignal.any([input.signal, AbortSignal.timeout(15_000)]) : AbortSignal.timeout(15_000)
  let response: Response
  try { response = await fetch(url, { headers, signal, credentials: "omit", redirect: "error", cache: "no-store" }) }
  catch {
    input.signal?.throwIfAborted()
    throw new CatalogError("upstream_failed", "Catalog request failed or timed out")
  }
  if (response.redirected || (response.url && response.url !== url)) {
    await response.body?.cancel()
    throw new CatalogError("invalid_catalog", "Catalog destination changed")
  }
  const etag = response.headers.get("etag") ?? undefined
  if (response.status === 304) {
    await response.body?.cancel()
    if (!input.etag) throw new CatalogError("invalid_catalog", "Catalog returned an unsolicited unchanged response")
    return { notModified: true as const, text: "", etag: etag ?? input.etag }
  }
  if (!response.ok) {
    const after = response.headers.get("retry-after")
    const reset = response.headers.get("x-ratelimit-reset")
    const retryAt = after ? (/^\d+$/.test(after) ? Date.now() + Number(after) * 1000 : Date.parse(after))
      : reset ? Number(reset) * 1000 : 0
    await response.body?.cancel()
    throw new CatalogError(response.status === 404 ? "not_found" : "upstream_failed", `Catalog returned HTTP ${response.status}`,
      Number.isFinite(retryAt) && retryAt > Date.now() ? Math.min(retryAt, Date.now() + 86_400_000) : undefined)
  }
  const max = input.maxBytes ?? 4 * 1024 * 1024
  if (Number(response.headers.get("content-length")) > max) {
    await response.body?.cancel()
    throw new CatalogError("invalid_catalog", "Catalog response exceeds its size limit")
  }
  const reader = response.body?.getReader()
  if (!reader) throw new CatalogError("invalid_catalog", "Catalog response is empty")
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const part = await reader.read()
      if (part.done) break
      size += part.value.byteLength
      if (size > max) throw new CatalogError("invalid_catalog", "Catalog response exceeds its size limit")
      chunks.push(part.value)
    }
    input.signal?.throwIfAborted()
    return { notModified: false as const, text: new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)), etag }
  } catch (error) {
    input.signal?.throwIfAborted()
    if (error instanceof CatalogError) throw error
    throw new CatalogError("upstream_failed", "Catalog response could not be read")
  } finally {
    try { await reader.cancel() } catch { /* Do not expose upstream text. */ }
    reader.releaseLock()
  }
}
