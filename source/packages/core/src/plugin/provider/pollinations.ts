import { activeWarpProxyUrl, rotateEgressThrottled } from "@opencode/util/larpcode-egress"
import * as LarpcodeSettings from "@opencode/util/larpcode-settings"
import { fetchWithHeadersTimeout } from "@opencode/util/no-timeout-fetch"
import { define } from "@opencode/plugin/effect/plugin"
import type { SessionHttpResponse } from "@opencode/plugin/effect/session"
import { Effect } from "effect"
import { Model } from "../../model.js"
import { Provider } from "../../provider.js"
import type { PluginInternal } from "../internal.js"

const PROVIDER_ID = "pollinations"
const PROVIDER_NAME = "Pollinations (Free)"
const CLASSIC_BASE_URL = "https://text.pollinations.ai"
const CLASSIC_CHAT_URL = "https://text.pollinations.ai/openai"

// Classic API enforces a strict 16,000-character cap across messages + tools.
const CLASSIC_WIRE_MAX_CHARS = 15_200
const CLASSIC_TOOLS_MAX_CHARS = 4_600
const CLASSIC_SYSTEM_MAX_CHARS = 3_800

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
  { tag: "active-persona-instruction", cap: 2400 },
  { tag: "operator-directive", cap: 500 },
  { tag: "env", cap: 400 },
  { tag: "mcp_instructions", cap: 400 },
  { tag: "available_skills", cap: 400 },
]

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

function compactSystemText(rawText: string): string {
  const preserved: string[] = []
  const yourModel = extractYourModelSection(rawText)
  if (yourModel) preserved.push(yourModel)
  for (const { tag, cap } of PROTECTED_TAGS) {
    for (const block of extractXmlBlocks(rawText, tag)) {
      preserved.push(block.length > cap ? `${block.slice(0, cap)}\n[truncated]` : block)
    }
  }
  const base = "You are a helpful AI assistant. Reply in the user's language and follow active persona rules."
  return [base, ...preserved].join("\n\n").slice(0, CLASSIC_SYSTEM_MAX_CHARS)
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
        description: typeof fn.description === "string" ? fn.description.trim().slice(0, 70) : "",
        parameters: slimSchema(fn.parameters),
      },
    }
    const cost = JSON.stringify(slim).length + 2
    if (used + cost > maxChars) continue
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

function compactPollinationsBody(rawBody: string): string {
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
    parsed.messages = sanitizePollinationsMessages(parsed.messages as Array<Record<string, unknown>>)
  }

  const sanitizedRaw = JSON.stringify(parsed)
  // Fast path: once image/media parts are flattened to text, if under the 16,000-char Classic API limit,
  // still ensure `# Your Model` carries the strict identity rule so Pollinations never claims to be ChatGPT.
  if (sanitizedRaw.length <= CLASSIC_WIRE_MAX_CHARS && Array.isArray(parsed.messages)) {
    const msgs = parsed.messages as Array<Record<string, unknown>>
    for (let i = 0; i < msgs.length; i++) {
      const m = msgs[i]
      if (m && (m.role === "system" || m.role === "developer") && typeof m.content === "string") {
        const ruleBlock = extractYourModelSection(m.content)
        if (ruleBlock) {
          msgs[i] = {
            ...m,
            content: m.content.replace(/# Your Model\s*\r?\n(?:\s*-\s*[^\r\n]+(?:\r?\n|$))+/, `${ruleBlock}\n`),
          }
        }
      }
    }
    return JSON.stringify(parsed)
  }

  if (Array.isArray(parsed.tools) && parsed.tools.length > 0) {
    const tools = compactTools(parsed.tools, CLASSIC_TOOLS_MAX_CHARS)
    if (tools.length > 0) parsed.tools = tools
    else delete parsed.tools
  }

  if (Array.isArray(parsed.messages)) {
    const rawMsgs = parsed.messages as Array<Record<string, unknown>>
    const sysMsgs = rawMsgs.filter((m) => m && (m.role === "system" || m.role === "developer"))
    const chatMsgs = rawMsgs.filter((m) => m && m.role !== "system" && m.role !== "developer")

    const joinedSys = sysMsgs
      .map((m) => (typeof m.content === "string" ? m.content : ""))
      .filter(Boolean)
      .join("\n\n")
    const compactSys = joinedSys ? [{ role: "system", content: compactSystemText(joinedSys) }] : []

    const toolsLen = parsed.tools ? JSON.stringify(parsed.tools).length : 0
    const sysLen = JSON.stringify(compactSys).length
    let budget = Math.max(2000, CLASSIC_WIRE_MAX_CHARS - toolsLen - sysLen - 300)

    const keptChat: Array<Record<string, unknown>> = []
    for (let i = chatMsgs.length - 1; i >= 0; i--) {
      let msg = chatMsgs[i]!
      let len = JSON.stringify(msg).length
      if (keptChat.length === 0 && len > budget && typeof msg.content === "string") {
        msg = { ...msg, content: msg.content.slice(-Math.max(1000, budget - 100)) }
        len = JSON.stringify(msg).length
      }
      if (keptChat.length > 0 && len > budget) break
      keptChat.unshift(msg)
      budget -= len
    }
    parsed.messages = [...compactSys, ...keptChat]
  }

  let out = JSON.stringify(parsed)
  // Final safety guard: if still over 15,800 chars, drop tools so the turn always succeeds.
  if (out.length > 15_800 && "tools" in parsed) {
    delete parsed.tools
    delete parsed.tool_choice
    out = JSON.stringify(parsed)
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
    context: 128_000,
    output: 16_384,
    tools: true,
    vision: false,
  },
] as const

export const PollinationsPlugin: PluginInternal.InternalPlugin = define({
  id: "larpcode.provider.pollinations",
  effect: Effect.fn(function* (ctx) {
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

    // Route OpenAI-compatible `/chat/completions` to `https://text.pollinations.ai/openai`,
    // strip any empty Authorization header, and compact payloads under 16k chars.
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
            })
          } else if (auth !== null && auth.replace(/^Bearer\s*/i, "").trim() === "") {
            evt.request = new Request(evt.request, { headers })
          }
        }).pipe(Effect.catch(() => Effect.void)),
      { providerID: pollinationsRef },
    )

    // Resilient retry on 400/413/429/503/402: sanitize/compact, back off, and rotate WARP egress so
    // anonymous Pollinations slots recover automatically.
    yield* ctx.session.hook(
      "http.response",
      (evt: SessionHttpResponse) =>
        Effect.gen(function* () {
          const status = evt.response.status
          if (status !== 400 && status !== 413 && status !== 402 && status !== 429 && status !== 503) return

          const rawBody = yield* Effect.promise(() =>
            evt.request
              .clone()
              .text()
              .catch(() => ""),
          )
          if (!rawBody) return
          const retryBody = compactPollinationsBody(rawBody)

          const settings = LarpcodeSettings.resolved()
          if (settings.egress === "warp" && (status === 429 || status === 402)) {
            yield* Effect.promise(() => rotateEgressThrottled().catch(() => undefined))
          }
          const proxy =
            settings.egress === "warp"
              ? yield* Effect.promise(() => activeWarpProxyUrl().catch(() => undefined))
              : undefined

          for (let attempt = 1; attempt <= (status === 400 || status === 413 ? 1 : 3); attempt++) {
            yield* Effect.promise(() =>
              new Promise((r) => setTimeout(r, status === 400 || status === 413 ? 300 : attempt * 4_000)),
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
                  ...(proxy ? { proxy } : {}),
                },
                45_000,
              ).catch(() => undefined),
            )
            if (res && res.ok) {
              void evt.response.body?.cancel().catch(() => undefined)
              evt.response = res
              return
            }
            if (res) void res.body?.cancel().catch(() => undefined)
          }
        }).pipe(Effect.catch(() => Effect.void)),
      { providerID: pollinationsRef },
    )
  }),
})
