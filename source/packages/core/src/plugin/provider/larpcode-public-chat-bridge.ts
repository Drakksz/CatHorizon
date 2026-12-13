import crypto from "node:crypto"
import { Effect } from "effect"
import { define } from "@opencode/plugin/effect/plugin"
import { fetchSelectedEgress, runFreeFallback } from "@opencode/util/larpcode-egress"
import { fetchWithHeadersTimeout } from "@opencode/util/no-timeout-fetch"
import { Model } from "../../model.js"
import type { PluginInternal } from "../internal.js"
import { buildWebAgentPrompt, parseWebModelToolCalls, type OpenAiToolDef } from "../../web-models/tool-bridge.js"
import { attachAbortToResponse, compactKeylessPayload, sanitizeKeylessSseResponse } from "./larpcode-keyless.js"

type BridgedProviderId = "aihorde-native" | "yqcloud" | "deepai-chat" | "chat-public"

type BridgedModelSpec = {
  id: string
  name: string
  context: number
  output: number
  promptMaxChars: number
}

type BridgedProviderSpec = {
  id: BridgedProviderId
  name: string
  models: readonly BridgedModelSpec[]
}

export const BRIDGED_PUBLIC_PROVIDERS: readonly BridgedProviderSpec[] = [
  {
    id: "aihorde-native",
    name: "AI Horde 31B+ (Free)",
    models: [
      { id: "auto-31b", name: "AI Horde 31B+ Auto (Fastest Live)", context: 64_000, output: 4_096, promptMaxChars: 11_000 },
      { id: "koboldcpp/gemma-4-31B-it-heretic", name: "Gemma 4 31B Heretic Uncensored", context: 64_000, output: 4_096, promptMaxChars: 11_000 },
      { id: "aphrodite/TheDrummer/Skyfall-31B-v4.2", name: "Skyfall 31B v4.2 Uncensored", context: 64_000, output: 4_096, promptMaxChars: 11_000 },
      { id: "Qwen/Qwen3.8-Flash-Next", name: "Qwen 3.8 Flash Next (31B+ Pool)", context: 64_000, output: 4_096, promptMaxChars: 11_000 },
    ],
  },
  {
    id: "yqcloud",
    name: "Yqcloud (Free)",
    models: [
      { id: "yqcloud-gpt", name: "Yqcloud GPT (Free)", context: 128_000, output: 8_192, promptMaxChars: 24_000 },
    ],
  },
  {
    id: "deepai-chat",
    name: "DeepAI (Free)",
    models: [
      { id: "deepai-chat", name: "DeepAI Chat (Free)", context: 128_000, output: 8_192, promptMaxChars: 24_000 },
    ],
  },
  {
    id: "chat-public",
    name: "ch.at (Free)",
    models: [
      { id: "ch-at-default", name: "ch.at Public LLM (Free)", context: 128_000, output: 8_192, promptMaxChars: 9_500 },
    ],
  },
]

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36"

let nativeHordeCache: { models: Array<{ name: string; count: number; eta: number }>; expiresAt: number } | null = null

async function fetchNativeHordeModels(): Promise<Array<{ name: string; count: number; eta: number }>> {
  if (nativeHordeCache && nativeHordeCache.expiresAt > Date.now()) {
    return nativeHordeCache.models
  }
  try {
    const res = await fetch("https://aihorde.net/api/v2/status/models?type=text", {
      headers: { accept: "application/json", "Client-Agent": "GambiarraInfinite:5.0" },
      signal: AbortSignal.timeout(7_000),
    })
    if (res.ok) {
      const arr = (await res.json().catch(() => [])) as Array<{ name?: string; count?: number; eta?: number }>
      const clean = arr
        .filter((m) => typeof m.name === "string" && m.name.trim().length > 0 && (m.count ?? 0) > 0)
        .map((m) => ({ name: m.name!.trim(), count: Number(m.count) || 0, eta: Number(m.eta) || 0 }))
        .sort((a, b) => a.eta - b.eta || b.count - a.count)
      if (clean.length > 0) {
        nativeHordeCache = { models: clean, expiresAt: Date.now() + 3 * 60_000 }
        return clean
      }
    }
  } catch {
    /* ignore */
  }
  return nativeHordeCache?.models ?? []
}

async function resolveNativeHordeTargetModels(requested: string): Promise<string[]> {
  const live = await fetchNativeHordeModels()
  const fastBig = live
    .filter((m) => m.eta <= 15 && !/0\.6b|270m|1\.7b|1b|3b/i.test(m.name))
    .sort((a, b) => b.count - a.count || a.eta - b.eta)
    .map((m) => m.name)
  const fastAny = live.filter((m) => m.eta <= 25).map((m) => m.name)
  if (requested && requested !== "auto-31b" && requested !== "aihorde-native/auto-31b") {
    const exactLive = live.find((m) => m.name === requested)
    if (exactLive) return [requested, ...fastBig.filter((n) => n !== requested).slice(0, 2)]
  }
  const pool = [...fastBig, ...fastAny]
  if (pool.length > 0) return Array.from(new Set(pool)).slice(0, 3)
  return ["koboldcpp/gemma-4-31B-it-heretic", "Qwen/Qwen3.8-Flash-Next", "aphrodite/TheDrummer/Skyfall-31B-v4.2"]
}

/**
 * Strip `ch.at`'s echoed `Q: <prompt>\nA: ` wrapper cleanly so only the model's real answer
 * reaches the user and tool-call parser (preventing false matches against tool examples in Q:).
 */
export function extractChAtAnswer(rawBody: string): string {
  const trimmed = rawBody.trim()
  if (!trimmed) return ""
  // ch.at replies with: "Q: <echoed prompt>\nA: <answer>" (sometimes with blank line before A:)
  const markerRe = /\r?\nA:\s*/g
  let lastIdx = -1
  let lastLen = 0
  let m: RegExpExecArray | null
  while ((m = markerRe.exec(trimmed)) !== null) {
    lastIdx = m.index
    lastLen = m[0].length
  }
  if (lastIdx >= 0) {
    return trimmed.slice(lastIdx + lastLen).trim()
  }
  if (/^A:\s*/.test(trimmed)) {
    return trimmed.replace(/^A:\s*/, "").trim()
  }
  return trimmed
}

function sleepAbortable(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.resolve()
  return new Promise((resolve) => {
    const onAbort = () => {
      clearTimeout(t)
      resolve()
    }
    const t = setTimeout(() => {
      signal.removeEventListener("abort", onAbort)
      resolve()
    }, ms)
    signal.addEventListener("abort", onAbort, { once: true })
  })
}

function isSuspiciousHtmlOrError(text: string): boolean {
  const head = text.trimStart().slice(0, 140).toLowerCase()
  return (
    head.startsWith("<!doctype") ||
    head.startsWith("<html") ||
    head.includes("just a moment...") ||
    head.includes("cloudflare") ||
    head.includes("access denied") ||
    head.includes("502 bad gateway") ||
    head.includes("503 service")
  )
}

async function callYqcloud(
  prompt: string,
  signal: AbortSignal,
  onChunk?: (delta: string) => void,
): Promise<string> {
  const res = await fetchWithHeadersTimeout(
    "https://api.binjie.fun/api/generateStream",
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "text/event-stream, text/plain, */*",
        origin: "https://chat18.aichatos.xyz",
        referer: "https://chat18.aichatos.xyz/",
        "user-agent": USER_AGENT,
      },
      body: JSON.stringify({
        prompt,
        userId: `#/chat/${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        network: false,
        system: "",
        withoutContext: true,
        stream: Boolean(onChunk),
      }),
      signal,
    },
    22_000,
  )
  if (!res.ok) {
    const err = await res.text().catch(() => "")
    throw Object.assign(new Error(`Yqcloud HTTP ${res.status}: ${err.slice(0, 120)}`), { status: res.status })
  }
  if (onChunk && res.body) {
    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let full = ""
    let checked = false
    try {
      while (true) {
        const { value, done } = await reader.read()
        if (done) break
        const piece = decoder.decode(value, { stream: true })
        if (!piece) continue
        full += piece
        if (!checked && full.length >= 24) {
          checked = true
          if (isSuspiciousHtmlOrError(full)) {
            await reader.cancel().catch(() => undefined)
            throw Object.assign(new Error("Yqcloud returned HTML challenge"), { status: 403 })
          }
        }
        onChunk(piece)
      }
      const tail = decoder.decode()
      if (tail) {
        full += tail
        onChunk(tail)
      }
    } finally {
      try {
        reader.releaseLock()
      } catch {
        /* ignore */
      }
    }
    if (!full.trim() || isSuspiciousHtmlOrError(full)) {
      throw Object.assign(new Error("Yqcloud returned empty/invalid response"), { status: 502 })
    }
    return full
  }
  const text = await res.text()
  if (!text.trim() || isSuspiciousHtmlOrError(text)) {
    throw Object.assign(new Error("Yqcloud returned empty/invalid response"), { status: 502 })
  }
  return text
}

export function buildDeepAiChatHistory(
  prompt: string,
  hasTools: boolean,
): Array<{ role: "user" | "assistant"; content: string }> {
  // Split the compiled prompt into context/tool rules (turn 1) + synthetic acknowledgment + active user request (turn 2)
  // so DeepAI's model executes tools & answers in the user's language directly instead of acknowledging setup rules.
  const marker = "\n[USER]\n"
  const lastUserIdx = prompt.lastIndexOf(marker)
  if (lastUserIdx > 20) {
    const contextPart = prompt.slice(0, lastUserIdx).trim()
    const userTaskPart = prompt.slice(lastUserIdx + marker.length).trim()
    const listMatch = /ONLY use tool names from this exact list:\s*([^\n.]+)/i.exec(contextPart)
    const allowedList = listMatch ? listMatch[1]!.trim() : ""
    const toolReminder = hasTools
      ? `\n\nRemember: output ONLY the exact <gb_tool_call>{"name":"...","arguments":{...}}</gb_tool_call> JSON block using ONLY a tool name from [${allowedList || "the available list"}] (never invent another tool name, no preamble).`
      : ""
    return [
      { role: "user", content: contextPart },
      {
        role: "assistant",
        content: hasTools
          ? "Understood. Send the user task and I will immediately emit the exact <gb_tool_call> JSON block using only the allowed tool names, or answer directly in the user's language."
          : "Understood. Send the user request and I will answer concisely in the exact language of the user.",
      },
      { role: "user", content: `${userTaskPart}${toolReminder}` },
    ]
  }
  return [{ role: "user", content: prompt }]
}

async function callDeepAiChat(prompt: string, hasTools: boolean, signal: AbortSignal): Promise<string> {
  const fd = new FormData()
  fd.append("chat_style", "chat")
  fd.append("chatHistory", JSON.stringify(buildDeepAiChatHistory(prompt, hasTools)))
  const res = await fetchWithHeadersTimeout(
    "https://api.deepai.org/hacking_is_a_serious_crime",
    {
      method: "POST",
      headers: {
        origin: "https://deepai.org",
        referer: "https://deepai.org/",
        "user-agent": USER_AGENT,
      },
      body: fd,
      signal,
    },
    25_000,
  )
  const text = await res.text()
  if (!res.ok || !text.trim() || isSuspiciousHtmlOrError(text) || /please pass a valid api-key|tryit/i.test(text.slice(0, 120))) {
    throw Object.assign(new Error(`DeepAI Chat HTTP ${res.status}: ${text.slice(0, 120)}`), { status: res.status || 502 })
  }
  return text.trim()
}

async function callChAt(prompt: string, signal: AbortSignal): Promise<string> {
  const res = await fetchWithHeadersTimeout(
    "https://ch.at/",
    {
      method: "POST",
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "user-agent": "curl/8.5.0",
      },
      body: prompt,
      signal,
    },
    22_000,
  )
  const raw = await res.text()
  if (!res.ok || isSuspiciousHtmlOrError(raw)) {
    throw Object.assign(new Error(`ch.at HTTP ${res.status}: ${raw.slice(0, 120)}`), { status: res.status || 502 })
  }
  const answer = extractChAtAnswer(raw)
  if (!answer) {
    throw Object.assign(new Error("ch.at returned empty answer"), { status: 502 })
  }
  return answer
}

async function callAiHordeNativeText(
  prompt: string,
  requestedModel: string,
  maxTokens: number,
  signal: AbortSignal,
): Promise<string> {
  const targetModels = await resolveNativeHordeTargetModels(requestedModel)
  const hordePrompt = `${prompt}\n\n[ASSISTANT]\n`
  const maxLength = Math.min(1024, Math.max(128, maxTokens || 512))

  const submitJob = async (maxContext: number) =>
    fetch("https://aihorde.net/api/v2/generate/text/async", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        apikey: "0000000000",
        "Client-Agent": "GambiarraInfinite:5.0",
      },
      body: JSON.stringify({
        prompt: hordePrompt.slice(-Math.floor(maxContext * 3.1)),
        params: {
          max_length: maxLength,
          max_context_length: maxContext,
          temperature: 0.35,
          stop_sequence: ["\n[USER]", "\n[TOOL RESULT:"],
        },
        models: targetModels,
      }),
      signal,
    })

  let sub = await submitJob(4096)
  if (sub.status === 400) {
    sub = await submitJob(2048)
  }
  const sj = (await sub.json().catch(() => null)) as { id?: string; message?: string } | null
  if (!sub.ok || !sj?.id) {
    throw Object.assign(new Error(sj?.message ?? `AI Horde native HTTP ${sub.status}`), { status: sub.status || 502 })
  }

  const deadline = Date.now() + 45_000
  while (!signal.aborted && Date.now() < deadline) {
    await sleepAbortable(1300, signal)
    if (signal.aborted) break
    const pRes = await fetch(`https://aihorde.net/api/v2/generate/text/status/${encodeURIComponent(sj.id)}`, {
      headers: { accept: "application/json", "Client-Agent": "GambiarraInfinite:5.0" },
      signal,
    }).catch(() => null)
    if (!pRes || !pRes.ok) continue
    const pj = (await pRes.json().catch(() => null)) as {
      done?: boolean
      faulted?: boolean
      generations?: Array<{ text?: string }>
    } | null
    if (pj?.faulted) {
      throw Object.assign(new Error("AI Horde native generation faulted"), { status: 502 })
    }
    if (pj?.done && pj.generations?.[0]?.text !== undefined) {
      const out = String(pj.generations[0].text).trim()
      if (!out) throw Object.assign(new Error("AI Horde native returned empty text"), { status: 502 })
      return out
    }
  }
  throw Object.assign(new Error("AI Horde native timed out waiting for volunteer worker"), { status: 504 })
}

async function callUpstreamOnce(
  providerId: BridgedProviderId,
  modelId: string,
  prompt: string,
  maxTokens: number,
  hasTools: boolean,
  signal: AbortSignal,
  onStreamChunk?: (delta: string) => void,
): Promise<string> {
  switch (providerId) {
    case "yqcloud":
      return callYqcloud(prompt, signal, onStreamChunk)
    case "deepai-chat":
      return callDeepAiChat(prompt, hasTools, signal)
    case "chat-public":
      return callChAt(prompt, signal)
    case "aihorde-native":
      return callAiHordeNativeText(prompt, modelId, maxTokens, signal)
  }
}

async function failoverToKeylessOpenAI(
  rawBody: string,
  identity: { name: string; providerName: string; modelId: string },
  signal: AbortSignal,
): Promise<Response | undefined> {
  if (signal.aborted) return undefined
  return runFreeFallback(async () => {
    const failovers = [
      { id: "apisfreellm", url: "https://api.apisfreellm.com/v1/chat/completions", model: "free-ai", context: 128_000 },
      { id: "jarvisclaw", url: "https://api.jarvisclaw.ai/v1/chat/completions", model: "auto/free", context: 200_000 },
      { id: "vireonix", url: "https://api.vireonix.ai/v1/chat/completions", model: "vireonix-default", context: 200_000 },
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
    ]
    const controllers = failovers.map(() => new AbortController())
    let winnerIdx: number | undefined
    const racers = failovers.map(async (fb, idx) => {
      const ac = controllers[idx]!
      const onAbort = () => ac.abort(signal.reason)
      signal.addEventListener("abort", onAbort, { once: true })
      if (signal.aborted) {
        signal.removeEventListener("abort", onAbort)
        throw signal.reason ?? new DOMException("The operation was aborted", "AbortError")
      }
      let ownsListener = false
      try {
        const compact = compactKeylessPayload(rawBody, fb.context, true, false, fb.id, identity)
        const parsed = JSON.parse(compact) as Record<string, unknown>
        parsed.model = fb.model
        const headers = new Headers({
          "content-type": "application/json",
          accept: "text/event-stream, application/json",
        })
        if ("headers" in fb && fb.headers) {
          for (const [k, v] of Object.entries(fb.headers)) headers.set(k, v)
        }
        const res = await fetchWithHeadersTimeout(
          fb.url,
          { method: "POST", headers, body: JSON.stringify(parsed), signal: ac.signal },
          14_000,
          fetchSelectedEgress,
        )
        if (res && res.ok) {
          if (winnerIdx !== undefined || signal.aborted) {
            void res.body?.cancel().catch(() => undefined)
            throw new Error("Race already settled")
          }
          winnerIdx = idx
          for (let j = 0; j < controllers.length; j++) {
            if (j !== idx) controllers[j]!.abort()
          }
          const sanitized = fb.id === "apisfreellm" ? sanitizeKeylessSseResponse(res) : res
          ownsListener = true
          return attachAbortToResponse(sanitized, ac, () => signal.removeEventListener("abort", onAbort))
        }
        if (res) void res.body?.cancel().catch(() => undefined)
        throw new Error(`HTTP ${res?.status ?? 0}`)
      } finally {
        if (!ownsListener) signal.removeEventListener("abort", onAbort)
      }
    })
    try {
      return await Promise.any(racers)
    } catch {
      return undefined
    }
  })
}

function buildUsage(promptChars: number, completionChars: number) {
  const promptTokens = Math.max(1, Math.ceil(promptChars / 4))
  const completionTokens = Math.max(1, Math.ceil(completionChars / 4))
  return {
    prompt_tokens: promptTokens,
    completion_tokens: completionTokens,
    total_tokens: promptTokens + completionTokens,
  }
}

type BridgeHandle = {
  baseURLFor: (providerId: BridgedProviderId) => string
  port: number
  token: string
}

let singletonBridge: BridgeHandle | null = null
let singletonServer: ReturnType<typeof Bun.serve> | null = null

export function ensurePublicChatBridgeServer(): BridgeHandle {
  if (singletonBridge && singletonServer) return singletonBridge

  const token = `gb-pub-${crypto.randomBytes(16).toString("hex")}`
  const encoder = new TextEncoder()
  const sseLine = (payload: unknown) => encoder.encode(`data: ${JSON.stringify(payload)}\n\n`)

  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    idleTimeout: 255,
    async fetch(req) {
      const auth = req.headers.get("authorization") ?? ""
      if (auth !== `Bearer ${token}`) {
        return Response.json({ error: { message: "Unauthorized bridge request" } }, { status: 401 })
      }

      const url = new URL(req.url)
      const match = /^\/([^/]+)\/chat\/completions\/?$/.exec(url.pathname)
      if (req.method !== "POST" || !match) {
        return Response.json({ error: { message: "Not found" } }, { status: 404 })
      }

      const providerId = match[1] as BridgedProviderId
      const spec = BRIDGED_PUBLIC_PROVIDERS.find((p) => p.id === providerId)
      if (!spec) {
        return Response.json({ error: { message: `Unknown bridged provider: ${providerId}` } }, { status: 404 })
      }

      const rawBody = await req.text().catch(() => "")
      let parsed: Record<string, unknown>
      try {
        parsed = JSON.parse(rawBody) as Record<string, unknown>
      } catch {
        return Response.json({ error: { message: "Invalid JSON body" } }, { status: 400 })
      }

      const requestedModel =
        typeof parsed.model === "string" && parsed.model.trim() ? parsed.model.trim() : spec.models[0]!.id
      const modelSpec = spec.models.find((m) => m.id === requestedModel) ?? spec.models[0]!
      const identity = { name: modelSpec.name, providerName: spec.name, modelId: modelSpec.id }
      const stream = parsed.stream === true
      const maxTokens = typeof parsed.max_tokens === "number" ? parsed.max_tokens : modelSpec.output
      const tools: OpenAiToolDef[] = Array.isArray(parsed.tools)
        ? (parsed.tools.filter((t) => t && typeof t === "object") as OpenAiToolDef[])
        : []
      const hasTools = tools.length > 0

      // 1. Run full Infinite Context Ledger compaction (preserves # Your Model, <env>, Memory Ledger, Auto JB, atomic tool pairs)
      const compactedRaw = compactKeylessPayload(
        rawBody,
        modelSpec.context,
        false,
        false,
        providerId,
        identity,
        modelSpec.promptMaxChars,
      )
      const compacted = JSON.parse(compactedRaw) as { messages?: unknown; tools?: unknown }
      const activeTools = Array.isArray(compacted.tools) ? (compacted.tools as OpenAiToolDef[]) : tools
      const prompt = buildWebAgentPrompt(compacted.messages, activeTools, modelSpec.promptMaxChars)

      const completionId = `chatcmpl-${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`
      const created = Math.floor(Date.now() / 1000)

      const attemptUpstream = async (onChunk?: (delta: string) => void): Promise<string> => {
        try {
          return await callUpstreamOnce(providerId, modelSpec.id, prompt, maxTokens, hasTools, req.signal, onChunk)
        } catch (err) {
          // These public bridge providers are outside the strict Infinite group.
          // Preserve their upstream quota/authentication response without moving egress.
          throw err
        }
      }

      // True live chunk streaming for Yqcloud when no tools require XML parsing
      if (stream && !hasTools && providerId === "yqcloud") {
        let firstChunkDone = false
        try {
          const upstreamChunks: string[] = []
          let activeReader: { cancel(reason?: unknown): Promise<void> } | null = null
          let cancelled = false
          const streamAbort = new AbortController()
          const onReqAbort = () => streamAbort.abort(req.signal.reason)
          req.signal.addEventListener("abort", onReqAbort, { once: true })
          const bodyStream = new ReadableStream<Uint8Array>({
            async start(controller) {
              let errored = false
              try {
                let roleSent = false
                const ensureRole = () => {
                  if (roleSent || cancelled) return
                  roleSent = true
                  controller.enqueue(
                    sseLine({
                      id: completionId,
                      object: "chat.completion.chunk",
                      created,
                      model: modelSpec.id,
                      choices: [{ index: 0, delta: { role: "assistant" }, finish_reason: null }],
                    }),
                  )
                }
                const full = await callUpstreamOnce(
                  providerId,
                  modelSpec.id,
                  prompt,
                  maxTokens,
                  hasTools,
                  streamAbort.signal,
                  (delta) => {
                    if (cancelled) return
                    firstChunkDone = true
                    ensureRole()
                    upstreamChunks.push(delta)
                    controller.enqueue(
                      sseLine({
                        id: completionId,
                        object: "chat.completion.chunk",
                        created,
                        model: modelSpec.id,
                        choices: [{ index: 0, delta: { content: delta }, finish_reason: null }],
                      }),
                    )
                  },
                )
                if (!cancelled) {
                  ensureRole()
                  controller.enqueue(
                    sseLine({
                      id: completionId,
                      object: "chat.completion.chunk",
                      created,
                      model: modelSpec.id,
                      choices: [{ index: 0, delta: {}, finish_reason: "stop" }],
                      usage: buildUsage(prompt.length, full.length),
                    }),
                  )
                  controller.enqueue(encoder.encode("data: [DONE]\n\n"))
                }
              } catch (err) {
                if (cancelled) return
                let recovered = false
                if (!firstChunkDone) {
                  const fb = await failoverToKeylessOpenAI(rawBody, identity, streamAbort.signal)
                  if (fb && fb.ok && fb.body) {
                    const reader = fb.body.getReader()
                    activeReader = reader
                    try {
                      while (!cancelled) {
                        const { value, done } = await reader.read()
                        if (done || cancelled) break
                        if (value) controller.enqueue(value)
                      }
                      recovered = true
                    } catch (fbErr) {
                      if (!cancelled) {
                        errored = true
                        try {
                          controller.error(fbErr)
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
                    }
                  }
                }
                if (!recovered && !errored && !cancelled) {
                  errored = true
                  try {
                    controller.error(err)
                  } catch {
                    /* stream already closed/errored */
                  }
                }
              } finally {
                req.signal.removeEventListener("abort", onReqAbort)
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
              streamAbort.abort(reason)
              req.signal.removeEventListener("abort", onReqAbort)
              return activeReader?.cancel(reason).catch(() => undefined)
            },
          })
          return new Response(bodyStream, {
            status: 200,
            headers: {
              "content-type": "text/event-stream; charset=utf-8",
              "cache-control": "no-cache",
            },
          })
        } catch {
          /* fall through to buffered/failover path */
        }
      }

      try {
        const rawOutput = await attemptUpstream()

        // Parse any <gb_tool_call> / DSML / XML / JSON tool invocations cleanly!
        const parsedTools = hasTools
          ? parseWebModelToolCalls(rawOutput, activeTools)
          : { cleanText: rawOutput, toolCalls: [] }
        const cleanText = parsedTools.cleanText
        const toolCalls = parsedTools.toolCalls
        const finishReason = toolCalls.length > 0 ? "tool_calls" : "stop"
        const usage = buildUsage(prompt.length, rawOutput.length)

        if (stream) {
          const parts: Uint8Array[] = [
            sseLine({
              id: completionId,
              object: "chat.completion.chunk",
              created,
              model: modelSpec.id,
              choices: [{ index: 0, delta: { role: "assistant" }, finish_reason: null }],
            }),
          ]
          if (cleanText) {
            parts.push(
              sseLine({
                id: completionId,
                object: "chat.completion.chunk",
                created,
                model: modelSpec.id,
                choices: [{ index: 0, delta: { content: cleanText }, finish_reason: null }],
              }),
            )
          }
          toolCalls.forEach((tc, idx) => {
            parts.push(
              sseLine({
                id: completionId,
                object: "chat.completion.chunk",
                created,
                model: modelSpec.id,
                choices: [
                  {
                    index: 0,
                    delta: {
                      tool_calls: [
                        {
                          index: idx,
                          id: tc.id,
                          type: "function",
                          function: { name: tc.name, arguments: JSON.stringify(tc.arguments ?? {}) },
                        },
                      ],
                    },
                    finish_reason: null,
                  },
                ],
              }),
            )
          })
          parts.push(
            sseLine({
              id: completionId,
              object: "chat.completion.chunk",
              created,
              model: modelSpec.id,
              choices: [{ index: 0, delta: {}, finish_reason: finishReason }],
              usage,
            }),
            encoder.encode("data: [DONE]\n\n"),
          )
          return new Response(Buffer.concat(parts), {
            status: 200,
            headers: {
              "content-type": "text/event-stream; charset=utf-8",
              "cache-control": "no-cache",
            },
          })
        }

        return Response.json({
          id: completionId,
          object: "chat.completion",
          created,
          model: modelSpec.id,
          choices: [
            {
              index: 0,
              message: {
                role: "assistant",
                content: cleanText || (toolCalls.length > 0 ? null : ""),
                ...(toolCalls.length > 0
                  ? {
                      tool_calls: toolCalls.map((tc) => ({
                        id: tc.id,
                        type: "function",
                        function: { name: tc.name, arguments: JSON.stringify(tc.arguments ?? {}) },
                      })),
                    }
                  : {}),
              },
              finish_reason: finishReason,
            },
          ],
          usage,
        })
      } catch (primaryErr) {
        const fallbackRes = await failoverToKeylessOpenAI(rawBody, identity, req.signal)
        if (fallbackRes && fallbackRes.ok) {
          return fallbackRes
        }
        const msg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr)
        return Response.json(
          { error: { message: `${spec.name} failed: ${msg}`, type: "upstream_error" } },
          { status: 502 },
        )
      }
    },
  })

  server.unref()
  singletonServer = server

  const port = server.port ?? 0
  singletonBridge = {
    baseURLFor: (providerId: BridgedProviderId) => `http://127.0.0.1:${port}/${providerId}`,
    port,
    token,
  }
  return singletonBridge
}

export const PublicChatBridgePlugin: PluginInternal.InternalPlugin = define({
  id: "larpcode.provider.public-chat-bridge",
  effect: Effect.fn(function* (ctx) {
    const bridge = ensurePublicChatBridgeServer()

    yield* ctx.integration.transform((integrations) => {
      for (const spec of BRIDGED_PUBLIC_PROVIDERS) {
        integrations.remove(spec.id)
      }
    })

    yield* ctx.provider.transform((providers) => {
      for (const spec of BRIDGED_PUBLIC_PROVIDERS) {
        for (const model of providers.get(spec.id)?.models.values() ?? []) {
          providers.models.remove(spec.id, model.id)
        }
        providers.update(spec.id, (provider) => {
          provider.name = spec.name
          provider.activation = "enabled"
          provider.integrationID = undefined
          provider.package = "@opencode/ai/providers/openai-compatible"
          provider.settings = {
            baseURL: bridge.baseURLFor(spec.id),
            provider: spec.id,
            apiKey: bridge.token,
            headerTimeout: 60_000,
            chunkTimeout: 90_000,
          }
        })
        for (const item of spec.models) {
          providers.models.update(spec.id, item.id, (model) => {
            model.modelID = Model.ID.make(item.id)
            model.name = item.name
            model.capabilities = {
              tools: true,
              input: ["text"],
              output: ["text"],
            }
            model.compatibility = {
              ...model.compatibility,
              requireFinishReason: false,
            }
            model.limit.context = item.context
            model.limit.output = item.output
          })
        }
      }
    })
  }),
})
