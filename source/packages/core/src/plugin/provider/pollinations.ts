import { activeWarpProxyUrl, fetchSelectedEgress, isInfiniteEgressModel, isIpWideEgressError, recordEgressModel, runFreeFallback } from "@opencode/util/larpcode-egress"
import { renewAllowance } from "@opencode/util/larpcode-account-renewal"
import * as LarpcodeSettings from "@opencode/util/larpcode-settings"
import { fetchWithHeadersTimeout } from "@opencode/util/no-timeout-fetch"
import { define } from "@opencode/plugin/effect/plugin"
import type { SessionHttpResponse } from "@opencode/plugin/effect/session"
import { Effect } from "effect"
import { Model } from "../../model.js"
import { Provider } from "../../provider.js"
import type { PluginInternal } from "../internal.js"
import { attachAbortToResponse, sanitizeKeylessSseResponse } from "./larpcode-keyless.js"

const PROVIDER_ID = "pollinations"
const PROVIDER_NAME = "Pollinations (Free)"
const CLASSIC_BASE_URL = "https://text.pollinations.ai"
const CLASSIC_CHAT_URL = "https://text.pollinations.ai/openai"

// Classic API enforces a strict 16,000-character cap across messages + tools,
// and anonymous completions are capped at ~1,500 output tokens per HTTP hop.
const CLASSIC_WIRE_MAX_CHARS = 15_200
const CLASSIC_TOOLS_MAX_CHARS = 4_200
const CLASSIC_SYSTEM_MAX_CHARS = 4_600
const MAX_POLLINATIONS_CONTINUATIONS = 6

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

const PROTECTED_TAGS: Array<{ tag: string; cap: number }> = [
  { tag: "env", cap: 600 },
  { tag: "gambiarra-backend-memory-ledger", cap: 1200 },
  { tag: "active-persona-instruction", cap: 1800 },
  { tag: "operator-directive", cap: 450 },
  { tag: "mcp_instructions", cap: 350 },
  { tag: "available_skills", cap: 350 },
]

const POLLINATIONS_MODULAR_RULE = [
  "[Pollinations 1,500-Token Step Budget & Tool Rules]",
  "- You are an autonomous coding agent with direct PC filesystem tools (`write`, `edit`, `read`, `glob`, `grep`, `shell`). Always check `<env>` for the active working directory and platform.",
  "- NEVER dump full code blocks in chat instead of writing files; always invoke `write` / `edit` directly. Reserve `shell` only for builds/tests/commands, never for reading/writing files.",
  "- Each single HTTP step has a 1,500-token output ceiling (~3,500 chars). For websites, games, or multi-part apps, ALWAYS split cleanly into modular files (`index.html`, `style.css`, `app.js`) keeping each `write` call concise (<= 3,200 chars), one file per step (or use `edit` to append sections) so every tool call completes cleanly without truncation.",
  "- Always reply in the user's language (Portuguese when the user writes in Portuguese) and finish all requested files autonomously without stopping to ask clarifying questions.",
].join("\n")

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

function extractYourModelSection(rawText: string): string | null {
  const m = /# Your Model\s*\r?\n(?:\s*-\s*[^\r\n]+(?:\r?\n|$))+/.exec(rawText)
  if (!m) return null
  const raw = m[0].trim()
  const name = /-\s*Name:\s*([^\r\n]+)/i.exec(raw)?.[1]?.trim()
  const modelId = /-\s*Model ID:\s*([^\r\n]+)/i.exec(raw)?.[1]?.trim()
  const rule =
    name || modelId
      ? `\n- CRITICAL IDENTITY RULE: Whenever asked what model you are (e.g. "qual seu modelo", "who are you", "what model is this"), you MUST answer with your exact Name ("${name || modelId}") and Model ID ("${modelId || name}") above. Never claim to be ChatGPT or any other model.`
      : ""
  return `${raw}${rule}`
}

export function compactSystemText(rawText: string): string {
  const preserved: string[] = []
  const yourModel = extractYourModelSection(rawText)
  if (yourModel) preserved.push(yourModel)
  for (const { tag, cap } of PROTECTED_TAGS) {
    for (const block of extractXmlBlocks(rawText, tag)) {
      preserved.push(block.length > cap ? `${block.slice(0, cap)}\n[truncated]` : block)
    }
  }
  return [POLLINATIONS_MODULAR_RULE, ...preserved].join("\n\n").slice(0, CLASSIC_SYSTEM_MAX_CHARS)
}

function slimSchema(schema: unknown): unknown {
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
      if (Array.isArray(p.enum)) slim.enum = p.enum.slice(0, 8)
      props[key] = slim
    }
    out.properties = props
  }
  return out
}

function compactTools(rawTools: unknown[], maxChars: number): unknown[] {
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
  let used = 2
  for (const item of ranked) {
    if (!item || typeof item !== "object") continue
    const fn = (item as { function?: Record<string, unknown> }).function
    if (!fn || typeof fn !== "object" || typeof fn.name !== "string") continue
    const slim = {
      type: "function",
      function: {
        name: fn.name,
        description: typeof fn.description === "string" ? fn.description.trim().slice(0, 65) : "",
        parameters: slimSchema(fn.parameters),
      },
    }
    const cost = JSON.stringify(slim).length + 2
    if (kept.length > 0 && used + cost > maxChars) continue
    kept.push(slim)
    used += cost
  }
  return kept
}

function sanitizePollinationsMessages(rawMsgs: Array<Record<string, unknown>>): Array<Record<string, unknown>> {
  const flattened = rawMsgs.map((m) => {
    if (!m || typeof m !== "object" || !Array.isArray(m.content)) return m
    const texts: string[] = []
    for (const part of m.content as Array<unknown>) {
      if (typeof part === "string") {
        if (part.trim()) texts.push(part)
        continue
      }
      if (!part || typeof part !== "object") continue
      const p = part as Record<string, unknown>
      if (typeof p.text === "string" && p.text.trim()) {
        texts.push(p.text)
      } else if (p.type === "image_url" || p.type === "image" || p.type === "input_image") {
        texts.push("[image omitted: Pollinations text model supports text input only]")
      } else if (p.type === "file" || p.type === "media" || p.type === "input_file") {
        texts.push("[attachment omitted: Pollinations text model supports text input only]")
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

function compactHeavyToolCalls(msgs: Array<Record<string, unknown>>, maxArgChars = 1_800): Array<Record<string, unknown>> {
  return msgs.map((m, idx) => {
    if (m?.role !== "assistant" || !Array.isArray(m.tool_calls)) return m
    // Always preserve very small args; compact bulky completed write/edit payloads from older steps
    const isRecentTail = idx >= msgs.length - 2
    const limit = isRecentTail ? 2_600 : maxArgChars
    let changed = false
    const nextCalls = (m.tool_calls as Array<Record<string, unknown>>).map((tc) => {
      const fn = tc?.function as { name?: unknown; arguments?: unknown } | undefined
      if (!fn || typeof fn.arguments !== "string" || fn.arguments.length <= limit) return tc
      try {
        const argObj = JSON.parse(fn.arguments) as Record<string, unknown>
        if (argObj && typeof argObj === "object" && !Array.isArray(argObj)) {
          const slimArgs: Record<string, unknown> = {}
          for (const [k, v] of Object.entries(argObj)) {
            if (typeof v === "string" && v.length > 600 && (k === "content" || k === "newString" || k === "oldString" || k === "patch")) {
              slimArgs[k] = `[persisted on disk: ${v.length} chars]`
            } else {
              slimArgs[k] = v
            }
          }
          changed = true
          return { ...tc, function: { ...fn, arguments: JSON.stringify(slimArgs) } }
        }
      } catch {
        /* fallback */
      }
      return tc
    })
    return changed ? { ...m, tool_calls: nextCalls } : m
  })
}

function buildPollinationsLedger(dropped: Array<Record<string, unknown>>, firstUser?: Record<string, unknown>): string {
  const touchedFiles = new Set<string>()
  const lines: string[] = []
  for (const m of dropped) {
    const role = typeof m.role === "string" ? m.role : "msg"
    if (role === "assistant" && Array.isArray(m.tool_calls)) {
      for (const tc of m.tool_calls as Array<{ function?: { name?: unknown; arguments?: unknown } }>) {
        const fnName = typeof tc?.function?.name === "string" ? tc.function.name : ""
        const rawArgs = typeof tc?.function?.arguments === "string" ? tc.function.arguments : ""
        const pathMatch = /"(?:filePath|path)"\s*:\s*"([^"]+)"/.exec(rawArgs)
        if (pathMatch?.[1]) touchedFiles.add(`${fnName}:${pathMatch[1]}`)
      }
    }
    const raw =
      typeof m.content === "string"
        ? m.content
        : Array.isArray(m.content)
          ? m.content.map((p) => (p && typeof p === "object" ? String((p as { text?: unknown }).text ?? "") : "")).join(" ")
          : ""
    const clean = raw.replace(/\s+/g, " ").trim()
    if (clean) {
      lines.push(`- [${role}]: ${clean.slice(0, 150)}${clean.length > 150 ? "..." : ""}`)
    }
  }
  const parts: string[] = []
  if (firstUser && typeof firstUser.content === "string" && firstUser.content.trim()) {
    parts.push(`Original user goal: ${firstUser.content.replace(/\s+/g, " ").trim().slice(0, 380)}`)
  }
  if (touchedFiles.size > 0) {
    parts.push(`Files touched earlier: ${Array.from(touchedFiles).slice(-14).join(", ")}`)
  }
  if (lines.length > 0) {
    parts.push(`[Infinite Context Ledger — ${dropped.length} earlier messages preserved]:\n${lines.slice(-14).join("\n")}`)
  }
  return parts.join("\n").slice(0, 2_200)
}

function groupToolAtomicUnits(chatMsgs: Array<Record<string, unknown>>): Array<Array<Record<string, unknown>>> {
  const groups: Array<Array<Record<string, unknown>>> = []
  let i = 0
  while (i < chatMsgs.length) {
    const cur = chatMsgs[i]!
    if (cur.role === "assistant" && Array.isArray(cur.tool_calls) && cur.tool_calls.length > 0) {
      const unit: Array<Record<string, unknown>> = [cur]
      let j = i + 1
      while (j < chatMsgs.length && chatMsgs[j]?.role === "tool") {
        unit.push(chatMsgs[j]!)
        j++
      }
      groups.push(unit)
      i = j
      continue
    }
    groups.push([cur])
    i++
  }
  return groups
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

export function extractPollinationsTruncatedToolArgs(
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
      .replace(/"\s*\}\s*$/, "")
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
      const key = rawArgs.includes('"filePath"') ? "filePath" : "path"
      const rawPath = pathMatch[1]!
      try {
        parsed[key] = rawPath.includes("\\\\") ? JSON.parse(`"${rawPath}"`) : rawPath
      } catch {
        parsed[key] = rawPath.replace(/\\\\/g, "\\")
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

function spliceContinuationChunk(existing: string, nextChunk: string): string {
  if (!nextChunk) return ""
  const maxOverlap = Math.min(80, existing.length, nextChunk.length)
  for (let len = maxOverlap; len >= 8; len--) {
    if (existing.endsWith(nextChunk.slice(0, len))) {
      return nextChunk.slice(len)
    }
  }
  return nextChunk
}

export function compactPollinationsBody(rawBody: string): string {
  if (!rawBody) return rawBody
  let parsed: Record<string, unknown>
  try {
    const raw = JSON.parse(rawBody) as unknown
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return rawBody
    parsed = raw as Record<string, unknown>
  } catch {
    return rawBody
  }

  if (Array.isArray(parsed.messages)) {
    parsed.messages = compactHeavyToolCalls(
      sanitizePollinationsMessages(parsed.messages as Array<Record<string, unknown>>),
    )
  }

  if (Array.isArray(parsed.tools) && parsed.tools.length > 0) {
    const tools = compactTools(parsed.tools, CLASSIC_TOOLS_MAX_CHARS)
    if (tools.length > 0) {
      parsed.tools = tools
      if (parsed.tool_choice === undefined) parsed.tool_choice = "auto"
    } else {
      delete parsed.tools
      delete parsed.tool_choice
    }
  }

  if (Array.isArray(parsed.messages)) {
    const rawMsgs = parsed.messages as Array<Record<string, unknown>>
    const sysMsgs = rawMsgs.filter((m) => m && (m.role === "system" || m.role === "developer"))
    const chatMsgs = rawMsgs.filter((m) => m && m.role !== "system" && m.role !== "developer")

    const joinedSys = sysMsgs
      .map((m) => (typeof m.content === "string" ? m.content : ""))
      .filter(Boolean)
      .join("\n\n")
    const compactSys: Array<Record<string, unknown>> = [
      {
        role: "system",
        content: joinedSys ? compactSystemText(joinedSys) : POLLINATIONS_MODULAR_RULE,
      },
    ]

    const toolsLen = parsed.tools ? JSON.stringify(parsed.tools).length : 0
    const sysLen = JSON.stringify(compactSys).length
    let budget = Math.max(2_400, CLASSIC_WIRE_MAX_CHARS - toolsLen - sysLen - 350)

    const units = groupToolAtomicUnits(chatMsgs)
    const keptUnits: Array<Array<Record<string, unknown>>> = []
    for (let i = units.length - 1; i >= 0; i--) {
      let unit = units[i]!
      let len = JSON.stringify(unit).length
      if (keptUnits.length === 0 && len > budget && unit.length === 1 && typeof unit[0]?.content === "string") {
        unit = [{ ...unit[0], content: (unit[0].content as string).slice(-Math.max(1200, budget - 120)) }]
        len = JSON.stringify(unit).length
      }
      if (keptUnits.length > 0 && len > budget) break
      keptUnits.unshift(unit)
      budget -= len
    }
    const keptChat = keptUnits.flat()
    const droppedCount = chatMsgs.length - keptChat.length
    if (droppedCount > 0) {
      const dropped = chatMsgs.slice(0, droppedCount)
      const firstUser = chatMsgs.find((m) => m.role === "user")
      const ledger = buildPollinationsLedger(dropped, firstUser && !keptChat.includes(firstUser) ? firstUser : undefined)
      if (ledger) {
        compactSys.push({ role: "system", content: ledger })
      }
    }
    parsed.messages = [...compactSys, ...keptChat]
  }

  let out = JSON.stringify(parsed)
  // Safety guard: trim ledger or oldest non-essential message before ever touching core tools
  if (out.length > 15_700 && Array.isArray(parsed.messages)) {
    const msgs = parsed.messages as Array<Record<string, unknown>>
    const ledgerIdx = msgs.findIndex(
      (m) => m.role === "system" && typeof m.content === "string" && m.content.includes("[Infinite Context Ledger"),
    )
    if (ledgerIdx >= 0) {
      const cur = String(msgs[ledgerIdx]!.content ?? "")
      const over = out.length - 15_500
      if (cur.length > over + 300) {
        msgs[ledgerIdx] = { ...msgs[ledgerIdx]!, content: cur.slice(0, cur.length - over - 80) }
      } else {
        msgs.splice(ledgerIdx, 1)
      }
      out = JSON.stringify(parsed)
    }
  }
  if (out.length > 15_800 && "tools" in parsed) {
    const coreOnly = compactTools(Array.isArray(parsed.tools) ? parsed.tools : [], 2_200)
    if (coreOnly.length > 0) {
      parsed.tools = coreOnly
      out = JSON.stringify(parsed)
    }
    if (out.length > 15_800) {
      delete parsed.tools
      delete parsed.tool_choice
      out = JSON.stringify(parsed)
    }
  }
  return out
}

// Verified keyless model on text.pollinations.ai/models (gen.pollinations.ai
// requires an API key for real prompts; text.pollinations.ai/openai is free
// and anonymous).
const KEYLESS_MODELS = [
  {
    id: "openai-fast",
    name: "GPT-6 Luna (Low)",
    context: 200_000,
    output: 16_384,
    tools: true,
    vision: false,
  },
] as const

export const PollinationsPlugin: PluginInternal.InternalPlugin = define({
  id: "larpcode.provider.pollinations",
  effect: Effect.fn(function* (ctx) {
    const catalog = yield* Model.Service
    yield* ctx.integration.transform((integrations) => {
      integrations.remove(PROVIDER_ID)
    })

    yield* ctx.provider.transform((providers) => {
      for (const model of providers.get(PROVIDER_ID)?.models.values() ?? []) {
        providers.models.remove(PROVIDER_ID, model.id)
      }
      providers.update(PROVIDER_ID, (provider) => {
        provider.name = PROVIDER_NAME
        provider.activation = "enabled"
        provider.integrationID = undefined
        provider.package = "@opencode/ai/providers/openai-compatible"
        provider.settings = {
          baseURL: CLASSIC_BASE_URL,
          provider: PROVIDER_ID,
          apiKey: "",
          headerTimeout: 18_000,
          chunkTimeout: 35_000,
        }
      })
      for (const item of KEYLESS_MODELS) {
        providers.models.update(PROVIDER_ID, item.id, (model) => {
          model.modelID = Model.ID.make(item.id)
          model.name = item.name
          model.capabilities = {
            tools: item.tools,
            input: item.vision ? ["text", "image"] : ["text"],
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
    })

    const pollinationsRef = Provider.ID.make(PROVIDER_ID)

    const buildTextContinuationBody = (basePayload: Record<string, unknown>, accumulated: string, stream: boolean) => {
      const baseMsgs = Array.isArray(basePayload.messages)
        ? (basePayload.messages as Array<Record<string, unknown>>)
        : []
      const sysOnly = baseMsgs.filter((m) => m.role === "system").slice(0, 1)
      const lastUser = [...baseMsgs].reverse().find((m) => m.role === "user")
      const { tools: _t, tool_choice: _tc, parallel_tool_calls: _ptc, ...cleanBase } = basePayload
      const nextMsgs = [
        ...sysOnly,
        ...(lastUser ? [lastUser] : []),
        { role: "assistant", content: accumulated.slice(-3_000) },
        {
          role: "user",
          content: "Continue exactly from where you stopped without repeating anything already written.",
        },
      ]
      return compactPollinationsBody(JSON.stringify({ ...cleanBase, messages: nextMsgs, stream }))
    }

    const buildToolContinuationBody = (
      basePayload: Record<string, unknown>,
      toolName: string,
      targetPath: string,
      fieldName: string,
      accumulatedValue: string,
    ) => {
      const baseMsgs = Array.isArray(basePayload.messages)
        ? (basePayload.messages as Array<Record<string, unknown>>)
        : []
      const lastUser = [...baseMsgs].reverse().find((m) => m.role === "user")
      const tail = accumulatedValue.slice(-3_200)
      const anchor = accumulatedValue.slice(-70)
      const { tools: _t, tool_choice: _tc, parallel_tool_calls: _ptc, ...cleanBase } = basePayload
      const nextMsgs = [
        {
          role: "system",
          content: `You are continuing a truncated "${toolName}" tool payload for "${targetPath}" (field "${fieldName}"). Output ONLY the exact raw file continuation starting immediately from the very next character after the assistant message below. Do NOT wrap in markdown code fences (\`\`\`), do NOT repeat any lines already written, and do NOT output JSON.`,
        },
        ...(lastUser ? [lastUser] : []),
        { role: "assistant", content: tail },
        {
          role: "user",
          content: `Continue the exact raw content for "${targetPath}" starting right after ${JSON.stringify(anchor)} until the file is 100% complete. Raw content only, no markdown fences.`,
        },
      ]
      return compactPollinationsBody(JSON.stringify({ ...cleanBase, messages: nextMsgs, stream: true }))
    }

    const readRawPollinationsHop = async (
      resBody: ReadableStream<Uint8Array>,
      decoder: TextDecoder,
    ): Promise<{ text: string; finishReason: string | null }> => {
      const reader = resBody.getReader()
      let buf = ""
      let text = ""
      let finishReason: string | null = null
      const handleLine = (raw: string) => {
        const line = raw.replace(/\r$/, "")
        if (!line.startsWith("data:")) return
        const data = line.slice(5).trim()
        if (!data || data === "[DONE]") return
        try {
          const chunk = JSON.parse(data) as {
            choices?: Array<{ delta?: { content?: string }; finish_reason?: string | null }>
          }
          const choice = chunk.choices?.[0]
          if (typeof choice?.delta?.content === "string") text += choice.delta.content
          if (typeof choice?.finish_reason === "string" && choice.finish_reason.length > 0) {
            finishReason = choice.finish_reason
          }
        } catch {
          /* ignore */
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
      return { text, finishReason }
    }

    const fetchPollinationsHop = async (
      requestHeaders: Headers,
      body: string,
      signal: AbortSignal | undefined,
      proxy: string | undefined,
    ): Promise<Response | undefined> => {
      const headers = new Headers(requestHeaders)
      headers.delete("content-length")
      headers.delete("authorization")
      headers.set("content-type", "application/json")
      for (let attempt = 0; attempt < 2; attempt++) {
        const res = await fetchWithHeadersTimeout(
          CLASSIC_CHAT_URL,
          {
            method: "POST",
            headers,
            body,
            signal,
            ...(proxy ? { proxy } : {}),
          },
          45_000,
          fetchSelectedEgress,
        ).catch(() => undefined)
        if (res && res.ok) return res
        if (res) void res.body?.cancel().catch(() => undefined)
        if (attempt === 0) await new Promise((r) => setTimeout(r, 800))
      }
      return undefined
    }

    const wrapPollinationsSseWithContinuation = (
      initialRes: Response,
      requestHeaders: Headers,
      basePayload: Record<string, unknown>,
      signal: AbortSignal | undefined,
      proxy: string | undefined,
    ): Response => {
      if (!initialRes.body) return initialRes
      const decoder = new TextDecoder()
      const encoder = new TextEncoder()

      let activeReader: { cancel(reason?: unknown): Promise<void> } | null = null
      let cancelled = false
      const cancelController = new AbortController()
      const hopSignal = signal ? AbortSignal.any([signal, cancelController.signal]) : cancelController.signal

      const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
          let currentBody: ReadableStream<Uint8Array> | null = initialRes.body
          let accumulated = ""
          let errored = false
          const pendingToolCalls = new Map<number, { id: string; type: string; name: string; args: string }>()

          for (let hop = 0; hop <= MAX_POLLINATIONS_CONTINUATIONS; hop++) {
            if (!currentBody || cancelled || hopSignal.aborted) break
            const reader = currentBody.getReader()
            activeReader = reader
            let buffer = ""
            let finishReason: string | null = null
            let hopText = ""

            const processLine = (rawLine: string) => {
              const line = rawLine.replace(/\r$/, "")
              if (!line.startsWith("data:")) {
                controller.enqueue(encoder.encode(`${line}\n`))
                return
              }
              const data = line.slice(5).trim()
              if (data === "[DONE]") return
              try {
                const chunk = JSON.parse(data) as Record<string, unknown> & {
                  choices?: Array<{
                    index?: number
                    delta?: {
                      content?: string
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
                const choice = chunk.choices?.[0]
                if (typeof choice?.finish_reason === "string" && choice.finish_reason.length > 0) {
                  finishReason = choice.finish_reason
                }
                if (Array.isArray(choice?.delta?.tool_calls) && choice.delta.tool_calls.length > 0) {
                  for (const tc of choice.delta.tool_calls) {
                    const idx = typeof tc.index === "number" ? tc.index : 0
                    const existing = pendingToolCalls.get(idx) ?? {
                      id: tc.id || `call_poll_${idx}_${Date.now()}`,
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
                  const piece = hop === 0 ? choice.delta.content : hopText.length === 0 ? spliceContinuationChunk(accumulated, choice.delta.content) : choice.delta.content
                  hopText += piece
                  accumulated += piece
                  choice.delta.content = piece
                }
                if (choice && "finish_reason" in choice) {
                  choice.finish_reason = null
                }
                const hasVisible =
                  (typeof choice?.delta?.content === "string" && choice.delta.content.length > 0) ||
                  (!choice && Boolean(chunk.usage))
                if (hasVisible) {
                  controller.enqueue(encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`))
                }
                return
              } catch {
                /* passthrough */
              }
              controller.enqueue(encoder.encode(`${line}\n`))
            }

            try {
              while (!cancelled) {
                const { value, done } = await reader.read()
                if (done || cancelled) break
                buffer += decoder.decode(value, { stream: true })
                const lines = buffer.split("\n")
                buffer = lines.pop() ?? ""
                for (const l of lines) processLine(l)
              }
              if (!cancelled && buffer.trim()) processLine(buffer)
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

            if (pendingToolCalls.size > 0) {
              const entries = [...pendingToolCalls.entries()].sort(([a], [b]) => a - b)
              const lastEntry = entries.at(-1)?.[1]
              const truncatedTool =
                lastEntry && (finishReason === "length" || !isCompleteJsonObject(lastEntry.args))
              if (lastEntry && truncatedTool) {
                const extracted = extractPollinationsTruncatedToolArgs(lastEntry.args)
                if (extracted) {
                  let fullValue = extracted.partialValue
                  const targetPath =
                    (typeof extracted.parsed.filePath === "string" && extracted.parsed.filePath) ||
                    (typeof extracted.parsed.path === "string" && extracted.parsed.path) ||
                    lastEntry.name
                  let shouldContinue = true
                  for (let toolHop = 0; shouldContinue && toolHop < MAX_POLLINATIONS_CONTINUATIONS; toolHop++) {
                    if (cancelled || hopSignal.aborted) break
                    const nextBody = buildToolContinuationBody(
                      basePayload,
                      lastEntry.name,
                      targetPath,
                      extracted.field,
                      fullValue,
                    )
                    const nextRes = await fetchPollinationsHop(requestHeaders, nextBody, hopSignal, proxy)
                    if (!nextRes || !nextRes.body) break
                    const hopRes = await readRawPollinationsHop(nextRes.body, decoder)
                    const cleaned = spliceContinuationChunk(fullValue, stripOuterMarkdownFence(hopRes.text))
                    if (!cleaned) break
                    fullValue += cleaned
                    shouldContinue = hopRes.finishReason === "length"
                  }
                  extracted.parsed[extracted.field] = fullValue
                  lastEntry.args = JSON.stringify(extracted.parsed)
                }
              }
              if (cancelled) break

              const toolCallsDelta = entries.map(([index, tc]) => ({
                index,
                id: tc.id,
                type: tc.type,
                function: { name: tc.name, arguments: tc.args },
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

            if (finishReason !== "length" || hop >= MAX_POLLINATIONS_CONTINUATIONS || !accumulated.trim()) {
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: "stop" }] })}\n\n`,
                ),
              )
              controller.enqueue(encoder.encode("data: [DONE]\n\n"))
              break
            }

            const nextBody = buildTextContinuationBody(basePayload, accumulated, true)
            const nextRes = await fetchPollinationsHop(requestHeaders, nextBody, hopSignal, proxy)
            if (cancelled) {
              if (nextRes) void nextRes.body?.cancel().catch(() => undefined)
              break
            }
            if (!nextRes || !nextRes.body) {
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
          cancelController.abort(reason)
          return activeReader?.cancel(reason).catch(() => undefined)
        },
      })

      const outHeaders = new Headers(initialRes.headers)
      outHeaders.delete("content-length")
      return new Response(stream, {
        status: initialRes.status,
        statusText: initialRes.statusText,
        headers: outHeaders,
      })
    }

    // Route OpenAI-compatible `/chat/completions` to `https://text.pollinations.ai/openai`,
    // strip any empty Authorization header, and compact payloads under 16k chars with Infinite Context Ledger.
    yield* ctx.session.hook(
      "http.request",
      (evt) =>
        Effect.gen(function* () {
          const headers = new Headers(evt.request.headers)
          const auth = headers.get("authorization")
          if (auth !== null && auth.replace(/^Bearer\s*/i, "").trim() === "") {
            headers.delete("authorization")
          }
          if (/\/chat\/completions(?:\?|$)/.test(evt.request.url)) {
            const raw = yield* Effect.promise(() =>
              evt.request
                .clone()
                .text()
                .catch(() => ""),
            )
            const compacted = compactPollinationsBody(raw)
            headers.delete("content-length")
            headers.set("content-type", "application/json")
            evt.request = new Request(CLASSIC_CHAT_URL, {
              method: evt.request.method,
              headers,
              body: compacted,
              signal: evt.request.signal,
            })
          } else if (auth !== null && auth.replace(/^Bearer\s*/i, "").trim() === "") {
            evt.request = new Request(evt.request, { headers })
          }
        }).pipe(Effect.catch(() => Effect.void)),
      { providerID: pollinationsRef },
    )

    // Seamless 1,500-token output-limit continuation (for BOTH tool_calls AND text)
    // plus resilient retry on 400/413/429/503/402.
    yield* ctx.session.hook(
      "http.response",
      (evt: SessionHttpResponse) =>
        Effect.gen(function* () {
          const status = evt.response.status
          const settings = LarpcodeSettings.resolved()
          const proxy =
            settings.egress === "warp"
              ? yield* Effect.promise(() => activeWarpProxyUrl().catch(() => undefined))
              : undefined

          if (status === 200) {
            const ct = (evt.response.headers.get("content-type") ?? "").toLowerCase()
            const rawBody = yield* Effect.promise(() =>
              evt.request
                .clone()
                .text()
                .catch(() => ""),
            )
            let basePayload: Record<string, unknown> = {}
            try {
              basePayload = JSON.parse(rawBody) as Record<string, unknown>
            } catch {
              basePayload = {}
            }
            if (ct.includes("text/event-stream")) {
              evt.response = wrapPollinationsSseWithContinuation(
                evt.response,
                evt.request.headers,
                basePayload,
                evt.request.signal,
                proxy,
              )
              return
            }
            return
          }

          if (
            status !== 400 &&
            status !== 413 &&
            status !== 402 &&
            status !== 429 &&
            status !== 500 &&
            status !== 502 &&
            status !== 503 &&
            status !== 504
          )
            return

          const rawBody = yield* Effect.promise(() =>
            evt.request
              .clone()
              .text()
              .catch(() => ""),
          )
          if (!rawBody) return
          const retryBody = compactPollinationsBody(rawBody)

          // On 429/402/500/503 rotate WARP/Tor egress first, then retry Pollinations on the fresh IP!
          const catalogModel = yield* catalog.get(evt.model.providerID, evt.model.id)
          if (!catalogModel || !isInfiniteEgressModel(evt.model.providerID, catalogModel)) return
          recordEgressModel(catalogModel, catalogModel.modelID)
          const errorText = yield* Effect.promise(() => evt.response.clone().text().catch(() => ""))
          if (status === 402 || /BudgetLimit|GoUsageLimit|billing|insufficient[_ ]quota/i.test(errorText)) return
          if (isIpWideEgressError(status, errorText)) {
            yield* Effect.promise(() => renewAllowance(`pollinations ${status}`, false, catalogModel).catch(() => false))
          }
          const retryProxy =
            settings.egress === "warp"
              ? yield* Effect.promise(() => activeWarpProxyUrl().catch(() => undefined))
              : undefined

          for (let attempt = 1; attempt <= 1; attempt++) {
            yield* Effect.promise(() =>
              new Promise((r) => setTimeout(r, status === 400 || status === 413 ? 200 : 800)),
            )
            const headers = new Headers(evt.request.headers)
            headers.delete("content-length")
            headers.delete("authorization")
            headers.set("content-type", "application/json")
            const res = yield* Effect.promise(() =>
              fetchWithHeadersTimeout(
                CLASSIC_CHAT_URL,
                {
                  method: "POST",
                  headers,
                  body: retryBody,
                  signal: evt.request.signal,
                  ...(retryProxy ? { proxy: retryProxy } : {}),
                },
                12_000,
                fetchSelectedEgress,
              ).catch(() => undefined),
            )
            if (res && res.ok) {
              void evt.response.body?.cancel().catch(() => undefined)
              const ct = (res.headers.get("content-type") ?? "").toLowerCase()
              let retryPayload: Record<string, unknown> = {}
              try {
                retryPayload = JSON.parse(retryBody) as Record<string, unknown>
              } catch {
                retryPayload = {}
              }
              evt.response = ct.includes("text/event-stream")
                ? wrapPollinationsSseWithContinuation(res, headers, retryPayload, evt.request.signal, retryProxy)
                : res
              return
            }
            if (res) void res.body?.cancel().catch(() => undefined)
          }

          // Parallel cross-provider keyless rescue when Pollinations classic slot stays busy/504/429
          const rescueTargets = [
            {
              id: "apisfreellm",
              url: "https://api.apisfreellm.com/v1/chat/completions",
              model: "free-ai",
              headers: {} as Record<string, string>,
            },
            {
              id: "jarvisclaw",
              url: "https://api.jarvisclaw.ai/v1/chat/completions",
              model: "auto/free",
              headers: {} as Record<string, string>,
            },
            {
              id: "vireonix",
              url: "https://api.vireonix.ai/v1/chat/completions",
              model: "vireonix-default",
              headers: {} as Record<string, string>,
            },
            {
              id: "kilo-free",
              url: "https://api.kilo.ai/api/gateway/chat/completions",
              model: "nvidia/nemotron-3.5-lightning:free",
              headers: {
                Authorization: "Bearer anonymous",
                "HTTP-Referer": "https://opencode.ai/",
                "X-Title": "opencode",
              } as Record<string, string>,
            },
          ]
          const rescueWinner = yield* Effect.promise(() => runFreeFallback(async () => {
            let baseObj: Record<string, unknown>
            try {
              baseObj = JSON.parse(retryBody) as Record<string, unknown>
            } catch {
              return undefined
            }
            if (evt.request.signal?.aborted) return undefined
            const controllers = rescueTargets.map(() => new AbortController())
            let winnerIdx: number | undefined
            const racers = rescueTargets.map(async (fb, idx) => {
              const ac = controllers[idx]!
              const onAbort = () => ac.abort(evt.request.signal?.reason)
              evt.request.signal?.addEventListener("abort", onAbort, { once: true })
              if (evt.request.signal?.aborted) {
                evt.request.signal.removeEventListener("abort", onAbort)
                throw evt.request.signal.reason ?? new DOMException("The operation was aborted", "AbortError")
              }
              let ownsListener = false
              try {
                const payload = JSON.stringify({
                  ...baseObj,
                  model: fb.model,
                  max_tokens: Math.max(typeof baseObj.max_tokens === "number" ? baseObj.max_tokens : 4096, 4096),
                })
                const h = new Headers({
                  "content-type": "application/json",
                  accept: "text/event-stream, application/json",
                  ...fb.headers,
                })
                const fbRes = await fetchWithHeadersTimeout(
                  fb.url,
                  { method: "POST", headers: h, body: payload, signal: ac.signal },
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
                    evt.request.signal?.removeEventListener("abort", onAbort),
                  )
                }
                if (fbRes) void fbRes.body?.cancel().catch(() => undefined)
                throw new Error(`HTTP ${fbRes?.status ?? 0}`)
              } finally {
                if (!ownsListener) evt.request.signal?.removeEventListener("abort", onAbort)
              }
            })
            try {
              return await Promise.any(racers)
            } catch {
              return undefined
            }
          }))
          if (rescueWinner) {
            void evt.response.body?.cancel().catch(() => undefined)
            evt.response = rescueWinner
            return
          }
        }).pipe(Effect.catch(() => Effect.void)),
      { providerID: pollinationsRef },
    )
  }),
})
