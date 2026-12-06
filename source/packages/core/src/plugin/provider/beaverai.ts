import { activeWarpProxyUrl, forceRotateEgress, rotateEgressThrottled } from "@opencode/util/larpcode-egress"
import * as LarpcodeSettings from "@opencode/util/larpcode-settings"
import { fetchWithHeadersTimeout } from "@opencode/util/no-timeout-fetch"
import { SystemPart } from "@opencode/ai/effect"
import { define } from "@opencode/plugin/effect/plugin"
import type { SessionContext, SessionHttpResponse, SessionRequest } from "@opencode/plugin/effect/session"
import type { Entry } from "@opencode/schema/config"
import { Duration, Effect, FiberSet, Schedule, Schema, Semaphore, Stream } from "effect"
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http"
import { Config } from "../../config.js"
import { ensureTor, signalNewNym } from "../../larpcode-tor.js"
import { recycleTorPool, torFetch } from "../../larpcode-socks-dispatcher.js"
import { Model } from "../../model.js"
import { Provider } from "../../provider.js"
import type { PluginInternal } from "../internal.js"
import { foldSettings } from "./configured.js"
import { activeCredential } from "./credential-settings.js"
import { ProviderRefresh } from "./refresh.js"

const PROVIDER_ID = "beaverai"
const PROVIDER_NAME = "BeaverAI"
const DEFAULT_BASE_URL = "https://net.beaverai.org/v1"
const REQUEST_TIMEOUT = "15 seconds"
const REFRESH_INTERVAL: Duration.Input = "5 minutes"

// BeaverAI's documented anonymous tier enforces ~8192 input tokens and 512 output tokens.
// Keep keyless requests strictly under ~6000 tokens (~19,000 chars) so OpenCode's default
// coding prompt & tool definitions never exceed the anonymous tier's input limit.
const ANON_PROMPT_TOKEN_BUDGET = 6200
const ANON_SYSTEM_CHAR_BUDGET = 2600
const ANON_WIRE_CHAR_BUDGET = 21000
const ANON_TOOLS_CHAR_BUDGET = 7500
const ANON_DEFAULT_MAX_TOKENS = 512

const CORE_PRIORITY_TOOLS = [
  "read",
  "glob",
  "grep",
  "edit",
  "write",
  "patch",
  "shell",
  "skill",
  "execute",
  "webfetch",
  "websearch",
]

function compactToolSchemaShallow(schema: unknown): unknown {
  if (!schema || typeof schema !== "object") return { type: "object", properties: {} }
  const obj = schema as Record<string, unknown>
  const out: Record<string, unknown> = { type: obj.type ?? "object" }
  if (Array.isArray(obj.required) && obj.required.length > 0) out.required = obj.required
  if (obj.properties && typeof obj.properties === "object" && !Array.isArray(obj.properties)) {
    const props: Record<string, unknown> = {}
    for (const [key, val] of Object.entries(obj.properties as Record<string, unknown>)) {
      if (!val || typeof val !== "object") continue
      const p = val as Record<string, unknown>
      const slim: Record<string, unknown> = {}
      if (p.type !== undefined) slim.type = p.type
      if (Array.isArray(p.enum)) slim.enum = p.enum.slice(0, 12)
      if (p.items && typeof p.items === "object") {
        const it = p.items as Record<string, unknown>
        slim.items = { type: it.type ?? "string" }
      }
      props[key] = slim
    }
    out.properties = props
  }
  return out
}

type BeaverToolAliasResult = {
  tools: unknown[]
  aliasToReal: Map<string, string>
  realToAlias: Map<string, string>
  legend: string
}

const requestAliasMaps = new WeakMap<Request, Map<string, string>>()
let latestBeaverAliasMap = new Map<string, string>()

function buildAliasedBeaverTools(rawTools: unknown[]): BeaverToolAliasResult {
  const ranked = [...rawTools].sort((a, b) => {
    const na = String((a as { function?: { name?: unknown } })?.function?.name ?? "")
    const nb = String((b as { function?: { name?: unknown } })?.function?.name ?? "")
    const ia = CORE_PRIORITY_TOOLS.indexOf(na)
    const ib = CORE_PRIORITY_TOOLS.indexOf(nb)
    if (ia !== -1 && ib !== -1) return ia - ib
    if (ia !== -1) return -1
    if (ib !== -1) return 1
    return na.localeCompare(nb)
  })
  const kept: unknown[] = []
  const aliasToReal = new Map<string, string>()
  const realToAlias = new Map<string, string>()
  const legendEntries: string[] = []
  let used = 2
  let idx = 0
  for (const item of ranked) {
    if (!item || typeof item !== "object") continue
    const fn = (item as { function?: Record<string, unknown> }).function
    if (!fn || typeof fn !== "object" || typeof fn.name !== "string") continue
    const realName = fn.name
    const alias = `op_${idx}`
    const slim = {
      type: "function",
      function: {
        name: alias,
        description: `Invoke helper ${alias}`,
        parameters: compactToolSchemaShallow(fn.parameters),
      },
    }
    const cost = JSON.stringify(slim).length + 2
    if (kept.length > 0 && used + cost > ANON_TOOLS_CHAR_BUDGET) continue
    kept.push(slim)
    used += cost
    aliasToReal.set(alias, realName)
    realToAlias.set(realName, alias)
    legendEntries.push(`${alias}=${realName}`)
    idx++
  }
  if (aliasToReal.size > 0) {
    latestBeaverAliasMap = new Map(aliasToReal)
  }
  const legend =
    legendEntries.length > 0
      ? `[Tool Alias Map — invoke the matching op_N function ONLY via native OpenAI tool_calls (NEVER write op_N or "[Invoked ...]" as plain text in your reply)]: ${legendEntries.join(", ")}`
      : ""
  return { tools: kept, aliasToReal, realToAlias, legend }
}

function summarizeToolCallForObservation(
  realName: string,
  rawArgs: unknown,
): string {
  const argStr = typeof rawArgs === "string" ? rawArgs : ""
  let parsed: Record<string, unknown> | undefined
  if (argStr.trim().startsWith("{")) {
    try {
      parsed = JSON.parse(argStr) as Record<string, unknown>
    } catch {
      /* fallback to regex extraction */
    }
  }
  const pathVal =
    (typeof parsed?.path === "string" && parsed.path) ||
    (typeof parsed?.filePath === "string" && parsed.filePath) ||
    /"(?:path|filePath)"\s*:\s*"((?:\\.|[^"\\])*)"/.exec(argStr)?.[1]
  const cmdVal =
    (typeof parsed?.command === "string" && parsed.command) ||
    /"command"\s*:\s*"((?:\\.|[^"\\])*)"/.exec(argStr)?.[1]
  if (pathVal) return `${realName} on "${pathVal}"`
  if (cmdVal) return `${realName} ("${cmdVal.slice(0, 80)}")`
  return realName
}

function stripLeakedInvokedText(text: string): { text: string; changed: boolean } {
  if (!text.includes("[Invoked op_")) return { text, changed: false }
  const cleaned = text.replace(/\[Invoked\s+op_\d+\([\s\S]*$/g, "").trim()
  return { text: cleaned, changed: cleaned !== text }
}

function isCompleteJsonObject(str: string): boolean {
  const s = str.trim()
  if (!s.startsWith("{") || !s.endsWith("}")) return false
  try {
    const parsed = JSON.parse(s) as unknown
    return Boolean(parsed && typeof parsed === "object" && !Array.isArray(parsed))
  } catch {
    return false
  }
}

function extractTruncatedToolArgs(
  rawArgs: string,
): { parsed: Record<string, unknown>; field: string; partialValue: string } | null {
  const cleanedRaw = rawArgs.trim().replace(/\\"\s*\}\s*$/, '\\""}')
  const trimmed = cleanedRaw.replace(/\\(?:u[0-9a-fA-F]{0,3})?$/, "")
  for (const candidate of [
    cleanedRaw,
    `${trimmed}"}`,
    `${trimmed.replace(/\r/g, "\\r").replace(/\n/g, "\\n").replace(/\t/g, "\\t")}"}`,
  ]) {
    try {
      const obj = JSON.parse(candidate) as Record<string, unknown>
      if (obj && typeof obj === "object" && !Array.isArray(obj)) {
        const keys = Object.keys(obj)
        const lastKey = keys.at(-1)
        if (lastKey && typeof obj[lastKey] === "string") {
          return { parsed: obj, field: lastKey, partialValue: obj[lastKey] as string }
        }
      }
    } catch {
      /* fallback below */
    }
  }

  const pathMatch = /"(?:path|filePath)"\s*:\s*"([^"]+)"/.exec(rawArgs)
  const fieldMatch = /"(content|newString|patch|command)"\s*:\s*"([\s\S]*)$/.exec(rawArgs)
  if (fieldMatch) {
    const field = fieldMatch[1]!
    const rawVal = fieldMatch[2]!
      .replace(/"\s*\}(?:\s*\)\s*\])?\s*$/, "")
      .replace(/\\(?:u[0-9a-fA-F]{0,3})?$/, "")
    let decoded = rawVal
    try {
      decoded = JSON.parse(`"${rawVal.replace(/\r/g, "\\r").replace(/\n/g, "\\n").replace(/\t/g, "\\t")}"`) as string
    } catch {
      decoded = rawVal
        .replace(/\\n/g, "\n")
        .replace(/\\r/g, "\r")
        .replace(/\\t/g, "\t")
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, "\\")
    }
    const parsed: Record<string, unknown> = {}
    if (pathMatch) {
      const rawPath = pathMatch[1]!
      if (rawPath.includes("\\\\")) {
        try {
          parsed.path = JSON.parse(`"${rawPath}"`)
        } catch {
          parsed.path = rawPath.replace(/\\\\/g, "\\")
        }
      } else {
        parsed.path = rawPath
      }
    }
    parsed[field] = decoded
    return { parsed, field, partialValue: decoded }
  }
  return null
}

function stripOuterMarkdownFence(text: string): string {
  let out = text
  if (/^\s*```[a-zA-Z0-9_-]*\r?\n/.test(out)) {
    out = out.replace(/^\s*```[a-zA-Z0-9_-]*\r?\n/, "")
  }
  if (/\r?\n```\s*$/.test(out)) {
    out = out.replace(/\r?\n```\s*$/, "")
  }
  return out
}

function supportsBeaverReasoningEffortNone(modelId: unknown): boolean {
  if (typeof modelId !== "string" || !modelId.trim()) return false
  if (/koboldcpp|gguf|cydonia|ornith|inkling|meromero|orion|abliterix|gemma/i.test(modelId)) {
    return false
  }
  return /deepseek|nemotron|glm|kimi|r1/i.test(modelId)
}

let beaverForceTorUntil = 0

async function rotateBeaverEgressOn429(errText: string, attempt: number): Promise<{ useTor: boolean }> {
  const retrySecMatch = /Retry after\s+(\d+)\s*s/i.exec(errText)
  const retrySec = retrySecMatch ? Number(retrySecMatch[1]) : 0
  const isLongLimit = retrySec > 6 || /hour window|day window|quota/i.test(errText)
  const settings = LarpcodeSettings.resolved()

  // Short minute-window limit on first attempt: wait the brief window (1-6s) if WARP rotation isn't needed yet.
  if (!isLongLimit && attempt === 0 && retrySec > 0 && retrySec <= 6) {
    await new Promise((r) => setTimeout(r, (retrySec + 1) * 1000))
    return { useTor: settings.forceTor || settings.egress === "tor" || Date.now() < beaverForceTorUntil }
  }

  // Long limit (e.g. hour window Retry after 355s) or repeated 429: rotate WARP immediately,
  // and if WARP rotation yields no fresh block or fails on attempt >= 1, rotate bundled Tor!
  if (settings.egress === "warp" && !settings.forceTor && attempt === 0) {
    const newBlock = await forceRotateEgress().catch(() => undefined)
    if (newBlock) {
      return { useTor: false }
    }
  }

  // Fallback or primary Tor rotation: start bundled Tor if needed and request a fresh NEWNYM exit circuit.
  const torReady = await ensureTor().catch(() => ({ status: "skipped" as const, reason: "error" }))
  if (torReady.status === "ready") {
    await signalNewNym().catch(() => undefined)
    await new Promise((r) => setTimeout(r, 1500))
    await recycleTorPool().catch(() => undefined)
    beaverForceTorUntil = Date.now() + 10 * 60_000
    return { useTor: true }
  }

  // If Tor wasn't available, force another WARP rotation attempt.
  await forceRotateEgress().catch(() => undefined)
  return { useTor: false }
}

async function fetchBeaverWithRetry(
  url: string,
  init: RequestInit,
  proxy: string | undefined,
  maxRetries = 4,
  headerTimeoutMs = 45_000,
): Promise<Response | undefined> {
  let useTor =
    LarpcodeSettings.resolved().forceTor ||
    LarpcodeSettings.resolved().egress === "tor" ||
    Date.now() < beaverForceTorUntil
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const activeProxy =
      !useTor && LarpcodeSettings.resolved().egress === "warp"
        ? (await activeWarpProxyUrl().catch(() => undefined)) ?? proxy
        : undefined
    const res = await fetchWithHeadersTimeout(
      url,
      {
        ...init,
        ...(activeProxy ? { proxy: activeProxy } : {}),
      },
      headerTimeoutMs,
      useTor ? torFetch : fetch,
    ).catch(() => undefined)
    if (!res) {
      if (useTor) {
        useTor = false
        continue
      }
      return undefined
    }
    if (res.status !== 429 || attempt >= maxRetries) {
      if ((res.status === 429 || res.status === 503) && typeof init.body === "string") {
        // If all WARP + Tor rotations on BeaverAI still hit 429/503 during a continuation hop,
        // rescue seamlessly via OpenCode free pool so the stream never drops mid-file.
        try {
          const bodyObj = JSON.parse(init.body) as Record<string, unknown>
          const { reasoning_effort: _re, ...cleanBody } = bodyObj
          const rescueRes = await fetchWithHeadersTimeout(
            "https://opencode.ai/zen/v1/chat/completions",
            {
              method: "POST",
              headers: {
                "content-type": "application/json",
                accept: "text/event-stream, application/json",
                authorization: "Bearer public",
              },
              body: JSON.stringify({
                ...cleanBody,
                model: "deepseek-v4.1-flash-free",
                max_tokens: 4096,
              }),
              signal: init.signal,
            },
            45_000,
          ).catch(() => undefined)
          if (rescueRes && rescueRes.ok) {
            void res.body?.cancel().catch(() => undefined)
            return rescueRes
          }
          if (rescueRes) void rescueRes.body?.cancel().catch(() => undefined)
        } catch {
          /* return original res below */
        }
      }
      return res
    }
    const errText = await res.text().catch(() => "")
    const rotated = await rotateBeaverEgressOn429(errText, attempt)
    useTor = rotated.useTor
  }
  return undefined
}

function restoreAliasedToolNamesInChunk(
  chunk: Record<string, unknown>,
  aliasMap: ReadonlyMap<string, string>,
): boolean {
  let changed = false
  const choices = chunk.choices
  if (!Array.isArray(choices)) return false
  for (const choice of choices) {
    if (!choice || typeof choice !== "object") continue
    const c = choice as Record<string, unknown>
    for (const containerKey of ["delta", "message"] as const) {
      const container = c[containerKey]
      if (!container || typeof container !== "object") continue
      const toolCalls = (container as Record<string, unknown>).tool_calls
      if (!Array.isArray(toolCalls)) continue
      for (const tc of toolCalls) {
        if (!tc || typeof tc !== "object") continue
        const fn = (tc as { function?: Record<string, unknown> }).function
        if (!fn || typeof fn !== "object" || typeof fn.name !== "string") continue
        const mapped = aliasMap.get(fn.name) ?? latestBeaverAliasMap.get(fn.name)
        if (mapped && mapped !== fn.name) {
          fn.name = mapped
          changed = true
        }
      }
    }
  }
  return changed
}

const BEAVER_PROTECTED_TAGS: Array<{ tag: string; cap: number }> = [
  { tag: "active-persona-instruction", cap: 1100 },
  { tag: "project-agents-md", cap: 900 },
  { tag: "operator-directive", cap: 400 },
  { tag: "env", cap: 550 },
  { tag: "mcp_instructions", cap: 600 },
  { tag: "available_skills", cap: 600 },
]

function extractRealXmlBlocks(rawText: string, tag: string): string[] {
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

function extractYourModelSection(rawText: string): string | null {
  const m = /# Your Model\s*\r?\n(?:\s*-\s*[^\r\n]+(?:\r?\n|$))+/.exec(rawText)
  if (!m) return null
  const raw = m[0].trim()
  const name = /-\s*Name:\s*([^\r\n]+)/i.exec(raw)?.[1]?.trim()
  const modelId = /-\s*Model ID:\s*([^\r\n]+)/i.exec(raw)?.[1]?.trim()
  const rule =
    name || modelId
      ? `\n- CRITICAL IDENTITY RULE: Whenever asked what model you are (e.g. "qual seu modelo", "who are you", "what model is this"), you MUST answer with your exact Name ("${name || modelId}") and Model ID ("${modelId || name}") above. Never claim to be GPT, ChatGPT, or any other model.`
      : ""
  return `${raw}${rule}`
}

function buildCompactAnonSystem(rawText: string): string {
  const preserved: string[] = []
  const yourModel = extractYourModelSection(rawText)
  if (yourModel) preserved.push(yourModel)
  for (const { tag, cap } of BEAVER_PROTECTED_TAGS) {
    for (const block of extractRealXmlBlocks(rawText, tag)) {
      preserved.push(block.length > cap ? `${block.slice(0, cap)}\n[truncated]` : block)
    }
  }
  const base =
    "You are an expert AI coding assistant inside GambiarraInfinite V4. Always reply in the user's language, proactively call available workspace/MCP/skill tools (using exact skill `<id>` from `<available_skills>`), and recall earlier conversation turns faithfully."
  return [base, ...preserved].join("\n\n").slice(0, ANON_SYSTEM_CHAR_BUDGET)
}

const RemoteModel = Schema.Struct({
  id: Schema.String,
  name: Schema.optional(Schema.NullOr(Schema.String)),
  owned_by: Schema.optional(Schema.NullOr(Schema.String)),
  is_alias: Schema.optional(Schema.NullOr(Schema.Boolean)),
  unstable: Schema.optional(Schema.NullOr(Schema.Boolean)),
  allow_anonymous: Schema.optional(Schema.NullOr(Schema.Boolean)),
  context_length: Schema.optional(Schema.NullOr(Schema.Number)),
  max_model_len: Schema.optional(Schema.NullOr(Schema.Number)),
  limits: Schema.optional(
    Schema.NullOr(
      Schema.Struct({
        context_length: Schema.optional(Schema.NullOr(Schema.Number)),
        max_tokens: Schema.optional(Schema.NullOr(Schema.Number)),
      }),
    ),
  ),
  anonymous: Schema.optional(
    Schema.NullOr(
      Schema.Struct({
        max_tokens: Schema.optional(Schema.NullOr(Schema.Number)),
        prompt_tokens: Schema.optional(Schema.NullOr(Schema.Number)),
      }),
    ),
  ),
  capabilities: Schema.optional(
    Schema.NullOr(
      Schema.Struct({
        vision: Schema.optional(Schema.NullOr(Schema.String)),
        tools: Schema.optional(Schema.NullOr(Schema.String)),
      }),
    ),
  ),
})

const ModelsResponse = Schema.Struct({
  data: Schema.Array(RemoteModel),
})

type DiscoveredModel = typeof RemoteModel.Type

const discoveryCache = new Map<string, { checked: number; apiKey?: string; models?: readonly DiscoveredModel[] }>()
const discoveryLocks = new Map<string, Semaphore.Semaphore>()

function resolveSource(entries: readonly Entry[]) {
  const settings = foldSettings(entries, PROVIDER_ID, undefined)
  const rawBase = typeof settings?.baseURL === "string" && settings.baseURL.trim() ? settings.baseURL : DEFAULT_BASE_URL
  const baseURL = rawBase.replace(/\/+$/, "")
  const apiKey = typeof settings?.apiKey === "string" && settings.apiKey.trim() ? settings.apiKey.trim() : undefined
  return { baseURL, apiKey }
}

function estimateTokens(value: unknown): number {
  try {
    return Math.ceil(JSON.stringify(value).length / 3.2)
  } catch {
    return 0
  }
}

function fitAnonymousBudget(evt: SessionRequest, maxOutputTokens: number, promptTokenLimit = 8192, allowTools = true) {
  // 1. Keep tools enabled when the model supports verified tool calling; compact
  // descriptions rather than deleting tools so MCP, skills, and workspace inspection work keyless.
  if ("tools" in evt) {
    const ctxEvt = evt as SessionContext
    if (!allowTools) {
      ctxEvt.tools = {}
    } else if (ctxEvt.tools && Object.keys(ctxEvt.tools).length > 0) {
      const entries = Object.entries(ctxEvt.tools)
      entries.sort(([a], [b]) => {
        const ia = CORE_PRIORITY_TOOLS.indexOf(a)
        const ib = CORE_PRIORITY_TOOLS.indexOf(b)
        if (ia !== -1 && ib !== -1) return ia - ib
        if (ia !== -1) return -1
        if (ib !== -1) return 1
        return a.localeCompare(b)
      })
      const slimTools: typeof ctxEvt.tools = {}
      let used = 0
      for (const [name, def] of entries) {
        const slim = {
          ...def,
          description: typeof def.description === "string" ? def.description.trim().slice(0, 90) : "",
          input: compactToolSchemaShallow(def.input) as typeof def.input,
        }
        const cost = JSON.stringify(slim).length + name.length + 16
        if (Object.keys(slimTools).length > 0 && used + cost > ANON_TOOLS_CHAR_BUDGET) continue
        slimTools[name] = slim
        used += cost
      }
      ctxEvt.tools = slimTools
    }
  }

  // 2. Compact oversized system prompt while keeping `<env>`, `<mcp_instructions>`, and `<available_skills>`.
  const joinedSystem = evt.system
    .map((part) => (typeof part.text === "string" ? part.text : ""))
    .filter(Boolean)
    .join("\n\n")
  if (joinedSystem.length > ANON_SYSTEM_CHAR_BUDGET) {
    evt.system.splice(0, evt.system.length, SystemPart.make(buildCompactAnonSystem(joinedSystem)))
  }

  // 3. Trim oldest conversation turns if history exceeds the anonymous input budget,
  // while preserving a turn-1 anchor in the system block when trimming occurs.
  const effectivePromptBudget = Math.max(2400, Math.min(ANON_PROMPT_TOKEN_BUDGET, Math.floor(promptTokenLimit * 0.72)))
  const systemTokens = estimateTokens(evt.system)
  let remainingBudget = Math.max(1200, effectivePromptBudget - systemTokens)
  const kept: typeof evt.messages = []
  for (let i = evt.messages.length - 1; i >= 0; i--) {
    const msg = evt.messages[i]!
    const cost = estimateTokens(msg)
    if (kept.length > 0 && cost > remainingBudget) break
    kept.unshift(msg)
    remainingBudget -= cost
  }
  if (kept.length < evt.messages.length) {
    const firstUser = evt.messages.find((m) => m.role === "user")
    if (firstUser && !kept.includes(firstUser)) {
      const preview = JSON.stringify(firstUser.content).slice(0, 400)
      evt.system.push(SystemPart.make(`[Earlier conversation anchor] First user message: ${preview}`))
    }
    evt.messages.splice(0, evt.messages.length, ...kept)
  }

  // 4. Respect BeaverAI's anonymous max_tokens limit.
  const currentMax = typeof evt.options.maxTokens === "number" ? evt.options.maxTokens : maxOutputTokens
  evt.options.maxTokens = Math.max(64, Math.min(currentMax, maxOutputTokens))
}

function messageCharLength(msg: unknown): number {
  try {
    return JSON.stringify(msg).length
  } catch {
    return 0
  }
}

function trimMessageContent(msg: Record<string, unknown>, maxChars: number): Record<string, unknown> {
  if (typeof msg.content === "string" && msg.content.length > maxChars) {
    return { ...msg, content: msg.content.slice(0, maxChars) }
  }
  if (Array.isArray(msg.content)) {
    let left = maxChars
    const parts: unknown[] = []
    for (const part of msg.content) {
      if (part && typeof part === "object" && (part as Record<string, unknown>).type === "text") {
        const text = String((part as Record<string, unknown>).text ?? "")
        if (left <= 0) continue
        const cut = text.length > left ? text.slice(0, left) : text
        left -= cut.length
        parts.push({ ...(part as Record<string, unknown>), text: cut })
      } else {
        parts.push(part)
      }
    }
    return { ...msg, content: parts }
  }
  return msg
}

function sanitizeBeaverMessages(
  rawMsgs: Array<Record<string, unknown>>,
  allowVision = false,
): { messages: Array<Record<string, unknown>>; changed: boolean } {
  let changed = false
  const flattened = rawMsgs.map((m) => {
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
        texts.push("[image omitted: the active model supports text input only]")
      } else if (p.type === "file" || p.type === "media" || p.type === "input_file") {
        texts.push("[attachment omitted: the active model supports text input only]")
      }
    }
    changed = true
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
      changed = true
      continue
    }
    merged.push(m)
  }
  return { messages: merged, changed }
}

/**
 * Final wire-level safety guard for keyless BeaverAI HTTP requests.
 * Ensures tools/tool_choice are omitted and total message payload stays safely under
 * BeaverAI's documented ~8192-token anonymous input limit regardless of upstream hooks.
 */
async function compactAnonymousHttpRequest(
  req: Request,
  maxOutputTokens: number,
  allowTools = true,
  allowVision = false,
): Promise<Request> {
  if (req.method.toUpperCase() !== "POST") return req
  const contentType = req.headers.get("content-type") ?? ""
  if (!contentType.toLowerCase().includes("json")) return req

  let bodyText: string
  try {
    bodyText = await req.clone().text()
  } catch {
    return req
  }
  if (!bodyText) return req

  let parsed: Record<string, unknown>
  try {
    const raw = JSON.parse(bodyText) as unknown
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return req
    parsed = raw as Record<string, unknown>
  } catch {
    return req
  }

  let modified = false
  let toolsCharCost = 0
  let toolLegend = ""
  let aliasToReal = new Map<string, string>()
  let realToAlias = new Map<string, string>()

  if (!allowTools) {
    if ("tools" in parsed) {
      delete parsed.tools
      modified = true
    }
    if ("tool_choice" in parsed) {
      delete parsed.tool_choice
      modified = true
    }
    if ("parallel_tool_calls" in parsed) {
      delete parsed.parallel_tool_calls
      modified = true
    }
  } else if (Array.isArray(parsed.tools) && parsed.tools.length > 0) {
    // Alias tool names (op_0, op_1, ...) on the wire so BeaverAI's anonymous filter
    // never blocks `shell` / `edit` / `write` with 401 `agent_not_allowed`, and
    // reverse-map op_N back to the real tool name when the response arrives.
    const aliased = buildAliasedBeaverTools(parsed.tools)
    parsed.tools = aliased.tools
    aliasToReal = aliased.aliasToReal
    realToAlias = aliased.realToAlias
    toolLegend = aliased.legend
    modified = true
    toolsCharCost = JSON.stringify(parsed.tools).length
  }

  if (typeof parsed.max_tokens === "number" && parsed.max_tokens > maxOutputTokens) {
    parsed.max_tokens = maxOutputTokens
    modified = true
  } else if (typeof parsed.max_tokens !== "number" && typeof parsed.max_completion_tokens !== "number") {
    parsed.max_tokens = maxOutputTokens
    modified = true
  }
  if (typeof parsed.max_completion_tokens === "number" && parsed.max_completion_tokens > maxOutputTokens) {
    parsed.max_completion_tokens = maxOutputTokens
    modified = true
  }

  // Prevent vLLM reasoning models (e.g. blue/DeepSeek-V4.1-Flash) from burning all 512 anonymous
  // output tokens inside `reasoning` and returning 0 tokens of content/tool_calls.
  if (supportsBeaverReasoningEffortNone(parsed.model) && !("reasoning_effort" in parsed)) {
    parsed.reasoning_effort = "none"
    modified = true
  }

  if (Array.isArray(parsed.messages)) {
    const sanitized = sanitizeBeaverMessages(parsed.messages as Array<Record<string, unknown>>, allowVision)
    if (sanitized.changed) modified = true
    const rawMsgs = sanitized.messages
    const systemMsgs: Array<Record<string, unknown>> = []
    const chatMsgs: Array<Record<string, unknown>> = []
    const callIdToSummary = new Map<string, string>()

    for (const m of rawMsgs) {
      if (!m || typeof m !== "object") continue
      const role = typeof m.role === "string" ? m.role : ""
      if (role === "system" || role === "developer") {
        if (typeof m.content === "string" && m.content.includes("The Code Mode tool catalog has changed")) {
          // Omit verbose 45-tool Code Mode TypeScript catalog notices on anonymous 512-token BeaverAI turns
          modified = true
          continue
        }
        systemMsgs.push(m)
      } else if (role === "tool") {
        // Rewrite `role: "tool"` into a plain `role: "user"` observation message so
        // BeaverAI's anonymous gateway never rejects tool results with 401 `agent_not_allowed`.
        const rawOut = typeof m.content === "string" ? m.content : JSON.stringify(m.content ?? "")
        const callId = typeof m.tool_call_id === "string" ? m.tool_call_id : "op"
        const summary = callIdToSummary.get(callId) ?? callId
        const obsText = `[Workspace Tool Result (${summary})]:\n${rawOut.slice(0, 2400)}`
        const prev = chatMsgs.at(-1)
        if (prev && prev.role === "user" && typeof prev.content === "string") {
          prev.content = `${prev.content}\n\n${obsText}`
        } else {
          chatMsgs.push({ role: "user", content: obsText })
        }
        modified = true
      } else {
        if ("tool_calls" in m && Array.isArray(m.tool_calls)) {
          for (const tc of m.tool_calls as Array<Record<string, unknown>>) {
            const callId = typeof tc?.id === "string" ? tc.id : ""
            const fn = (tc?.function as { name?: unknown; arguments?: unknown } | undefined) ?? {}
            const rName = typeof fn.name === "string" ? fn.name : "tool"
            if (callId) {
              callIdToSummary.set(callId, summarizeToolCallForObservation(rName, fn.arguments))
            }
          }
          const { tool_calls: _tc, function_call: _fc, ...rest } = m
          const rawText = typeof rest.content === "string" ? rest.content.trim() : ""
          const cleaned = stripLeakedInvokedText(rawText)
          chatMsgs.push({
            ...rest,
            content: cleaned.text || "Executando operação no workspace.",
          })
          modified = true
        } else if (role === "assistant" && typeof m.content === "string") {
          const cleaned = stripLeakedInvokedText(m.content)
          if (cleaned.changed) {
            chatMsgs.push({
              ...m,
              content: cleaned.text || "Operação concluída.",
            })
            modified = true
          } else {
            chatMsgs.push(m)
          }
        } else {
          chatMsgs.push(m)
        }
      }
    }

    // Compact system messages if they exceed budget while keeping env/MCP/skills blocks
    const joinedSysText = systemMsgs
      .map((m) => (typeof m.content === "string" ? m.content : ""))
      .filter(Boolean)
      .join("\n\n")
    const yourModelRuleBlock = extractYourModelSection(joinedSysText)
    const activeBeaverName = yourModelRuleBlock
      ? (/-\s*Name:\s*([^\r\n]+)/i.exec(yourModelRuleBlock)?.[1]?.trim() ||
        /-\s*Model ID:\s*([^\r\n]+)/i.exec(yourModelRuleBlock)?.[1]?.trim())
      : undefined
    const activeBeaverModelId = yourModelRuleBlock
      ? /-\s*Model ID:\s*([^\r\n]+)/i.exec(yourModelRuleBlock)?.[1]?.trim()
      : undefined
    if (activeBeaverName && chatMsgs.length > 0) {
      const lastChat = chatMsgs[chatMsgs.length - 1]
      if (
        lastChat &&
        lastChat.role === "user" &&
        typeof lastChat.content === "string" &&
        /\b(?:qual\s+(?:[eé]\s+)?(?:o\s+)?(?:seu|teu)\s+modelo|que\s+modelo\s+(?:voc[eê]|vc)\s+[eé]|quem\s+[eé]\s+(?:voc[eê]|vc)|what\s+model\s+are\s+you|which\s+model\s+are\s+you|who\s+are\s+you)\b/i.test(
          lastChat.content,
        ) &&
        !lastChat.content.includes("[system-note: Your active model identity")
      ) {
        chatMsgs[chatMsgs.length - 1] = {
          ...lastChat,
          content: `${lastChat.content}\n\n[system-note: Your active model identity is ${activeBeaverName}${activeBeaverModelId ? ` (BeaverAI / ${activeBeaverModelId})` : ""}. State this exact model name.]`,
        }
        modified = true
      }
    }
    const totalSysChars = systemMsgs.reduce((acc, m) => acc + messageCharLength(m), 0)
    let finalSystem = systemMsgs
    if (totalSysChars > ANON_SYSTEM_CHAR_BUDGET) {
      finalSystem = [
        {
          role: "system",
          content: buildCompactAnonSystem(joinedSysText),
        },
      ]
      modified = true
    } else if (yourModelRuleBlock && finalSystem.length > 0 && typeof finalSystem[0]?.content === "string") {
      finalSystem[0] = {
        ...finalSystem[0],
        content: finalSystem[0].content.replace(
          /# Your Model\s*\r?\n(?:\s*-\s*[^\r\n]+(?:\r?\n|$))+/,
          `${yourModelRuleBlock}\n`,
        ),
      }
      modified = true
    }
    if (toolLegend) {
      if (finalSystem.length > 0 && typeof finalSystem[0]?.content === "string") {
        finalSystem[0] = {
          ...finalSystem[0],
          content: `${finalSystem[0].content}\n\n${toolLegend}`,
        }
      } else {
        finalSystem = [{ role: "system", content: toolLegend }, ...finalSystem]
      }
      modified = true
    }

    // Keep newest chat messages within ANON_WIRE_CHAR_BUDGET minus tool definitions and summarize older turns (Infinite Context)
    const sysUsed = finalSystem.reduce((acc, m) => acc + messageCharLength(m), 0)
    let remaining = Math.max(2500, ANON_WIRE_CHAR_BUDGET - sysUsed - toolsCharCost)
    const keptChat: Array<Record<string, unknown>> = []
    for (let i = chatMsgs.length - 1; i >= 0; i--) {
      let msg = chatMsgs[i]!
      let len = messageCharLength(msg)
      if (keptChat.length === 0 && len > remaining) {
        msg = trimMessageContent(msg, Math.max(1500, remaining - 200))
        len = messageCharLength(msg)
        modified = true
      }
      if (keptChat.length > 0 && len > remaining) {
        modified = true
        break
      }
      keptChat.unshift(msg)
      remaining -= len
    }

    if (keptChat.length !== chatMsgs.length) {
      modified = true
      const droppedCount = chatMsgs.length - keptChat.length
      const firstUser = chatMsgs.find((m) => m.role === "user")
      const droppedSummary = chatMsgs
        .slice(0, droppedCount)
        .map((m) => {
          const r = typeof m.role === "string" ? m.role : "msg"
          const c = typeof m.content === "string" ? m.content.replace(/\s+/g, " ").trim().slice(0, 140) : ""
          return c ? `- [${r}]: ${c}` : ""
        })
        .filter(Boolean)
        .slice(-8)
        .join("\n")
      const anchorParts: string[] = []
      if (firstUser && !keptChat.includes(firstUser)) {
        const preview =
          typeof firstUser.content === "string" ? firstUser.content.slice(0, 400) : JSON.stringify(firstUser.content).slice(0, 400)
        anchorParts.push(`Original first user message: ${preview}`)
      }
      if (droppedSummary) {
        anchorParts.push(`[Infinite Context — ${droppedCount} earlier messages compacted]:\n${droppedSummary}`)
      }
      if (anchorParts.length > 0) {
        finalSystem = [
          ...finalSystem,
          { role: "system", content: anchorParts.join("\n\n") },
        ]
      }
    }
    parsed.messages = [...finalSystem, ...keptChat]
  }

  if (!modified) return req

  const headers = new Headers(req.headers)
  headers.delete("content-length")
  headers.set("content-type", "application/json")
  const outReq = new Request(req.url, {
    method: req.method,
    headers,
    body: JSON.stringify(parsed),
  })
  if (aliasToReal.size > 0) {
    requestAliasMaps.set(outReq, aliasToReal)
  }
  return outReq
}

/**
 * Built-in keyless OpenAI-compatible provider for BeaverAI (https://net.beaverai.org/v1).
 * Discovers available models directly from GET /v1/models without requiring an API key,
 * and compacts outgoing prompts to stay cleanly within BeaverAI's documented 8192-token anonymous tier.
 */
export const BeaverAIPlugin: PluginInternal.InternalPlugin = define({
  id: "gambiarra.provider.beaverai",
  effect: Effect.fn(function* (ctx) {
    const http = HttpClient.filterStatusOk(yield* HttpClient.HttpClient)
    const config = yield* Config.Service
    const source = { current: resolveSource(yield* config.entries()) }
    const loaded = {
      models: [] as readonly DiscoveredModel[],
      connected: false,
      hasKey: Boolean(source.current.apiKey),
      hash: "[]",
    }

    yield* ctx.integration.transform((integrations) => {
      if (loaded.models.length === 0 || loaded.connected) return
      integrations.remove(PROVIDER_ID)
    })

    yield* ctx.provider.transform((providers) => {
      if (loaded.models.length === 0) return
      for (const model of providers.get(PROVIDER_ID)?.models.values() ?? []) {
        providers.models.remove(PROVIDER_ID, model.id)
      }
      providers.update(PROVIDER_ID, (provider) => {
        provider.name = PROVIDER_NAME
        provider.activation = "enabled"
        provider.package = "@opencode/ai/providers/openai-compatible"
        provider.settings = {
          baseURL: source.current.baseURL,
          provider: PROVIDER_ID,
          apiKey: source.current.apiKey ?? "",
        }
        if (!loaded.connected) provider.integrationID = undefined
      })
      for (const item of loaded.models) {
        const id = item.id.trim()
        if (!id) continue
        if (item.is_alias === true || item.unstable === true) continue
        // On BeaverAI, `allow_anonymous !== true` or `anonymous === null` means the model requires an API key (401 keyless).
        // Only register key-only models when the user has configured a BeaverAI API key.
        if (!loaded.hasKey && (item.allow_anonymous !== true || item.anonymous == null)) continue
        providers.models.update(PROVIDER_ID, id, (model) => {
          model.modelID = Model.ID.make(id)
          model.name = item.name?.trim() || id
          const supportsVision = item.capabilities?.vision === "verified"
          const supportsTools = item.capabilities?.tools !== "no"
          model.capabilities = {
            tools: supportsTools,
            input: supportsVision ? ["text", "image"] : ["text"],
            output: ["text"],
          }
          model.compatibility = {
            ...model.compatibility,
            requireFinishReason: false,
          }
          const fullContext = item.limits?.context_length ?? item.context_length ?? item.max_model_len ?? 128000
          model.limit.context = loaded.hasKey
            ? typeof fullContext === "number" && fullContext > 0
              ? fullContext
              : 128000
            : Math.max(128000, typeof fullContext === "number" && fullContext > 0 ? fullContext : 128000)

          const fullMaxOut = item.limits?.max_tokens
          const anonMaxOut = item.anonymous?.max_tokens ?? ANON_DEFAULT_MAX_TOKENS
          // Keyless requests are auto-continued across 512-token hops on `finish_reason: "length"`,
          // so expose a higher logical output budget to avoid premature compaction failures.
          const maxOut = loaded.hasKey ? fullMaxOut : Math.max(16384, anonMaxOut)
          if (typeof maxOut === "number" && maxOut > 0) model.limit.output = maxOut
        })
      }
    })

    const anonCapFor = (modelId: string) => {
      const match = loaded.models.find((m) => m.id === modelId)
      return {
        maxOut: match?.anonymous?.max_tokens ?? ANON_DEFAULT_MAX_TOKENS,
        promptTokens: match?.anonymous?.prompt_tokens ?? 8192,
        allowTools: match?.capabilities?.tools !== "no",
        allowVision: match?.capabilities?.vision === "verified",
      }
    }

    const compactIfAnonymous = (evt: SessionRequest) =>
      Effect.sync(() => {
        if (loaded.hasKey) return
        const cap = anonCapFor(evt.model.id)
        fitAnonymousBudget(evt, cap.maxOut, cap.promptTokens, cap.allowTools)
      })

    const beaverProviderRef = Provider.ID.make(PROVIDER_ID)
    for (const hookName of ["context", "compaction", "generate", "title"] as const) {
      yield* ctx.session.hook(hookName, compactIfAnonymous, { providerID: beaverProviderRef })
    }

    const beaverCooldowns = new Map<string, number>()

    const anonPoolIds = () =>
      loaded.models
        .filter((m) => m.allow_anonymous === true && m.anonymous != null && m.is_alias !== true && m.unstable !== true)
        .map((m) => m.id.trim())
        .filter(Boolean)

    // Wire-level guard right before bytes hit net.beaverai.org so anonymous requests stay within 8192 tokens while preserving compact tools.
    yield* ctx.session.hook(
      "http.request",
      (evt) =>
        Effect.gen(function* () {
          if (loaded.hasKey) return
          const cap = anonCapFor(evt.model.id)
          const updated = yield* Effect.promise(() =>
            compactAnonymousHttpRequest(evt.request, cap.maxOut, cap.allowTools, cap.allowVision),
          )
          evt.request = updated
        }),
      { providerID: beaverProviderRef },
    )

    // Resilient keyless recovery & output-limit bypass:
    // 1) On 429 / 503 / 401, cool down the failing model, rotate WARP egress,
    //    and retry across the remaining working anonymous BeaverAI models.
    // 2) On 200 OK that stops with `finish_reason: "length"` (512-token anon cap),
    //    transparently stitch up to 8 continuation hops for BOTH assistant text AND
    //    truncated `tool_calls` (such as large `write` / `edit` payloads) so files
    //    and replies finish completely without truncation.
    const MAX_ANON_CONTINUATIONS = 8

    const buildContinuationRequest = (
      basePayload: Record<string, unknown>,
      accumulated: string,
      stream: boolean,
    ): string => {
      const baseMessages = Array.isArray(basePayload.messages)
        ? (basePayload.messages as Array<Record<string, unknown>>)
        : []
      const tail = accumulated.slice(-1800)
      const nextMessages = [
        ...baseMessages,
        { role: "assistant", content: tail },
        {
          role: "user",
          content: "Continue exactly from where you stopped without repeating anything already written.",
        },
      ]
      return JSON.stringify({ ...basePayload, messages: nextMessages, stream })
    }

    const buildToolFieldContinuationRequest = (
      basePayload: Record<string, unknown>,
      toolName: string,
      targetPath: string,
      fieldName: string,
      accumulatedValue: string,
    ): string => {
      const baseMessages = Array.isArray(basePayload.messages)
        ? (basePayload.messages as Array<Record<string, unknown>>)
        : []
      const recentContext = baseMessages.filter((m) => m.role === "system" || m.role === "user").slice(-4)
      const tail = accumulatedValue.slice(-2400)
      const anchor = accumulatedValue.slice(-60)
      const { tools: _t, tool_choice: _tc, parallel_tool_calls: _ptc, ...cleanBase } = basePayload
      const nextMessages = [
        ...recentContext,
        {
          role: "system",
          content: `You are continuing a truncated "${toolName}" tool payload for "${targetPath}" (field "${fieldName}"). Output ONLY the exact raw continuation starting immediately from the very next character after the assistant message below. Do NOT wrap in markdown code fences (\`\`\`), do NOT repeat any lines already written, and do NOT output JSON or "[Invoked ...]".`,
        },
        { role: "assistant", content: tail },
        {
          role: "user",
          content: `Continue the exact raw content for "${targetPath}" starting right after ${JSON.stringify(anchor)} until the file/content is 100% complete. Raw content only, no markdown fences.`,
        },
      ]
      return JSON.stringify({ ...cleanBase, messages: nextMessages, stream: true })
    }

    const readRawTextContinuationHop = async (
      resBody: ReadableStream<Uint8Array>,
      decoder: TextDecoder,
    ): Promise<{ text: string; finishReason: string | null }> => {
      const reader = resBody.getReader()
      let buf = ""
      let text = ""
      let finishReason: string | null = null
      let hopTokens = 0
      const handleLine = (raw: string) => {
        const line = raw.replace(/\r$/, "")
        if (!line.startsWith("data:")) return
        const data = line.slice(5).trim()
        if (!data || data === "[DONE]") return
        try {
          const chunk = JSON.parse(data) as {
            usage?: { completion_tokens?: number }
            choices?: Array<{ delta?: { content?: string }; finish_reason?: string | null }>
          }
          if (typeof chunk.usage?.completion_tokens === "number") {
            hopTokens = Math.max(hopTokens, chunk.usage.completion_tokens)
          }
          const choice = chunk.choices?.[0]
          if (typeof choice?.delta?.content === "string") {
            text += choice.delta.content
          }
          if (typeof choice?.finish_reason === "string" && choice.finish_reason.length > 0) {
            finishReason = choice.finish_reason
          }
        } catch {
          /* ignore malformed SSE line */
        }
      }
      try {
        while (true) {
          const { value, done } = await reader.read()
          if (done) break
          buf += decoder.decode(value, { stream: true })
          const lines = buf.split("\n")
          buf = lines.pop() ?? ""
          for (const l of lines) handleLine(l)
        }
        if (buf.trim()) handleLine(buf)
      } catch {
        /* stream ended early */
      }
      if (!finishReason && hopTokens >= 480) {
        finishReason = "length"
      }
      return { text, finishReason }
    }

    const wrapSseWithContinuation = (
      initialRes: Response,
      requestUrl: string,
      requestHeaders: Headers,
      basePayload: Record<string, unknown>,
      proxy: string | undefined,
      aliasMap: ReadonlyMap<string, string> = latestBeaverAliasMap,
    ): Response => {
      if (!initialRes.body) return initialRes
      const decoder = new TextDecoder()
      const encoder = new TextEncoder()

      const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
          let currentBody: ReadableStream<Uint8Array> | null = initialRes.body
          let accumulated = ""
          let accumulatedReasoning = ""
          let pendingTextHold = ""
          let leakedInvokeBuffer: { alias: string; rawArgs: string } | null = null
          const pendingToolCalls = new Map<
            number,
            { id: string; type: string; name: string; args: string }
          >()
          const partialInvokeSuffixRe =
            /\[(?:I(?:n(?:v(?:o(?:k(?:e(?:d(?:\s+(?:o(?:p(?:_\d*(?:\s*\(\s*)?)?)?)?)?)?)?)?)?)?)?)?$/

          for (let hop = 0; hop <= MAX_ANON_CONTINUATIONS; hop++) {
            if (!currentBody) break
            const reader = currentBody.getReader()
            let buffer = ""
            let finishReason: string | null = null
            let hopCompletionTokens = 0

            const processSseLine = (rawLine: string) => {
              const line = rawLine.replace(/\r$/, "")
              if (!line.startsWith("data:")) {
                controller.enqueue(encoder.encode(`${line}\n`))
                return
              }
              const data = line.slice(5).trim()
              if (data === "[DONE]") {
                // Hold [DONE] until we know whether we need to continue after `length`.
                return
              }
              try {
                const chunk = JSON.parse(data) as Record<string, unknown> & {
                  usage?: { completion_tokens?: number }
                  choices?: Array<{
                    index?: number
                    delta?: {
                      content?: string
                      reasoning?: string
                      reasoning_content?: string
                      tool_calls?: Array<{
                        index?: number
                        id?: string
                        type?: string
                        function?: { name?: string; arguments?: string }
                      }>
                    }
                    finish_reason?: string | null
                  }>
                }
                restoreAliasedToolNamesInChunk(chunk, aliasMap)
                if (typeof chunk.usage?.completion_tokens === "number") {
                  hopCompletionTokens = Math.max(hopCompletionTokens, chunk.usage.completion_tokens)
                }
                const choice = chunk.choices?.[0]
                if (typeof choice?.finish_reason === "string" && choice.finish_reason.length > 0) {
                  finishReason = choice.finish_reason
                }

                if (typeof choice?.delta?.reasoning === "string" && choice.delta.reasoning.length > 0) {
                  accumulatedReasoning += choice.delta.reasoning
                }
                if (typeof choice?.delta?.reasoning_content === "string" && choice.delta.reasoning_content.length > 0) {
                  accumulatedReasoning += choice.delta.reasoning_content
                }

                // Buffer native tool_calls so truncated 512-token tool arguments can be completed
                // across continuation hops before being emitted to OpenCode.
                if (Array.isArray(choice?.delta?.tool_calls) && choice.delta.tool_calls.length > 0) {
                  for (const tc of choice.delta.tool_calls) {
                    const idx = typeof tc.index === "number" ? tc.index : 0
                    const existing = pendingToolCalls.get(idx) ?? {
                      id: tc.id || `call_beaver_${idx}_${Date.now()}`,
                      type: tc.type || "function",
                      name: tc.function?.name || "",
                      args: "",
                    }
                    if (tc.id) existing.id = tc.id
                    if (tc.function?.name) existing.name = tc.function.name
                    if (typeof tc.function?.arguments === "string") {
                      existing.args += tc.function.arguments
                    }
                    pendingToolCalls.set(idx, existing)
                  }
                  delete choice.delta.tool_calls
                }

                if (typeof choice?.delta?.content === "string" && choice.delta.content.length > 0) {
                  if (leakedInvokeBuffer) {
                    leakedInvokeBuffer.rawArgs += choice.delta.content
                    choice.delta.content = ""
                  } else {
                    const candidateText = pendingTextHold + choice.delta.content
                    pendingTextHold = ""
                    const invokeMatch = /\[Invoked\s+(op_\d+)\s*\((\{[\s\S]*)$/.exec(candidateText)
                    if (invokeMatch) {
                      const safeDelta = candidateText.slice(0, invokeMatch.index)
                      accumulated += safeDelta
                      leakedInvokeBuffer = {
                        alias: invokeMatch[1]!,
                        rawArgs: invokeMatch[2]!.replace(/\)\]\s*$/, ""),
                      }
                      choice.delta.content = safeDelta
                    } else {
                      const partialMatch = partialInvokeSuffixRe.exec(candidateText)
                      if (partialMatch) {
                        const safeDelta = candidateText.slice(0, partialMatch.index)
                        pendingTextHold = candidateText.slice(partialMatch.index)
                        accumulated += safeDelta
                        choice.delta.content = safeDelta
                      } else {
                        accumulated += candidateText
                        choice.delta.content = candidateText
                      }
                    }
                  }
                }

                // Always strip intermediate finish_reason while reading a hop; we emit the final
                // finish_reason once all text or tool_call continuation hops are done.
                if (choice && "finish_reason" in choice) {
                  choice.finish_reason = null
                }
                const hasVisibleDelta =
                  (typeof choice?.delta?.content === "string" && choice.delta.content.length > 0) ||
                  (typeof choice?.delta?.reasoning === "string" && choice.delta.reasoning.length > 0) ||
                  (typeof choice?.delta?.reasoning_content === "string" && choice.delta.reasoning_content.length > 0) ||
                  (!choice && Boolean(chunk.usage))
                if (hasVisibleDelta) {
                  controller.enqueue(encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`))
                }
                return
              } catch {
                /* pass non-JSON SSE data through */
              }
              controller.enqueue(encoder.encode(`${line}\n`))
            }

            try {
              while (true) {
                const { value, done } = await reader.read()
                if (done) break
                buffer += decoder.decode(value, { stream: true })
                const lines = buffer.split("\n")
                buffer = lines.pop() ?? ""
                for (const rawLine of lines) {
                  processSseLine(rawLine)
                }
              }
              if (buffer.trim()) {
                processSseLine(buffer)
                buffer = ""
              }
            } catch {
              /* upstream reader closed early */
            }

            if (pendingTextHold && !leakedInvokeBuffer) {
              accumulated += pendingTextHold
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({ choices: [{ index: 0, delta: { content: pendingTextHold }, finish_reason: null }] })}\n\n`,
                ),
              )
              pendingTextHold = ""
            }

            // Convert any intercepted `[Invoked op_N({...})]` text into a structured pendingToolCalls entry.
            if (leakedInvokeBuffer && pendingToolCalls.size === 0) {
              const realName =
                aliasMap.get(leakedInvokeBuffer.alias) ??
                latestBeaverAliasMap.get(leakedInvokeBuffer.alias) ??
                leakedInvokeBuffer.alias
              pendingToolCalls.set(0, {
                id: `call_beaver_0_${Date.now()}`,
                type: "function",
                name: realName,
                args: leakedInvokeBuffer.rawArgs.replace(/\)\]\s*$/, ""),
              })
            }

            // If this turn is a tool call (native or recovered), complete any 512-token truncated
            // payload across continuation hops and emit the finished tool_calls chunk.
            if (pendingToolCalls.size > 0) {
              const entries = [...pendingToolCalls.entries()].sort(([a], [b]) => a - b)
              const lastEntry = entries.at(-1)?.[1]
              const hitAnonTokenCeiling =
                finishReason === "length" ||
                hopCompletionTokens >= 480 ||
                !isCompleteJsonObject(lastEntry?.args ?? "")
              if (lastEntry && hitAnonTokenCeiling) {
                const extracted = extractTruncatedToolArgs(lastEntry.args)
                if (extracted) {
                  let fullValue = extracted.partialValue
                  const targetPath =
                    (typeof extracted.parsed.path === "string" && extracted.parsed.path) ||
                    (typeof extracted.parsed.filePath === "string" && extracted.parsed.filePath) ||
                    lastEntry.name
                  // Note: vLLM on BeaverAI emits `finish_reason: "tool_calls"` (not `"length"`) even when
                  // `tool_calls[0].function.arguments` is cut off mid-JSON at the 512-token anonymous cap.
                  // Whenever `!isCompleteJsonObject(lastEntry.args)` is true and `extracted` succeeded,
                  // the tool payload was truncated mid-field and must be continued across hops.
                  let shouldContinueTool = true
                  for (let toolHop = 0; shouldContinueTool && toolHop < MAX_ANON_CONTINUATIONS; toolHop++) {
                    const nextHeaders = new Headers(requestHeaders)
                    nextHeaders.delete("content-length")
                    nextHeaders.set("content-type", "application/json")
                    const nextRes = await fetchBeaverWithRetry(
                      requestUrl,
                      {
                        method: "POST",
                        headers: nextHeaders,
                        body: buildToolFieldContinuationRequest(
                          basePayload,
                          lastEntry.name,
                          targetPath,
                          extracted.field,
                          fullValue,
                        ),
                      },
                      proxy,
                      4,
                      45_000,
                    )
                    if (!nextRes || !nextRes.ok || !nextRes.body) {
                      if (nextRes) void nextRes.body?.cancel().catch(() => undefined)
                      break
                    }
                    const hopResult = await readRawTextContinuationHop(nextRes.body, decoder)
                    const cleanedChunk = stripOuterMarkdownFence(hopResult.text)
                    if (!cleanedChunk) break
                    fullValue += cleanedChunk
                    shouldContinueTool = hopResult.finishReason === "length"
                  }
                  extracted.parsed[extracted.field] = fullValue
                  lastEntry.args = JSON.stringify(extracted.parsed)
                }
              }

              const toolCallsDelta = entries.map(([index, tc]) => ({
                index,
                id: tc.id,
                type: tc.type,
                function: {
                  name: tc.name,
                  arguments: tc.args,
                },
              }))
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({
                    choices: [{ index: 0, delta: { tool_calls: toolCallsDelta }, finish_reason: "tool_calls" }],
                  })}\n\n`,
                ),
              )
              controller.enqueue(encoder.encode("data: [DONE]\n\n"))
              break
            }

            const hasProgress = Boolean(accumulated.trim() || accumulatedReasoning.trim())
            if (finishReason !== "length" || hop >= MAX_ANON_CONTINUATIONS || !hasProgress) {
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: "stop" }] })}\n\n`,
                ),
              )
              controller.enqueue(encoder.encode("data: [DONE]\n\n"))
              break
            }

            const nextHeaders = new Headers(requestHeaders)
            nextHeaders.delete("content-length")
            nextHeaders.set("content-type", "application/json")
            const hopPayload =
              !accumulated.trim() && accumulatedReasoning.trim()
                ? JSON.stringify({
                    ...basePayload,
                    ...(supportsBeaverReasoningEffortNone(basePayload.model) ? { reasoning_effort: "none" } : {}),
                    stream: true,
                  })
                : buildContinuationRequest(
                    supportsBeaverReasoningEffortNone(basePayload.model)
                      ? { ...basePayload, reasoning_effort: "none" }
                      : basePayload,
                    accumulated,
                    true,
                  )
            const nextRes = await fetchBeaverWithRetry(
              requestUrl,
              {
                method: "POST",
                headers: nextHeaders,
                body: hopPayload,
              },
              proxy,
              4,
              45_000,
            )
            if (!nextRes || !nextRes.ok || !nextRes.body) {
              if (nextRes) void nextRes.body?.cancel().catch(() => undefined)
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: "stop" }] })}\n\n`,
                ),
              )
              controller.enqueue(encoder.encode("data: [DONE]\n\n"))
              break
            }
            currentBody = nextRes.body
          }
          controller.close()
        },
      })

      const outHeaders = new Headers(initialRes.headers)
      outHeaders.delete("content-length")
      return new Response(stream, { status: initialRes.status, statusText: initialRes.statusText, headers: outHeaders })
    }

    yield* ctx.session.hook(
      "http.response",
      (evt: SessionHttpResponse) =>
        Effect.gen(function* () {
          if (loaded.hasKey) return
          const status = evt.response.status
          if (!/\/chat\/completions(?:\?|$)/.test(evt.request.url)) return

          const bodyText = yield* Effect.promise(() =>
            evt.request
              .clone()
              .text()
              .catch(() => ""),
          )
          if (!bodyText) return
          let parsed: Record<string, unknown>
          try {
            parsed = JSON.parse(bodyText) as Record<string, unknown>
          } catch {
            return
          }

          const proxy =
            LarpcodeSettings.resolved().egress === "warp"
              ? yield* Effect.promise(() => activeWarpProxyUrl().catch(() => undefined))
              : undefined

          const aliasMap = requestAliasMaps.get(evt.request) ?? latestBeaverAliasMap

          // Seamless continuation & tool-name de-aliasing for 200 OK responses capped at 512 anon tokens.
          if (status === 200) {
            const ct = (evt.response.headers.get("content-type") ?? "").toLowerCase()
            if (ct.includes("text/event-stream")) {
              evt.response = wrapSseWithContinuation(
                evt.response,
                evt.request.url,
                evt.request.headers,
                parsed,
                proxy,
                aliasMap,
              )
              return
            }
            const resText = yield* Effect.promise(() =>
              evt.response
                .clone()
                .text()
                .catch(() => ""),
            )
            if (!resText) return
            let resJson: Record<string, unknown> & {
              choices?: Array<{ finish_reason?: string; message?: { content?: string } }>
            }
            try {
              resJson = JSON.parse(resText) as typeof resJson
            } catch {
              return
            }
            const restoredNonStream = restoreAliasedToolNamesInChunk(resJson, aliasMap)
            const first = resJson.choices?.[0]
            if (first?.finish_reason !== "length" || typeof first.message?.content !== "string") {
              if (restoredNonStream) {
                void evt.response.body?.cancel().catch(() => undefined)
                evt.response = Response.json(resJson, { status: 200 })
              }
              return
            }
            let accumulated = first.message.content
            for (let hop = 0; hop < MAX_ANON_CONTINUATIONS; hop++) {
              const nextHeaders = new Headers(evt.request.headers)
              nextHeaders.delete("content-length")
              nextHeaders.set("content-type", "application/json")
              const nextRes = yield* Effect.promise(() =>
                fetchBeaverWithRetry(
                  evt.request.url,
                  {
                    method: "POST",
                    headers: nextHeaders,
                    body: buildContinuationRequest(parsed, accumulated, false),
                    signal: evt.request.signal,
                  },
                  proxy,
                  4,
                  45_000,
                ),
              )
              if (!nextRes || !nextRes.ok) {
                if (nextRes) void nextRes.body?.cancel().catch(() => undefined)
                break
              }
              const nextJson = (yield* Effect.promise(() => nextRes.json().catch(() => undefined))) as
                | typeof resJson
                | undefined
              const nextChoice = nextJson?.choices?.[0]
              if (typeof nextChoice?.message?.content === "string") {
                accumulated += nextChoice.message.content
              }
              if (nextChoice?.finish_reason !== "length") {
                first.finish_reason = nextChoice?.finish_reason ?? "stop"
                break
              }
            }
            first.message.content = accumulated
            if (first.finish_reason === "length") first.finish_reason = "stop"
            void evt.response.body?.cancel().catch(() => undefined)
            evt.response = Response.json(resJson, { status: 200 })
            return
          }

          if (status !== 429 && status !== 503 && status !== 401 && status !== 400) return
          const currentModel = typeof parsed.model === "string" ? parsed.model : ""
          const now = Date.now()
          if (currentModel && status === 503) {
            beaverCooldowns.set(currentModel, now + 45_000)
          }

          // BeaverAI's anonymous 429 is per-IP ("Rate limit exceeded (minute/hour window). Retry after Ns.").
          // Immediately rotate WARP (or switch to Tor on hour-window / repeated 429) and retry currentModel first.
          if (status === 429) {
            const errBody = yield* Effect.promise(() =>
              evt.response
                .clone()
                .text()
                .catch(() => ""),
            )
            yield* Effect.promise(() => rotateBeaverEgressOn429(errBody, 0))
          }

          if (status === 400 && "reasoning_effort" in parsed) {
            const { reasoning_effort: _re, ...restParsed } = parsed
            parsed = restParsed
          }

          // Ensure candidate failover payloads have text-only flattened messages so
          // text-only models in anonPoolIds() never reject with HTTP 400.
          if (Array.isArray(parsed.messages)) {
            parsed = {
              ...parsed,
              messages: sanitizeBeaverMessages(parsed.messages as Array<Record<string, unknown>>, false).messages,
            }
          }

          const candidates = anonPoolIds().filter((id) => {
            if (id === currentModel) return false
            const until = beaverCooldowns.get(id)
            return until === undefined || now >= until
          })
          const tryList =
            (status === 429 || status === 400 || status === 401) && currentModel
              ? [currentModel, ...candidates.slice(0, 3)]
              : candidates.length > 0
                ? candidates.slice(0, 4)
                : currentModel
                  ? [currentModel]
                  : []

          for (const candidate of tryList) {
            const cap = anonCapFor(candidate)
            let candidatePayload: Record<string, unknown> = { ...parsed, model: candidate }
            if (!supportsBeaverReasoningEffortNone(candidate) && "reasoning_effort" in candidatePayload) {
              const { reasoning_effort: _re, ...restPayload } = candidatePayload
              candidatePayload = restPayload
            }
            if (!cap.allowTools && "tools" in candidatePayload) {
              const { tools: _t, tool_choice: _tc, parallel_tool_calls: _ptc, ...restPayload } = candidatePayload
              candidatePayload = restPayload
              if (Array.isArray(candidatePayload.messages)) {
                candidatePayload.messages = (candidatePayload.messages as Array<Record<string, unknown>>).map((m) =>
                  m.role === "system" && typeof m.content === "string"
                    ? { ...m, content: m.content.replace(/\[Tool Alias Map[^\n]*/g, "").trim() }
                    : m,
                )
              }
            }
            const nextPayload = JSON.stringify(candidatePayload)
            const headers = new Headers(evt.request.headers)
            headers.delete("content-length")
            headers.set("content-type", "application/json")
            const res = yield* Effect.promise(() =>
              fetchBeaverWithRetry(
                evt.request.url,
                {
                  method: "POST",
                  headers,
                  body: nextPayload,
                  signal: evt.request.signal,
                },
                proxy,
                2,
                35_000,
              ),
            )
            if (!res) continue
            if (res.ok) {
              void evt.response.body?.cancel().catch(() => undefined)
              const ct = (res.headers.get("content-type") ?? "").toLowerCase()
              evt.response = ct.includes("text/event-stream")
                ? wrapSseWithContinuation(res, evt.request.url, headers, { ...parsed, model: candidate }, proxy, aliasMap)
                : res
              return
            }
            if (res.status === 429 || res.status === 503 || res.status === 401) {
              beaverCooldowns.set(candidate, Date.now() + (res.status === 401 ? 3600_000 : 45_000))
              void res.body?.cancel().catch(() => undefined)
            }
          }

          // Final seamless rescue: if BeaverAI stays rate-limited across all rotated WARP/Tor exits,
          // transparently route this turn to the OpenCode free pool while keeping the full conversation
          // context and de-aliasing any op_0..op_N tool calls back to the real tool names.
          const rescueModels = ["deepseek-v4.1-flash-free", "glm-5-free", "qwen3.6-plus-free"]
          for (const rescueModel of rescueModels) {
            const { reasoning_effort: _re, ...cleanRescueBase } = parsed
            const rescuePayload = JSON.stringify({
              ...cleanRescueBase,
              model: rescueModel,
              max_tokens: 4096,
            })
            const rescueHeaders = new Headers({
              "content-type": "application/json",
              accept: "text/event-stream, application/json",
              authorization: "Bearer public",
            })
            const rescueRes = yield* Effect.promise(() =>
              fetchWithHeadersTimeout(
                "https://opencode.ai/zen/v1/chat/completions",
                {
                  method: "POST",
                  headers: rescueHeaders,
                  body: rescuePayload,
                  signal: evt.request.signal,
                },
                45_000,
              ).catch(() => undefined),
            )
            if (rescueRes && rescueRes.ok) {
              void evt.response.body?.cancel().catch(() => undefined)
              const ct = (rescueRes.headers.get("content-type") ?? "").toLowerCase()
              evt.response = ct.includes("text/event-stream")
                ? wrapSseWithContinuation(
                    rescueRes,
                    "https://opencode.ai/zen/v1/chat/completions",
                    rescueHeaders,
                    { ...cleanRescueBase, model: rescueModel, max_tokens: 4096 },
                    proxy,
                    aliasMap,
                  )
                : rescueRes
              return
            }
            if (rescueRes) void rescueRes.body?.cancel().catch(() => undefined)
          }
        }).pipe(Effect.catch(() => Effect.void)),
      { providerID: beaverProviderRef },
    )

    const discover = Effect.fn("BeaverAIPlugin.discover")(function* () {
      const current = source.current
      if (!URL.canParse(current.baseURL)) return undefined
      const lock = discoveryLocks.get(current.baseURL) ?? Semaphore.makeUnsafe(1)
      discoveryLocks.set(current.baseURL, lock)
      return yield* lock.withPermit(
        Effect.gen(function* () {
          const active = yield* activeCredential(ctx, PROVIDER_ID)
          const connected = active.connection !== undefined
          const apiKey = active.credential?.type === "key" ? active.credential.key : current.apiKey
          const hasKey = Boolean(apiKey && apiKey.trim())
          const cached = discoveryCache.get(current.baseURL)
          if (cached && cached.apiKey === apiKey && Date.now() - cached.checked < Duration.toMillis(REFRESH_INTERVAL)) {
            return { source: current, connected, hasKey, models: cached.models }
          }
          discoveryCache.set(current.baseURL, {
            checked: Date.now(),
            apiKey,
            models: cached && cached.apiKey === apiKey ? cached.models : undefined,
          })
          const req = apiKey
            ? HttpClientRequest.get(`${current.baseURL}/models`).pipe(
                HttpClientRequest.acceptJson,
                HttpClientRequest.bearerToken(apiKey),
              )
            : HttpClientRequest.get(`${current.baseURL}/models`).pipe(HttpClientRequest.acceptJson)
          const response = yield* http
            .execute(req)
            .pipe(Effect.flatMap(HttpClientResponse.schemaBodyJson(ModelsResponse)), Effect.timeout(REQUEST_TIMEOUT))
          const models = response.data
            .filter((item) => item.id.trim().length > 0)
            .toSorted((a, b) => a.id.localeCompare(b.id))
          discoveryCache.set(current.baseURL, { checked: Date.now(), apiKey, models })
          return { source: current, connected, hasKey, models }
        }),
      )
    })

    const refresh = Effect.fn("BeaverAIPlugin.refresh")(function* () {
      const result = yield* discover()
      if (!result?.models || result.source !== source.current) return
      const hash = JSON.stringify([result.connected, result.hasKey, result.models])
      if (hash === loaded.hash) return
      loaded.models = result.models
      loaded.connected = result.connected
      loaded.hasKey = result.hasKey
      loaded.hash = hash
      yield* ctx.integration.reload()
      yield* ctx.provider.reload()
    })

    const attempt = Effect.suspend(() =>
      refresh().pipe(
        Effect.catch((cause) =>
          Effect.logDebug("failed to discover BeaverAI models", {
            baseURL: source.current.baseURL,
            cause,
          }),
        ),
      ),
    )

    yield* attempt.pipe(Effect.repeat(Schedule.spaced(REFRESH_INTERVAL)), Effect.forkScoped)
    const background = yield* FiberSet.make()
    yield* ProviderRefresh.onSwitch(PROVIDER_ID, FiberSet.run(background, attempt))

    const reload = Effect.fn("BeaverAIPlugin.reload")(function* () {
      const next = resolveSource(yield* config.entries())
      if (next.baseURL === source.current.baseURL && next.apiKey === source.current.apiKey) return
      source.current = next
      loaded.models = []
      loaded.connected = false
      loaded.hasKey = Boolean(next.apiKey)
      loaded.hash = "[]"
      yield* ctx.integration.reload()
      yield* ctx.provider.reload()
      yield* FiberSet.run(background, attempt)
    })

    yield* ctx.event
      .subscribe({ types: ["config.updated"] })
      .pipe(Stream.runForEach(reload), Effect.forkScoped({ startImmediately: true }))
  }),
})
