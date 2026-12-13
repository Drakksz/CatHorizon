import { Effect } from "effect"
import { define } from "@opencode/plugin/effect/plugin"
import { fetchWithHeadersTimeout } from "@opencode/util/no-timeout-fetch"
import * as GambiarraCustomProviders from "../../gambiarra-custom-providers.js"
import type { PluginInternal } from "../internal.js"

interface KeyRingState {
  activeIndex: number
  deadKeys: Set<string>
}

interface CapturedRequestMeta {
  providerId: string
  body: string
  usedKeyIndex: number
  usedKey: string
}

const keyRings = new Map<string, KeyRingState>()
const capturedRequests = new WeakMap<Request, CapturedRequestMeta>()

GambiarraCustomProviders.onKeyPoolChanged((providerId) => {
  keyRings.delete(providerId.toLowerCase())
})

function getRing(providerId: string): KeyRingState {
  const key = providerId.toLowerCase()
  let ring = keyRings.get(key)
  if (!ring) {
    ring = { activeIndex: 0, deadKeys: new Set<string>() }
    keyRings.set(key, ring)
  }
  return ring
}

/**
 * Classifies whether a provider error permanently exhausts/invalidates a key
 * (e.g. out of balance, invalid key, revoked, billing disabled) vs transient rate limit.
 */
export function isPermanentKeyDeath(status: number, bodyText: string): boolean {
  const lower = bodyText.toLowerCase()
  if (status === 401 || status === 402) return true
  if (
    lower.includes("insufficient_quota") ||
    lower.includes("insufficient balance") ||
    lower.includes("insufficient_balance") ||
    lower.includes("out of credits") ||
    lower.includes("credit balance") ||
    lower.includes("sem saldo") ||
    lower.includes("billing") ||
    lower.includes("invalid_api_key") ||
    lower.includes("invalid api key") ||
    lower.includes("incorrect api key") ||
    lower.includes("account_deactivated") ||
    lower.includes("api key revoked") ||
    lower.includes("key expired") ||
    lower.includes("quota exceeded") ||
    lower.includes("exceeded your current quota")
  ) {
    return true
  }
  return false
}

export function shouldRotateKeyForResponse(status: number, bodyText: string): boolean {
  if (
    status === 401 ||
    status === 402 ||
    status === 403 ||
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504
  ) {
    return true
  }
  if (status === 400 || status === 404 || status === 413 || status === 422) {
    if (isPermanentKeyDeath(status, bodyText)) return true
    return /\b(?:rate[_ ]?limit|too many requests|quota|api[_ ]?key|unauthorized|insufficient[_ ]?(?:quota|balance|credits))\b/i.test(
      bodyText,
    )
  }
  return false
}

export function applyKeyToHeaders(headers: Headers, apiKey: string): void {
  const hasAnthropicKey = headers.has("x-api-key")
  const hasGoogKey = headers.has("x-goog-api-key")
  const hasBearer = headers.has("authorization")
  if (hasAnthropicKey) {
    headers.set("x-api-key", apiKey)
  }
  if (hasGoogKey) {
    headers.set("x-goog-api-key", apiKey)
  }
  if (hasBearer || (!hasAnthropicKey && !hasGoogKey)) {
    headers.set("authorization", `Bearer ${apiKey}`)
  }
  headers.delete("content-length")
}

/**
 * Picks the next healthy key index in round-robin order starting from `startIndex`.
 * Returns `undefined` only if every single key in the pool is marked permanently dead.
 */
export function selectActiveKeyIndex(keys: readonly string[], ring: KeyRingState): number | undefined {
  if (keys.length === 0) return undefined
  const base = ((ring.activeIndex % keys.length) + keys.length) % keys.length
  for (let step = 0; step < keys.length; step++) {
    const idx = (base + step) % keys.length
    if (!ring.deadKeys.has(keys[idx]!)) {
      ring.activeIndex = idx
      return idx
    }
  }
  return undefined
}

/**
 * Computes the ordered fallback key indices after `failedIndex` fails:
 * wraps circularly around to the beginning (`failedIndex + 1 ... N - 1, 0 ... failedIndex - 1`),
 * skipping keys already known to be permanently dead.
 */
export function buildRotationOrder(
  keys: readonly string[],
  failedIndex: number,
  deadKeys: ReadonlySet<string>,
): number[] {
  const out: number[] = []
  for (let offset = 1; offset < keys.length; offset++) {
    const idx = (failedIndex + offset) % keys.length
    if (!deadKeys.has(keys[idx]!)) {
      out.push(idx)
    }
  }
  return out
}

export const CustomProviderKeyRotationPlugin: PluginInternal.InternalPlugin = define({
  id: "larpcode.provider.custom-key-rotation",
  effect: Effect.fn(function* (ctx) {
    // 1. Before sending request: inject current active key from pool & capture request body for zero-context-loss failover
    yield* ctx.session.hook("http.request", (evt) =>
      Effect.gen(function* () {
        const providerId = String(evt.model?.providerID ?? "").toLowerCase()
        if (!providerId) return
        const keys = GambiarraCustomProviders.getApiKeys(providerId)
        if (keys.length <= 1) return

        const ring = getRing(providerId)
        let activeIdx = selectActiveKeyIndex(keys, ring)
        // If all keys were previously marked dead, allow one fresh pass from index 0
        // (and if that fails again, it will cleanly die after a full wrap-around).
        if (activeIdx === undefined) {
          ring.deadKeys.clear()
          ring.activeIndex = 0
          activeIdx = 0
        }

        const activeKey = keys[activeIdx]!
        const body = yield* Effect.promise(() =>
          evt.request
            .clone()
            .text()
            .catch(() => ""),
        )

        const headers = new Headers(evt.request.headers)
        applyKeyToHeaders(headers, activeKey)

        const nextReq = new Request(evt.request.url, {
          method: evt.request.method,
          headers,
          body: evt.request.method === "GET" || evt.request.method === "HEAD" ? undefined : body,
          signal: evt.request.signal,
        })

        capturedRequests.set(nextReq, {
          providerId,
          body,
          usedKeyIndex: activeIdx,
          usedKey: activeKey,
        })
        evt.request = nextReq
      }).pipe(Effect.catch(() => Effect.void)),
    )

    // 2. On ANY non-OK response: seamlessly rotate through remaining keys in circular order
    // without losing conversation context, stopping cleanly once all keys fail or run out of balance.
    yield* ctx.session.hook("http.response", (evt) =>
      Effect.gen(function* () {
        if (evt.response.ok) return
        const meta = capturedRequests.get(evt.request)
        if (!meta) return

        const keys = GambiarraCustomProviders.getApiKeys(meta.providerId)
        if (keys.length <= 1) return

        if (evt.request.signal?.aborted) return

        const ring = getRing(meta.providerId)
        const initialErrorText = yield* Effect.promise(() =>
          evt.response
            .clone()
            .text()
            .catch(() => ""),
        )

        if (!shouldRotateKeyForResponse(evt.response.status, initialErrorText)) {
          return
        }

        if (isPermanentKeyDeath(evt.response.status, initialErrorText)) {
          ring.deadKeys.add(meta.usedKey)
        }

        const rotationOrder = buildRotationOrder(keys, meta.usedKeyIndex, ring.deadKeys)
        let lastStatus = evt.response.status
        let lastBody = initialErrorText

        for (const nextIdx of rotationOrder) {
          if (evt.request.signal?.aborted) return
          const candidateKey = keys[nextIdx]!
          const headers = new Headers(evt.request.headers)
          applyKeyToHeaders(headers, candidateKey)

          const res = yield* Effect.promise(() =>
            fetchWithHeadersTimeout(
              evt.request.url,
              {
                method: evt.request.method,
                headers,
                body: evt.request.method === "GET" || evt.request.method === "HEAD" ? undefined : meta.body,
                signal: evt.request.signal,
              },
              60_000,
            ).catch(() => undefined),
          )

          if (evt.request.signal?.aborted) {
            if (res) void res.body?.cancel().catch(() => undefined)
            return
          }

          if (res && res.ok) {
            ring.activeIndex = nextIdx
            void evt.response.body?.cancel().catch(() => undefined)
            evt.response = res
            return
          }

          if (res) {
            const candidateBody = yield* Effect.promise(() => res.clone().text().catch(() => ""))
            if (!shouldRotateKeyForResponse(res.status, candidateBody)) {
              void evt.response.body?.cancel().catch(() => undefined)
              evt.response = res
              return
            }
            void res.body?.cancel().catch(() => undefined)
            lastStatus = res.status
            lastBody = candidateBody
            if (isPermanentKeyDeath(res.status, lastBody)) {
              ring.deadKeys.add(candidateKey)
            }
          }
        }

        if (evt.request.signal?.aborted) return

        // Full cycle completed and all keys failed — advance pointer to next index (if any alive) or surface clean death
        ring.activeIndex = (meta.usedKeyIndex + 1) % keys.length
        const deadCount = keys.filter((k) => ring.deadKeys.has(k)).length
        const summary =
          deadCount >= keys.length
            ? `Todas as ${keys.length} API keys do provider "${meta.providerId}" falharam ou ficaram sem saldo (último erro HTTP ${lastStatus}).`
            : `Rotação esgotada após testar todas as ${keys.length} API keys de "${meta.providerId}" (último erro HTTP ${lastStatus}).`

        void evt.response.body?.cancel().catch(() => undefined)
        evt.response = new Response(
          JSON.stringify({
            error: {
              message: `${summary}${lastBody ? ` Detalhe: ${lastBody.slice(0, 260)}` : ""}`,
              type: "all_api_keys_exhausted",
            },
          }),
          {
            status: lastStatus >= 400 ? lastStatus : 429,
            headers: { "content-type": "application/json" },
          },
        )
      }).pipe(Effect.catch(() => Effect.void)),
    )
  }),
})
