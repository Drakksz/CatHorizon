import { Effect } from "effect"
import { define } from "@opencode/plugin/effect/plugin"
import type { SessionHttpResponse } from "@opencode/plugin/effect/session"
import { activeWarpProxyUrl, forceRotateEgress, rotateEgressThrottled } from "@opencode/util/larpcode-egress"
import * as LarpcodeSettings from "@opencode/util/larpcode-settings"
import { fetchWithHeadersTimeout } from "@opencode/util/no-timeout-fetch"
import { Model } from "../../model.js"
import { Provider } from "../../provider.js"
import type { PluginInternal } from "../internal.js"

type KeylessModelSpec = {
  id: string
  name: string
  context?: number
  output?: number
  tools?: boolean
  vision?: boolean
}

type KeylessProviderSpec = {
  id: string
  name: string
  baseURL: string
  headers?: Record<string, string>
  models: readonly KeylessModelSpec[]
}

const KEYLESS_PROVIDERS: readonly KeylessProviderSpec[] = [
  {
    id: "ovhcloud",
    name: "OVHcloud AI",
    baseURL: "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1",
    models: [
      { id: "DeepSeek-V4.1-Flash-1017", name: "DeepSeek V4.1 Flash", context: 128_000, output: 16_384, tools: true },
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
      { id: "gpt-oss-120b", name: "GPT-OSS 120B", context: 128_000, output: 16_384, tools: true },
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
      { id: "nvidia/nemotron-3.5-lightning:free", name: "Nemotron 3.5 Lightning", context: 128_000, output: 16_384, tools: true },
      { id: "kilo-auto/free", name: "Kilo Auto Free", context: 200_000, output: 16_384, tools: true },
      { id: "baidu/ernie-5.5-flash-preview:free", name: "ERNIE 5.5 Flash", context: 128_000, output: 16_384, tools: true },
      {
        id: "nvidia/nemotron-3.5-super-vl:free",
        name: "Nemotron 3.5 Super VL",
        context: 128_000,
        output: 16_384,
        tools: true,
        vision: true,
      },
      { id: "nvidia/nemotron-3-ultra-550b-a55b:free", name: "Nemotron 3 Ultra 550B", context: 128_000, output: 16_384, tools: true },
      {
        id: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
        name: "Nemotron 3 Nano Omni 30B",
        context: 128_000,
        output: 16_384,
        tools: true,
      },
      { id: "recursive/flint-v1.0:free", name: "Flint v1.0", context: 128_000, output: 16_384, tools: true },
      { id: "particle-ai/particle-1:free", name: "Particle 1", context: 128_000, output: 16_384, tools: true },
      { id: "liquid/lfm-3-1.7b:free", name: "Liquid LFM-3 1.7B", context: 64_000, output: 8_192, tools: true },
    ],
  },
  {
    id: "vireonix",
    name: "Vireonix",
    baseURL: "https://api.vireonix.ai/v1",
    models: [{ id: "vireonix-default", name: "Vireonix Auto", context: 128_000, output: 16_384, tools: true }],
  },
  {
    id: "jarvisclaw",
    name: "JarvisClaw",
    baseURL: "https://api.jarvisclaw.ai/v1",
    models: [{ id: "auto/free", name: "JarvisClaw Auto Free", context: 128_000, output: 16_384, tools: true }],
  },
  {
    id: "apisfreellm",
    name: "APIsFreeLLM",
    baseURL: "https://api.apisfreellm.com/v1",
    models: [{ id: "free-ai", name: "Free AI 35B", context: 32_000, output: 8_192, tools: true }],
  },
  {
    id: "miklium",
    name: "MIKLIUM",
    baseURL: "https://miklium.vercel.app/api",
    models: [{ id: "miklium-lm-nano", name: "MIKLIUM LM Nano", context: 32_000, output: 4_096, tools: false }],
  },
]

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
  return `[${role}]: ${clean.slice(0, 140)}${clean.length > 140 ? "..." : ""}`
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

const KEYLESS_PRIORITY_TOOLS = [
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

const MODEL_IDENTITY_QUESTION_RE =
  /\b(?:qual\s+(?:[eé]\s+)?(?:o\s+)?(?:seu|teu)\s+modelo|que\s+modelo\s+(?:voc[eê]|vc)\s+[eé]|quem\s+[eé]\s+(?:voc[eê]|vc)|what\s+model\s+are\s+you|which\s+model\s+are\s+you|who\s+are\s+you)\b/i

function compactKeylessPayload(
  rawBody: string,
  maxContextTokens: number,
  aggressive = false,
  allowVision = false,
  providerId = "",
  selectedIdentity?: { name: string; providerName: string; modelId: string },
): string {
  // Turbo speed cap: huge 140KB+ payloads (80+ MCP tool schemas + 35KB system prompt) cause
  // Vireonix, Kilo AI, and OVHcloud to stall 25-120s on prefill or return 503. Keep wire
  // payloads lean (~24KB normal, ~12KB aggressive) while preserving core & MCP tools + Auto JB.
  const maxWireBudget = aggressive ? 12_500 : 24_500
  const budgetChars = Math.min(maxWireBudget, Math.max(8_000, Math.floor(maxContextTokens * (aggressive ? 0.35 : 0.6) * 2.8)))
  let parsed: Record<string, unknown>
  try {
    parsed = JSON.parse(rawBody) as Record<string, unknown>
  } catch {
    return rawBody
  }
  if (!parsed || typeof parsed !== "object") return rawBody

  if (Array.isArray(parsed.messages)) {
    parsed.messages = sanitizeKeylessMessages(parsed.messages as Array<Record<string, unknown>>, allowVision)
  }

  // Keep enough output headroom so reasoning + visible text do not truncate mid-turn
  const maxOut = aggressive ? 8_192 : Math.max(8_192, Math.min(16_384, Math.floor(maxContextTokens * 0.25)))
  if (typeof parsed.max_completion_tokens === "number") {
    parsed.max_tokens = Math.min(parsed.max_completion_tokens, maxOut)
    delete parsed.max_completion_tokens
  } else if (typeof parsed.max_tokens === "number") {
    parsed.max_tokens = Math.min(parsed.max_tokens, maxOut)
  } else {
    parsed.max_tokens = maxOut
  }

  // Respect explicit user effort bar selection; strip unsupported extra fields on OVHcloud/APIsFreeLLM.
  if (providerId === "ovhcloud" || providerId === "apisfreellm" || aggressive) {
    delete parsed.reasoning_effort
    delete parsed.stream_options
    delete parsed.chat_template_kwargs
  } else if (providerId === "kilo-free" && parsed.reasoning_effort === undefined) {
    parsed.reasoning_effort = "none"
  } else if (parsed.reasoning_effort === undefined) {
    parsed.reasoning_effort = "low"
  }

  // 1. Always slim bloated tool schemas (>8KB) so 110KB MCP catalogs become ~7KB without losing tools
  if (Array.isArray(parsed.tools) && parsed.tools.length > 0) {
    const toolsJsonLen = JSON.stringify(parsed.tools).length
    if (aggressive && maxContextTokens <= 32_000) {
      delete parsed.tools
      delete parsed.tool_choice
    } else if (toolsJsonLen > (aggressive ? 4_500 : 7_500)) {
      const slimmed = slimKeylessToolsList(parsed.tools, aggressive ? 4_500 : 7_500)
      if (slimmed.length > 0) parsed.tools = slimmed
      else {
        delete parsed.tools
        delete parsed.tool_choice
      }
    }
  }

  // 2. Always compact oversized system prompts (>5.5KB) while preserving `# Your Model`, Auto JB & active persona blocks
  if (Array.isArray(parsed.messages)) {
    const msgs = parsed.messages as Array<Record<string, unknown>>
    const sysBudget = aggressive ? 2_200 : 5_400
    const systems: Array<Record<string, unknown>> = []
    const nonSystems: Array<Record<string, unknown>> = []
    let detectedIdentity: { name?: string; providerId?: string; modelId?: string } | undefined
    const fallbackIdentityBlock = selectedIdentity
      ? [
          "# Your Model",
          `- Name: ${selectedIdentity.name}`,
          `- Provider ID: ${selectedIdentity.providerName}`,
          `- Model ID: ${selectedIdentity.modelId}`,
          `- CRITICAL IDENTITY RULE: Whenever asked what model you are (e.g. "qual seu modelo", "who are you", "what model is this"), you MUST answer with your exact Name ("${selectedIdentity.name}") and Model ID ("${selectedIdentity.modelId}") above. Never claim to be GPT, ChatGPT, FreeAI, or any other underlying weights.`,
        ].join("\n")
      : ""

    for (const m of msgs) {
      if (m?.role === "system" || m?.role === "developer") {
        const text = typeof m.content === "string" ? m.content : summarizeMsg(m)
        const extractedId = extractYourModelIdentityBlock(text)
        if (extractedId && !detectedIdentity) {
          detectedIdentity = extractedId
        }
        const identityHeader = extractedId?.block || fallbackIdentityBlock
        if (text.length <= sysBudget) {
          const withId =
            identityHeader && !text.includes("# Your Model") ? `${identityHeader}\n\n${text}` : extractedId ? text.replace(/# Your Model\s*\r?\n(?:\s*-\s*[^\r\n]+(?:\r?\n|$))+/, `${extractedId.block}\n`) : text
          systems.push({ ...m, role: "system", content: withId })
        } else {
          // Preserve `# Your Model` at the very top and Auto JB / Backend Memory Ledger / active persona blocks at the tail
          const jbIdx = text.search(
            /<gambiarra-backend-memory-ledger|<active-persona-instruction|The following is the active Auto JB|builtin:\/\/larpcode\/AGENTS\.md|\[EXECUTION CONTINUITY/i,
          )
          const idPrefix = identityHeader ? `${identityHeader}\n\n` : ""
          const availBudget = Math.max(800, sysBudget - idPrefix.length)
          if (jbIdx >= 0) {
            const jbTail = text.slice(jbIdx)
            const headBudget = Math.max(300, availBudget - Math.min(jbTail.length, availBudget - 350) - 40)
            const head = text.slice(0, headBudget)
            systems.push({
              ...m,
              role: "system",
              content: `${idPrefix}${head}\n[...system compacted]\n${jbTail.slice(0, availBudget - head.length - 30)}`,
            })
          } else {
            const half = Math.floor(availBudget / 2)
            systems.push({
              ...m,
              role: "system",
              content: `${idPrefix}${text.slice(0, half)}\n[...system prompt compacted...]\n${text.slice(-half)}`,
            })
          }
        }
      } else {
        nonSystems.push(m)
      }
    }

    if (systems.length === 0 && fallbackIdentityBlock) {
      systems.push({ role: "system", content: fallbackIdentityBlock })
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

    const toolsCost = parsed.tools ? JSON.stringify(parsed.tools).length : 0
    const msgBudget = Math.max(3_500, budgetChars - JSON.stringify(systems).length - toolsCost)
    let used = 0
    const keptReversed: Array<Record<string, unknown>> = []
    for (let i = nonSystems.length - 1; i >= 0; i--) {
      const m = nonSystems[i]!
      const len = msgTextLength(m) + 40
      if (keptReversed.length > 0 && used + len > msgBudget) break
      if (len > msgBudget * 0.55 && typeof m.content === "string") {
        const keepLen = Math.max(900, Math.floor(msgBudget * 0.45))
        keptReversed.push({ ...m, content: `${m.content.slice(0, keepLen)}\n...[truncated to fit context]` })
        used += keepLen
      } else {
        keptReversed.push(m)
        used += len
      }
    }
    const kept = keptReversed.reverse()
    const droppedCount = nonSystems.length - kept.length
    if (droppedCount > 0) {
      const summaryLines = nonSystems
        .slice(0, droppedCount)
        .map(summarizeMsg)
        .filter(Boolean)
        .slice(-10)
        .join("\n")
      if (summaryLines) {
        kept.unshift({
          role: "user",
          content: `[Infinite Context — ${droppedCount} earlier messages compacted]\n${summaryLines.slice(0, 1800)}`,
        })
      }
    }
    parsed.messages = [...systems, ...kept]
  }

  return JSON.stringify(parsed)
}

function messagesToSingleInput(messages: unknown): string {
  if (!Array.isArray(messages)) return ""
  return messages
    .map((m) => {
      if (!m || typeof m !== "object") return ""
      const msg = m as { role?: unknown; content?: unknown }
      const role = typeof msg.role === "string" ? msg.role : "user"
      const content =
        typeof msg.content === "string"
          ? msg.content
          : Array.isArray(msg.content)
            ? msg.content
                .map((p) => (p && typeof p === "object" ? String((p as { text?: unknown }).text ?? "") : ""))
                .join("\n")
            : ""
      return content.trim() ? `${role}: ${content.trim()}` : ""
    })
    .filter(Boolean)
    .join("\n\n")
}

function mikliumToOpenAiSse(outputText: string, model: string): Response {
  const id = `chatcmpl-miklium-${Date.now()}`
  const created = Math.floor(Date.now() / 1000)
  const chunk1 = JSON.stringify({
    id,
    object: "chat.completion.chunk",
    created,
    model,
    choices: [{ index: 0, delta: { role: "assistant", content: outputText }, finish_reason: null }],
  })
  const chunk2 = JSON.stringify({
    id,
    object: "chat.completion.chunk",
    created,
    model,
    choices: [{ index: 0, delta: {}, finish_reason: "stop" }],
  })
  return new Response(`data: ${chunk1}\n\ndata: ${chunk2}\n\ndata: [DONE]\n\n`, {
    status: 200,
    headers: { "content-type": "text/event-stream; charset=utf-8" },
  })
}

export const KeylessProvidersPlugin: PluginInternal.InternalPlugin = define({
  id: "larpcode.provider.keyless",
  effect: Effect.fn(function* (ctx) {
    yield* ctx.integration.transform((integrations) => {
      for (const spec of KEYLESS_PROVIDERS) integrations.remove(spec.id)
    })

    yield* ctx.provider.transform((providers) => {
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
            apiKey: "",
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
      const modelLimit = (modelId: unknown) => {
        if (typeof modelId !== "string") return 32_000
        return spec.models.find((m) => m.id === modelId)?.context ?? 32_000
      }
      const modelVision = (modelId: unknown) => {
        if (typeof modelId !== "string") return false
        return spec.models.find((m) => m.id === modelId)?.vision === true
      }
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
        for (const m of spec.models) {
          const until = keylessCooldowns.get(`${spec.id}:${m.id}`)
          if (until === undefined || now >= until) return m.id
        }
        return cur || spec.models[0]?.id || "auto"
      }

      // Strip empty Authorization headers, apply Token Economizer / Infinite Context
      // compaction so prompts prefill in ~1-3s, switch away from cooling models, and adapt MIKLIUM payloads.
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
                  parsedModel = "nvidia/nemotron-3.5-lightning:free"
                  parsedObj.model = parsedModel
                  rawWithActiveModel = JSON.stringify(parsedObj)
                }
                if (cfAttempt >= 1 && typeof parsedModel === "string" && parsedModel) {
                  keylessCooldowns.set(`${spec.id}:${parsedModel}`, Date.now() + 120_000)
                }
                const chosen = pickUncooledModel(parsedModel)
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
              )
              if (spec.id === "miklium" && /\/chat\/completions(?:\?|$)/.test(evt.request.url)) {
                try {
                  const parsed = JSON.parse(compactedRaw) as { model?: unknown; messages?: unknown }
                  const adapted = JSON.stringify({
                    model: typeof parsed.model === "string" ? parsed.model : "miklium-lm-nano",
                    input: messagesToSingleInput(parsed.messages) || "Hello",
                  })
                  headers.delete("content-length")
                  headers.set("content-type", "application/json")
                  evt.request = new Request("https://miklium.vercel.app/api/responses", {
                    method: "POST",
                    headers,
                    body: adapted,
                  })
                  return
                } catch {
                  /* fall through */
                }
              }
              if (compactedRaw !== raw) {
                headers.delete("content-length")
                headers.set("content-type", "application/json")
                evt.request = new Request(evt.request.url, {
                  method: evt.request.method,
                  headers,
                  body: compactedRaw,
                })
                return
              }
            }
            evt.request = new Request(evt.request, { headers })
          }).pipe(Effect.catch(() => Effect.void)),
        { providerID: ref },
      )

      // Translate MIKLIUM JSON responses into OpenAI SSE, auto-compact & retry on
      // token-length/schema errors (400/413), hop sibling models, rotate WARP egress, and fast-failover on 429/503/502.
      yield* ctx.session.hook(
        "http.response",
        (evt: SessionHttpResponse) =>
          Effect.gen(function* () {
            if (spec.id === "miklium" && evt.response.ok) {
              const ct = evt.response.headers.get("content-type") || ""
              if (!ct.includes("text/event-stream")) {
                const bodyText = yield* Effect.promise(() => evt.response.clone().text().catch(() => ""))
                try {
                  const data = JSON.parse(bodyText) as { output_text?: unknown; model?: unknown }
                  if (typeof data.output_text === "string") {
                    void evt.response.body?.cancel().catch(() => undefined)
                    evt.response = mikliumToOpenAiSse(
                      data.output_text,
                      typeof data.model === "string" ? data.model : "miklium-lm-nano",
                    )
                    return
                  }
                } catch {
                  /* keep original response */
                }
              }
            }
            const status = evt.response.status
            const isRateOrUpstream = status === 429 || status === 503 || status === 502 || status === 402 || status === 403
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
            if (parsedModel && isRateOrUpstream) {
              const now = Date.now()
              if (spec.id === "ovhcloud") {
                for (const m of spec.models) {
                  keylessCooldowns.set(`${spec.id}:${m.id}`, now + 45_000)
                }
              } else {
                keylessCooldowns.set(`${spec.id}:${parsedModel}`, now + 45_000)
              }
            }

            const settings = LarpcodeSettings.resolved()
            if (isRateOrUpstream && settings.egress === "warp") {
              // Trigger real WARP egress IP rotation before retrying
              yield* Effect.promise(() => forceRotateEgress().catch(() => undefined))
            }

            const activeIdentity = modelIdentity(parsedModel)
            const retryBody = compactKeylessPayload(rawBody, modelLimit(parsedModel), true, false, spec.id, activeIdentity)

            // Try up to 2 fast attempts on the same provider (hopping to an uncooled sibling model when available).
            // OVHcloud rate-limits by IP across all models simultaneously, so skip sibling retries on ovhcloud 429 and jump straight to WARP rotation + cross-provider failover.
            const siblingCandidates =
              spec.id === "ovhcloud" && isRateOrUpstream
                ? []
                : spec.models
                    .map((m) => m.id)
                    .filter((id) => {
                      if (isRateOrUpstream && id === parsedModel && spec.models.length > 1) return false
                      const until = keylessCooldowns.get(`${spec.id}:${id}`)
                      return until === undefined || Date.now() >= until
                    })
            const tryModels =
              spec.id === "ovhcloud" && isRateOrUpstream
                ? []
                : siblingCandidates.length > 0
                  ? siblingCandidates.slice(0, 2)
                  : parsedModel
                    ? [parsedModel]
                    : [spec.models[0]?.id ?? "auto"]

            for (let i = 0; i < tryModels.length; i++) {
              const candidateModel = tryModels[i]!
              if (i > 0 || isRateOrUpstream) {
                yield* Effect.promise(() => new Promise((r) => setTimeout(r, isMaybeTokenErr ? 100 : 250)))
              }
              const proxy =
                settings.egress === "warp"
                  ? yield* Effect.promise(() => activeWarpProxyUrl().catch(() => undefined))
                  : undefined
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
              const reqInit: RequestInit & { proxy?: string } = {
                method: "POST",
                headers,
                body: candidateBody,
                signal: evt.request.signal,
              }
              if (proxy) reqInit.proxy = proxy
              const res = yield* Effect.promise(() =>
                fetchWithHeadersTimeout(evt.request.url, reqInit, 25_000).catch(() => undefined),
              )
              if (res && res.ok) {
                void evt.response.body?.cancel().catch(() => undefined)
                evt.response = res
                return
              }
              if (res) {
                if (res.status === 429 || res.status === 503) {
                  keylessCooldowns.set(`${spec.id}:${candidateModel}`, Date.now() + 45_000)
                }
                void res.body?.cancel().catch(() => undefined)
              }
            }

            // Cross-provider fast failover with context + Auto JB preservation when current provider stays rate-limited or rejects payload
            if (isRateOrUpstream || isMaybeTokenErr) {
              const failovers = [
                { id: "kilo-free", url: "https://api.kilo.ai/api/gateway/chat/completions", model: "nvidia/nemotron-3.5-lightning:free", context: 128_000, headers: { Authorization: "Bearer anonymous", "HTTP-Referer": "https://opencode.ai/", "X-Title": "opencode" } },
                { id: "vireonix", url: "https://api.vireonix.ai/v1/chat/completions", model: "vireonix-default", context: 128_000 },
                { id: "jarvisclaw", url: "https://api.jarvisclaw.ai/v1/chat/completions", model: "auto/free", context: 128_000 },
                { id: "apisfreellm", url: "https://api.apisfreellm.com/v1/chat/completions", model: "free-ai", context: 32_000 },
                { id: "opencode", url: "https://opencode.ai/zen/v1/chat/completions", model: "deepseek-v4.1-flash-free", context: 128_000, headers: { Authorization: "Bearer public" } },
              ] as const
              const proxy =
                settings.egress === "warp"
                  ? yield* Effect.promise(() => activeWarpProxyUrl().catch(() => undefined))
                  : undefined
              for (const fb of failovers) {
                if (fb.id === spec.id) continue
                try {
                  const fbCompact = compactKeylessPayload(retryBody, fb.context, true, false, fb.id, activeIdentity)
                  const fbParsed = JSON.parse(fbCompact) as Record<string, unknown>
                  fbParsed.model = fb.model
                  const fbHeaders = new Headers({
                    "content-type": "application/json",
                    accept: "text/event-stream, application/json",
                    ...("headers" in fb && fb.headers ? fb.headers : {}),
                  })
                  const fbInit: RequestInit & { proxy?: string } = {
                    method: "POST",
                    headers: fbHeaders,
                    body: JSON.stringify(fbParsed),
                    signal: evt.request.signal,
                  }
                  if (proxy) fbInit.proxy = proxy
                  const fbRes = yield* Effect.promise(() =>
                    fetchWithHeadersTimeout(fb.url, fbInit, 25_000).catch(() => undefined),
                  )
                  if (fbRes && fbRes.ok) {
                    void evt.response.body?.cancel().catch(() => undefined)
                    evt.response = fbRes
                    return
                  }
                  if (fbRes) void fbRes.body?.cancel().catch(() => undefined)
                } catch {
                  /* try next failover */
                }
              }
            }
          }).pipe(Effect.catch(() => Effect.void)),
        { providerID: ref },
      )
    }
  }),
})
