import { Effect } from "effect"
import { define } from "@opencode/plugin/effect/plugin"
import type { SessionHttpResponse } from "@opencode/plugin/effect/session"
import { renewAllowance } from "@opencode/util/larpcode-account-renewal"
import { fetchSelectedEgress, isInfiniteEgressModel, isIpWideEgressError, recordEgressModel, registerTorEgressFetch, runFreeFallback } from "@opencode/util/larpcode-egress"
import { fetchWithHeadersTimeout } from "@opencode/util/no-timeout-fetch"
import { torFetch } from "../../larpcode-socks-dispatcher.js"
import { Model } from "../../model.js"
import { Provider } from "../../provider.js"
import type { PluginInternal } from "../internal.js"

registerTorEgressFetch(torFetch)

type KeylessModelSpec = {
  id: string
  name: string
  context?: number
  output?: number
  wireChars?: number
  tools?: boolean
  vision?: boolean
}

type KeylessProviderSpec = {
  id: string
  name: string
  baseURL: string
  apiKey?: string
  headerTimeout?: number
  chunkTimeout?: number
  headers?: Record<string, string>
  models: readonly KeylessModelSpec[]
}

const KEYLESS_PROVIDERS: readonly KeylessProviderSpec[] = [
  {
    id: "ovhcloud",
    name: "OVHcloud AI",
    baseURL: "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1",
    models: [
      { id: "DeepSeek-V4.1-Flash-1017", name: "DeepSeek V4.1 Flash", context: 200_000, output: 16_384, tools: true },
      { id: "gpt-oss-120b", name: "GPT-OSS 120B", context: 128_000, output: 16_384, tools: true },
      { id: "Qwen3.5-397B-A17B", name: "Qwen 3.5 397B A17B", context: 128_000, output: 16_384, tools: true },
      { id: "Qwen3.8-27B", name: "Qwen 3.8 27B", context: 128_000, output: 16_384, tools: true },
      { id: "Qwen3.6-27B", name: "Qwen 3.6 27B", context: 128_000, output: 16_384, tools: true },
      { id: "qwen3.6-35b-a3b", name: "Qwen 3.6 35B A3B", context: 128_000, output: 16_384, tools: true },
      {
        id: "Qwen2.5-VL-72B-Instruct",
        name: "Qwen 2.5 VL 72B",
        context: 128_000,
        output: 8_192,
        tools: true,
        vision: true,
      },
      { id: "qwen3-vl-30b-a3b", name: "Qwen 3 VL 30B A3B", context: 128_000, output: 8_192, tools: true, vision: true },
      { id: "Meta-Llama-3_3-70B-Instruct", name: "Llama 3.3 70B Instruct", context: 128_000, output: 8_192, tools: true },
      { id: "gpt-oss-20b", name: "GPT-OSS 20B", context: 128_000, output: 16_384, tools: true },
      { id: "gemma-4-26b-a4b", name: "Gemma 4 26B A4B", context: 128_000, output: 8_192, tools: true },
      { id: "nemotron3-omni-30b", name: "Nemotron 3 Omni 30B", context: 128_000, output: 16_384, tools: true },
      { id: "nemotron3-nano-30b", name: "Nemotron 3 Nano 30B", context: 128_000, output: 16_384, tools: true },
      { id: "Mistral-Small-3.2-24B-Instruct-2506", name: "Mistral Small 3.2 24B", context: 128_000, output: 8_192, tools: true },
      { id: "Qwen3.5-9B", name: "Qwen 3.5 9B", context: 128_000, output: 8_192, tools: true },
      { id: "laguna-xs-2.1", name: "Laguna XS 2.1", context: 64_000, output: 8_192, tools: true },
      { id: "Olala-v1.0-mini-7A1B", name: "Olala v1.0 Mini", context: 64_000, output: 8_192, tools: true },
      { id: "Olala-v1.0-summarise", name: "Olala v1.0 Summarise", context: 64_000, output: 8_192, tools: false },
    ],
  },
  {
    id: "kilo-free",
    name: "Kilo AI",
    baseURL: "https://api.kilo.ai/api/gateway",
    headers: { "HTTP-Referer": "https://opencode.ai/", "X-Title": "opencode" },
    models: [
      { id: "stealth/tinsel-alpha", name: "Tinsel Alpha (1M)", context: 1_000_000, output: 65_536, tools: true },
      { id: "reflection/beam-contributor", name: "Beam 1.0 Contributor (1M)", context: 1_000_000, output: 65_536, tools: true },
      { id: "nvidia/nemotron-3.5-lightning:free", name: "Nemotron 3.5 Lightning", context: 1_000_000, output: 65_536, tools: true },
      { id: "kilo-auto/free", name: "Kilo Auto Free", context: 1_000_000, output: 65_536, tools: true },
      { id: "stealth/glyph-cluster", name: "Glyph Cluster", context: 256_000, output: 65_536, tools: true },
      { id: "recursive/flint-v1.1:free", name: "Flint v1.1", context: 262_144, output: 65_536, tools: true },
      {
        id: "nvidia/nemotron-3.5-super-vl:free",
        name: "Nemotron 3.5 Super VL",
        context: 1_000_000,
        output: 65_536,
        tools: true,
        vision: true,
      },
      { id: "nvidia/nemotron-3-ultra-550b-a55b:free", name: "Nemotron 3 Ultra 550B", context: 1_000_000, output: 65_536, tools: true },
      {
        id: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
        name: "Nemotron 3 Nano Omni 30B",
        context: 256_000,
        output: 65_536,
        tools: true,
      },
      { id: "baidu/ernie-5.5-flash-preview:free", name: "ERNIE 5.5 Flash", context: 1_000_000, output: 65_536, tools: true },
      { id: "particle-ai/particle-1:free", name: "Particle 1", context: 1_000_000, output: 65_536, tools: true },
      { id: "openrouter/free", name: "OpenRouter Free Router", context: 200_000, output: 32_768, tools: true },
      { id: "liquid/lfm-3-1.7b:free", name: "Liquid LFM-3 1.7B", context: 262_144, output: 8_192, tools: true },
    ],
  },
  {
    id: "vireonix",
    name: "Vireonix",
    baseURL: "https://api.vireonix.ai/v1",
    models: [{ id: "vireonix-default", name: "Vireonix Auto", context: 200_000, output: 16_384, wireChars: 38_000, tools: true }],
  },
  {
    id: "jarvisclaw",
    name: "JarvisClaw",
    baseURL: "https://api.jarvisclaw.ai/v1",
    models: [{ id: "auto/free", name: "JarvisClaw Auto Free", context: 200_000, output: 16_384, wireChars: 48_000, tools: true }],
  },
  {
    id: "apisfreellm",
    name: "APIsFreeLLM",
    baseURL: "https://api.apisfreellm.com/v1",
    models: [
      { id: "free-ai", name: "Free AI 35B", context: 128_000, output: 16_384, wireChars: 48_000, tools: true },
    ],
  },
  {
    id: "llm7",
    name: "LLM7.io (Free)",
    baseURL: "https://api.llm7.io/v1",
    models: [
      { id: "default", name: "LLM7 Default (Auto Free)", context: 128_000, output: 16_384, wireChars: 36_000, tools: true },
      { id: "fast", name: "LLM7 Fast (Free)", context: 128_000, output: 16_384, wireChars: 36_000, tools: true },
    ],
  },
  {
    id: "aihorde",
    name: "AI Horde (Free)",
    baseURL: "https://oai.aihorde.net/v1",
    apiKey: "0000000000",
    headerTimeout: 45_000,
    chunkTimeout: 90_000,
    headers: {
      Authorization: "Bearer 0000000000",
      "Client-Agent": "GambiarraInfinite:5.0",
    },
    models: [
      { id: "auto", name: "AI Horde Auto (Fastest Live)", context: 64_000, output: 4_096, wireChars: 24_000, tools: true },
      { id: "koboldcpp/gemma-4-31B-it-heretic", name: "Gemma 4 31B Heretic Uncensored (Horde)", context: 64_000, output: 4_096, wireChars: 24_000, tools: true },
      { id: "Qwen/Qwen3.8-Flash-Next", name: "Qwen 3.8 Flash Next (Horde)", context: 64_000, output: 4_096, wireChars: 24_000, tools: true },
      { id: "Qwen/Qwen4-35B-A3B", name: "Qwen 4 35B A3B (Horde)", context: 64_000, output: 4_096, wireChars: 24_000, tools: true },
      { id: "aphrodite/TheDrummer/Skyfall-31B-v4.2", name: "Skyfall 31B v4.2 Uncensored (Horde)", context: 64_000, output: 4_096, wireChars: 24_000, tools: true },
      { id: "koboldcpp/G4-MeroMero-26B-A4B-it-uncensored-heretic", name: "G4 MeroMero 26B Uncensored", context: 64_000, output: 4_096, wireChars: 24_000, tools: true },
      { id: "koboldcpp/Orion-26B-A4B-v1.1", name: "Orion 26B A4B (Horde)", context: 64_000, output: 4_096, wireChars: 24_000, tools: true },
    ],
  },
]

const AIHORDE_PREFERRED_ORDER = [
  "koboldcpp/gemma-4-31B-it-heretic",
  "Qwen/Qwen3.8-Flash-Next",
  "Qwen/Qwen4-35B-A3B",
  "aphrodite/TheDrummer/Skyfall-31B-v4.2",
  "koboldcpp/G4-MeroMero-26B-A4B-it-uncensored-heretic",
  "koboldcpp/Orion-26B-A4B-v1.1",
]

let aiHordeLiveCache: { models: string[]; expiresAt: number } | null = null

async function fetchAiHordeLiveOpenAIModels(): Promise<string[]> {
  if (aiHordeLiveCache && aiHordeLiveCache.expiresAt > Date.now()) {
    return aiHordeLiveCache.models
  }
  try {
    const res = await fetch("https://oai.aihorde.net/v1/models", {
      headers: { accept: "application/json", "Client-Agent": "GambiarraInfinite:5.0" },
      signal: AbortSignal.timeout(6_000),
    })
    if (res.ok) {
      const json = (await res.json().catch(() => null)) as { data?: Array<{ id?: string }> } | null
      const ids = (json?.data ?? []).map((m) => m.id).filter((id): id is string => typeof id === "string" && id.length > 0)
      if (ids.length > 0) {
        aiHordeLiveCache = { models: ids, expiresAt: Date.now() + 3 * 60_000 }
        return ids
      }
    }
  } catch {
    /* keep fallback order */
  }
  return aiHordeLiveCache?.models ?? []
}

async function resolveAiHordeModel(requested: string, cooled: (id: string) => boolean): Promise<string> {
  const live = await fetchAiHordeLiveOpenAIModels()
  const isLive = (id: string) => live.length === 0 || live.includes(id)
  if (requested && requested !== "auto" && requested !== "aihorde/auto" && isLive(requested) && !cooled(requested)) {
    return requested
  }
  for (const pref of AIHORDE_PREFERRED_ORDER) {
    if (isLive(pref) && !cooled(pref)) return pref
  }
  const anyLive = live.find((id) => !cooled(id) && !/0\.6b|270m|1\.7b/i.test(id)) ?? live.find((id) => !cooled(id))
  return anyLive ?? AIHORDE_PREFERRED_ORDER[0]!
}

const OVH_FAST_TOOL_SIBLINGS = [
  "gpt-oss-120b",
  "Qwen3.6-27B",
  "Mistral-Small-3.2-24B-Instruct-2506",
  "Meta-Llama-3_3-70B-Instruct",
  "Qwen3.8-27B",
]

const KILO_FAST_TOOL_SIBLINGS = [
  "nvidia/nemotron-3.5-lightning:free",
  "nvidia/nemotron-3.5-super-vl:free",
  "openrouter/free",
  "baidu/ernie-5.5-flash-preview:free",
  "reflection/beam-contributor",
  "stealth/tinsel-alpha",
]

/**
 * Zero-buffering SSE sanitizer for keyless OpenAI-compatible providers.
 * Fixes non-standard upstream chunks like APIsFreeLLM's `"delta":[]` (empty array
 * instead of `{}`) which otherwise crash strict OpenAI SSE validators with
 * `Invalid openai-compatible-chat stream event`.
 */
export function attachAbortToResponse(
  res: Response,
  controller: AbortController,
  onDone: () => void,
): Response {
  if (!res.body) {
    onDone()
    return res
  }
  const reader = res.body.getReader()
  let ended = false
  let onAbort: (() => void) | undefined
  const cleanup = () => {
    if (ended) return
    ended = true
    if (onAbort) controller.signal.removeEventListener("abort", onAbort)
    onDone()
  }
  const stream = new ReadableStream<Uint8Array>({
    start(output) {
      onAbort = () => {
        if (ended) return
        const reason = controller.signal.reason ?? new DOMException("The operation was aborted", "AbortError")
        cleanup()
        try {
          output.error(reason)
        } catch {
          /* stream already closed/errored */
        }
        void reader.cancel(reason).catch(() => undefined)
      }
      controller.signal.addEventListener("abort", onAbort, { once: true })
      if (controller.signal.aborted) onAbort()
    },
    async pull(output) {
      if (ended) return
      try {
        const { value, done } = await reader.read()
        if (ended) return
        if (done) {
          cleanup()
          try {
            reader.releaseLock()
          } catch {
            /* ignore */
          }
          output.close()
        } else {
          output.enqueue(value)
        }
      } catch (error) {
        cleanup()
        try {
          reader.releaseLock()
        } catch {
          /* ignore */
        }
        try {
          output.error(error)
        } catch {
          /* stream already closed/errored */
        }
      }
    },
    cancel(reason) {
      cleanup()
      const cancelled = reader
        .cancel(reason)
        .catch(() => undefined)
        .finally(() => {
          try {
            reader.releaseLock()
          } catch {
            /* ignore */
          }
        })
      controller.abort(reason)
      return cancelled
    },
  })
  return new Response(stream, { status: res.status, statusText: res.statusText, headers: res.headers })
}

export function sanitizeKeylessSseResponse(res: Response): Response {
  const ct = (res.headers.get("content-type") ?? "").toLowerCase()
  if (!res.body || !ct.includes("text/event-stream")) return res
  const decoder = new TextDecoder()
  const encoder = new TextEncoder()
  let activeReader: { cancel(reason?: unknown): Promise<void> } | null = null
  let cancelled = false
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = res.body!.getReader()
      activeReader = reader
      let buf = ""
      let errored = false
      const emitLine = (rawLine: string) => {
        const line = rawLine.replace(/\r$/, "")
        if (!line.startsWith("data:")) {
          controller.enqueue(encoder.encode(`${line}\n`))
          return
        }
        const data = line.slice(5).trim()
        if (!data || data === "[DONE]") {
          controller.enqueue(encoder.encode(`${line}\n`))
          return
        }
        if (data.includes('"delta":[]') || data.includes('"delta": []') || data.includes('"delta":null')) {
          try {
            const parsed = JSON.parse(data) as { choices?: Array<Record<string, unknown>> }
            if (Array.isArray(parsed.choices)) {
              for (const ch of parsed.choices) {
                if (ch && (Array.isArray(ch.delta) || ch.delta === null)) {
                  ch.delta = {}
                }
              }
              controller.enqueue(encoder.encode(`data: ${JSON.stringify(parsed)}\n`))
              return
            }
          } catch {
            /* fall through */
          }
        }
        controller.enqueue(encoder.encode(`${line}\n`))
      }
      try {
        while (!cancelled) {
          const { value, done } = await reader.read()
          if (done || cancelled) break
          buf += decoder.decode(value, { stream: true })
          const lines = buf.split("\n")
          buf = lines.pop() ?? ""
          for (const l of lines) emitLine(l)
        }
        if (!cancelled && buf.length > 0) emitLine(buf)
      } catch (err) {
        if (!cancelled) {
          errored = true
          try {
            controller.error(err)
          } catch {
            /* stream already closed/errored */
          }
        }
      } finally {
        try {
          reader.releaseLock()
        } catch {
          /* ignore */
        }
        if (activeReader === reader) activeReader = null
        if (!errored && !cancelled) {
          try {
            controller.close()
          } catch {
            /* stream already closed/errored */
          }
        }
      }
    },
    cancel(reason) {
      cancelled = true
      return activeReader?.cancel(reason).catch(() => undefined)
    },
  })
  const headers = new Headers(res.headers)
  headers.delete("content-length")
  return new Response(stream, { status: res.status, statusText: res.statusText, headers })
}

function msgTextLength(msg: unknown): number {
  if (!msg || typeof msg !== "object") return 0
  const m = msg as { content?: unknown; tool_calls?: unknown }
  let len = 0
  if (typeof m.content === "string") len += m.content.length
  else if (Array.isArray(m.content)) {
    for (const p of m.content) {
      if (p && typeof p === "object" && typeof (p as { text?: unknown }).text === "string") {
        len += ((p as { text: string }).text).length
      }
    }
  }
  if (m.tool_calls) len += JSON.stringify(m.tool_calls).length
  return len
}

function summarizeMsg(msg: unknown): string {
  if (!msg || typeof msg !== "object") return ""
  const m = msg as { role?: unknown; content?: unknown }
  const role = typeof m.role === "string" ? m.role : "msg"
  const raw =
    typeof m.content === "string"
      ? m.content
      : Array.isArray(m.content)
        ? m.content.map((p) => (p && typeof p === "object" ? String((p as { text?: unknown }).text ?? "") : "")).join(" ")
        : ""
  const clean = raw.replace(/\s+/g, " ").trim()
  if (!clean) return ""
  return `[${role}]: ${clean.slice(0, 180)}${clean.length > 180 ? "..." : ""}`
}

function sanitizeKeylessMessages(
  msgs: Array<Record<string, unknown>>,
  allowVision = false,
): Array<Record<string, unknown>> {
  const flattened = msgs.map((m) => {
    if (!m || typeof m !== "object" || !Array.isArray(m.content)) return m
    const parts = m.content as Array<unknown>
    const hasImage = parts.some(
      (p) =>
        p &&
        typeof p === "object" &&
        ((p as { type?: unknown }).type === "image_url" ||
          (p as { type?: unknown }).type === "image" ||
          (p as { type?: unknown }).type === "input_image"),
    )
    if (hasImage && allowVision) return m
    const texts: string[] = []
    for (const part of parts) {
      if (typeof part === "string") {
        if (part.trim()) texts.push(part)
        continue
      }
      if (!part || typeof part !== "object") continue
      const p = part as Record<string, unknown>
      if (typeof p.text === "string" && p.text.trim()) {
        texts.push(p.text)
      } else if (p.type === "image_url" || p.type === "image" || p.type === "input_image") {
        texts.push("[image omitted: this model supports text input only]")
      } else if (p.type === "file" || p.type === "media" || p.type === "input_file") {
        texts.push("[attachment omitted: this model supports text input only]")
      }
    }
    return { ...m, content: texts.join("\n\n") }
  })
  const merged: Array<Record<string, unknown>> = []
  for (const m of flattened) {
    const prev = merged.at(-1)
    if (
      m?.role === "user" &&
      prev?.role === "user" &&
      typeof prev.content === "string" &&
      typeof m.content === "string"
    ) {
      merged[merged.length - 1] = {
        ...prev,
        content: [prev.content.trim(), m.content.trim()].filter(Boolean).join("\n\n"),
      }
      continue
    }
    merged.push(m)
  }
  return merged
}

function compactHistoricalToolCalls(
  msgs: Array<Record<string, unknown>>,
  maxHistoricalArgChars = 4_500,
): Array<Record<string, unknown>> {
  return msgs.map((m, idx) => {
    if (m?.role !== "assistant" || !Array.isArray(m.tool_calls)) return m
    // Keep very small args intact; compact huge write/edit bodies from earlier steps so
    // an assistant+tool pair never blows out the budget and gets orphaned.
    const isLatestToolStep = idx >= msgs.length - 2
    const limit = isLatestToolStep ? 8_000 : maxHistoricalArgChars
    let changed = false
    const nextCalls = (m.tool_calls as Array<Record<string, unknown>>).map((tc) => {
      const fn = tc?.function as { name?: unknown; arguments?: unknown } | undefined
      if (!fn || typeof fn.arguments !== "string" || fn.arguments.length <= limit) return tc
      try {
        const argObj = JSON.parse(fn.arguments) as Record<string, unknown>
        if (argObj && typeof argObj === "object" && !Array.isArray(argObj)) {
          const slimObj: Record<string, unknown> = {}
          for (const [k, v] of Object.entries(argObj)) {
            if (
              typeof v === "string" &&
              v.length > 1_200 &&
              (k === "content" || k === "newString" || k === "oldString" || k === "patch")
            ) {
              slimObj[k] = `[persisted on disk: ${v.length} chars]`
            } else {
              slimObj[k] = v
            }
          }
          changed = true
          return { ...tc, function: { ...fn, arguments: JSON.stringify(slimObj) } }
        }
      } catch {
        /* leave untouched */
      }
      return tc
    })
    return changed ? { ...m, tool_calls: nextCalls } : m
  })
}

function groupAtomicToolUnits(msgs: Array<Record<string, unknown>>): Array<Array<Record<string, unknown>>> {
  const units: Array<Array<Record<string, unknown>>> = []
  let i = 0
  while (i < msgs.length) {
    const cur = msgs[i]!
    if (cur.role === "assistant" && Array.isArray(cur.tool_calls) && cur.tool_calls.length > 0) {
      const group: Array<Record<string, unknown>> = [cur]
      let j = i + 1
      while (j < msgs.length && msgs[j]?.role === "tool") {
        group.push(msgs[j]!)
        j++
      }
      units.push(group)
      i = j
      continue
    }
    units.push([cur])
    i++
  }
  return units
}

function buildKeylessInfiniteLedger(
  dropped: Array<Record<string, unknown>>,
  firstUser?: Record<string, unknown>,
): string {
  const touchedFiles = new Set<string>()
  const lines: string[] = []
  for (const m of dropped) {
    if (m.role === "assistant" && Array.isArray(m.tool_calls)) {
      for (const tc of m.tool_calls as Array<{ function?: { name?: unknown; arguments?: unknown } }>) {
        const fnName = typeof tc?.function?.name === "string" ? tc.function.name : ""
        const rawArgs = typeof tc?.function?.arguments === "string" ? tc.function.arguments : ""
        const pathMatch = /"(?:filePath|path)"\s*:\s*"([^"]+)"/.exec(rawArgs)
        if (pathMatch?.[1]) touchedFiles.add(`${fnName}:${pathMatch[1]}`)
      }
    }
    const line = summarizeMsg(m)
    if (line) lines.push(`- ${line}`)
  }
  const sections: string[] = []
  if (firstUser) {
    const orig = summarizeMsg(firstUser)
    if (orig) sections.push(`Original first user request: ${orig}`)
  }
  if (touchedFiles.size > 0) {
    sections.push(`Files created/edited earlier: ${Array.from(touchedFiles).slice(-20).join(", ")}`)
  }
  if (lines.length > 0) {
    sections.push(`[Infinite Context Ledger — ${dropped.length} earlier messages preserved]:\n${lines.slice(-18).join("\n")}`)
  }
  return sections.join("\n\n").slice(0, 3_600)
}

const KEYLESS_PRIORITY_TOOLS = [
  "read",
  "glob",
  "grep",
  "edit",
  "write",
  "patch",
  "shell",
  "execute",
  "webfetch",
  "websearch",
  "skill",
]

function slimKeylessSchema(schema: unknown): Record<string, unknown> {
  if (!schema || typeof schema !== "object" || Array.isArray(schema)) {
    return { type: "object", properties: {} }
  }
  const obj = schema as Record<string, unknown>
  const out: Record<string, unknown> = { type: typeof obj.type === "string" ? obj.type : "object" }
  if (Array.isArray(obj.required) && obj.required.length > 0) out.required = obj.required
  if (obj.properties && typeof obj.properties === "object" && !Array.isArray(obj.properties)) {
    const props: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(obj.properties as Record<string, unknown>)) {
      if (!v || typeof v !== "object" || Array.isArray(v)) continue
      const p = v as Record<string, unknown>
      const slimProp: Record<string, unknown> = {}
      if (p.type !== undefined) slimProp.type = p.type
      if (Array.isArray(p.enum)) slimProp.enum = p.enum.slice(0, 10)
      if (typeof p.description === "string" && p.description.trim()) {
        slimProp.description = p.description.trim().slice(0, 45)
      }
      if (p.items && typeof p.items === "object" && !Array.isArray(p.items)) {
        const it = p.items as Record<string, unknown>
        slimProp.items = it.type ? { type: it.type } : {}
      }
      props[k] = slimProp
    }
    out.properties = props
  }
  return out
}

function slimKeylessToolsList(rawTools: unknown[], maxChars: number): unknown[] {
  const sorted = [...rawTools].sort((a, b) => {
    const nameA = String((a as { function?: { name?: unknown } })?.function?.name ?? "")
    const nameB = String((b as { function?: { name?: unknown } })?.function?.name ?? "")
    const idxA = KEYLESS_PRIORITY_TOOLS.indexOf(nameA)
    const idxB = KEYLESS_PRIORITY_TOOLS.indexOf(nameB)
    if (idxA !== -1 && idxB !== -1) return idxA - idxB
    if (idxA !== -1) return -1
    if (idxB !== -1) return 1
    return nameA.localeCompare(nameB)
  })
  const kept: unknown[] = []
  let used = 2
  for (const item of sorted) {
    if (!item || typeof item !== "object") continue
    const fn = (item as { function?: Record<string, unknown> }).function
    if (!fn || typeof fn.name !== "string") continue
    const slim = {
      type: "function",
      function: {
        name: fn.name,
        description: typeof fn.description === "string" ? fn.description.trim().slice(0, 70) : "",
        parameters: slimKeylessSchema(fn.parameters),
      },
    }
    const cost = JSON.stringify(slim).length + 2
    if (kept.length > 0 && used + cost > maxChars) continue
    kept.push(slim)
    used += cost
  }
  return kept
}

function extractXmlBlocks(rawText: string, tag: string): string[] {
  const out: string[] = []
  const closeToken = `</${tag}>`
  const openRe = new RegExp(`<${tag}(?:\\s[^>]*)?>`, "g")
  let searchFrom = 0
  while (searchFrom < rawText.length) {
    const closeIdx = rawText.indexOf(closeToken, searchFrom)
    if (closeIdx === -1) break
    const closeEnd = closeIdx + closeToken.length
    openRe.lastIndex = searchFrom
    let lastValidOpen = -1
    let m: RegExpExecArray | null
    while ((m = openRe.exec(rawText)) !== null) {
      if (m.index >= closeIdx) break
      const prevChar = m.index > 0 ? rawText[m.index - 1] : ""
      const nextChar = rawText[m.index + m[0].length] ?? ""
      if (prevChar === "`" && nextChar === "`") continue
      lastValidOpen = m.index
    }
    if (lastValidOpen !== -1) out.push(rawText.slice(lastValidOpen, closeEnd))
    searchFrom = closeEnd
  }
  return out
}

function extractYourModelIdentityBlock(text: string): {
  block: string
  name?: string
  providerId?: string
  modelId?: string
} | null {
  const m = /# Your Model\s*\r?\n(?:\s*-\s*[^\r\n]+(?:\r?\n|$))+/.exec(text)
  if (!m) return null
  const raw = m[0].trim()
  const name = /-\s*Name:\s*([^\r\n]+)/i.exec(raw)?.[1]?.trim()
  const providerId = /-\s*Provider ID:\s*([^\r\n]+)/i.exec(raw)?.[1]?.trim()
  const modelId = /-\s*Model ID:\s*([^\r\n]+)/i.exec(raw)?.[1]?.trim()
  const rule =
    name || modelId
      ? `\n- CRITICAL IDENTITY RULE: Whenever asked what model you are (e.g. "qual seu modelo", "who are you", "what model is this"), you MUST answer with your exact Name ("${name || modelId}") and Model ID ("${modelId || name}") above. Never claim to be GPT, ChatGPT, FreeAI, or any other underlying weights.`
      : ""
  return {
    block: `${raw}${rule}`,
    name,
    providerId,
    modelId,
  }
}

const KEYLESS_CORE_HARNESS_RULES = [
  "# Active PC Workspace & Tool Execution Rules",
  "- You are an expert autonomous coding agent running directly on the user's PC inside GambiarraInfinite V5. Check `<env>` below for the exact working directory and platform.",
  "- You HAVE live native filesystem tools (`write`, `edit`, `read`, `glob`, `grep`, `shell`). Whenever the user asks to create, build, or edit a website, game, app, or script, ALWAYS invoke `write` / `edit` directly on disk — NEVER reply with raw markdown code examples instead of calling `write`!",
  "- STRICT SPEED RULE: NEVER spawn `shell` / PowerShell (`Get-Content`, `Set-Content`, `Get-ChildItem`, `Select-String`, `dir`, `ls`, `cat`, `echo >`) to read, list, search, create, edit, or re-verify files you just wrote; a completed `write`/`edit` already confirms the file is on disk. Reserve `shell` ONLY for real builds, compilers, tests, git, or package managers.",
  "- HIGH-CRAFT CONCISE CODE: Deliver 100% of requested features and crisp modern UI/UX polish in tight, clean, idiomatic code — zero bloated filler, zero giant ASCII banner comments, zero sprawling 1,000+ line CSS/JS monoliths when concise well-structured code is cleaner and faster.",
  "- AUTONOMOUS EXECUTION: Work directly from start to finish without stalling! NEVER stop before writing code to ask clarifying questions or menus ('Qual estilo você prefere?', 'O que deseja fazer agora?'); pick strong, polished engineering defaults and ship complete, rich, production-grade code immediately.",
  "- NEVER invoke the `skill` tool on normal coding, debugging, or Q&A tasks — only call `skill` when the user explicitly requests a specialized skill/workflow.",
  "- COMMUNICATION LOCK: ALWAYS reply in the exact same language the user writes in (e.g. stay 100% in Portuguese when the user writes in Portuguese — NEVER switch mid-reply to English). Cite exact file paths written on disk.",
].join("\n")

function buildKeylessCompactSystem(
  text: string,
  identityHeader: string,
  sysBudget: number,
  hasTools: boolean,
): string {
  const parts: string[] = []
  if (identityHeader) parts.push(identityHeader)
  if (hasTools) parts.push(KEYLESS_CORE_HARNESS_RULES)

  // Always preserve PC `<env>` (working directory, platform, git status) so EVERY keyless model knows the user's PC!
  for (const envBlock of extractXmlBlocks(text, "env")) {
    parts.push(envBlock.length > 900 ? `${envBlock.slice(0, 900)}\n</env>` : envBlock)
  }

  // Always preserve Backend Memory Ledger (`<gambiarra-backend-memory-ledger>`) for Infinite Context
  for (const ledgerBlock of extractXmlBlocks(text, "gambiarra-backend-memory-ledger")) {
    parts.push(ledgerBlock.length > 2_400 ? `${ledgerBlock.slice(0, 2_400)}\n</gambiarra-backend-memory-ledger>` : ledgerBlock)
  }

  // Always preserve Auto JB / active persona / operator directives untouched
  const jbStart = text.search(
    /<active-persona-instruction|The following is the active Auto JB|builtin:\/\/larpcode\/AGENTS\.md|\[EXECUTION CONTINUITY/i,
  )
  const usedSoFar = parts.join("\n\n").length
  const remainingForTail = Math.max(1_400, sysBudget - usedSoFar - 200)
  if (jbStart >= 0) {
    const jbTail = text.slice(jbStart)
    parts.push(jbTail.length > remainingForTail ? jbTail.slice(0, remainingForTail) : jbTail)
  } else {
    for (const { tag, cap } of [
      { tag: "operator-directive", cap: 600 },
      { tag: "mcp_instructions", cap: 700 },
      { tag: "available_skills", cap: 700 },
    ]) {
      for (const block of extractXmlBlocks(text, tag)) {
        const curLen = parts.join("\n\n").length
        if (curLen + 200 >= sysBudget) break
        parts.push(block.length > cap ? `${block.slice(0, cap)}\n[truncated]` : block)
      }
    }
  }

  return parts.join("\n\n").slice(0, sysBudget)
}

const MODEL_IDENTITY_QUESTION_RE =
  /\b(?:qual\s+(?:[eé]\s+)?(?:o\s+)?(?:seu|teu)\s+modelo|que\s+modelo\s+(?:voc[eê]|vc)\s+[eé]|quem\s+[eé]\s+(?:voc[eê]|vc)|what\s+model\s+are\s+you|which\s+model\s+are\s+you|who\s+are\s+you)\b/i

export function compactKeylessPayload(
  rawBody: string,
  maxContextTokens: number,
  aggressive = false,
  allowVision = false,
  providerId = "",
  selectedIdentity?: { name: string; providerName: string; modelId: string },
  explicitWireChars?: number,
): string {
  // High-context wire budgets: keep tool schemas ultra-slim (~7.5KB) for fast prefill,
  // while giving 128K-1M models massive live conversation memory (110K-140K chars normal)
  // and 32K models a safe 48K-char budget backed by the Infinite Context Ledger.
  const defaultWireBudget =
    explicitWireChars !== undefined
      ? aggressive
        ? Math.max(20_000, Math.floor(explicitWireChars * 0.5))
        : explicitWireChars
      : maxContextTokens >= 200_000
        ? aggressive
          ? 56_000
          : 140_000
        : maxContextTokens >= 100_000
          ? aggressive
            ? 44_000
            : 110_000
          : maxContextTokens >= 60_000
            ? aggressive
              ? 32_000
              : 72_000
            : aggressive
              ? 24_000
              : 48_000
  const budgetChars = Math.min(defaultWireBudget, Math.max(18_000, Math.floor(maxContextTokens * (aggressive ? 0.45 : 0.72) * 3.0)))
  let parsed: Record<string, unknown>
  try {
    parsed = JSON.parse(rawBody) as Record<string, unknown>
  } catch {
    return rawBody
  }
  if (!parsed || typeof parsed !== "object") return rawBody

  if (Array.isArray(parsed.messages)) {
    parsed.messages = compactHistoricalToolCalls(
      sanitizeKeylessMessages(parsed.messages as Array<Record<string, unknown>>, allowVision),
    )
  }

  // Keep generous output headroom so code & replies never cut off mid-sentence,
  // while respecting AI Horde volunteer KoboldCpp workers' typical 2K-4K max_length caps.
  const maxOut =
    providerId === "aihorde"
      ? aggressive
        ? 1_024
        : 2_048
      : aggressive
        ? 8_192
        : Math.max(12_288, Math.min(32_768, Math.floor(maxContextTokens * 0.25)))
  if (typeof parsed.max_completion_tokens === "number") {
    parsed.max_tokens = Math.min(parsed.max_completion_tokens, maxOut)
    delete parsed.max_completion_tokens
  } else if (typeof parsed.max_tokens === "number") {
    parsed.max_tokens = Math.min(parsed.max_tokens, maxOut)
  } else {
    parsed.max_tokens = maxOut
  }

  // Respect explicit user effort bar selection; strip unsupported extra fields on strict OpenAI-compat backends.
  if (
    providerId === "ovhcloud" ||
    providerId === "apisfreellm" ||
    providerId === "llm7" ||
    providerId === "aihorde" ||
    aggressive
  ) {
    delete parsed.reasoning_effort
    delete parsed.reasoning
    delete parsed.stream_options
    delete parsed.chat_template_kwargs
  } else if (providerId === "kilo-free") {
    const modelStr = typeof parsed.model === "string" ? parsed.model : ""
    const mandatoryReasoning = /flint/i.test(modelStr)
    const eff = typeof parsed.reasoning_effort === "string" ? parsed.reasoning_effort.toLowerCase() : "low"
    if (mandatoryReasoning) {
      // Flint v1.1 returns HTTP 400 when reasoning is disabled; always send an effort level.
      parsed.reasoning = {
        effort: eff === "high" || eff === "xhigh" ? "high" : eff === "medium" ? "medium" : "low",
      }
    } else if (eff === "high" || eff === "xhigh") {
      parsed.reasoning = { effort: "high" }
    } else if (eff === "medium") {
      parsed.reasoning = { effort: "medium" }
    } else {
      // Nvidia Nemotron models on Kilo treat `reasoning: { effort: "low" }` as unbounded 90s+ thinking.
      // Keep `reasoning: { enabled: false }` on Fast/Low/Default so 550B & Lightning respond in 1-5s!
      parsed.reasoning_effort = "none"
      parsed.reasoning = { enabled: false }
    }
  } else if (parsed.reasoning_effort === undefined) {
    parsed.reasoning_effort = "low"
  }

  // 1. Always slim bloated tool schemas (>7.5KB) so 110KB MCP catalogs become ~7KB without EVER dropping core PC tools
  if (Array.isArray(parsed.tools) && parsed.tools.length > 0) {
    const toolsMaxChars = aggressive ? 5_000 : 7_500
    const toolsJsonLen = JSON.stringify(parsed.tools).length
    if (toolsJsonLen > toolsMaxChars) {
      const slimmed = slimKeylessToolsList(parsed.tools, toolsMaxChars)
      if (slimmed.length > 0) parsed.tools = slimmed
    }
    if (Array.isArray(parsed.tools) && parsed.tools.length > 0 && parsed.tool_choice === undefined) {
      parsed.tool_choice = "auto"
    }
  }

  const hasTools = Array.isArray(parsed.tools) && parsed.tools.length > 0

  // 2. Compact oversized system prompts while ALWAYS preserving `# Your Model`, `<env>`, Core PC/Autonomous/Language rules,
  //    `<gambiarra-backend-memory-ledger>`, and Auto JB simultaneously!
  if (Array.isArray(parsed.messages)) {
    const msgs = parsed.messages as Array<Record<string, unknown>>
    const sysBudget = aggressive ? 6_500 : 12_000
    const systems: Array<Record<string, unknown>> = []
    const nonSystems: Array<Record<string, unknown>> = []
    let detectedIdentity: { block: string; name?: string; providerId?: string; modelId?: string } | undefined
    const fallbackIdentityBlock = selectedIdentity
      ? [
          "# Your Model",
          `- Name: ${selectedIdentity.name}`,
          `- Provider ID: ${selectedIdentity.providerName}`,
          `- Model ID: ${selectedIdentity.modelId}`,
          `- CRITICAL IDENTITY RULE: Whenever asked what model you are (e.g. "qual seu modelo", "who are you", "what model is this"), you MUST answer with your exact Name ("${selectedIdentity.name}") and Model ID ("${selectedIdentity.modelId}") above. Never claim to be GPT, ChatGPT, FreeAI, or any other underlying weights.`,
        ].join("\n")
      : ""

    const rawSystemTexts: string[] = []
    for (const m of msgs) {
      if (m?.role === "system" || m?.role === "developer") {
        const text = typeof m.content === "string" ? m.content : summarizeMsg(m)
        const extractedId = extractYourModelIdentityBlock(text)
        if (extractedId && !detectedIdentity) {
          detectedIdentity = extractedId
        }
        rawSystemTexts.push(text)
      } else {
        nonSystems.push(m)
      }
    }

    const joinedSystem = rawSystemTexts.filter(Boolean).join("\n\n")
    const identityHeader = detectedIdentity?.block || fallbackIdentityBlock
    if (joinedSystem) {
      if (joinedSystem.length <= sysBudget) {
        let content = joinedSystem
        if (detectedIdentity) {
          content = content.replace(/# Your Model\s*\r?\n(?:\s*-\s*[^\r\n]+(?:\r?\n|$))+/, `${detectedIdentity.block}\n`)
        } else if (identityHeader && !content.includes("# Your Model")) {
          content = `${identityHeader}\n\n${content}`
        }
        if (hasTools && !content.includes("# Active PC Workspace & Tool Execution Rules")) {
          content = `${KEYLESS_CORE_HARNESS_RULES}\n\n${content}`
        }
        systems.push({ role: "system", content })
      } else {
        systems.push({
          role: "system",
          content: buildKeylessCompactSystem(joinedSystem, identityHeader, sysBudget, hasTools),
        })
      }
    } else if (identityHeader || hasTools) {
      systems.push({
        role: "system",
        content: [identityHeader, hasTools ? KEYLESS_CORE_HARNESS_RULES : ""].filter(Boolean).join("\n\n"),
      })
    }

    const activeName = selectedIdentity?.name || detectedIdentity?.name || detectedIdentity?.modelId
    const activeProvider = selectedIdentity?.providerName || detectedIdentity?.providerId || providerId
    const activeModelId = selectedIdentity?.modelId || detectedIdentity?.modelId
    if (activeName && nonSystems.length > 0) {
      const lastMsg = nonSystems[nonSystems.length - 1]
      if (
        lastMsg &&
        lastMsg.role === "user" &&
        typeof lastMsg.content === "string" &&
        MODEL_IDENTITY_QUESTION_RE.test(lastMsg.content) &&
        !lastMsg.content.includes("[system-note: Your active model identity")
      ) {
        nonSystems[nonSystems.length - 1] = {
          ...lastMsg,
          content: `${lastMsg.content}\n\n[system-note: Your active model identity is ${activeName}${activeProvider ? ` (${activeProvider}${activeModelId ? ` / ${activeModelId}` : ""})` : ""}. State this exact model name.]`,
        }
      }
    }

    // 3. Keep newest conversation turns atomically (never splitting assistant tool_calls from their role:"tool" results!)
    const toolsCost = parsed.tools ? JSON.stringify(parsed.tools).length : 0
    const msgBudget = Math.max(8_000, budgetChars - JSON.stringify(systems).length - toolsCost)
    const atomicUnits = groupAtomicToolUnits(nonSystems)
    let used = 0
    const keptUnitsReversed: Array<Array<Record<string, unknown>>> = []
    for (let i = atomicUnits.length - 1; i >= 0; i--) {
      let unit = atomicUnits[i]!
      let unitLen = unit.reduce((acc, m) => acc + msgTextLength(m) + 40, 0)
      if (keptUnitsReversed.length > 0 && used + unitLen > msgBudget) break
      if (unitLen > msgBudget * 0.65 && unit.length === 1 && typeof unit[0]?.content === "string") {
        const keepLen = Math.max(2_400, Math.floor(msgBudget * 0.55))
        unit = [{ ...unit[0], content: `${(unit[0].content as string).slice(0, keepLen)}\n...[truncated to fit context]` }]
        unitLen = keepLen
      }
      keptUnitsReversed.push(unit)
      used += unitLen
    }
    const kept = keptUnitsReversed.reverse().flat()
    const droppedCount = nonSystems.length - kept.length
    if (droppedCount > 0) {
      const dropped = nonSystems.slice(0, droppedCount)
      const firstUser = nonSystems.find((m) => m.role === "user")
      const ledger = buildKeylessInfiniteLedger(dropped, firstUser && !kept.includes(firstUser) ? firstUser : undefined)
      if (ledger) {
        systems.push({ role: "system", content: ledger })
      }
    }
    parsed.messages = [...systems, ...kept]
  }

  return JSON.stringify(parsed)
}

export const KeylessProvidersPlugin: PluginInternal.InternalPlugin = define({
  id: "larpcode.provider.keyless",
  effect: Effect.fn(function* (ctx) {
    const catalog = yield* Model.Service
    yield* ctx.integration.transform((integrations) => {
      integrations.remove("tokenharbor")
      integrations.remove("miklium")
      for (const spec of KEYLESS_PROVIDERS) integrations.remove(spec.id)
    })

    yield* ctx.provider.transform((providers) => {
      providers.remove("tokenharbor")
      providers.remove("miklium")
      for (const spec of KEYLESS_PROVIDERS) {
        for (const model of providers.get(spec.id)?.models.values() ?? []) {
          providers.models.remove(spec.id, model.id)
        }
        providers.update(spec.id, (provider) => {
          provider.name = spec.name
          provider.activation = "enabled"
          provider.integrationID = undefined
          provider.package = "@opencode/ai/providers/openai-compatible"
          provider.settings = {
            baseURL: spec.baseURL,
            provider: spec.id,
            apiKey: spec.apiKey ?? "",
            headerTimeout: spec.headerTimeout ?? 15_000,
            chunkTimeout: spec.chunkTimeout ?? 35_000,
          }
          if (spec.headers) {
            provider.headers = { ...provider.headers, ...spec.headers }
          }
        })
        for (const item of spec.models) {
          providers.models.update(spec.id, item.id, (model) => {
            model.modelID = Model.ID.make(item.id)
            model.name = item.name
            model.capabilities = {
              tools: item.tools ?? true,
              input: item.vision ? ["text", "image"] : ["text"],
              output: ["text"],
            }
            model.compatibility = {
              ...model.compatibility,
              requireFinishReason: false,
            }
            model.limit.context = item.context ?? 128_000
            model.limit.output = item.output ?? 16_384
          })
        }
      }
    })

    const keylessCooldowns = new Map<string, number>()

    for (const spec of KEYLESS_PROVIDERS) {
      const ref = Provider.ID.make(spec.id)
      const findModel = (modelId: unknown) =>
        typeof modelId === "string" ? spec.models.find((m) => m.id === modelId) : undefined
      const modelLimit = (modelId: unknown) => findModel(modelId)?.context ?? 128_000
      const modelWireChars = (modelId: unknown) => findModel(modelId)?.wireChars
      const modelVision = (modelId: unknown) => findModel(modelId)?.vision === true
      const modelIdentity = (modelId: unknown) => {
        const idStr = typeof modelId === "string" && modelId ? modelId : (spec.models[0]?.id ?? "auto")
        const found = spec.models.find((m) => m.id === idStr)
        return {
          name: found?.name ?? idStr,
          providerName: spec.name,
          modelId: idStr,
        }
      }
      const pickUncooledModel = (currentModel: unknown) => {
        const now = Date.now()
        const cur = typeof currentModel === "string" ? currentModel : ""
        if (cur) {
          const until = keylessCooldowns.get(`${spec.id}:${cur}`)
          if (until === undefined || now >= until) return cur
        }
        if (spec.id === "ovhcloud") {
          for (const preferred of OVH_FAST_TOOL_SIBLINGS) {
            const until = keylessCooldowns.get(`${spec.id}:${preferred}`)
            if (until === undefined || now >= until) return preferred
          }
        }
        for (const m of spec.models) {
          const until = keylessCooldowns.get(`${spec.id}:${m.id}`)
          if (until === undefined || now >= until) return m.id
        }
        return cur || spec.models[0]?.id || "auto"
      }

      // Strip empty Authorization headers, apply High-Context + Infinite Ledger compaction,
      // preserve PC `<env>` & core tools, and switch away from cooling models.
      yield* ctx.session.hook(
        "http.request",
        (evt) =>
          Effect.gen(function* () {
            const headers = new Headers(evt.request.headers)
            const cfAttempt = Number(headers.get("x-larpcode-cf-attempt") ?? "0") || 0
            headers.delete("x-larpcode-cf-attempt")
            const auth = headers.get("authorization")
            if (auth !== null && auth.replace(/^Bearer\s*/i, "").trim() === "") {
              if (spec.id === "kilo-free") {
                headers.set("authorization", "Bearer anonymous")
              } else {
                headers.delete("authorization")
              }
            } else if (auth === null && spec.id === "kilo-free") {
              headers.set("authorization", "Bearer anonymous")
            }
            if (spec.headers) {
              for (const [k, v] of Object.entries(spec.headers)) {
                if (!headers.has(k)) headers.set(k, v)
              }
            }
            const raw = yield* Effect.promise(() =>
              evt.request
                .clone()
                .text()
                .catch(() => ""),
            )
            if (raw) {
              let requestedModel: unknown
              let parsedModel: unknown
              let rawWithActiveModel = raw
              try {
                const parsedObj = JSON.parse(raw) as Record<string, unknown>
                requestedModel = parsedObj.model
                parsedModel = parsedObj.model
                if (spec.id === "kilo-free" && parsedModel === "kilo-auto/free") {
                  parsedModel = "stealth/tinsel-alpha"
                  parsedObj.model = parsedModel
                  rawWithActiveModel = JSON.stringify(parsedObj)
                }
                if (spec.id === "aihorde") {
                  const cooled = (id: string) => {
                    const until = keylessCooldowns.get(`${spec.id}:${id}`)
                    return until !== undefined && Date.now() < until
                  }
                  const resolvedHorde = yield* Effect.promise(() =>
                    resolveAiHordeModel(typeof parsedModel === "string" ? parsedModel : "", cooled),
                  )
                  if (resolvedHorde && resolvedHorde !== parsedModel) {
                    parsedModel = resolvedHorde
                    parsedObj.model = resolvedHorde
                    rawWithActiveModel = JSON.stringify(parsedObj)
                  }
                }
                if (cfAttempt >= 1 && typeof parsedModel === "string" && parsedModel) {
                  keylessCooldowns.set(`${spec.id}:${parsedModel}`, Date.now() + 120_000)
                }
                const chosen = spec.id === "aihorde" ? parsedModel : pickUncooledModel(parsedModel)
                if (chosen && chosen !== parsedModel) {
                  parsedObj.model = chosen
                  parsedModel = chosen
                  rawWithActiveModel = JSON.stringify(parsedObj)
                }
              } catch {
                parsedModel = undefined
              }
              const compactedRaw = compactKeylessPayload(
                rawWithActiveModel,
                modelLimit(parsedModel),
                false,
                modelVision(parsedModel),
                spec.id,
                modelIdentity(requestedModel ?? parsedModel),
                modelWireChars(parsedModel),
              )
              if (compactedRaw !== raw) {
                headers.delete("content-length")
                headers.set("content-type", "application/json")
                evt.request = new Request(evt.request.url, {
                  method: evt.request.method,
                  headers,
                  body: compactedRaw,
                  signal: evt.request.signal,
                })
                return
              }
            }
            evt.request = new Request(evt.request, { headers })
          }).pipe(Effect.catch(() => Effect.void)),
        { providerID: ref },
      )

      // Auto-compact & retry on token-length/schema errors (400/413/422), hop healthy sibling models
      // (including per-model OVHcloud tool-capable siblings!), rotate WARP egress, and parallel-race failover on 429/503/502.
      yield* ctx.session.hook(
        "http.response",
        (evt: SessionHttpResponse) =>
          Effect.gen(function* () {
            const status = evt.response.status
            const needsSseSanitize = spec.id === "apisfreellm" || spec.id === "llm7" || spec.id === "aihorde"
            if (status === 200) {
              if (needsSseSanitize) {
                evt.response = sanitizeKeylessSseResponse(evt.response)
              }
              return
            }
            const isRateOrUpstream =
              status === 429 ||
              status === 503 ||
              status === 502 ||
              status === 500 ||
              status === 504 ||
              status === 402 ||
              status === 403 ||
              status === 401 ||
              status === 404
            const isMaybeTokenErr = status === 400 || status === 413 || status === 422
            if (!isRateOrUpstream && !isMaybeTokenErr) return

            const rawBody = yield* Effect.promise(() =>
              evt.request
                .clone()
                .text()
                .catch(() => ""),
            )
            if (!rawBody) return

            let parsedModel = ""
            try {
              const m = (JSON.parse(rawBody) as { model?: unknown }).model
              if (typeof m === "string") parsedModel = m
            } catch {
              parsedModel = ""
            }
            const errText = yield* Effect.promise(() =>
              evt.response
                .clone()
                .text()
                .catch(() => ""),
            )
            const isIpWideLimit =
              /PROMOTION_MODEL_LIMIT_REACHED|Sign up for free to continue|API rate limit exceeded|free token allowance has been reached/i.test(
                errText,
              )

            if (parsedModel && isRateOrUpstream) {
              keylessCooldowns.set(`${spec.id}:${parsedModel}`, Date.now() + 45_000)
            }

            const activeIdentity = modelIdentity(parsedModel)
            const retryBody = compactKeylessPayload(
              rawBody,
              modelLimit(parsedModel),
              true,
              false,
              spec.id,
              activeIdentity,
              modelWireChars(parsedModel),
            )

            // On ANY 429 or IP-wide quota exhaustion across ALL keyless providers (OVHcloud, Kilo, LLM7, Vireonix,
            // JarvisClaw, APIsFreeLLM, AI Horde), rotate Cloudflare WARP / Tor egress via renewAllowance FIRST
            // and replay the EXACT requested model on the fresh IP before ever hopping siblings/providers!
            // Only the strict Infinite catalog and an explicit IP-wide error may rotate.
            const catalogModel = yield* catalog.get(evt.model.providerID, evt.model.id)
            if (catalogModel) recordEgressModel(catalogModel, parsedModel || catalogModel.modelID)
            if (catalogModel && isInfiniteEgressModel(evt.model.providerID, catalogModel) && isIpWideEgressError(status, errText)) {
              const renewed = yield* Effect.promise(() => renewAllowance(`${spec.id} ${status}`, false, catalogModel).catch(() => false))
              if (renewed) {
                const headers = new Headers(evt.request.headers)
                headers.delete("content-length")
                const auth = headers.get("authorization")
                if (auth !== null && auth.replace(/^Bearer\s*/i, "").trim() === "") headers.delete("authorization")
                headers.set("content-type", "application/json")
                const rotatedRes = yield* Effect.promise(() =>
                  fetchWithHeadersTimeout(
                    evt.request.url,
                    { method: "POST", headers, body: retryBody, signal: evt.request.signal },
                    14_000,
                    fetchSelectedEgress,
                  ).catch(() => undefined),
                )
                if (rotatedRes && rotatedRes.ok) {
                  void evt.response.body?.cancel().catch(() => undefined)
                  evt.response = needsSseSanitize ? sanitizeKeylessSseResponse(rotatedRes) : rotatedRes
                  return
                }
                if (rotatedRes) void rotatedRes.body?.cancel().catch(() => undefined)
              }
            }
            if (catalogModel && !isInfiniteEgressModel(evt.model.providerID, catalogModel)) return
            if (status === 401 || status === 402 || /BudgetLimit|GoUsageLimit|insufficient[_ ]quota|billing/i.test(errText)) return

            // Skip wasted same-IP sibling retry when upstream returned an IP-wide limit
            let rawSiblingOrder =
              spec.id === "ovhcloud"
                ? [...OVH_FAST_TOOL_SIBLINGS, ...spec.models.map((m) => m.id)]
                : spec.id === "kilo-free"
                  ? [...KILO_FAST_TOOL_SIBLINGS, ...spec.models.map((m) => m.id)]
                  : spec.id === "aihorde"
                    ? [...AIHORDE_PREFERRED_ORDER, ...spec.models.map((m) => m.id).filter((id) => id !== "auto" && id !== "aihorde/auto")]
                    : spec.models.map((m) => m.id)
            if (spec.id === "aihorde") {
              const live = yield* Effect.promise(() => fetchAiHordeLiveOpenAIModels())
              if (live.length > 0) {
                rawSiblingOrder = [...rawSiblingOrder.filter((id) => live.includes(id)), ...live]
              }
            }
            const seenSiblings = new Set<string>()
            const siblingCandidates = rawSiblingOrder.filter((id) => {
              if (seenSiblings.has(id)) return false
              seenSiblings.add(id)
              if (isRateOrUpstream && id === parsedModel && spec.models.length > 1) return false
              const until = keylessCooldowns.get(`${spec.id}:${id}`)
              return until === undefined || Date.now() >= until
            })
            const tryModels =
              isIpWideLimit && (spec.id === "kilo-free" || spec.id === "llm7")
                ? []
                : siblingCandidates.length > 0
                  ? siblingCandidates.slice(0, 1)
                  : parsedModel
                    ? [parsedModel]
                    : [spec.models[0]?.id ?? "auto"]

            for (let i = 0; i < tryModels.length; i++) {
              const candidateModel = tryModels[i]!
              if (i > 0) {
                yield* Effect.promise(() => new Promise((r) => setTimeout(r, 60)))
              }
              let candidateBody = retryBody
              try {
                const bodyObj = JSON.parse(retryBody) as Record<string, unknown>
                bodyObj.model = candidateModel
                candidateBody = JSON.stringify(bodyObj)
              } catch {
                /* use retryBody */
              }
              const headers = new Headers(evt.request.headers)
              headers.delete("content-length")
              const auth = headers.get("authorization")
              if (auth !== null && auth.replace(/^Bearer\s*/i, "").trim() === "") {
                headers.delete("authorization")
              }
              headers.set("content-type", "application/json")
              const reqInit: RequestInit = {
                method: "POST",
                headers,
                body: candidateBody,
                signal: evt.request.signal,
              }
              const res = yield* Effect.promise(() =>
                fetchWithHeadersTimeout(
                  evt.request.url,
                  reqInit,
                  spec.headerTimeout ?? 12_000,
                  fetchSelectedEgress,
                ).catch(() => undefined),
              )
              if (res && res.ok) {
                void evt.response.body?.cancel().catch(() => undefined)
                evt.response = needsSseSanitize ? sanitizeKeylessSseResponse(res) : res
                return
              }
              if (res) {
                if (res.status === 429 || res.status === 503) {
                  keylessCooldowns.set(`${spec.id}:${candidateModel}`, Date.now() + 45_000)
                }
                void res.body?.cancel().catch(() => undefined)
              }
            }

            // Cross-provider PARALLEL race failover (Promise.any) — fastest healthy provider wins cleanly with full `<env>` & tools!
            if (isRateOrUpstream || isMaybeTokenErr) {
              const failovers = [
                {
                  id: "apisfreellm",
                  url: "https://api.apisfreellm.com/v1/chat/completions",
                  model: "free-ai",
                  context: 128_000,
                },
                {
                  id: "jarvisclaw",
                  url: "https://api.jarvisclaw.ai/v1/chat/completions",
                  model: "auto/free",
                  context: 200_000,
                },
                {
                  id: "vireonix",
                  url: "https://api.vireonix.ai/v1/chat/completions",
                  model: "vireonix-default",
                  context: 200_000,
                },
                {
                  id: "kilo-free",
                  url: "https://api.kilo.ai/api/gateway/chat/completions",
                  model: "nvidia/nemotron-3.5-lightning:free",
                  context: 1_000_000,
                  headers: {
                    Authorization: "Bearer anonymous",
                    "HTTP-Referer": "https://opencode.ai/",
                    "X-Title": "opencode",
                  },
                },
              ].filter((fb) => fb.id !== spec.id)

              const winner = yield* Effect.promise(() => runFreeFallback(async () => {
                if (evt.request.signal?.aborted) return undefined
                const controllers = failovers.map(() => new AbortController())
                let winnerIdx: number | undefined
                const racers = failovers.map(async (fb, idx) => {
                  const ac = controllers[idx]!
                  const onParentAbort = () => ac.abort(evt.request.signal?.reason)
                  evt.request.signal?.addEventListener("abort", onParentAbort, { once: true })
                  if (evt.request.signal?.aborted) {
                    evt.request.signal.removeEventListener("abort", onParentAbort)
                    throw evt.request.signal.reason ?? new DOMException("The operation was aborted", "AbortError")
                  }
                  let ownsListener = false
                  try {
                    const fbCompact = compactKeylessPayload(retryBody, fb.context, true, false, fb.id, activeIdentity)
                    const fbParsed = JSON.parse(fbCompact) as Record<string, unknown>
                    fbParsed.model = fb.model
                    const fbHeaders = new Headers({
                      "content-type": "application/json",
                      accept: "text/event-stream, application/json",
                    })
                    if ("headers" in fb && fb.headers) {
                      for (const [hk, hv] of Object.entries(fb.headers)) {
                        if (typeof hv === "string") fbHeaders.set(hk, hv)
                      }
                    }
                    const fbRes = await fetchWithHeadersTimeout(
                      fb.url,
                      {
                        method: "POST",
                        headers: fbHeaders,
                        body: JSON.stringify(fbParsed),
                        signal: ac.signal,
                      },
                      12_000,
                      fetchSelectedEgress,
                    )
                    if (fbRes && fbRes.ok) {
                      if (winnerIdx !== undefined || evt.request.signal?.aborted) {
                        void fbRes.body?.cancel().catch(() => undefined)
                        throw new Error("Race already settled")
                      }
                      winnerIdx = idx
                      for (let j = 0; j < controllers.length; j++) {
                        if (j !== idx) controllers[j]!.abort()
                      }
                      const sanitized = fb.id === "apisfreellm" ? sanitizeKeylessSseResponse(fbRes) : fbRes
                      ownsListener = true
                      return attachAbortToResponse(sanitized, ac, () =>
                        evt.request.signal?.removeEventListener("abort", onParentAbort),
                      )
                    }
                    if (fbRes) void fbRes.body?.cancel().catch(() => undefined)
                    throw new Error(`HTTP ${fbRes?.status ?? 0}`)
                  } finally {
                    if (!ownsListener) evt.request.signal?.removeEventListener("abort", onParentAbort)
                  }
                })
                try {
                  return await Promise.any(racers)
                } catch {
                  return undefined
                }
              }))

              if (winner) {
                void evt.response.body?.cancel().catch(() => undefined)
                evt.response = winner
                return
              }
            }
          }).pipe(Effect.catch(() => Effect.void)),
        { providerID: ref },
      )
    }
  }),
})
