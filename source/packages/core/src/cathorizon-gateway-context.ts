export * as CathorizonGatewayContext from "./cathorizon-gateway-context.js"

/**
 * Pure, idempotent request context sanitization helpers for CatHorizon's local
 * OpenAI-compatible gateway (opt-in via `localGatewayContextSanitize`).
 *
 * Every function returns a sanitized copy without mutating the input and never
 * throws on malformed payloads.
 */

export type GatewayContextCaps = {
  maxTokens: number
  toolArgChars: number
  systemChars: number
}

export const DEFAULT_CAPS: Readonly<GatewayContextCaps> = {
  maxTokens: 4096,
  toolArgChars: 16_000,
  systemChars: 32_000,
}

const REASONING_KEYS = [
  "reasoning_effort",
  "reasoning",
  "reasoning_summary",
  "thinking",
  "thinking_budget",
] as const

const TRUNCATION_SUFFIX = "\n[truncated]"

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

function truncateText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text
  const keep = Math.max(0, maxChars - TRUNCATION_SUFFIX.length)
  return text.slice(0, keep) + TRUNCATION_SUFFIX
}

/** Remove reasoning-only request parameters that some gateway targets reject. */
export function stripReasoning<T>(payload: T): T {
  if (!isPlainObject(payload)) return payload
  const out: Record<string, unknown> = { ...payload }
  for (const key of REASONING_KEYS) {
    delete out[key]
  }
  return out as T
}

/** Clamp `max_tokens` / `max_completion_tokens` to `[64, cap]` (injecting `max_tokens` if absent). */
export function clampMaxTokens<T>(payload: T, cap: number = DEFAULT_CAPS.maxTokens): T {
  if (!isPlainObject(payload)) return payload
  if (typeof cap !== "number" || !Number.isFinite(cap)) return payload
  const limit = Math.max(64, Math.floor(cap))
  const out: Record<string, unknown> = { ...payload }
  for (const key of ["max_tokens", "max_completion_tokens"] as const) {
    if (key in out) {
      const raw = Number(out[key])
      if (!Number.isFinite(raw) || raw <= 0 || raw > limit) {
        out[key] = limit
      } else {
        out[key] = Math.floor(raw)
      }
    }
  }
  if (!("max_tokens" in out) && !("max_completion_tokens" in out)) {
    out.max_tokens = limit
  }
  return out as T
}

/** Truncate oversized `role: "tool"` contents and `tool_calls[].function.arguments`. */
export function limitToolArguments<T>(payload: T, maxChars: number = DEFAULT_CAPS.toolArgChars): T {
  if (!isPlainObject(payload)) return payload
  if (!Array.isArray(payload.messages)) return payload
  if (typeof maxChars !== "number" || !Number.isFinite(maxChars)) return payload
  const limit = Math.max(256, Math.floor(maxChars))

  const nextMessages = payload.messages.map((item) => {
    if (!isPlainObject(item)) return item
    let changed = false
    const copy: Record<string, unknown> = { ...item }
    const role = typeof copy.role === "string" ? copy.role.toLowerCase() : ""

    if (role === "tool" && typeof copy.content === "string" && copy.content.length > limit) {
      copy.content = truncateText(copy.content, limit)
      changed = true
    }

    if (Array.isArray(copy.tool_calls)) {
      let tcChanged = false
      const nextCalls = copy.tool_calls.map((tc) => {
        if (!isPlainObject(tc)) return tc
        if (!isPlainObject(tc.function)) return tc
        const fn = tc.function
        const args = fn.arguments
        if (typeof args === "string" && args.length > limit) {
          tcChanged = true
          return { ...tc, function: { ...fn, arguments: truncateText(args, limit) } }
        }
        if (args !== null && typeof args === "object") {
          try {
            const encoded = JSON.stringify(args)
            if (encoded.length > limit) {
              tcChanged = true
              return { ...tc, function: { ...fn, arguments: truncateText(encoded, limit) } }
            }
          } catch {
            /* preserve unserializable argument as-is */
          }
        }
        return tc
      })
      if (tcChanged) {
        copy.tool_calls = nextCalls
        changed = true
      }
    }

    return changed ? copy : item
  })

  return { ...payload, messages: nextMessages } as T
}

/** Cap combined `system`/`developer` prompt characters while preserving message order. */
export function capSystem<T>(payload: T, maxChars: number = DEFAULT_CAPS.systemChars): T {
  if (!isPlainObject(payload)) return payload
  if (!Array.isArray(payload.messages)) return payload
  if (typeof maxChars !== "number" || !Number.isFinite(maxChars)) return payload
  let remaining = Math.max(512, Math.floor(maxChars))

  const nextMessages = payload.messages.map((item) => {
    if (!isPlainObject(item)) return item
    const role = typeof item.role === "string" ? item.role.toLowerCase() : ""
    if (role !== "system" && role !== "developer") return item
    if (typeof item.content !== "string") return item
    if (item.content.length <= remaining) {
      remaining -= item.content.length
      return item
    }
    const nextContent = remaining > 32 ? truncateText(item.content, remaining) : ""
    remaining = 0
    return { ...item, content: nextContent }
  })

  return { ...payload, messages: nextMessages } as T
}

/** Deduplicate tool or model catalog arrays by stable key, preserving first occurrence order. */
export function dedupeTools<T>(items: T): T {
  if (!Array.isArray(items)) return items
  const seen = new Set<string>()
  const out: unknown[] = []
  for (const item of items) {
    let key: string | undefined
    if (typeof item === "string") {
      const clean = item.trim().toLowerCase()
      if (clean) key = `str:${clean}`
    } else if (isPlainObject(item)) {
      if (isPlainObject(item.function) && typeof item.function.name === "string" && item.function.name.trim()) {
        key = `fn:${item.function.name.trim().toLowerCase()}`
      } else if (typeof item.id === "string" && item.id.trim()) {
        key = `id:${item.id.trim().toLowerCase()}`
      } else if (typeof item.name === "string" && item.name.trim()) {
        key = `name:${item.name.trim().toLowerCase()}`
      }
    }
    if (key !== undefined) {
      if (seen.has(key)) continue
      seen.add(key)
    }
    out.push(item)
  }
  return out as T
}

/** Convert multimodal image content parts into plain text notes for text-only fallback targets. */
export function degradeImages<T>(payload: T): T {
  if (!isPlainObject(payload)) return payload
  if (!Array.isArray(payload.messages)) return payload

  const nextMessages = payload.messages.map((item) => {
    if (!isPlainObject(item) || !Array.isArray(item.content)) return item
    const parts: string[] = []
    let changed = false
    for (const part of item.content) {
      if (typeof part === "string") {
        parts.push(part)
      } else if (isPlainObject(part)) {
        const ptype = typeof part.type === "string" ? part.type.toLowerCase() : ""
        if ((ptype === "text" || ptype === "input_text" || ptype === "output_text") && typeof part.text === "string") {
          parts.push(part.text)
        } else if (ptype === "image_url" || ptype === "input_image" || ptype === "image") {
          parts.push("[image omitted in fallback mode]")
          changed = true
        }
      }
    }
    if (!changed) return item
    const joined = parts.filter(Boolean).join("\n").trim() || "[image omitted in fallback mode]"
    return { ...item, content: joined }
  })

  return { ...payload, messages: nextMessages } as T
}

/** Apply the full idempotent gateway context sanitization pipeline. */
export function sanitizeGatewayPayload<T>(payload: T, caps?: Partial<GatewayContextCaps>): T {
  if (!isPlainObject(payload)) return payload
  const resolved: GatewayContextCaps = {
    maxTokens:
      typeof caps?.maxTokens === "number" && Number.isFinite(caps.maxTokens) ? caps.maxTokens : DEFAULT_CAPS.maxTokens,
    toolArgChars:
      typeof caps?.toolArgChars === "number" && Number.isFinite(caps.toolArgChars)
        ? caps.toolArgChars
        : DEFAULT_CAPS.toolArgChars,
    systemChars:
      typeof caps?.systemChars === "number" && Number.isFinite(caps.systemChars)
        ? caps.systemChars
        : DEFAULT_CAPS.systemChars,
  }
  try {
    let out: Record<string, unknown> = stripReasoning(payload)
    out = clampMaxTokens(out, resolved.maxTokens)
    out = limitToolArguments(out, resolved.toolArgChars)
    out = capSystem(out, resolved.systemChars)
    if (Array.isArray(out.tools)) {
      out = { ...out, tools: dedupeTools(out.tools) }
    }
    return out as T
  } catch {
    return payload
  }
}
