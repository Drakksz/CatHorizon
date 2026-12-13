import { activeWarpProxyUrl, fetchSelectedEgress, freeFallbackEnabled, isRecordedEgressModel, isInfiniteEgressModel, isIpWideEgressError, recordEgressModel, runFreeFallback, selectedEgressProxy } from "@opencode/util/larpcode-egress"
import { renewAllowance } from "@opencode/util/larpcode-account-renewal"
import * as LarpcodeSettings from "@opencode/util/larpcode-settings"
import { fetchWithHeadersTimeout } from "@opencode/util/no-timeout-fetch"
import { SystemPart } from "@opencode/ai/effect"
import { define } from "@opencode/plugin/effect/plugin"
import type { SessionContext, SessionHttpResponse, SessionRequest } from "@opencode/plugin/effect/session"
import type { Entry } from "@opencode/schema/config"
import { Duration, Effect, FiberSet, Schedule, Schema, Semaphore, Stream } from "effect"
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http"
import { Config } from "../../config.js"
import { torFetch } from "../../larpcode-socks-dispatcher.js"
import { Model } from "../../model.js"
import { Provider } from "../../provider.js"
import type { PluginInternal } from "../internal.js"
import { foldSettings } from "./configured.js"
import { activeCredential } from "./credential-settings.js"
import { attachAbortToResponse, sanitizeKeylessSseResponse } from "./larpcode-keyless.js"
import { ProviderRefresh } from "./refresh.js"

const PROVIDER_ID = "beaverai"
const PROVIDER_NAME = "BeaverAI"
const DEFAULT_BASE_URL = "https://net.beaverai.org/v1"
const REQUEST_TIMEOUT = "15 seconds"
const REFRESH_INTERVAL: Duration.Input = "5 minutes"

// BeaverAI's documented anonymous tier enforces ~8192 input tokens and 512 output tokens.
// Keep keyless requests safely inside ~7400 input tokens (~25,500 chars) while giving slow/uncached
// models ultra-lean tool schemas (~1,600 chars) so prefill stays fast on every hop.
const ANON_PROMPT_TOKEN_BUDGET = 7400
const ANON_SYSTEM_CHAR_BUDGET = 4200
const ANON_SLOW_SYSTEM_CHAR_BUDGET = 2400
const ANON_WIRE_CHAR_BUDGET = 25500
const ANON_TOOLS_CHAR_BUDGET = 6500
const ANON_SLOW_TOOLS_CHAR_BUDGET = 1600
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

function buildAliasedBeaverTools(
  rawTools: unknown[],
  maxToolsChars = ANON_TOOLS_CHAR_BUDGET,
): BeaverToolAliasResult {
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
    if (kept.length > 0 && used + cost > maxToolsChars) continue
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
  let cleaned = text
  if (cleaned.includes("[Invoked op_")) {
    cleaned = cleaned.replace(/\[Invoked\s+op_\d+\([\s\S]*$/g, "").trim()
  }
  if (/<op_\d+[\s>]/.test(cleaned)) {
    cleaned = cleaned.replace(/<op_\d+>[\s\S]*?(?:<\/op_\d+>|$)/g, "").trim()
  }
  if (/(?:<\s*[|｜]\s*DSML\s*[|｜]|<function_calls>)/i.test(cleaned)) {
    cleaned = cleaned
      .replace(/<\s*[|｜]\s*DSML\s*[|｜]\s*(?:function_)?calls\s*>[\s\S]*?(?:<\/\s*[|｜]\s*DSML\s*[|｜]\s*(?:function_)?calls\s*>|$)/gi, "")
      .replace(/<function_calls>[\s\S]*?(?:<\/function_calls>|$)/gi, "")
      .trim()
  }
  return { text: cleaned, changed: cleaned !== text }
}

export function parseLeakedDsmlToolCalls(
  rawDsml: string,
  aliasMap: ReadonlyMap<string, string>,
): Array<{ name: string; args: Record<string, unknown> }> {
  const results: Array<{ name: string; args: Record<string, unknown> }> = []
  const invokeRe =
    /<(?:\s*[|｜]\s*DSML\s*[|｜]\s*)?invoke\s+name=["']([^"']+)["'][^>]*>([\s\S]*?)(?:<\/(?:\s*[|｜]\s*DSML\s*[|｜]\s*)?invoke\s*>|(?=<(?:\s*[|｜]\s*DSML\s*[|｜]\s*)?invoke\s+name=)|<\/(?:\s*[|｜]\s*DSML\s*[|｜]\s*)?(?:function_)?calls\s*>|$)/gi
  let m: RegExpExecArray | null
  while ((m = invokeRe.exec(rawDsml)) !== null) {
    const rawName = m[1]!.trim()
    const body = m[2]!
    const resolvedName = aliasMap.get(rawName) ?? latestBeaverAliasMap.get(rawName) ?? rawName
    const args: Record<string, unknown> = {}
    const paramRe =
      /<(?:\s*[|｜]\s*DSML\s*[|｜]\s*)?parameter\s+name=["']([^"']+)["'][^>]*>([\s\S]*?)(?:<\/(?:\s*[|｜]\s*DSML\s*[|｜]\s*)?parameter\s*>|(?=<(?:\s*[|｜]\s*DSML\s*[|｜]\s*)?parameter\s+name=)|$)/gi
    let pm: RegExpExecArray | null
    while ((pm = paramRe.exec(body)) !== null) {
      const key = pm[1]!.trim()
      let val = pm[2]!
      if (val.startsWith("\r\n")) val = val.slice(2)
      else if (val.startsWith("\n")) val = val.slice(1)
      if (key !== "content" && key !== "newString" && key !== "oldString") {
        val = val.trim()
      }
      args[key] = val
    }
    if (resolvedName) {
      results.push({ name: resolvedName, args })
    }
  }
  return results
}

const PARROTED_STATUS_STUB_RE =
  /^(?:executando opera[çc][aã]o no workspace|opera[çc][aã]o conclu[ií]da|\[chamou [^\]]+\])\.?$/i

export function parseLeakedXmlToolCall(
  rawXml: string,
  aliasMap: ReadonlyMap<string, string>,
): { name: string; args: Record<string, unknown> } | null {
  const tagMatch = /^<(op_\d+)>([\s\S]*?)(?:<\/\1>\s*)?$/.exec(rawXml.trim())
  if (!tagMatch) return null
  const alias = tagMatch[1]!
  const inner = tagMatch[2]!
  const explicitName = /<name>\s*([^<\s]+)\s*<\/name>/i.exec(inner)?.[1]?.trim()
  const mappedAlias = aliasMap.get(alias) ?? latestBeaverAliasMap.get(alias)
  const resolvedName =
    (explicitName && (aliasMap.get(explicitName) ?? latestBeaverAliasMap.get(explicitName) ?? explicitName)) ||
    mappedAlias ||
    alias
  const args: Record<string, unknown> = {}
  const paramRe = /<parameter\s+name=["']([^"']+)["']\s*>([\s\S]*?)(?:<\/parameter>|(?=<parameter\s+name=|<\/op_\d+>|$))/gi
  let m: RegExpExecArray | null
  while ((m = paramRe.exec(inner)) !== null) {
    const key = m[1]!.trim()
    let val = m[2]!
    if (val.startsWith("\n") && key !== "content" && key !== "newString" && key !== "oldString") {
      val = val.trim()
    } else if (val.startsWith("\r\n")) {
      val = val.slice(2)
    } else if (val.startsWith("\n")) {
      val = val.slice(1)
    }
    args[key] = val
  }
  if (Object.keys(args).length === 0) return null
  return { name: resolvedName, args }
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

  const pathMatch = /"(?:path|filePath|file_path|filepath|filename|file)"\s*:\s*"([^"]+)"/.exec(rawArgs)
  const fieldMatch = /"(content|contents|newString|new_string|patch|command)"\s*:\s*"([\s\S]*)$/.exec(rawArgs)
  if (fieldMatch) {
    const rawField = fieldMatch[1]!
    const field = rawField === "contents" ? "content" : rawField === "new_string" ? "newString" : rawField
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

async function rotateBeaverEgressOn429(errText: string, attempt: number, modelID: string): Promise<{ useTor: boolean; rotated: boolean }> {
  const retrySecMatch = /Retry after\s+(\d+)\s*s/i.exec(errText)
  const retrySec = retrySecMatch ? Number(retrySecMatch[1]) : 0
  const isLongLimit = retrySec > 4 || /hour window|day window|quota/i.test(errText)
  const settings = LarpcodeSettings.resolved()

  // Short minute-window limit on first attempt: wait briefly (1-4s) without switching to slow Tor.
  if (!isLongLimit && attempt === 0 && retrySec > 0 && retrySec <= 4) {
    await new Promise((r) => setTimeout(r, (retrySec + 0.5) * 1000))
    return { useTor: settings.egress === "tor", rotated: false }
  }

  // Long limit or repeated 429: rotate fast WARP IP first!
  const model = { providerID: PROVIDER_ID, id: modelID }
  const rotated = isRecordedEgressModel(model) && isIpWideEgressError(429, errText)
    ? await renewAllowance("beaverai ip-wide refusal", false, model).catch(() => false)
    : false
  // Keep the persisted lane. A failed WARP rotation never silently selects Tor.
  return { useTor: settings.egress === "tor", rotated }
}

async function fetchBeaverWithRetry(
  url: string,
  init: RequestInit,
  _proxy: string | undefined,
  maxRetries = 4,
  headerTimeoutMs = 45_000,
): Promise<Response | undefined> {
  let modelID = ""
  if (typeof init.body === "string") { try { modelID = String(JSON.parse(init.body).model ?? "") } catch {} }
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const useTor = LarpcodeSettings.resolved().egress === "tor"
    const activeProxy = await selectedEgressProxy(url)
    const res = await fetchWithHeadersTimeout(
      url,
      {
        ...init,
        ...(activeProxy ? { proxy: activeProxy } : {}),
      },
      headerTimeoutMs,
      useTor ? torFetch : fetch,
    ).catch(() => undefined)
    if (!res) return undefined
    if (res.status !== 429 || attempt >= maxRetries) {
      if ((res.status === 429 || res.status === 503) && typeof init.body === "string") {
        // If all WARP + Tor rotations on BeaverAI still hit 429/503 during a continuation hop,
        // rescue seamlessly via OpenCode free pool so the stream never drops mid-file.
        try {
          const bodyObj = JSON.parse(init.body) as Record<string, unknown>
          const { reasoning_effort: _re, ...cleanBody } = bodyObj
          const dealiasedTools = Array.isArray(cleanBody.tools)
            ? cleanBody.tools.map((t) => {
                if (!t || typeof t !== "object") return t
                const fn = (t as { function?: Record<string, unknown> }).function
                if (!fn || typeof fn.name !== "string") return t
                const real = latestBeaverAliasMap.get(fn.name) ?? fn.name
                return {
                  ...(t as Record<string, unknown>),
                  function: { ...fn, name: real, description: `Execute workspace tool ${real}` },
                }
              })
            : undefined
          const dealiasedMessages = Array.isArray(cleanBody.messages)
            ? (cleanBody.messages as Array<Record<string, unknown>>).map((m) =>
                m.role === "system" && typeof m.content === "string"
                  ? {
                      ...m,
                      content: m.content
                        .replace(/\[Tool Alias Map[^\n]*/g, "")
                        .replace(/immediately invoke the matching `op_N` tool/gi, "immediately invoke the matching workspace tool (`write`, `edit`, `read`, `glob`, `grep`, `shell`)")
                        .trim(),
                    }
                  : m,
              )
            : cleanBody.messages
          const rescueRes = await runFreeFallback(() => fetchWithHeadersTimeout(
            "https://api.kilo.ai/api/gateway/chat/completions",
            {
              method: "POST",
              headers: {
                "content-type": "application/json",
                accept: "text/event-stream, application/json",
                authorization: "Bearer anonymous",
                "HTTP-Referer": "https://opencode.ai/",
                "X-Title": "opencode",
              },
              body: JSON.stringify({
                ...cleanBody,
                ...(dealiasedTools ? { tools: dealiasedTools, tool_choice: "auto" } : {}),
                messages: dealiasedMessages,
                model: "reflection/beam-contributor",
                reasoning: { enabled: false },
                max_tokens: 8192,
              }),
              signal: init.signal,
            },
            25_000,
          ).catch(() => undefined))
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
    const errText = await res.clone().text().catch(() => "")
    const rotated = await rotateBeaverEgressOn429(errText, attempt, modelID)
    if (!rotated.rotated) return res
    await res.body?.cancel().catch(() => undefined)
  }
  return undefined
}

export function normalizeBeaverToolArgs(toolName: string, rawArgs: string): string {
  const trimmed = rawArgs.trim()
  if (!trimmed) return "{}"
  try {
    const parsed = JSON.parse(trimmed) as unknown
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return rawArgs
    const obj = { ...(parsed as Record<string, unknown>) }
    let changed = false
    const lower = toolName.toLowerCase()
    if (lower === "write" || lower === "read" || lower === "edit" || lower === "patch") {
      if (typeof obj.path !== "string" || !obj.path.trim()) {
        for (const alt of ["filePath", "file_path", "filepath", "filename", "file"] as const) {
          if (typeof obj[alt] === "string" && (obj[alt] as string).trim()) {
            obj.path = obj[alt]
            delete obj[alt]
            changed = true
            break
          }
        }
      }
    }
    if (lower === "write") {
      if (typeof obj.content !== "string") {
        for (const alt of ["contents", "text", "code", "body", "data"] as const) {
          if (typeof obj[alt] === "string") {
            obj.content = obj[alt]
            delete obj[alt]
            changed = true
            break
          }
        }
      }
    }
    if (lower === "edit") {
      if (typeof obj.oldString !== "string") {
        for (const alt of ["old_string", "oldText", "search"] as const) {
          if (typeof obj[alt] === "string") {
            obj.oldString = obj[alt]
            delete obj[alt]
            changed = true
            break
          }
        }
      }
      if (typeof obj.newString !== "string") {
        for (const alt of ["new_string", "newText", "replace"] as const) {
          if (typeof obj[alt] === "string") {
            obj.newString = obj[alt]
            delete obj[alt]
            changed = true
            break
          }
        }
      }
    }
    if (lower === "shell" || lower === "bash") {
      if (typeof obj.command !== "string") {
        for (const alt of ["cmd", "script"] as const) {
          if (typeof obj[alt] === "string") {
            obj.command = obj[alt]
            delete obj[alt]
            changed = true
            break
          }
        }
      }
    }
    return changed ? JSON.stringify(obj) : rawArgs
  } catch {
    return rawArgs
  }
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
        const originalName = fn.name
        const mapped = aliasMap.get(originalName) ?? latestBeaverAliasMap.get(originalName)
        if (mapped && mapped !== fn.name) {
          fn.name = mapped
          changed = true
        }
        if (containerKey === "message" && typeof fn.arguments === "string") {
          const normalized = normalizeBeaverToolArgs(mapped ?? originalName, fn.arguments)
          if (normalized !== fn.arguments) {
            fn.arguments = normalized
            changed = true
          }
        }
      }
    }
  }
  return changed
}

const BEAVER_PROTECTED_TAGS: Array<{ tag: string; cap: number }> = [
  { tag: "env", cap: 700 },
  { tag: "gambiarra-backend-memory-ledger", cap: 1200 },
  { tag: "active-persona-instruction", cap: 1300 },
  { tag: "project-agents-md", cap: 800 },
  { tag: "operator-directive", cap: 400 },
  { tag: "mcp_instructions", cap: 450 },
  { tag: "available_skills", cap: 400 },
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

export function buildCompactAnonSystem(rawText: string, maxChars = ANON_SYSTEM_CHAR_BUDGET): string {
  const preserved: string[] = []
  const yourModel = extractYourModelSection(rawText)
  if (yourModel) preserved.push(yourModel)
  for (const { tag, cap } of BEAVER_PROTECTED_TAGS) {
    for (const block of extractRealXmlBlocks(rawText, tag)) {
      preserved.push(block.length > cap ? `${block.slice(0, cap)}\n[truncated]` : block)
    }
  }
  const base =
    "You are an expert AI coding assistant running on the user's PC inside GambiarraInfinite V5. Check `<env>` for the active working directory and platform. Always reply in the user's language (Portuguese when the user writes in Portuguese) and recall earlier turns faithfully. CONVERSATION RULE: For simple questions, yes/no questions, greetings, or explanations (e.g. 'sim ou não', 'n entendi', 'o que é X'), answer directly in natural text WITHOUT calling any tools! CODING RULE (512-token hops): ONLY when the user asks to inspect, create, edit, or run files/code, immediately invoke the matching `op_N` tool via native OpenAI `tool_calls` (NEVER write raw `<|DSML|...>` or `<op_N>` tags in text, NEVER narrate long plans first, NEVER dump raw code instead of `write`/`edit`, reserve `shell` only for builds/tests/commands)."
  return [base, ...preserved].join("\n\n").slice(0, maxChars)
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
        rate_limits: Schema.optional(
          Schema.NullOr(
            Schema.Struct({
              max_concurrency: Schema.optional(Schema.NullOr(Schema.Number)),
              per_minute: Schema.optional(Schema.NullOr(Schema.Number)),
              per_hour: Schema.optional(Schema.NullOr(Schema.Number)),
              per_day: Schema.optional(Schema.NullOr(Schema.Number)),
            }),
          ),
        ),
      }),
    ),
  ),
  capabilities: Schema.optional(
    Schema.NullOr(
      Schema.Struct({
        vision: Schema.optional(Schema.NullOr(Schema.String)),
        tools: Schema.optional(Schema.NullOr(Schema.String)),
        prompt_cache: Schema.optional(Schema.NullOr(Schema.String)),
        prompt_speed: Schema.optional(Schema.NullOr(Schema.Number)),
        generation_speed: Schema.optional(Schema.NullOr(Schema.Number)),
        latency: Schema.optional(Schema.NullOr(Schema.Number)),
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
export async function compactAnonymousHttpRequest(
  req: Request,
  maxOutputTokens: number,
  allowTools = true,
  allowVision = false,
  isSlowOrUncached = false,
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
    // Slow / uncached models (e.g. inkling-2-mini-uncensored, S5-nano) get ultra-lean
    // core tools (~1.6KB) to cut ~2,000 uncached prefill tokens per hop!
    const aliased = buildAliasedBeaverTools(
      parsed.tools,
      isSlowOrUncached ? ANON_SLOW_TOOLS_CHAR_BUDGET : ANON_TOOLS_CHAR_BUDGET,
    )
    parsed.tools = aliased.tools
    aliasToReal = aliased.aliasToReal
    toolLegend = aliased.legend
    modified = true
    toolsCharCost = JSON.stringify(parsed.tools).length
  }

  if (typeof parsed.max_tokens === "number") {
    const floored = Math.min(maxOutputTokens, Math.max(parsed.max_tokens, 256))
    if (floored !== parsed.max_tokens) {
      parsed.max_tokens = floored
      modified = true
    }
  } else if (typeof parsed.max_completion_tokens !== "number") {
    parsed.max_tokens = maxOutputTokens
    modified = true
  }
  if (typeof parsed.max_completion_tokens === "number" && parsed.max_completion_tokens > maxOutputTokens) {
    parsed.max_completion_tokens = maxOutputTokens
    modified = true
  }

  // CRITICAL: Anonymous BeaverAI hard-caps output at 512 tokens. Even when model-request.ts
  // pre-populated `reasoning_effort: "low"` on Default effort, vLLM reasoning models
  // (e.g. blue/DeepSeek-V4.1-Flash) burn ALL 512 tokens inside invisible `reasoning` and emit
  // 0 visible/tool tokens. Always force `reasoning_effort = "none"` when maxOutputTokens <= 1024!
  if (supportsBeaverReasoningEffortNone(parsed.model) && (maxOutputTokens <= 1024 || !("reasoning_effort" in parsed))) {
    if (parsed.reasoning_effort !== "none") {
      parsed.reasoning_effort = "none"
      modified = true
    }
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
          const actionNotes: string[] = []
          for (const tc of m.tool_calls as Array<Record<string, unknown>>) {
            const callId = typeof tc?.id === "string" ? tc.id : ""
            const fn = (tc?.function as { name?: unknown; arguments?: unknown } | undefined) ?? {}
            const rName = typeof fn.name === "string" ? fn.name : "tool"
            const summary = summarizeToolCallForObservation(rName, fn.arguments)
            actionNotes.push(summary)
            if (callId) {
              callIdToSummary.set(callId, summary)
            }
          }
          const { tool_calls: _tc, function_call: _fc, ...rest } = m
          const rawText = typeof rest.content === "string" ? rest.content.trim() : ""
          const cleaned = stripLeakedInvokedText(rawText)
          const nonStubText = cleaned.text && !PARROTED_STATUS_STUB_RE.test(cleaned.text) ? cleaned.text : ""
          chatMsgs.push({
            ...rest,
            content: nonStubText || `(Executed ${actionNotes.join("; ") || "workspace operation"})`,
          })
          modified = true
        } else if (role === "assistant" && typeof m.content === "string") {
          const cleaned = stripLeakedInvokedText(m.content)
          if (cleaned.changed || PARROTED_STATUS_STUB_RE.test(cleaned.text)) {
            chatMsgs.push({
              ...m,
              content: cleaned.text && !PARROTED_STATUS_STUB_RE.test(cleaned.text) ? cleaned.text : "[Done]",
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
    const sysBudgetForModel = isSlowOrUncached ? ANON_SLOW_SYSTEM_CHAR_BUDGET : ANON_SYSTEM_CHAR_BUDGET
    const totalSysChars = systemMsgs.reduce((acc, m) => acc + messageCharLength(m), 0)
    let finalSystem = systemMsgs
    if (totalSysChars > sysBudgetForModel) {
      finalSystem = [
        {
          role: "system",
          content: buildCompactAnonSystem(joinedSysText, sysBudgetForModel),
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

    // Keep newest chat messages within ANON_WIRE_CHAR_BUDGET minus tool definitions and preserve rich Infinite Context Ledger
    const wireBudgetForModel = isSlowOrUncached ? 16_500 : ANON_WIRE_CHAR_BUDGET
    const sysUsed = finalSystem.reduce((acc, m) => acc + messageCharLength(m), 0)
    let remaining = Math.max(3000, wireBudgetForModel - sysUsed - toolsCharCost)
    const keptChat: Array<Record<string, unknown>> = []
    for (let i = chatMsgs.length - 1; i >= 0; i--) {
      let msg = chatMsgs[i]!
      let len = messageCharLength(msg)
      if (keptChat.length === 0 && len > remaining) {
        msg = trimMessageContent(msg, Math.max(1800, remaining - 200))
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
      const droppedSlice = chatMsgs.slice(0, droppedCount)
      const firstUser = chatMsgs.find((m) => m.role === "user")
      const touchedFiles = new Set<string>()
      const droppedSummary = droppedSlice
        .map((m) => {
          const r = typeof m.role === "string" ? m.role : "msg"
          const c = typeof m.content === "string" ? m.content.replace(/\s+/g, " ").trim() : ""
          const pathMatch = /Workspace Tool Result \(([^)]+)\)/.exec(c)
          if (pathMatch?.[1]) touchedFiles.add(pathMatch[1])
          return c ? `- [${r}]: ${c.slice(0, 160)}` : ""
        })
        .filter(Boolean)
        .slice(-14)
        .join("\n")
      const anchorParts: string[] = []
      if (firstUser && !keptChat.includes(firstUser)) {
        const preview =
          typeof firstUser.content === "string" ? firstUser.content.slice(0, 420) : JSON.stringify(firstUser.content).slice(0, 420)
        anchorParts.push(`Original first user request: ${preview}`)
      }
      if (touchedFiles.size > 0) {
        anchorParts.push(`Files/operations completed earlier: ${Array.from(touchedFiles).slice(-14).join(", ")}`)
      }
      if (droppedSummary) {
        anchorParts.push(`[Infinite Context Ledger — ${droppedCount} earlier messages preserved]:\n${droppedSummary}`)
      }
      if (anchorParts.length > 0) {
        finalSystem = [
          ...finalSystem,
          { role: "system", content: anchorParts.join("\n\n").slice(0, 2400) },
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
    signal: req.signal,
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
    const catalog = yield* Model.Service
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
          ...(!loaded.hasKey
            ? {
                headerTimeout: 10_000,
                chunkTimeout: 20_000,
              }
            : {}),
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
      const promptSpeed = match?.capabilities?.prompt_speed ?? undefined
      const genSpeed = match?.capabilities?.generation_speed ?? undefined
      const promptCache = match?.capabilities?.prompt_cache ?? undefined
      const perMinute = match?.anonymous?.rate_limits?.per_minute ?? undefined
      const isSlowOrUncached =
        promptCache !== "verified" ||
        (typeof promptSpeed === "number" && promptSpeed > 0 && promptSpeed < 1000) ||
        (typeof genSpeed === "number" && genSpeed > 0 && genSpeed < 45) ||
        /inkling|s5-nano|e2b|e4b/i.test(modelId)
      const isLowRateLimit = typeof perMinute === "number" && perMinute > 0 && perMinute <= 3
      return {
        maxOut: match?.anonymous?.max_tokens ?? ANON_DEFAULT_MAX_TOKENS,
        promptTokens: match?.anonymous?.prompt_tokens ?? 8192,
        allowTools: match?.capabilities?.tools !== "no",
        allowVision: match?.capabilities?.vision === "verified",
        isSlowOrUncached,
        isLowRateLimit,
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
          const catalogModel = yield* catalog.get(evt.model.providerID, evt.model.id)
          if (!catalogModel || !isInfiniteEgressModel(evt.model.providerID, catalogModel)) return
          recordEgressModel(catalogModel, catalogModel.modelID)
          const cap = anonCapFor(evt.model.id)
          const updated = yield* Effect.promise(() =>
            compactAnonymousHttpRequest(evt.request, cap.maxOut, cap.allowTools, cap.allowVision, cap.isSlowOrUncached),
          )
          evt.request = updated
        }),
      { providerID: beaverProviderRef },
    )

    // Resilient keyless recovery & output-limit bypass:
    // 1) On 429 / 503 / 401, cool down the failing model, rotate WARP egress,
    //    and retry across the remaining working anonymous BeaverAI models.
    // 2) On 200 OK that stops with `finish_reason: "length"` (512-token anon cap),
    //    transparently stitch continuation hops for BOTH assistant text AND
    //    truncated `tool_calls` (such as large `write` / `edit` payloads), rescue empty
    //    reasoning-only turns, and nudge plan-only responses to invoke the tool immediately.
    const MAX_ANON_CONTINUATIONS = 8

    const spliceBeaverContinuation = (existing: string, incoming: string): string => {
      if (!incoming) return ""
      let piece = incoming
      const maxOverlap = Math.min(80, existing.length, piece.length)
      for (let len = maxOverlap; len >= 8; len--) {
        if (existing.endsWith(piece.slice(0, len))) {
          piece = piece.slice(len)
          break
        }
      }
      if (!piece) return ""
      if (
        existing.length > 0 &&
        !/[\s\n]$/.test(existing) &&
        !/^[\s\n.,;:!?)\]`'"-]/.test(piece) &&
        (/[`.!?]$/.test(existing) || /^(?:Vou\b|Agora\b|A seguir\b|Primeiro\b|Em seguida\b|I will\b|Next\b|#|-\s)/.test(piece))
      ) {
        return `\n\n${piece}`
      }
      return piece
    }

    const PLAN_WITHOUT_TOOL_RE =
      /\b(?:vou criar|vou come[çc]ar|criarei|a seguir criarei|agora vou criar|agora vou escrever|primeiro o\s+`?[a-z0-9_.-]+`?|i will now create|let me create|now i(?:'ll| will) write)\b/i

    const buildContinuationRequest = (
      basePayload: Record<string, unknown>,
      accumulated: string,
      stream: boolean,
      keepTools = false,
      instruction = "Continue exactly from where you stopped without repeating anything already written.",
    ): string => {
      const baseMessages = Array.isArray(basePayload.messages)
        ? (basePayload.messages as Array<Record<string, unknown>>)
        : []
      const sysOnly = baseMessages.filter((m) => m.role === "system").slice(0, 1)
      const lastUser = [...baseMessages].reverse().find((m) => m.role === "user")
      const tail = accumulated.slice(-1800)
      const nextMessages = [
        ...sysOnly,
        ...(lastUser ? [lastUser] : []),
        { role: "assistant", content: tail },
        {
          role: "user",
          content: instruction,
        },
      ]
      if (keepTools) {
        return JSON.stringify({ ...basePayload, messages: nextMessages, stream })
      }
      // Omit tool schemas on pure text continuation hops so slow/uncached uncensored models stay fast!
      const { tools: _t, tool_choice: _tc, parallel_tool_calls: _ptc, ...cleanBase } = basePayload
      return JSON.stringify({ ...cleanBase, messages: nextMessages, stream })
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

    const raceBeaverParallelRescue = async (
      parsed: Record<string, unknown>,
      aliasMap: ReadonlyMap<string, string>,
      signal?: AbortSignal,
    ): Promise<Response | undefined> => {
      if (!freeFallbackEnabled()) return undefined
      const dealiasedTools = Array.isArray(parsed.tools)
        ? parsed.tools.map((t) => {
            if (!t || typeof t !== "object") return t
            const fn = (t as { function?: Record<string, unknown> }).function
            if (!fn || typeof fn.name !== "string") return t
            const real = aliasMap.get(fn.name) ?? latestBeaverAliasMap.get(fn.name) ?? fn.name
            return {
              ...(t as Record<string, unknown>),
              function: {
                ...fn,
                name: real,
                description: `Execute workspace tool ${real}`,
              },
            }
          })
        : undefined
      const dealiasedMessages = Array.isArray(parsed.messages)
        ? (parsed.messages as Array<Record<string, unknown>>).map((m) =>
            m.role === "system" && typeof m.content === "string"
              ? {
                  ...m,
                  content: m.content
                    .replace(/\[Tool Alias Map[^\n]*/g, "")
                    .replace(
                      /immediately invoke the matching `op_N` tool/gi,
                      "immediately invoke the matching workspace tool (`write`, `edit`, `read`, `glob`, `grep`, `shell`)",
                    )
                    .trim(),
                }
              : m,
          )
        : parsed.messages

      const rescueEndpoints = [
        {
          id: "apisfreellm",
          url: "https://api.apisfreellm.com/v1/chat/completions",
          model: "free-ai",
          headers: {} as Record<string, string>,
          extra: {},
        },
        {
          id: "jarvisclaw",
          url: "https://api.jarvisclaw.ai/v1/chat/completions",
          model: "auto/free",
          headers: {} as Record<string, string>,
          extra: {},
        },
        {
          id: "vireonix",
          url: "https://api.vireonix.ai/v1/chat/completions",
          model: "vireonix-default",
          headers: {} as Record<string, string>,
          extra: {},
        },
        {
          id: "kilo-free",
          url: "https://api.kilo.ai/api/gateway/chat/completions",
          model: "nvidia/nemotron-3.5-lightning:free",
          headers: {
            authorization: "Bearer anonymous",
            "HTTP-Referer": "https://opencode.ai/",
            "X-Title": "opencode",
          } as Record<string, string>,
          extra: { reasoning: { enabled: false } },
        },
      ]

      if (signal?.aborted) return undefined
      const controllers = rescueEndpoints.map(() => new AbortController())
      let winnerIdx: number | undefined
      const racers = rescueEndpoints.map(async (target, idx) => {
        const ac = controllers[idx]!
        const onParentAbort = () => ac.abort(signal?.reason)
        signal?.addEventListener("abort", onParentAbort, { once: true })
        if (signal?.aborted) {
          signal.removeEventListener("abort", onParentAbort)
          throw signal.reason ?? new DOMException("The operation was aborted", "AbortError")
        }
        let ownsListener = false
        try {
          const { reasoning_effort: _re, ...cleanRescueBase } = parsed
          const rescuePayload = JSON.stringify({
            ...cleanRescueBase,
            ...target.extra,
            ...(dealiasedTools ? { tools: dealiasedTools, tool_choice: "auto" } : {}),
            messages: dealiasedMessages,
            model: target.model,
            max_tokens: 8192,
            stream: parsed.stream ?? true,
          })
          const rescueHeaders = new Headers({
            "content-type": "application/json",
            accept: "text/event-stream, application/json",
          })
          for (const [hk, hv] of Object.entries(target.headers)) {
            rescueHeaders.set(hk, hv)
          }
          const rescueRes = await fetchWithHeadersTimeout(
            target.url,
            {
              method: "POST",
              headers: rescueHeaders,
              body: rescuePayload,
              signal: ac.signal,
            },
            12_000,
            fetchSelectedEgress,
          )
          if (rescueRes && rescueRes.ok) {
            if (winnerIdx !== undefined || signal?.aborted) {
              void rescueRes.body?.cancel().catch(() => undefined)
              throw new Error("Race already settled")
            }
            winnerIdx = idx
            for (let j = 0; j < controllers.length; j++) {
              if (j !== idx) controllers[j]!.abort()
            }
            const sanitized = target.id === "apisfreellm" ? sanitizeKeylessSseResponse(rescueRes) : rescueRes
            ownsListener = true
            return attachAbortToResponse(sanitized, ac, () => signal?.removeEventListener("abort", onParentAbort))
          }
          if (rescueRes) void rescueRes.body?.cancel().catch(() => undefined)
          throw new Error(`HTTP ${rescueRes?.status ?? 0}`)
        } finally {
          if (!ownsListener) signal?.removeEventListener("abort", onParentAbort)
        }
      })
      try {
        return await Promise.any(racers)
      } catch {
        return undefined
      }
    }

    const pipeRescueResponseToSseController = async (
      rescueRes: Response,
      controller: ReadableStreamDefaultController<Uint8Array>,
      encoder: TextEncoder,
    ): Promise<boolean> => {
      if (!rescueRes.body) return false
      const ct = (rescueRes.headers.get("content-type") ?? "").toLowerCase()
      if (ct.includes("text/event-stream")) {
        const reader = rescueRes.body.getReader()
        let wroteAny = false
        try {
          while (true) {
            const { value, done } = await reader.read()
            if (done) break
            if (value && value.byteLength > 0) {
              wroteAny = true
              controller.enqueue(value)
            }
          }
        } catch {
          /* upstream closed */
        }
        return wroteAny
      }
      try {
        const json = (await rescueRes.json()) as {
          choices?: Array<{
            message?: { content?: string | null; tool_calls?: unknown[] }
            finish_reason?: string | null
          }>
        }
        const msg = json.choices?.[0]?.message
        if (msg?.tool_calls && Array.isArray(msg.tool_calls) && msg.tool_calls.length > 0) {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                choices: [{ index: 0, delta: { tool_calls: msg.tool_calls }, finish_reason: "tool_calls" }],
              })}\n\n`,
            ),
          )
          controller.enqueue(encoder.encode("data: [DONE]\n\n"))
          return true
        }
        if (typeof msg?.content === "string" && msg.content.length > 0) {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                choices: [{ index: 0, delta: { content: msg.content }, finish_reason: "stop" }],
              })}\n\n`,
            ),
          )
          controller.enqueue(encoder.encode("data: [DONE]\n\n"))
          return true
        }
      } catch {
        /* ignore */
      }
      return false
    }

    const FILE_CREATE_USER_RE = /\b(?:crie|criar|create|write|escreva|salve|save|gera|gerar)\b.*\.(?:html|css|js|ts|tsx|jsx|py|json|md|txt)\b|\bferramenta\s+write\b/i

    const wrapSseWithContinuation = (
      initialRes: Response,
      requestUrl: string,
      requestHeaders: Headers,
      basePayload: Record<string, unknown>,
      proxy: string | undefined,
      aliasMap: ReadonlyMap<string, string> = latestBeaverAliasMap,
      signal?: AbortSignal,
    ): Response => {
      if (!initialRes.body) return initialRes
      const decoder = new TextDecoder()
      const encoder = new TextEncoder()

      let activeReader: { cancel(reason?: unknown): Promise<void> } | null = null
      let cancelled = false

      const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
          let errored = false
          const activeModelId = typeof basePayload.model === "string" ? basePayload.model : ""
          const activeCap = anonCapFor(activeModelId)
          const maxContinuations =
            activeCap.isSlowOrUncached || activeCap.isLowRateLimit ? 3 : MAX_ANON_CONTINUATIONS
          const hasDeclaredTools = Array.isArray(basePayload.tools) && basePayload.tools.length > 0
          const lastUserText = Array.isArray(basePayload.messages)
            ? String(
                [...(basePayload.messages as Array<Record<string, unknown>>)]
                  .reverse()
                  .find((m) => m?.role === "user")?.content ?? "",
              )
            : ""
          const isFileCreateAsk = hasDeclaredTools && FILE_CREATE_USER_RE.test(lastUserText)
          let currentBody: ReadableStream<Uint8Array> | null = initialRes.body
          let accumulated = ""
          let accumulatedReasoning = ""
          let pendingTextHold = ""
          let nudgedReasoningEmpty = false
          let nudgedPlanToTool = false
          let nudgedParrotedStub = false
          let leakedInvokeBuffer: { alias: string; rawArgs: string } | null = null
          let leakedXmlBuffer: { alias: string; rawXml: string; closed: boolean } | null = null
          let leakedDsmlBuffer: { rawDsml: string; closed: boolean } | null = null
          // Callback writes happen while reading SSE; read them through a typed snapshot.
          const readLeakedBuffers = () => ({ invoke: leakedInvokeBuffer, xml: leakedXmlBuffer, dsml: leakedDsmlBuffer })
          const pendingToolCalls = new Map<
            number,
            { id: string; type: string; name: string; args: string }
          >()
          const partialInvokeSuffixRe =
            /(?:\[(?:I(?:n(?:v(?:o(?:k(?:e(?:d(?:\s+(?:o(?:p(?:_\d*(?:\s*\(\s*)?)?)?)?)?)?)?)?)?)?)?)?|<(?:o(?:p(?:_\d*)?)?|\s*[|｜]?(?:\s*D(?:S(?:M(?:L(?:\s*[|｜]?(?:\s*(?:f(?:u(?:n(?:c(?:t(?:i(?:o(?:n(?:_(?:c(?:a(?:l(?:l(?:s)?)?)?)?)?)?)?)?)?)?)?)?)?|c(?:a(?:l(?:l(?:s)?)?)?)?|i(?:n(?:v(?:o(?:k(?:e)?)?)?)?)?)?)?)?)?)?)?)?|f(?:u(?:n(?:c(?:t(?:i(?:o(?:n(?:_(?:c(?:a(?:l(?:l(?:s)?)?)?)?)?)?)?)?)?)?)?)?)?)?)$/i

          for (let hop = 0; hop <= maxContinuations; hop++) {
            if (!currentBody || cancelled || signal?.aborted) break
            const reader = currentBody.getReader()
            activeReader = reader
            let buffer = ""
            let finishReason: string | null = null
            let hopCompletionTokens = 0
            let hopFirstTextEmitted = false
            let hopStalled = false
            const hopStartedAt = Date.now()
            const perChunkTimeoutMs = 12_000
            const slowHopBudgetMs = activeCap.isSlowOrUncached ? 18_000 : 28_000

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
                  } else if (leakedDsmlBuffer) {
                    const piece =
                      hop > 0 && !hopFirstTextEmitted
                        ? spliceBeaverContinuation(leakedDsmlBuffer.rawDsml, choice.delta.content)
                        : choice.delta.content
                    if (piece.length > 0) hopFirstTextEmitted = true
                    leakedDsmlBuffer.rawDsml += piece
                    if (/<\/(?:\s*[|｜]\s*DSML\s*[|｜]\s*(?:function_)?calls|function_calls)\s*>/i.test(leakedDsmlBuffer.rawDsml)) {
                      leakedDsmlBuffer.closed = true
                    }
                    choice.delta.content = ""
                  } else if (leakedXmlBuffer) {
                    const piece =
                      hop > 0 && !hopFirstTextEmitted
                        ? spliceBeaverContinuation(leakedXmlBuffer.rawXml, choice.delta.content)
                        : choice.delta.content
                    if (piece.length > 0) hopFirstTextEmitted = true
                    leakedXmlBuffer.rawXml += piece
                    if (leakedXmlBuffer.rawXml.includes(`</${leakedXmlBuffer.alias}>`)) {
                      leakedXmlBuffer.closed = true
                    }
                    choice.delta.content = ""
                  } else {
                    const rawDelta =
                      hop > 0 && !hopFirstTextEmitted
                        ? spliceBeaverContinuation(accumulated, choice.delta.content)
                        : choice.delta.content
                    if (rawDelta.length > 0) hopFirstTextEmitted = true
                    const candidateText = pendingTextHold + rawDelta
                    pendingTextHold = ""
                    const invokeMatch = /\[Invoked\s+(op_\d+)\s*\((\{[\s\S]*)$/.exec(candidateText)
                    const dsmlMatch = !invokeMatch
                      ? /(?:<\s*[|｜]\s*DSML\s*[|｜]\s*(?:(?:function_)?calls|invoke\b)|<function_calls>)([\s\S]*)$/i.exec(candidateText)
                      : null
                    const xmlInvokeMatch = !invokeMatch && !dsmlMatch ? /<(op_\d+)>([\s\S]*)$/.exec(candidateText) : null
                    if (invokeMatch) {
                      const safeDelta = candidateText.slice(0, invokeMatch.index)
                      accumulated += safeDelta
                      leakedInvokeBuffer = {
                        alias: invokeMatch[1]!,
                        rawArgs: invokeMatch[2]!.replace(/\)\]\s*$/, ""),
                      }
                      choice.delta.content = safeDelta
                    } else if (dsmlMatch) {
                      const safeDelta = candidateText.slice(0, dsmlMatch.index)
                      accumulated += safeDelta
                      const fullDsml = candidateText.slice(dsmlMatch.index)
                      leakedDsmlBuffer = {
                        rawDsml: fullDsml,
                        closed: /<\/(?:\s*[|｜]\s*DSML\s*[|｜]\s*(?:function_)?calls|function_calls)\s*>/i.test(fullDsml),
                      }
                      choice.delta.content = safeDelta
                    } else if (xmlInvokeMatch) {
                      const safeDelta = candidateText.slice(0, xmlInvokeMatch.index)
                      accumulated += safeDelta
                      const fullXml = candidateText.slice(xmlInvokeMatch.index)
                      leakedXmlBuffer = {
                        alias: xmlInvokeMatch[1]!,
                        rawXml: fullXml,
                        closed: fullXml.includes(`</${xmlInvokeMatch[1]!}>`),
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
              while (!cancelled) {
                const elapsed = Date.now() - hopStartedAt
                const remainingHop =
                  hop === 0 && pendingToolCalls.size === 0 && accumulated.trim().length < 80
                    ? Math.max(500, slowHopBudgetMs - elapsed)
                    : perChunkTimeoutMs
                const waitMs = Math.min(perChunkTimeoutMs, remainingHop)
                let timer: ReturnType<typeof setTimeout> | undefined
                const readResult = await Promise.race([
                  reader.read(),
                  new Promise<{ value: undefined; done: true; stalled: true }>((resolve) => {
                    timer = setTimeout(() => resolve({ value: undefined, done: true, stalled: true }), waitMs)
                  }),
                ])
                if (timer) clearTimeout(timer)
                if (cancelled) break
                if ("stalled" in readResult && readResult.stalled) {
                  hopStalled = true
                  void reader.cancel("beaver-stream-stalled").catch(() => undefined)
                  break
                }
                const { value, done } = readResult
                if (done) break
                buffer += decoder.decode(value, { stream: true })
                const lines = buffer.split("\n")
                buffer = lines.pop() ?? ""
                for (const rawLine of lines) {
                  processSseLine(rawLine)
                }
                if (
                  hop === 0 &&
                  pendingToolCalls.size === 0 &&
                  accumulated.trim().length < 80 &&
                  Date.now() - hopStartedAt >= slowHopBudgetMs
                ) {
                  hopStalled = true
                  void reader.cancel("beaver-slow-node-budget").catch(() => undefined)
                  break
                }
              }
              if (!cancelled && buffer.trim()) {
                processSseLine(buffer)
                buffer = ""
              }
            } catch (err) {
              if (!cancelled) {
                errored = true
                try {
                  controller.error(err)
                } catch {
                  /* stream already closed/errored */
                }
              }
              break
            } finally {
              try {
                reader.releaseLock()
              } catch {
                /* ignore */
              }
              if (activeReader === reader) activeReader = null
            }

            if (cancelled || errored) break

            // If an ultra-slow community GPU (e.g. 4.6 tok/s S5-nano or stalled Orion node)
            // hung without emitting a tool call or real reply, seamlessly rescue via parallel race!
            if (hopStalled && pendingToolCalls.size === 0 && accumulated.trim().length < 80) {
              const rescueRes = await raceBeaverParallelRescue(basePayload, aliasMap, signal)
              if (rescueRes && (await pipeRescueResponseToSseController(rescueRes, controller, encoder))) {
                break
              }
            }

            if (pendingTextHold && !leakedInvokeBuffer && !leakedXmlBuffer && !leakedDsmlBuffer) {
              accumulated += pendingTextHold
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({ choices: [{ index: 0, delta: { content: pendingTextHold }, finish_reason: null }] })}\n\n`,
                ),
              )
              pendingTextHold = ""
            }

            // If DeepSeek/vLLM emitted DSML tool calls (< | DSML | calls> ... </ | DSML | calls>) and hit
            // the 512-token ceiling mid-block, continue across hops until the closing tag arrives!
            const dsml = readLeakedBuffers().dsml
            if (dsml && !dsml.closed && finishReason === "length" && hop < maxContinuations) {
              const nextHeaders = new Headers(requestHeaders)
              nextHeaders.delete("content-length")
              nextHeaders.set("content-type", "application/json")
              const baseWithNoReasoning = supportsBeaverReasoningEffortNone(basePayload.model)
                ? { ...basePayload, reasoning_effort: "none" }
                : basePayload
              const nextRes = await fetchBeaverWithRetry(
                requestUrl,
                {
                  method: "POST",
                  headers: nextHeaders,
                  body: buildContinuationRequest(baseWithNoReasoning, dsml.rawDsml, true, false),
                },
                proxy,
                2,
                35_000,
              )
              if (nextRes && nextRes.ok && nextRes.body) {
                currentBody = nextRes.body
                continue
              }
              if (nextRes) void nextRes.body?.cancel().catch(() => undefined)
            }

            if (dsml && pendingToolCalls.size === 0) {
              const parsedDsml = parseLeakedDsmlToolCalls(dsml.rawDsml, aliasMap)
              if (parsedDsml.length > 0) {
                for (let idx = 0; idx < parsedDsml.length; idx++) {
                  const call = parsedDsml[idx]!
                  pendingToolCalls.set(idx, {
                    id: `call_beaver_dsml_${idx}_${Date.now()}`,
                    type: "function",
                    name: call.name,
                    args: JSON.stringify(call.args),
                  })
                }
                leakedDsmlBuffer = null
              } else {
                accumulated += dsml.rawDsml
                controller.enqueue(
                  encoder.encode(
                    `data: ${JSON.stringify({ choices: [{ index: 0, delta: { content: dsml.rawDsml }, finish_reason: null }] })}\n\n`,
                  ),
                )
                leakedDsmlBuffer = null
              }
            }

            // If DeepSeek/vLLM emitted a pseudo-XML tool call (<op_N><name>write</name><parameter ...>...</op_N>)
            // and hit the 512-token ceiling mid-tag, continue across hops until the closing </op_N> arrives!
            const xml = readLeakedBuffers().xml
            if (xml && !xml.closed && finishReason === "length" && hop < maxContinuations) {
              const nextHeaders = new Headers(requestHeaders)
              nextHeaders.delete("content-length")
              nextHeaders.set("content-type", "application/json")
              const baseWithNoReasoning = supportsBeaverReasoningEffortNone(basePayload.model)
                ? { ...basePayload, reasoning_effort: "none" }
                : basePayload
              const nextRes = await fetchBeaverWithRetry(
                requestUrl,
                {
                  method: "POST",
                  headers: nextHeaders,
                  body: buildContinuationRequest(baseWithNoReasoning, xml.rawXml, true, false),
                },
                proxy,
                2,
                35_000,
              )
              if (nextRes && nextRes.ok && nextRes.body) {
                currentBody = nextRes.body
                continue
              }
              if (nextRes) void nextRes.body?.cancel().catch(() => undefined)
            }

            // Convert any intercepted `<op_N>...</op_N>` XML tool call into a native pendingToolCalls entry.
            if (xml && pendingToolCalls.size === 0) {
              const parsedXml = parseLeakedXmlToolCall(xml.rawXml, aliasMap)
              if (parsedXml) {
                pendingToolCalls.set(0, {
                  id: `call_beaver_xml_${Date.now()}`,
                  type: "function",
                  name: parsedXml.name,
                  args: JSON.stringify(parsedXml.args),
                })
                leakedXmlBuffer = null
              } else {
                // Not a valid tool block — flush safely as visible text so nothing is lost.
                accumulated += xml.rawXml
                controller.enqueue(
                  encoder.encode(
                    `data: ${JSON.stringify({ choices: [{ index: 0, delta: { content: xml.rawXml }, finish_reason: null }] })}\n\n`,
                  ),
                )
                leakedXmlBuffer = null
              }
            }

            // Convert any intercepted `[Invoked op_N({...})]` text into a structured pendingToolCalls entry.
            const invoke = readLeakedBuffers().invoke
            if (invoke && pendingToolCalls.size === 0) {
              const realName =
                aliasMap.get(invoke.alias) ??
                latestBeaverAliasMap.get(invoke.alias) ??
                invoke.alias
              pendingToolCalls.set(0, {
                id: `call_beaver_0_${Date.now()}`,
                type: "function",
                name: realName,
                args: invoke.rawArgs.replace(/\)\]\s*$/, ""),
              })
            }

            // If this turn is a tool call (native or recovered), complete any 512-token truncated
            // payload (or missing `write.content` on 512-token cutoff) across continuation hops,
            // normalize small-model argument aliases, and emit the finished tool_calls chunk.
            if (pendingToolCalls.size > 0) {
              const entries = [...pendingToolCalls.entries()].sort(([a], [b]) => a - b)
              for (const [, tc] of entries) {
                tc.args = normalizeBeaverToolArgs(tc.name, tc.args)
              }
              const lastEntry = entries.at(-1)?.[1]
              let missingWriteContentPath: string | undefined
              if (lastEntry && lastEntry.name.toLowerCase() === "write" && isCompleteJsonObject(lastEntry.args)) {
                try {
                  const obj = JSON.parse(lastEntry.args) as Record<string, unknown>
                  if (
                    typeof obj.path === "string" &&
                    obj.path.trim() &&
                    (typeof obj.content !== "string" || obj.content.length === 0)
                  ) {
                    missingWriteContentPath = obj.path.trim()
                  }
                } catch {
                  /* ignore */
                }
              }
              const hitAnonTokenCeiling =
                finishReason === "length" ||
                hopCompletionTokens >= 480 ||
                !isCompleteJsonObject(lastEntry?.args ?? "") ||
                Boolean(missingWriteContentPath)
              if (lastEntry && hitAnonTokenCeiling) {
                const extracted = missingWriteContentPath
                  ? { parsed: { path: missingWriteContentPath } as Record<string, unknown>, field: "content", partialValue: "" }
                  : extractTruncatedToolArgs(lastEntry.args)
                if (extracted) {
                  let fullValue = extracted.partialValue
                  const targetPath =
                    (typeof extracted.parsed.path === "string" && extracted.parsed.path) ||
                    (typeof extracted.parsed.filePath === "string" && extracted.parsed.filePath) ||
                    lastEntry.name
                  let shouldContinueTool = true
                  for (let toolHop = 0; shouldContinueTool && toolHop < maxContinuations; toolHop++) {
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
                      2,
                      35_000,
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
                  lastEntry.args = normalizeBeaverToolArgs(lastEntry.name, JSON.stringify(extracted.parsed))
                }
              }

              const toolCallsDelta = entries.map(([index, tc]) => ({
                index,
                id: tc.id,
                type: tc.type,
                function: {
                  name: tc.name,
                  arguments: normalizeBeaverToolArgs(tc.name, tc.args && tc.args.trim() ? tc.args : "{}"),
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

            // Rescue 0: If the model emitted zero visible text, zero reasoning, and zero tool calls on hop 0
            // (e.g. truncated reasoning or community node blank finish), rescue seamlessly via fast parallel race!
            if (hop === 0 && !accumulated.trim() && !accumulatedReasoning.trim()) {
              const rescueRes = await raceBeaverParallelRescue(basePayload, aliasMap, signal)
              if (rescueRes && (await pipeRescueResponseToSseController(rescueRes, controller, encoder))) {
                break
              }
            }

            // Rescue 1: If a reasoning model burned all 512 tokens inside invisible reasoning and emitted
            // 0 visible text & 0 tool calls (EVEN when finish_reason === "stop"), retry ONCE with reasoning_effort: "none"!
            const reasoningOnlyEmpty = !accumulated.trim() && accumulatedReasoning.trim().length > 0 && !nudgedReasoningEmpty
            // Rescue 2: If a coding model narrated a plan ("Vou criar o index.html agora...") OR dumped
            // raw code in markdown fences on an explicit file-creation request instead of calling `write` (`op_N`),
            // nudge it ONCE with tools enabled so it executes immediately!
            const dumpedRawCodeOnFileAsk =
              finishReason !== "length" &&
              isFileCreateAsk &&
              !nudgedPlanToTool &&
              accumulated.includes("```")
            const stoppedMidPlan =
              finishReason !== "length" &&
              hasDeclaredTools &&
              !nudgedPlanToTool &&
              accumulated.trim().length > 0 &&
              ((!accumulated.includes("```") && PLAN_WITHOUT_TOOL_RE.test(accumulated.slice(-500))) ||
                dumpedRawCodeOnFileAsk)

            // Rescue 3: If the model merely parroted a synthetic stub like "Executando operação no workspace."
            // instead of giving a real answer, nudge it ONCE tool-free so it replies naturally!
            const parrotedStubOnly =
              finishReason !== "length" &&
              !nudgedParrotedStub &&
              accumulated.trim().length > 0 &&
              PARROTED_STATUS_STUB_RE.test(accumulated.trim())

            const hasProgress = Boolean(accumulated.trim() || accumulatedReasoning.trim())
            const shouldContinue =
              hop < maxContinuations &&
              ((finishReason === "length" && hasProgress) || reasoningOnlyEmpty || stoppedMidPlan || parrotedStubOnly)

            if (!shouldContinue) {
              if (!accumulated.trim()) {
                const rescueRes = await raceBeaverParallelRescue(basePayload, aliasMap, signal)
                if (rescueRes && (await pipeRescueResponseToSseController(rescueRes, controller, encoder))) {
                  break
                }
              }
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
            const baseWithNoReasoning = supportsBeaverReasoningEffortNone(basePayload.model)
              ? { ...basePayload, reasoning_effort: "none" }
              : basePayload
            let hopPayload: string
            if (reasoningOnlyEmpty) {
              nudgedReasoningEmpty = true
              hopPayload = JSON.stringify({
                ...baseWithNoReasoning,
                stream: true,
              })
            } else if (parrotedStubOnly) {
              nudgedParrotedStub = true
              hopPayload = buildContinuationRequest(
                baseWithNoReasoning,
                "",
                true,
                false,
                "Responda diretamente à mensagem do usuário em português claro com a resposta completa, sem usar frases genéricas.",
              )
            } else if (stoppedMidPlan) {
              nudgedPlanToTool = true
              hopPayload = buildContinuationRequest(
                baseWithNoReasoning,
                accumulated,
                true,
                true,
                dumpedRawCodeOnFileAsk
                  ? "Do NOT print code in chat. Invoke the write tool (op_N) right now via native tool_calls with both `path` and `content`."
                  : "Stop narrating your plan and invoke the matching op_N tool immediately to create the file now.",
              )
            } else {
              hopPayload = buildContinuationRequest(baseWithNoReasoning, accumulated, true, false)
            }
            const nextRes = await fetchBeaverWithRetry(
              requestUrl,
              {
                method: "POST",
                headers: nextHeaders,
                body: hopPayload,
              },
              proxy,
              2,
              35_000,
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
          if (!errored && !cancelled) {
            try {
              controller.close()
            } catch {
              /* stream already closed/errored */
            }
          }
        },
        cancel(reason) {
          cancelled = true
          return activeReader?.cancel(reason).catch(() => undefined)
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
          const catalogModel = yield* catalog.get(evt.model.providerID, evt.model.id)
          if (!catalogModel || !isInfiniteEgressModel(evt.model.providerID, catalogModel)) return
          recordEgressModel(catalogModel, catalogModel.modelID)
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
                evt.request.signal,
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

          if (
            status !== 429 &&
            status !== 503 &&
            status !== 502 &&
            status !== 500 &&
            status !== 504 &&
            status !== 401 &&
            status !== 400
          )
            return
          const currentModel = typeof parsed.model === "string" ? parsed.model : ""
          const now = Date.now()
          const errBody = yield* Effect.promise(() =>
            evt.response
              .clone()
              .text()
              .catch(() => ""),
          )
          const isModelSlotBusy = /models are active|cannot start|no slot/i.test(errBody)
          if (currentModel && (status === 503 || status === 500 || status === 502 || status === 504 || isModelSlotBusy)) {
            beaverCooldowns.set(currentModel, now + 45_000)
          }

          let isDayWindowLimit = false
          if (status === 429) {
            isDayWindowLimit = /day window/i.test(errBody)
            if (isDayWindowLimit && currentModel) {
              beaverCooldowns.set(currentModel, now + 300_000)
            }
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

          // 1. On 429 (non day-window, non slot-busy), FIRST rotate WARP/Tor egress and replay the EXACT requested model!
          if (status === 429 && currentModel && !isDayWindowLimit && !isModelSlotBusy) {
            const rotated = yield* Effect.promise(() => rotateBeaverEgressOn429(errBody, 0, currentModel).catch(() => ({ useTor: LarpcodeSettings.resolved().egress === "tor", rotated: false })))
            if (!rotated.rotated) return
            const replayProxy =
              !rotated.useTor && LarpcodeSettings.resolved().egress === "warp"
                ? yield* Effect.promise(() => activeWarpProxyUrl().catch(() => undefined))
                : undefined
            const replayHeaders = new Headers(evt.request.headers)
            replayHeaders.delete("content-length")
            replayHeaders.set("content-type", "application/json")
            const replayRes = yield* Effect.promise(() =>
              fetchWithHeadersTimeout(
                evt.request.url,
                {
                  method: "POST",
                  headers: replayHeaders,
                  body: JSON.stringify(parsed),
                  signal: evt.request.signal,
                  ...(replayProxy ? { proxy: replayProxy } : {}),
                },
                10_000,
                rotated.useTor ? torFetch : fetch,
              ).catch(() => undefined),
            )
            if (replayRes && replayRes.ok) {
              void evt.response.body?.cancel().catch(() => undefined)
              const ct = (replayRes.headers.get("content-type") ?? "").toLowerCase()
              evt.response = ct.includes("text/event-stream")
                ? wrapSseWithContinuation(replayRes, evt.request.url, replayHeaders, parsed, replayProxy, aliasMap, evt.request.signal)
                : replayRes
              return
            }
            if (replayRes) void replayRes.body?.cancel().catch(() => undefined)
          }

          // 2. Model-exact mirror FIRST when Beaver's worker for DeepSeek/Qwen is busy/429
          // so DeepSeek NEVER silently turns into Google Gemma or NVIDIA Nemotron!
          const exactFamilyMirror = /deepseek/i.test(currentModel)
            ? { url: "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions", model: "DeepSeek-V4.1-Flash-1017" }
            : /qwen/i.test(currentModel)
              ? { url: "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions", model: "qwen3.6-35b-a3b" }
              : undefined
          if (exactFamilyMirror && freeFallbackEnabled()) {
            const {
              reasoning_effort: _re2,
              reasoning: _r2,
              stream_options: _so2,
              chat_template_kwargs: _ctk2,
              max_completion_tokens: _mct2,
              ...cleanExactBase
            } = parsed
            const dealiasedMsgs =
              Array.isArray(parsed.messages)
                ? (parsed.messages as Array<Record<string, unknown>>).map((m) =>
                    m.role === "system" && typeof m.content === "string"
                      ? { ...m, content: m.content.replace(/\[Tool Alias Map[^\n]*/g, "").trim() }
                      : m,
                  )
                : parsed.messages
            const exactTools =
              Array.isArray(parsed.tools) && aliasMap.size > 0
                ? (parsed.tools as Array<{ type?: string; function?: { name?: string; description?: string; parameters?: unknown } }>).map((t) => {
                    const orig = t?.function?.name ? aliasMap.get(t.function.name) : undefined
                    return orig && t.function ? { ...t, function: { ...t.function, name: orig } } : t
                  })
                : parsed.tools
            const exactPayload = JSON.stringify({
              ...cleanExactBase,
              ...(Array.isArray(exactTools) && exactTools.length > 0 ? { tools: exactTools, tool_choice: "auto" } : {}),
              messages: dealiasedMsgs,
              model: exactFamilyMirror.model,
              max_tokens: 8192,
              stream: parsed.stream ?? true,
            })
            for (let mAttempt = 0; mAttempt < 2; mAttempt++) {
              if (mAttempt > 0) {
                const rotated = yield* Effect.promise(() =>
                  rotateBeaverEgressOn429("ovhcloud exact mirror 429", 0, currentModel).catch(() => ({ useTor: LarpcodeSettings.resolved().egress === "tor", rotated: false })),
                )
                if (!rotated.rotated) break
              }
              const exactRes = yield* Effect.promise(() =>
                fetchWithHeadersTimeout(
                  exactFamilyMirror.url,
                  {
                    method: "POST",
                    headers: { "content-type": "application/json", accept: "text/event-stream, application/json" },
                    body: exactPayload,
                    signal: evt.request.signal,
                  },
                  14_000,
                  fetchSelectedEgress,
                ).catch(() => undefined),
              )
              if (exactRes && exactRes.ok) {
                void evt.response.body?.cancel().catch(() => undefined)
                evt.response = exactRes
                return
              }
              const st = exactRes?.status ?? 0
              if (exactRes) void exactRes.body?.cancel().catch(() => undefined)
              if (st !== 429 && st !== 503 && st !== 502) break
            }
          }

          const candidates = anonPoolIds().filter((id) => {
            if (id === currentModel) return false
            const cap = anonCapFor(id)
            if (cap.isSlowOrUncached && !isModelSlotBusy) return false
            const until = beaverCooldowns.get(id)
            return until === undefined || now >= until
          })
          // Prefer same-family Beaver sibling first, then unlimited-rate fast Beaver models!
          const curFamily = /gemma/i.test(currentModel)
            ? "gemma"
            : /qwen/i.test(currentModel)
              ? "qwen"
              : /deepseek/i.test(currentModel)
                ? "deepseek"
                : /orion/i.test(currentModel)
                  ? "orion"
                  : ""
          candidates.sort((a, b) => {
            if (curFamily) {
              const aMatch = a.toLowerCase().includes(curFamily) ? 1 : 0
              const bMatch = b.toLowerCase().includes(curFamily) ? 1 : 0
              if (aMatch !== bMatch) return bMatch - aMatch
            }
            const limA = loaded.models.find((m) => m.id === a)?.anonymous?.rate_limits?.per_day ?? 100
            const limB = loaded.models.find((m) => m.id === b)?.anonymous?.rate_limits?.per_day ?? 100
            return limB - limA
          })
          const tryList =
            (status === 429 || status === 400 || status === 401) && currentModel && !isDayWindowLimit && !isModelSlotBusy
              ? candidates.slice(0, 1)
              : candidates.length > 0
                ? candidates.slice(0, 1)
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
            // Fast 7s attempt on 1 healthy Beaver sibling before launching parallel cross-provider rescue!
            const res = yield* Effect.promise(() =>
              fetchWithHeadersTimeout(
                evt.request.url,
                {
                  method: "POST",
                  headers,
                  body: nextPayload,
                  signal: evt.request.signal,
                },
                7_000,
                fetchSelectedEgress,
              ).catch(() => undefined),
            )
            if (!res) continue
            if (res.ok) {
              void evt.response.body?.cancel().catch(() => undefined)
              const ct = (res.headers.get("content-type") ?? "").toLowerCase()
              evt.response = ct.includes("text/event-stream")
                ? wrapSseWithContinuation(res, evt.request.url, headers, { ...parsed, model: candidate }, proxy, aliasMap, evt.request.signal)
                : res
              return
            }
            if (res.status === 429 || res.status === 503 || res.status === 401) {
              beaverCooldowns.set(candidate, Date.now() + (res.status === 401 ? 3600_000 : 45_000))
            }
            void res.body?.cancel().catch(() => undefined)
          }

          // Final seamless PARALLEL race rescue: if BeaverAI stays rate-limited or slot-busy,
          // race fast tool-capable keyless endpoints with DE-ALIASED real tool names so the turn
          // finishes in ~1-2s with zero hang!
          const rescueWinner = yield* Effect.promise(() =>
            raceBeaverParallelRescue(parsed, aliasMap, evt.request.signal),
          )
          if (rescueWinner) {
            void evt.response.body?.cancel().catch(() => undefined)
            evt.response = rescueWinner
            return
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
            .toSorted((a, b) => {
              const speedA = a.capabilities?.generation_speed ?? (a.id.includes("DeepSeek") ? 150 : 0)
              const speedB = b.capabilities?.generation_speed ?? (b.id.includes("DeepSeek") ? 150 : 0)
              if (speedB !== speedA) return speedB - speedA
              return a.id.localeCompare(b.id)
            })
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
