// Independent CatHorizon adapter for Chromium's private, NUL-delimited CDP pipe.
import type { Readable, Writable } from "node:stream"

export interface Cdp {
  readonly disconnected: Promise<void>
  send<T = Record<string, any>>(method: string, params?: object, sessionID?: string, signal?: AbortSignal): Promise<T>
  on(method: string, callback: (params: any, sessionID?: string) => void): () => void
  close(reason?: Error): void
}

/** A pipe has no listening TCP port and cannot attach to another browser's profile. */
export function createPipe(input: Writable, output: Readable): Cdp {
  let sequence = 0
  let chunks: Buffer[] = []
  let bufferedBytes = 0
  let closed: Error | undefined
  const pending = new Map<number, { resolve: (value: any) => void; reject: (error: Error) => void; clear: () => void }>()
  const listeners = new Map<string, Set<(params: any, sessionID?: string) => void>>()
  const disconnected = Promise.withResolvers<void>()
  const close = (reason = new Error("Dedicated browser disconnected; inspect the outcome before retrying.")) => {
    if (closed) return
    closed = reason
    input.off("error", close)
    output.off("error", close)
    output.off("end", ended)
    output.off("data", receive)
    for (const entry of pending.values()) { entry.clear(); entry.reject(reason) }
    pending.clear()
    listeners.clear()
    chunks = []
    bufferedBytes = 0
    disconnected.resolve()
  }
  const ended = () => close()
  const receive = (chunk: Buffer) => {
    if (bufferedBytes + chunk.length > 128 * 1024 * 1024) {
      close(new Error("CDP message exceeds the 128 MiB bound."))
      return
    }
    if (!chunk.length) return
    let searchFrom = 0
    let end = chunk.indexOf(0, searchFrom)
    if (end < 0) {
      chunks.push(chunk)
      bufferedBytes += chunk.length
      return
    }
    while (end >= 0) {
      const slice = chunk.subarray(searchFrom, end)
      const frame = chunks.length ? Buffer.concat([...chunks, slice], bufferedBytes + slice.length) : slice
      chunks = []
      bufferedBytes = 0
      let message: { id?: number; method?: string; params?: any; sessionId?: string; result?: any; error?: { message?: string } }
      try { message = JSON.parse(frame.toString("utf8")) }
      catch { close(new Error("Invalid JSON from the dedicated browser CDP pipe.")); return }
      if (typeof message.id === "number") {
        const entry = pending.get(message.id)
        if (entry) {
          pending.delete(message.id)
          entry.clear()
          if (message.error) entry.reject(new Error(String(message.error.message ?? "CDP command failed").slice(0, 800)))
          else entry.resolve(message.result ?? {})
        }
      } else if (message.method) {
        for (const listener of listeners.get(message.method) ?? []) {
          try { listener(message.params ?? {}, message.sessionId) } catch { /* A listener cannot corrupt reply ordering. */ }
        }
      }
      if (closed) return
      searchFrom = end + 1
      end = chunk.indexOf(0, searchFrom)
    }
    if (searchFrom < chunk.length) {
      const remainder = Buffer.from(chunk.subarray(searchFrom))
      chunks.push(remainder)
      bufferedBytes = remainder.length
    }
  }
  input.on("error", close)
  output.on("error", close)
  output.on("end", ended)
  output.on("data", receive)
  return {
    disconnected: disconnected.promise,
    send(method, params = {}, sessionID, signal) {
      return new Promise((resolve, reject) => {
        if (closed) return reject(closed)
        if (signal?.aborted) return reject(signal.reason ?? new DOMException("Cancelled", "AbortError"))
        if (pending.size >= 64) return reject(new Error("Too many pending CDP commands."))
        const id = ++sequence
        const cancel = () => {
          const entry = pending.get(id)
          if (!entry) return
          pending.delete(id)
          entry.clear()
          reject(signal?.reason ?? new DOMException("Cancelled", "AbortError"))
        }
        const timer = setTimeout(() => {
          pending.delete(id)
          signal?.removeEventListener("abort", cancel)
          reject(new Error(`CDP ${method} timed out; its outcome may be unknown.`))
        }, 30_000)
        pending.set(id, { resolve, reject, clear: () => { clearTimeout(timer); signal?.removeEventListener("abort", cancel) } })
        signal?.addEventListener("abort", cancel, { once: true })
        const failed = (error?: Error | null) => {
          if (!error) return
          const entry = pending.get(id)
          pending.delete(id)
          entry?.clear()
          entry?.reject(error)
        }
        try { input.write(JSON.stringify({ id, method, params, ...(sessionID ? { sessionId: sessionID } : {}) }) + "\0", failed) }
        catch (error) { failed(error instanceof Error ? error : new Error("CDP write failed.")) }
      })
    },
    on(method, callback) {
      const set = listeners.get(method) ?? new Set()
      set.add(callback)
      listeners.set(method, set)
      return () => { set.delete(callback); if (!set.size) listeners.delete(method) }
    },
    close,
  }
}
