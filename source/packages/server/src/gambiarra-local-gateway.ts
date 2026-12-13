import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import type { Socket } from "node:net"
import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto"
import {
  ai,
  LLMClient,
  LLMEvent,
  Media,
  Message,
  SystemPart,
  ToolCallPart,
  ToolChoice,
  ToolDefinition,
} from "@opencode/ai/effect"
import { LarpcodeAbliterated } from "@opencode/core/larpcode-abliterated"
import { App } from "@opencode/core/app"
import { CathorizonGatewayContext } from "@opencode/core/cathorizon-gateway-context"
import { CathorizonGatewayRequest } from "@opencode/core/cathorizon-gateway-request"
import { isProviderProxyURL } from "@opencode/core/cathorizon-provider-proxy"
import { PluginHooks } from "@opencode/core/plugin/hooks"
import * as LarpcodeFast from "@opencode/core/larpcode-fast"
import { Location } from "@opencode/core/location"
import { LocationServiceMap } from "@opencode/core/location-services"
import { Model } from "@opencode/core/model"
import { ModelResolver } from "@opencode/core/model-resolver"
import { Provider } from "@opencode/core/provider"
import { AbsolutePath } from "@opencode/core/schema"
import { SessionID } from "@opencode/schema/session-id"
import { Global } from "@opencode/util/global"
import * as LarpcodeSettings from "@opencode/util/larpcode-settings"
import { Effect, Stream, type JsonSchema } from "effect"

export type GatewayModelEntry = {
  id: string
  providerID: string
  modelID: string
  name: string
}

export type GatewayCooldownEntry = {
  key: string
  until: number
  reason: string
}

export type GatewayTelemetry = {
  requests: number
  streamRequests: number
  failovers: number
  errors: number
  lastModel: string
  lastStatus: number
  uptimeSeconds: number
  cooldowns: GatewayCooldownEntry[]
}

export type GatewayStatus = {
  enabled: boolean
  running: boolean
  port: number
  baseURL: string
  apiKeyHint: string
  apiKey: string
  defaultModel: string
  excludedProviders: string[]
  failover: boolean
  cooldownSec: number
  maxAttempts: number
  contextSanitize: boolean
  telemetry: GatewayTelemetry
  error?: string
}

type GatewayToolCall = {
  id: string
  name: string
  arguments: string
}

type GatewayMessage =
  | { role: "user"; text: string; images?: Array<{ mimeType: string; base64: string; filename: string }> }
  | { role: "assistant"; text: string; toolCalls?: GatewayToolCall[] }
  | { role: "tool"; toolCallId: string; name: string; text: string }

type GatewayToolDef = {
  name: string
  description: string
  inputSchema: JsonSchema.JsonSchema
}

export type RuntimeBridge = {
  listModels: () => Promise<GatewayModelEntry[]>
  streamChat: (input: {
    model?: string
    system: string[]
    messages: GatewayMessage[]
    tools?: GatewayToolDef[]
    toolChoice?: ToolChoice
    temperature?: number
    maxTokens?: number
    reasoningEffort?: string
    signal?: AbortSignal
    onDelta: (chunk: { content?: string; reasoning?: string; toolCall?: GatewayToolCall }) => void
  }) => Promise<{
    model: string
    fullText: string
    reasoningText: string
    toolCalls: GatewayToolCall[]
    finishReason: string
    usage?: { promptTokens: number; completionTokens: number; totalTokens: number }
  }>
}

export type GatewayProtocol = "chat" | "messages" | "responses"
type GatewayResult = Awaited<ReturnType<RuntimeBridge["streamChat"]>>

/** Normalize the public wire formats before the existing catalog and failover gates. */
export function normalizeGatewayPayload(payload: Record<string, unknown>, protocol: GatewayProtocol): Record<string, unknown> {
  if (protocol === "chat") return payload
  const messages: Array<Record<string, unknown>> = []
  const toolNames = new Map<string, string>()
  const system = protocol === "messages" ? extractText(payload.system) : extractText(payload.instructions)
  if (system) messages.push({ role: "system", content: system })
  const list = protocol === "responses" ? payload.input : payload.messages
  if (typeof list === "string") messages.push({ role: "user", content: list })
  if (Array.isArray(list)) {
    for (const entry of list) {
      if (typeof entry === "string") { messages.push({ role: "user", content: entry }); continue }
      if (!entry || typeof entry !== "object") continue
      const item = entry as Record<string, unknown>
      if (item.type === "function_call") {
        const id = typeof item.call_id === "string" ? item.call_id : `call_${randomUUID()}`
        const name = typeof item.name === "string" ? item.name : "tool"
        toolNames.set(id, name)
        messages.push({ role: "assistant", content: "", tool_calls: [{
          id, type: "function", function: { name, arguments: typeof item.arguments === "string" ? item.arguments : JSON.stringify(item.arguments ?? {}) },
        }] })
      } else if (item.type === "function_call_output") {
        const id = String(item.call_id ?? "")
        messages.push({ role: "tool", tool_call_id: id, name: toolNames.get(id) ?? "tool",
          content: typeof item.output === "string" ? item.output : JSON.stringify(item.output ?? {}) })
      } else if (protocol === "messages" && Array.isArray(item.content)) {
        const pending: unknown[] = []
        const calls: unknown[] = []
        const flush = () => {
          if (pending.length || calls.length) messages.push({
            role: item.role === "assistant" ? "assistant" : "user",
            content: pending.splice(0),
            ...(calls.length ? { tool_calls: calls.splice(0) } : {}),
          })
        }
        for (const raw of item.content) {
          if (!raw || typeof raw !== "object") continue
          const block = raw as Record<string, unknown>
          if (block.type === "tool_use") {
            const id = typeof block.id === "string" ? block.id : `call_${randomUUID()}`
            const name = typeof block.name === "string" ? block.name : "tool"
            toolNames.set(id, name)
            calls.push({ id, type: "function", function: { name, arguments: JSON.stringify(block.input ?? {}) } })
          } else if (block.type === "tool_result") {
            flush()
            const id = String(block.tool_use_id ?? "")
            messages.push({ role: "tool", tool_call_id: id, name: toolNames.get(id) ?? "tool", content: extractText(block.content) })
          } else pending.push(block)
        }
        flush()
      } else messages.push({ role: item.role ?? "user", content: item.content })
    }
  }
  const tools = Array.isArray(payload.tools) ? payload.tools.map((raw) => {
    if (!raw || typeof raw !== "object") return raw
    const tool = raw as Record<string, unknown>
    if (tool.function) return tool
    return { type: "function", function: {
      name: tool.name, description: tool.description, parameters: tool.input_schema ?? tool.parameters,
    } }
  }) : undefined
  const choice = payload.tool_choice
  const toolChoice = choice && typeof choice === "object" ? (() => {
    const value = choice as { type?: string; name?: string }
    return value.type === "auto" || value.type === "none" ? value.type
      : value.type === "any" ? "required"
      : value.name ? { type: "function", function: { name: value.name } } : choice
  })() : choice
  return {
    ...payload, messages, tools, tool_choice: toolChoice,
    max_tokens: payload.max_output_tokens ?? payload.max_tokens,
  }
}

function gatewayUsage(result: GatewayResult) {
  return result.usage ?? { promptTokens: 0, completionTokens: 0, totalTokens: 0 }
}

function parseToolArguments(text: string): unknown {
  try { return JSON.parse(text || "{}") } catch { return { raw: text } }
}

function anthropicStop(result: GatewayResult) {
  return result.toolCalls.length ? "tool_use" : /length|max.tokens/.test(result.finishReason) ? "max_tokens" : "end_turn"
}

export function gatewayCompletionBody(protocol: GatewayProtocol, id: string, created: number, result: GatewayResult) {
  const usage = gatewayUsage(result)
  if (protocol === "messages") return {
    id, type: "message", role: "assistant", model: result.model,
    content: [
      ...(result.reasoningText ? [{ type: "thinking", thinking: result.reasoningText }] : []),
      ...(result.fullText ? [{ type: "text", text: result.fullText }] : []),
      ...result.toolCalls.map((call) => ({ type: "tool_use", id: call.id, name: call.name, input: parseToolArguments(call.arguments) })),
    ],
    stop_reason: anthropicStop(result), stop_sequence: null,
    usage: { input_tokens: usage.promptTokens, output_tokens: usage.completionTokens },
  }
  if (protocol === "responses") return {
    id, object: "response", created_at: created, model: result.model,
    status: /length|max.tokens/.test(result.finishReason) ? "incomplete" : "completed",
    error: null,
    incomplete_details: /length|max.tokens/.test(result.finishReason) ? { reason: "max_output_tokens" } : null,
    output: [
      ...(result.reasoningText ? [{ id: `${id}_reasoning`, type: "reasoning", summary: [{ type: "summary_text", text: result.reasoningText }] }] : []),
      ...(result.fullText ? [{ id: `${id}_message`, type: "message", status: "completed", role: "assistant",
        content: [{ type: "output_text", text: result.fullText, annotations: [] }] }] : []),
      ...result.toolCalls.map((call) => ({ id: `${id}_${call.id}`, type: "function_call", status: "completed", call_id: call.id, name: call.name, arguments: call.arguments })),
    ],
    output_text: result.fullText,
    usage: { input_tokens: usage.promptTokens, output_tokens: usage.completionTokens, total_tokens: usage.totalTokens },
  }
  return {
    id, object: "chat.completion", created, model: result.model,
    choices: [{ index: 0, message: {
      role: "assistant", content: result.fullText || (result.toolCalls.length ? null : ""),
      ...(result.reasoningText ? { reasoning_content: result.reasoningText } : {}),
      ...(result.toolCalls.length ? { tool_calls: result.toolCalls.map((call) => ({
        id: call.id, type: "function", function: { name: call.name, arguments: call.arguments },
      })) } : {}),
    }, finish_reason: result.toolCalls.length ? "tool_calls" : result.finishReason || "stop" }],
    usage: { prompt_tokens: usage.promptTokens, completion_tokens: usage.completionTokens, total_tokens: usage.totalTokens },
  }
}

function makeGatewayStream(res: http.ServerResponse, protocol: GatewayProtocol, id: string, created: number, model: string, includeUsage: boolean) {
  let started = false
  let sequence = 0
  let index = 0
  let block: { kind: string; index: number; id: string; text: string } | undefined
  const outputItems: Array<Record<string, unknown>> = []
  const event = (type: string, data: Record<string, unknown>) => {
    if (!res.writableEnded) res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data,
      ...(protocol === "responses" ? { sequence_number: sequence++ } : {}) })}\n\n`)
  }
  const chat = (delta: Record<string, unknown>, finish_reason: string | null = null, usage?: Record<string, number>) => {
    if (!res.writableEnded) res.write(`data: ${JSON.stringify({ id, object: "chat.completion.chunk", created, model,
      choices: usage ? [] : [{ index: 0, delta, finish_reason }], ...(usage ? { usage } : {}) })}\n\n`)
  }
  const start = () => {
    if (started || res.writableEnded) return
    started = true
    res.writeHead(200, { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-cache, no-transform", connection: "keep-alive" })
    if (protocol === "chat") chat({ role: "assistant" })
    else if (protocol === "messages") event("message_start", { message: { id, type: "message", role: "assistant", content: [], model,
      stop_reason: null, stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } } })
    else {
      const response = { id, object: "response", created_at: created, status: "in_progress", model, output: [] }
      event("response.created", { response })
      event("response.in_progress", { response })
    }
  }
  const closeBlock = () => {
    if (!block) return
    if (protocol === "messages") event("content_block_stop", { index: block.index })
    else if (protocol === "responses") {
      const item = block.kind === "text"
        ? { id: block.id, type: "message", status: "completed", role: "assistant", content: [{ type: "output_text", text: block.text, annotations: [] }] }
        : { id: block.id, type: "reasoning", summary: [{ type: "summary_text", text: block.text }] }
      if (block.kind === "text") {
        event("response.output_text.done", { item_id: block.id, output_index: block.index, content_index: 0, text: block.text })
        event("response.content_part.done", { item_id: block.id, output_index: block.index, content_index: 0, part: { type: "output_text", text: block.text, annotations: [] } })
      } else {
        event("response.reasoning_summary_text.done", { item_id: block.id, output_index: block.index, summary_index: 0, text: block.text })
        event("response.reasoning_summary_part.done", { item_id: block.id, output_index: block.index, summary_index: 0, part: { type: "summary_text", text: block.text } })
      }
      event("response.output_item.done", { output_index: block.index, item })
      outputItems.push(item)
    }
    block = undefined
  }
  const textDelta = (kind: "text" | "thinking", text: string) => {
    if (protocol === "chat") { chat({ [kind === "text" ? "content" : "reasoning_content"]: text }); return }
    if (block?.kind !== kind) {
      closeBlock()
      block = { kind, index: index++, id: `${id}_${kind}_${index}`, text: "" }
      if (protocol === "messages") event("content_block_start", { index: block.index,
        content_block: kind === "text" ? { type: "text", text: "" } : { type: "thinking", thinking: "" } })
      else {
        event("response.output_item.added", { output_index: block.index, item: kind === "text"
          ? { id: block.id, type: "message", status: "in_progress", role: "assistant", content: [] }
          : { id: block.id, type: "reasoning", summary: [] } })
        event(kind === "text" ? "response.content_part.added" : "response.reasoning_summary_part.added", {
          item_id: block.id, output_index: block.index,
          ...(kind === "text" ? { content_index: 0, part: { type: "output_text", text: "", annotations: [] } }
            : { summary_index: 0, part: { type: "summary_text", text: "" } }),
        })
      }
    }
    block!.text += text
    if (protocol === "messages") event("content_block_delta", { index: block!.index,
      delta: kind === "text" ? { type: "text_delta", text } : { type: "thinking_delta", thinking: text } })
    else event(kind === "text" ? "response.output_text.delta" : "response.reasoning_summary_text.delta", {
      item_id: block!.id, output_index: block!.index,
      ...(kind === "text" ? { content_index: 0 } : { summary_index: 0 }), delta: text,
    })
  }
  const tool = (call: GatewayToolCall) => {
    if (protocol === "chat") { chat({ tool_calls: [{ index: index++, id: call.id, type: "function", function: { name: call.name, arguments: call.arguments } }] }); return }
    closeBlock()
    const output_index = index++
    if (protocol === "messages") {
      event("content_block_start", { index: output_index, content_block: { type: "tool_use", id: call.id, name: call.name, input: {} } })
      event("content_block_delta", { index: output_index, delta: { type: "input_json_delta", partial_json: call.arguments } })
      event("content_block_stop", { index: output_index })
    } else {
      const item = { id: `${id}_${call.id}`, type: "function_call", status: "in_progress", call_id: call.id, name: call.name, arguments: "" }
      event("response.output_item.added", { output_index, item })
      event("response.function_call_arguments.delta", { output_index, item_id: item.id, delta: call.arguments })
      event("response.function_call_arguments.done", { output_index, item_id: item.id, arguments: call.arguments })
      const done = { ...item, status: "completed", arguments: call.arguments }
      event("response.output_item.done", { output_index, item: done })
      outputItems.push(done)
    }
  }
  return {
    started: () => started,
    delta: (chunk: Parameters<Parameters<RuntimeBridge["streamChat"]>[0]["onDelta"]>[0]) => {
      if (!chunk.content && !chunk.reasoning && !chunk.toolCall) return
      start()
      if (chunk.reasoning) textDelta("thinking", chunk.reasoning)
      if (chunk.content) textDelta("text", chunk.content)
      if (chunk.toolCall) tool(chunk.toolCall)
    },
    finish: (result: GatewayResult) => {
      const wasStarted = started
      start()
      if (!wasStarted) {
        if (result.reasoningText) textDelta("thinking", result.reasoningText)
        if (result.fullText) textDelta("text", result.fullText)
        result.toolCalls.forEach(tool)
      }
      closeBlock()
      const usage = gatewayUsage(result)
      if (protocol === "chat") {
        chat({}, result.toolCalls.length ? "tool_calls" : result.finishReason || "stop")
        if (includeUsage) chat({}, null, { prompt_tokens: usage.promptTokens, completion_tokens: usage.completionTokens, total_tokens: usage.totalTokens })
        if (!res.writableEnded) res.write("data: [DONE]\n\n")
      } else if (protocol === "messages") {
        event("message_delta", { delta: { stop_reason: anthropicStop(result), stop_sequence: null }, usage: { output_tokens: usage.completionTokens } })
        event("message_stop", {})
      } else event(/length|max.tokens/.test(result.finishReason) ? "response.incomplete" : "response.completed", {
        response: { ...gatewayCompletionBody(protocol, id, created, result), output: outputItems },
      })
      if (!res.writableEnded) res.end()
    },
    error: (message: string) => {
      if (protocol === "chat") {
        if (!res.writableEnded) res.write(`data: ${JSON.stringify({ error: { message } })}\n\ndata: [DONE]\n\n`)
      } else event("error", { error: { type: "api_error", message } })
      if (!res.writableEnded) res.end()
    },
  }
}

let server: http.Server | undefined
let activePort = 4199
let running = false
let startedAt = 0
let lastError: string | undefined
let activeBridge: RuntimeBridge | undefined
const gatewayConnections = new WeakMap<http.Server, { sockets: Set<Socket>; requests: Set<AbortController> }>()
let gatewayTransition: Promise<void> = Promise.resolve()

function transitionGateway<T>(operation: () => T | Promise<T>): Promise<T> {
  const result = gatewayTransition.then(operation)
  gatewayTransition = result.then(() => {}, () => {})
  return result
}

const telemetryStats = {
  requests: 0,
  streamRequests: 0,
  failovers: 0,
  errors: 0,
  lastModel: "",
  lastStatus: 0,
}

type CooldownRecord = {
  until: number
  reason: string
}

const cooldowns = new Map<string, CooldownRecord>()
let cooldownStateLoadedFrom: string | undefined

const DAILY_LIMIT_RE = /daily|24\s*h|quota\s+exceeded|reset\s+tomorrow|free\s*usage\s*limit/i
const RETRYABLE_MSG_RE =
  /\b(?:429|502|503)\b|rate[\s_-]?limit|too\s+many\s+requests|service\s+unavailable|bad\s+gateway|overloaded|quota|temporarily\s+unavailable|first[\s_-]?chunk/i

export const excludedGatewayProviders = ["xingchi", "freegg", "agentrouter", "agentrouter-gemini"] as const

function activeDataDir(): string {
  return process.env.XDG_DATA_HOME ? path.join(process.env.XDG_DATA_HOME, "opencode") : Global.Path.data
}

export function gatewayStateFilePath(): string {
  return path.join(activeDataDir(), "cathorizon-gateway-state.json")
}

function loadCooldownsFromDisk(): void {
  const file = gatewayStateFilePath()
  if (cooldownStateLoadedFrom === file) return
  cooldownStateLoadedFrom = file
  cooldowns.clear()
  const now = Date.now()
  try {
    if (!fs.existsSync(file)) return
    const raw = JSON.parse(fs.readFileSync(file, "utf8")) as unknown
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return
    const list = (raw as { cooldowns?: unknown }).cooldowns
    if (Array.isArray(list)) {
      for (const item of list) {
        if (!item || typeof item !== "object") continue
        const rec = item as { key?: unknown; until?: unknown; reason?: unknown }
        if (typeof rec.key === "string" && typeof rec.until === "number" && rec.until > now) {
          cooldowns.set(rec.key, {
            until: rec.until,
            reason: typeof rec.reason === "string" ? rec.reason : "cooldown",
          })
        }
      }
    }
  } catch {
    /* ignore corrupt state file */
  }
}

function saveCooldownsToDisk(): void {
  const file = gatewayStateFilePath()
  const now = Date.now()
  const active: GatewayCooldownEntry[] = []
  for (const [key, rec] of cooldowns.entries()) {
    if (rec.until <= now) {
      cooldowns.delete(key)
    } else {
      active.push({ key, until: rec.until, reason: rec.reason })
    }
  }
  try {
    const dir = path.dirname(file)
    fs.mkdirSync(dir, { recursive: true })
    const tmp = path.join(dir, `.gwstate-${process.pid}-${randomBytes(4).toString("hex")}.tmp`)
    const payload = JSON.stringify({ cooldowns: active, updatedAt: now }, null, 2) + "\n"
    fs.writeFileSync(tmp, payload, "utf8")
    fs.renameSync(tmp, file)
  } catch {
    /* cooldown persistence is best-effort */
  }
}

function isInCooldown(key: string): boolean {
  loadCooldownsFromDisk()
  const rec = cooldowns.get(key)
  if (!rec) return false
  if (rec.until <= Date.now()) {
    cooldowns.delete(key)
    return false
  }
  return true
}

function markCooldown(key: string, seconds: number, reason: string): void {
  loadCooldownsFromDisk()
  const clampedSec = Math.max(5, Math.min(3600, Math.floor(seconds) || 45))
  cooldowns.set(key, {
    until: Date.now() + clampedSec * 1000,
    reason: reason.slice(0, 200),
  })
  saveCooldownsToDisk()
}

export function clearCooldowns(): { cleared: number } {
  loadCooldownsFromDisk()
  const cleared = cooldowns.size
  cooldowns.clear()
  saveCooldownsToDisk()
  return { cleared }
}

export function getGatewayTelemetry(): GatewayTelemetry {
  loadCooldownsFromDisk()
  const now = Date.now()
  const activeCooldowns: GatewayCooldownEntry[] = []
  for (const [key, rec] of cooldowns.entries()) {
    if (rec.until <= now) {
      cooldowns.delete(key)
    } else {
      activeCooldowns.push({ key, until: rec.until, reason: rec.reason })
    }
  }
  return {
    requests: telemetryStats.requests,
    streamRequests: telemetryStats.streamRequests,
    failovers: telemetryStats.failovers,
    errors: telemetryStats.errors,
    lastModel: telemetryStats.lastModel,
    lastStatus: telemetryStats.lastStatus,
    uptimeSeconds: running && startedAt > 0 ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0,
    cooldowns: activeCooldowns.sort((a, b) => a.key.localeCompare(b.key)),
  }
}

export function resetGatewayTelemetryForTesting(): void {
  telemetryStats.requests = 0
  telemetryStats.streamRequests = 0
  telemetryStats.failovers = 0
  telemetryStats.errors = 0
  telemetryStats.lastModel = ""
  telemetryStats.lastStatus = 0
  cooldowns.clear()
  cooldownStateLoadedFrom = undefined
}

export function setGatewayBridgeForTesting(bridge: RuntimeBridge | undefined): void {
  activeBridge = bridge
}

/** Keep private connections and routes back into either local server outside this catalog. */
export function gatewayModelAllowed(providerID: string, baseURL?: string, port = activePort) {
  const provider = providerID.toLowerCase()
  if (excludedGatewayProviders.some((id) => provider === id) || provider === "cathorizon-local") return false
  if (!baseURL) return true
  if (isProviderProxyURL(baseURL)) return false
  try {
    const url = new URL(baseURL)
    if (!["http:", "https:"].includes(url.protocol)) return false
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "")
    const loopback =
      host === "localhost" ||
      host === "::1" ||
      /^127\./.test(host) ||
      /^::ffff:(?:127\.|7f[0-9a-f]{2}:)/.test(host)
    if (
      loopback &&
      [port, LarpcodeSettings.resolved().localGatewayPort, 8787].includes(
        Number(url.port || (url.protocol === "https:" ? 443 : 80)),
      )
    )
      return false
  } catch {
    return false
  }
  return true
}

function authorized(req: http.IncomingMessage) {
  const header = req.headers.authorization
  const supplied =
    typeof header === "string" && /^Bearer\s+/i.test(header)
      ? header.replace(/^Bearer\s+/i, "").trim()
      : typeof req.headers["x-api-key"] === "string"
        ? req.headers["x-api-key"]
        : ""
  const expected = LarpcodeSettings.resolved().localGatewayApiKey
  const candidate = Buffer.from(supplied)
  const secret = Buffer.from(expected)
  return secret.length > 0 && candidate.length === secret.length && timingSafeEqual(candidate, secret)
}

function setCors(res: http.ServerResponse) {
  res.setHeader("access-control-allow-origin", "*")
  res.setHeader("access-control-allow-methods", "GET, POST, OPTIONS")
  res.setHeader("access-control-allow-headers", "authorization, content-type, x-api-key, anthropic-version, anthropic-beta, openai-beta, x-session-id, x-opencode-session, x-title, http-referer, x-stainless-lang, x-stainless-package-version, x-stainless-os, x-stainless-arch, x-stainless-runtime, x-stainless-runtime-version, x-stainless-retry-count, x-stainless-timeout")
  res.setHeader("access-control-max-age", "86400")
}

function sendJson(res: http.ServerResponse, status: number, body: unknown) {
  setCors(res)
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" })
  res.end(JSON.stringify(body))
}

class PayloadTooLargeError extends Error {
  constructor() {
    super("Request body too large")
    this.name = "PayloadTooLargeError"
  }
}

class ClientAbortedBodyError extends Error {
  constructor() {
    super("Client disconnected before request body completed")
    this.name = "ClientAbortedBodyError"
  }
}

function readBody(req: http.IncomingMessage, maxBytes = 8 * 1024 * 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    let settled = false
    const done = (fn: () => void) => {
      if (settled) return
      settled = true
      req.removeListener("data", onData)
      req.removeListener("end", onEnd)
      req.removeListener("error", onError)
      req.removeListener("aborted", onAborted)
      req.removeListener("close", onClose)
      fn()
    }
    const onData = (chunk: Buffer) => {
      size += chunk.length
      if (size > maxBytes) {
        done(() => {
          req.resume()
          reject(new PayloadTooLargeError())
        })
        return
      }
      chunks.push(chunk)
    }
    const onEnd = () => done(() => resolve(Buffer.concat(chunks).toString("utf8")))
    const onError = (err: Error) => done(() => reject(err))
    const onAborted = () => done(() => reject(new ClientAbortedBodyError()))
    const onClose = () => {
      if (!req.complete) done(() => reject(new ClientAbortedBodyError()))
    }
    req.on("data", onData)
    req.on("end", onEnd)
    req.on("error", onError)
    req.on("aborted", onAborted)
    req.on("close", onClose)
  })
}

function extractText(content: unknown): string {
  if (typeof content === "string") return content
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part
        if (part && typeof part === "object" && typeof (part as { text?: unknown }).text === "string") {
          return (part as { text: string }).text
        }
        return ""
      })
      .filter(Boolean)
      .join("\n")
  }
  return ""
}

function extractImages(content: unknown): NonNullable<Extract<GatewayMessage, { role: "user" }>["images"]> {
  if (!Array.isArray(content)) return []
  const images: NonNullable<Extract<GatewayMessage, { role: "user" }>["images"]> = []
  for (const raw of content) {
    if (!raw || typeof raw !== "object") continue
    const part = raw as {
      type?: string; image_url?: string | { url?: string }; url?: string
      source?: { type?: string; media_type?: string; data?: string }
    }
    const value = typeof part.image_url === "string" ? part.image_url : part.image_url?.url ?? part.url ??
      (part.type === "image" && part.source?.type === "base64" && typeof part.source.data === "string"
        ? `data:${part.source.media_type ?? "image/png"};base64,${part.source.data}` : undefined)
    if (typeof value !== "string") continue
    const match = /^data:(image\/[a-z0-9.+-]+);base64,([a-z0-9+/=\s]+)$/i.exec(value.trim())
    if (!match) throw new Error("Gateway images must use inline base64 data URLs")
    const base64 = match[2]!.replace(/\s/g, "")
    const bytes = Buffer.from(base64, "base64")
    if (!bytes.length || bytes.toString("base64") !== base64) throw new Error("Invalid base64 image")
    const mimeType = match[1]!.toLowerCase()
    images.push({ mimeType, base64, filename: `image_${images.length + 1}.${mimeType.slice(6).replace(/[^a-z0-9]/g, "")}` })
  }
  return images
}

function parseUpstreamError(
  cause: unknown,
  defaultCooldownSec: number,
): { status: number; message: string; retryable: boolean; cooldownSec: number; reason: string } {
  const message = cause instanceof Error ? cause.message : String(cause)
  let status = 500
  let retryAfterHeader = ""

  if (cause && typeof cause === "object") {
    const obj = cause as Record<string, unknown>
    const nested = obj.cause && typeof obj.cause === "object" ? (obj.cause as Record<string, unknown>) : undefined
    const resp = obj.response && typeof obj.response === "object" ? (obj.response as Record<string, unknown>) : undefined
    for (const candidate of [obj.status, obj.statusCode, resp?.status, nested?.status, nested?.statusCode]) {
      if (typeof candidate === "number" && Number.isFinite(candidate) && candidate >= 100 && candidate <= 599) {
        status = Math.floor(candidate)
        break
      }
    }
    const headersObj = obj.headers ?? obj.responseHeaders ?? resp?.headers ?? nested?.headers
    if (headersObj instanceof Headers) {
      retryAfterHeader = headersObj.get("retry-after") ?? ""
    } else if (headersObj && typeof headersObj === "object") {
      for (const [k, v] of Object.entries(headersObj as Record<string, unknown>)) {
        if (k.toLowerCase() === "retry-after" && (typeof v === "string" || typeof v === "number")) {
          retryAfterHeader = String(v)
          break
        }
      }
    }
  }

  if (status === 500) {
    if (/\b429\b/.test(message)) status = 429
    else if (/\b503\b/.test(message)) status = 503
    else if (/\b502\b/.test(message)) status = 502
    else if (/not found/i.test(message)) status = 404
  }

  const retryable = status === 429 || status === 502 || status === 503 || RETRYABLE_MSG_RE.test(message)

  let cooldownSec = defaultCooldownSec
  const parsedRetryAfter = Number(retryAfterHeader.trim())
  if (retryAfterHeader.trim() && Number.isFinite(parsedRetryAfter) && parsedRetryAfter > 0) {
    cooldownSec = Math.max(5, Math.min(3600, Math.floor(parsedRetryAfter)))
  } else if (DAILY_LIMIT_RE.test(message)) {
    cooldownSec = 3600
  }

  const reason = status === 429 || status === 502 || status === 503 ? `HTTP ${status}: ${message}` : message
  return { status, message, retryable, cooldownSec, reason }
}

function parseChatInputs(payload: Record<string, unknown>): {
  system: string[]
  messages: GatewayMessage[]
  parsedTools: GatewayToolDef[]
  toolChoice: ToolChoice | undefined
  temperature: number | undefined
  maxTokens: number | undefined
  reasoningEffort: string | undefined
} {
  const rawMessages = Array.isArray(payload.messages) ? payload.messages : []
  const system: string[] = []
  const messages: GatewayMessage[] = []
  const toolNameById = new Map<string, string>()

  for (const item of rawMessages) {
    if (!item || typeof item !== "object") continue
    const msg = item as {
      role?: unknown
      content?: unknown
      tool_call_id?: unknown
      name?: unknown
      tool_calls?: unknown
    }
    const role = typeof msg.role === "string" ? msg.role.toLowerCase() : "user"
    const text = extractText(msg.content)
    const images = role === "user" ? extractImages(msg.content) : []

    if (role === "system" || role === "developer") {
      if (text) system.push(text)
    } else if (role === "assistant") {
      const parsedCalls: GatewayToolCall[] = []
      if (Array.isArray(msg.tool_calls)) {
        for (const rawCall of msg.tool_calls) {
          if (!rawCall || typeof rawCall !== "object") continue
          const call = rawCall as { id?: unknown; function?: { name?: unknown; arguments?: unknown } }
          const fnName = typeof call.function?.name === "string" ? call.function.name.trim() : ""
          if (!fnName) continue
          const id = typeof call.id === "string" && call.id ? call.id : `call_${randomUUID().slice(0, 12)}`
          const args =
            typeof call.function?.arguments === "string"
              ? call.function.arguments
              : JSON.stringify(call.function?.arguments ?? {})
          toolNameById.set(id, fnName)
          parsedCalls.push({ id, name: fnName, arguments: args })
        }
      }
      if (text || parsedCalls.length > 0) {
        messages.push({ role: "assistant", text, ...(parsedCalls.length > 0 ? { toolCalls: parsedCalls } : {}) })
      }
    } else if (role === "tool") {
      const toolCallId =
        typeof msg.tool_call_id === "string" && msg.tool_call_id
          ? msg.tool_call_id
          : `call_${randomUUID().slice(0, 8)}`
      const toolName = (typeof msg.name === "string" && msg.name.trim()) || toolNameById.get(toolCallId) || "tool"
      messages.push({ role: "tool", toolCallId, name: toolName, text: text || "{}" })
    } else if (text || images.length) {
      messages.push({ role: "user", text, ...(images.length ? { images } : {}) })
    }
  }
  if (messages.length === 0) {
    messages.push({ role: "user", text: "Hello" })
  }

  const parsedTools: GatewayToolDef[] = []
  if (Array.isArray(payload.tools)) {
    for (const rawTool of payload.tools) {
      if (!rawTool || typeof rawTool !== "object") continue
      const fn = (rawTool as { function?: unknown }).function
      if (!fn || typeof fn !== "object") continue
      const fnObj = fn as { name?: unknown; description?: unknown; parameters?: unknown }
      const name = typeof fnObj.name === "string" ? fnObj.name.trim() : ""
      if (!name) continue
      const description = typeof fnObj.description === "string" ? fnObj.description : ""
      const inputSchema =
        fnObj.parameters && typeof fnObj.parameters === "object" && !Array.isArray(fnObj.parameters)
          ? (fnObj.parameters as JsonSchema.JsonSchema)
          : ({ type: "object", properties: {} } as JsonSchema.JsonSchema)
      parsedTools.push({ name, description, inputSchema })
    }
  }

  let toolChoice: ToolChoice | undefined
  if (typeof payload.tool_choice === "string") {
    if (payload.tool_choice === "auto" || payload.tool_choice === "none" || payload.tool_choice === "required") {
      toolChoice = ToolChoice.make(payload.tool_choice)
    }
  } else if (payload.tool_choice && typeof payload.tool_choice === "object") {
    const fnName = (payload.tool_choice as { function?: { name?: unknown } }).function?.name
    if (typeof fnName === "string" && fnName.trim()) {
      toolChoice = ToolChoice.named(fnName.trim())
    }
  }

  const temperature = typeof payload.temperature === "number" ? payload.temperature : undefined
  const maxTokens =
    typeof payload.max_completion_tokens === "number"
      ? payload.max_completion_tokens
      : typeof payload.max_tokens === "number"
        ? payload.max_tokens
        : undefined
  const explicitReasoning = payload.reasoning_effort ?? (payload.reasoning as { effort?: unknown } | undefined)?.effort
  const thinking = payload.thinking as { type?: unknown } | undefined
  const reasoningEffort = typeof explicitReasoning === "string" && explicitReasoning.trim()
    ? explicitReasoning.trim()
    : thinking?.type === "disabled" ? "none" : thinking?.type === "enabled" ? "high" : undefined

  return { system, messages, parsedTools, toolChoice, temperature, maxTokens, reasoningEffort }
}

async function handleRequest(req: http.IncomingMessage, res: http.ServerResponse, controller: AbortController) {
  setCors(res)
  if (req.method === "OPTIONS") {
    res.writeHead(204)
    res.end()
    return
  }

  const bridge = activeBridge
  if (!bridge) {
    sendJson(res, 503, { error: { message: "CatHorizon gateway runtime not ready", type: "service_unavailable" } })
    return
  }

  const url = new URL(req.url ?? "/", `http://127.0.0.1:${activePort}`)
  const pathname = url.pathname.replace(/\/+$/, "") || "/"

  if (req.method === "GET" && (pathname === "/" || pathname === "/health")) {
    sendJson(res, 200, {
      ok: true,
      service: "CatHorizon Local OpenAI Gateway",
      baseURL: `http://127.0.0.1:${activePort}/v1`,
      running,
      port: activePort,
      telemetry: getGatewayTelemetry(),
    })
    return
  }

  if (!authorized(req)) {
    sendJson(res, 401, { error: { message: "Use the API key of the CatHorizon server", type: "authentication_error" } })
    return
  }

  if (req.method === "GET" && (pathname === "/v1/models" || pathname === "/models")) {
    try {
      const models = (await bridge.listModels()).filter((m) => gatewayModelAllowed(m.providerID))
      const created = Math.floor(Date.now() / 1000)
      sendJson(res, 200, {
        object: "list",
        data: models.map((m) => ({
          id: m.id,
          object: "model",
          created,
          owned_by: m.providerID,
          name: m.name,
        })),
      })
    } catch (cause) {
      sendJson(res, 500, { error: { message: String(cause), type: "server_error" } })
    }
    return
  }

  if (req.method === "GET" && (pathname.startsWith("/v1/models/") || pathname.startsWith("/models/"))) {
    try {
      const id = decodeURIComponent(pathname.replace(/^\/(?:v1\/)?models\//, ""))
      const models = (await bridge.listModels()).filter((model) => gatewayModelAllowed(model.providerID))
      const model = models.find((item) => item.id === id || item.modelID === id)
      sendJson(res, model ? 200 : 404, model ? {
        id: model.id, object: "model", created: Math.floor(Date.now() / 1000), owned_by: model.providerID, name: model.name,
      } : { error: { type: "model_not_found", message: `Model is outside the CatHorizon server catalog: ${id}` } })
    } catch {
      sendJson(res, 503, { error: { type: "service_unavailable", message: "The CatHorizon server catalog is unavailable" } })
    }
    return
  }

  const protocol: GatewayProtocol | undefined = /^(?:\/v1)?\/chat\/completions$/.test(pathname) ? "chat"
    : /^(?:\/v1)?\/messages$/.test(pathname) ? "messages"
    : /^(?:\/v1)?\/responses$/.test(pathname) ? "responses" : undefined
  if (req.method === "POST" && protocol) {
    let rawPayload: Record<string, unknown>
    try {
      const raw = await readBody(req)
      const parsed = JSON.parse(raw) as unknown
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        sendJson(res, 400, { error: { message: "JSON object required", type: "invalid_request_error" } })
        return
      }
      rawPayload = normalizeGatewayPayload(parsed as Record<string, unknown>, protocol)
    } catch (cause) {
      if (cause instanceof PayloadTooLargeError) {
        sendJson(res, 413, { error: { message: cause.message, type: "invalid_request_error" } })
        return
      }
      if (cause instanceof ClientAbortedBodyError || controller.signal.aborted) {
        return
      }
      sendJson(res, 400, { error: { message: `Invalid JSON: ${String(cause)}`, type: "invalid_request_error" } })
      return
    }

    const cfg = LarpcodeSettings.resolved()
    const payload = cfg.localGatewayContextSanitize
      ? CathorizonGatewayContext.sanitizeGatewayPayload(rawPayload)
      : rawPayload

    const requested = typeof payload.model === "string" ? payload.model.trim() : ""
    const isExplicitModel = Boolean(requested && requested !== "auto")

    // Defense-in-depth: explicit excluded provider prefix is rejected immediately before SSE.
    if (isExplicitModel && requested.includes("/")) {
      const explicitProvider = requested.slice(0, requested.indexOf("/")).trim()
      if (!gatewayModelAllowed(explicitProvider)) {
        sendJson(res, 404, {
          error: {
            message: `Model is outside the CatHorizon server catalog: ${requested}`,
            type: "model_not_found",
          },
        })
        return
      }
    }

    let available: GatewayModelEntry[]
    let primaryModel: GatewayModelEntry
    try {
      // Only allowed gateway models can ever enter selection or failover plans.
      available = (await bridge.listModels()).filter((item) => gatewayModelAllowed(item.providerID))
      const selected = isExplicitModel ? requested : cfg.localGatewayModel
      const model = selected
        ? available.find((item) => item.id === selected || item.modelID === selected)
        : available.find((item) => item.providerID === "opencode" && item.modelID.endsWith("-free")) ?? available[0]
      if (!model) {
        sendJson(res, selected ? 404 : 503, {
          error: {
            message: selected
              ? `Model is outside the CatHorizon server catalog: ${selected}`
              : "No model is available in the CatHorizon server catalog",
            type: "model_not_found",
          },
        })
        return
      }
      primaryModel = model
    } catch {
      sendJson(res, 503, {
        error: { message: "The CatHorizon server catalog is unavailable", type: "service_unavailable" },
      })
      return
    }

    // Build attempt plan: strictly single-model when failover is off; when opt-in failover is enabled,
    // walk uncooled ALLOWED models only (never excluded providers, never 8787, never self-loopback).
    const attemptModels: string[] = []
    if (!cfg.localGatewayFailover) {
      attemptModels.push(primaryModel.id)
    } else {
      const maxAttempts = Math.max(1, Math.min(8, cfg.localGatewayMaxAttempts))
      if (!isInCooldown(primaryModel.id)) {
        attemptModels.push(primaryModel.id)
      }
      for (const candidate of available) {
        if (attemptModels.length >= maxAttempts) break
        if (candidate.id === primaryModel.id) continue
        if (isInCooldown(candidate.id)) continue
        attemptModels.push(candidate.id)
      }
      // If every allowed model is currently cooled down, still try primaryModel once rather than empty plan.
      if (attemptModels.length === 0) {
        attemptModels.push(primaryModel.id)
      }
    }

    const stream = payload.stream === true
    telemetryStats.requests += 1
    if (stream) telemetryStats.streamRequests += 1

    const completionId = `chatcmpl-${randomUUID().replace(/-/g, "").slice(0, 24)}`
      .replace(/^chatcmpl-/, protocol === "messages" ? "msg_" : protocol === "responses" ? "resp_" : "chatcmpl-")
    const created = Math.floor(Date.now() / 1000)
    let lastStatus = 500
    let lastMessage = "All upstream gateway attempts failed"

    for (let attemptIndex = 0; attemptIndex < attemptModels.length; attemptIndex++) {
      if (controller.signal.aborted) return
      const candidateModel = attemptModels[attemptIndex]!
      if (attemptIndex > 0) {
        telemetryStats.failovers += 1
      }

      const stepPayload =
        attemptIndex > 0 ? CathorizonGatewayContext.degradeImages(payload) : payload
      let parsed: ReturnType<typeof parseChatInputs>
      try {
        parsed = parseChatInputs(stepPayload)
      } catch (error) {
        sendJson(res, 400, { error: { type: "invalid_request_error", message: error instanceof Error ? error.message : "Invalid messages" } })
        return
      }
      const { system, messages, parsedTools, toolChoice, temperature, maxTokens, reasoningEffort } = parsed

      if (stream) {
        const output = makeGatewayStream(res, protocol, completionId, created, candidateModel,
          (payload.stream_options as { include_usage?: unknown } | undefined)?.include_usage === true)

        try {
          const result = await bridge.streamChat({
            model: candidateModel,
            system,
            messages,
            ...(parsedTools.length > 0 ? { tools: parsedTools } : {}),
            ...(toolChoice ? { toolChoice } : {}),
            temperature,
            maxTokens,
            reasoningEffort,
            signal: controller.signal,
            onDelta: output.delta,
          })
          if (controller.signal.aborted) return
          output.finish(result)
          telemetryStats.lastModel = result.model
          telemetryStats.lastStatus = 200
          return
        } catch (cause) {
          if (controller.signal.aborted) return
          const errInfo = parseUpstreamError(cause, cfg.localGatewayCooldownSec)
          lastStatus = errInfo.status
          lastMessage = errInfo.message

          // If headers were already committed mid-stream, we cannot fail over cleanly.
          if (output.started()) {
            telemetryStats.errors += 1
            telemetryStats.lastStatus = errInfo.status
            output.error(errInfo.message)
            return
          }

          if (cfg.localGatewayFailover && errInfo.retryable) {
            markCooldown(candidateModel, errInfo.cooldownSec, errInfo.reason)
            if (attemptIndex + 1 < attemptModels.length) {
              continue
            }
          }

          telemetryStats.errors += 1
          telemetryStats.lastStatus = errInfo.status
          sendJson(res, errInfo.status, { error: { message: errInfo.message, type: "api_error" } })
          return
        }
      }

      // Non-streaming path
      try {
        const result = await bridge.streamChat({
          model: candidateModel,
          system,
          messages,
          ...(parsedTools.length > 0 ? { tools: parsedTools } : {}),
          ...(toolChoice ? { toolChoice } : {}),
          temperature,
          maxTokens,
          reasoningEffort,
          signal: controller.signal,
          onDelta: () => {},
        })
        if (controller.signal.aborted) return
        telemetryStats.lastModel = result.model
        telemetryStats.lastStatus = 200
        sendJson(res, 200, gatewayCompletionBody(protocol, completionId, created, result))
        return
      } catch (cause) {
        if (controller.signal.aborted) return
        const errInfo = parseUpstreamError(cause, cfg.localGatewayCooldownSec)
        lastStatus = errInfo.status
        lastMessage = errInfo.message
        if (cfg.localGatewayFailover && errInfo.retryable) {
          markCooldown(candidateModel, errInfo.cooldownSec, errInfo.reason)
          if (attemptIndex + 1 < attemptModels.length) {
            continue
          }
        }
        telemetryStats.errors += 1
        telemetryStats.lastStatus = errInfo.status
        sendJson(res, errInfo.status, { error: { message: errInfo.message, type: "api_error" } })
        return
      }
    }

    telemetryStats.errors += 1
    telemetryStats.lastStatus = lastStatus
    sendJson(res, lastStatus, { error: { message: lastMessage, type: "api_error" } })
    return
  }

  sendJson(res, 404, { error: { message: `Not found: ${pathname}`, type: "invalid_request_error" } })
}

async function stopGatewayListener(): Promise<void> {
  const current = server
  server = undefined
  running = false
  startedAt = 0
  if (!current) return
  const closed = new Promise<void>((resolve) => {
    current.close(() => resolve())
  })
  // Stop only this listener's upstream requests and sockets, including unfinished SSE and uploads.
  const connections = gatewayConnections.get(current)
  for (const controller of connections?.requests ?? []) controller.abort()
  for (const socket of connections?.sockets ?? []) socket.destroy()
  await closed
  gatewayConnections.delete(current)
}

export function stopGateway(): Promise<void> {
  return transitionGateway(stopGatewayListener)
}

async function startGatewayListener(port: number): Promise<GatewayStatus> {
  await stopGatewayListener()
  if (!LarpcodeSettings.resolved().localGatewayApiKey)
    LarpcodeSettings.set({ localGatewayApiKey: `cathorizon-${randomBytes(24).toString("hex")}` })
  loadCooldownsFromDisk()
  lastError = undefined
  activePort = port
  const connections = { sockets: new Set<Socket>(), requests: new Set<AbortController>() }
  const next = http.createServer((req, res) => {
    const controller = new AbortController()
    connections.requests.add(controller)
    const disconnect = () => {
      if (!res.writableEnded) controller.abort()
      connections.requests.delete(controller)
    }
    if (typeof res.once === "function") {
      res.once("close", disconnect)
      res.once("finish", () => {
        if (typeof res.off === "function") res.off("close", disconnect)
        connections.requests.delete(controller)
      })
    }
    void handleRequest(req, res, controller)
      .catch(() => {
        if (controller.signal.aborted || res.headersSent) { res.destroy(); return }
        sendJson(res, 500, { error: { type: "server_error", message: "The CatHorizon gateway request failed" } })
      })
      .finally(() => {
        connections.requests.delete(controller)
      })
  })
  gatewayConnections.set(next, connections)
  next.on("connection", (socket) => {
    connections.sockets.add(socket)
    socket.once("close", () => connections.sockets.delete(socket))
  })
  return new Promise((resolve) => {
    const onStartupError = (err: Error) => {
      running = false
      startedAt = 0
      lastError = err.message
      gatewayConnections.delete(next)
      resolve(getGatewayStatus())
    }
    next.once("error", onStartupError)
    next.listen(port, "127.0.0.1", () => {
      next.removeListener("error", onStartupError)
      next.on("error", (err) => {
        lastError = err.message
        if (server === next && !next.listening) {
          running = false
          startedAt = 0
        }
      })
      next.once("close", () => {
        if (server === next) {
          server = undefined
          running = false
          startedAt = 0
        }
        gatewayConnections.delete(next)
      })
      server = next
      running = true
      startedAt = Date.now()
      lastError = undefined
      resolve(getGatewayStatus())
    })
  })
}

export function startGateway(port = LarpcodeSettings.resolved().localGatewayPort): Promise<GatewayStatus> {
  return transitionGateway(() => startGatewayListener(port))
}

export function syncGateway(): Promise<GatewayStatus> {
  return transitionGateway(async () => {
    const cfg = LarpcodeSettings.resolved()
    if (!cfg.localGatewayEnabled) {
      await stopGatewayListener()
      return getGatewayStatus()
    }
    if (!cfg.localGatewayApiKey)
      LarpcodeSettings.set({ localGatewayApiKey: `cathorizon-${randomBytes(24).toString("hex")}` })
    if (running && activePort === cfg.localGatewayPort) return getGatewayStatus()
    return startGatewayListener(cfg.localGatewayPort)
  })
}

export function getGatewayStatus(): GatewayStatus {
  const cfg = LarpcodeSettings.resolved()
  const port = running ? activePort : cfg.localGatewayPort
  return {
    enabled: cfg.localGatewayEnabled,
    running,
    port,
    baseURL: `http://127.0.0.1:${port}/v1`,
    apiKeyHint: "Chave exclusiva do servidor CatHorizon; independente das chaves dos provedores.",
    apiKey: cfg.localGatewayApiKey,
    defaultModel: cfg.localGatewayModel,
    excludedProviders: [...excludedGatewayProviders],
    failover: cfg.localGatewayFailover,
    cooldownSec: cfg.localGatewayCooldownSec,
    maxAttempts: cfg.localGatewayMaxAttempts,
    contextSanitize: cfg.localGatewayContextSanitize,
    telemetry: getGatewayTelemetry(),
    error: lastError,
  }
}

export async function listGatewayModels(): Promise<GatewayModelEntry[]> {
  if (!activeBridge) return []
  return activeBridge
    .listModels()
    .then((list) => list.filter((m) => gatewayModelAllowed(m.providerID)))
    .catch(() => [])
}

/**
 * Registers the Effect-backed runtime bridge and starts the local OpenAI gateway
 * scoped to the sidecar server lifecycle.
 */
export const GambiarraGatewayLifecycle = Effect.acquireRelease(
  Effect.gen(function* () {
    const global = yield* Global.Service
    const locations = yield* LocationServiceMap.Service
    const llm = yield* LLMClient.Service
    const app = yield* App.Service
    const locServices = locations.get(Location.Ref.make({ directory: AbsolutePath.make(global.config) }))

    const runInLocation = <A, E>(
      eff: Effect.Effect<A, E, Model.Service | ModelResolver.Service | Provider.Service | PluginHooks.Service>,
      signal?: AbortSignal,
    ) => Effect.runPromise(eff.pipe(Effect.provide(locServices)), { signal })

    const availableModels = Effect.gen(function* () {
      const models = yield* Model.Service
      const providers = yield* Provider.Service
      const available = yield* models.available(["chat"])
      return yield* Effect.filter(available, (model) =>
        Effect.gen(function* () {
          if (!gatewayModelAllowed(model.providerID)) return false
          const provider = yield* providers.get(model.providerID)
          const baseURL = model.settings?.baseURL ?? provider?.settings?.baseURL
          return gatewayModelAllowed(model.providerID, typeof baseURL === "string" ? baseURL : undefined)
        }),
      )
    })

    activeBridge = {
      listModels: async () => {
        return runInLocation(
          Effect.gen(function* () {
            // Explicitly only chat/text models; image-only models stay isolated to GambiarraImage.
            const list = yield* availableModels
            return list
              .filter((m) => (m.type ?? "chat") === "chat")
              .map((m) => ({
                id: `${m.providerID}/${m.id}`,
                providerID: m.providerID,
                modelID: m.id,
                name: m.name || m.id,
              }))
              .sort((a, b) => a.id.localeCompare(b.id))
          }),
        )
      },
      streamChat: async (input) => {
        return runInLocation(
          Effect.gen(function* () {
            const resolver = yield* ModelResolver.Service

            const chatModels = yield* availableModels
            const selected = chatModels.find((model) => `${model.providerID}/${model.id}` === input.model)
            if (!selected) throw new Error(`Model not found in the CatHorizon server catalog: ${input.model ?? ""}`)
            const resolved = yield* resolver.resolve({ providerID: selected.providerID, id: selected.id })
            if (!resolved) {
              throw new Error(
                input.model
                  ? `Model not found or unavailable: ${input.model}`
                  : "No chat model is currently available in CatHorizon",
              )
            }
            if (!gatewayModelAllowed(resolved.ref.providerID, resolved.model.route.endpoint.baseURL))
              throw new Error("The selected route is outside the CatHorizon server catalog")

            const systemParts = input.system.map((s) => SystemPart.make(s))
            if (LarpcodeAbliterated.enabled()) {
              // Persona first, then our operating contract, as two separate
              // system parts. See LarpcodeAbliterated.systemParts for why they
              // are not concatenated.
              for (const part of LarpcodeAbliterated.systemParts({
                providerID: resolved.ref.providerID,
                modelID: resolved.ref.id,
              })) {
                systemParts.push(SystemPart.make(part.trimEnd()))
              }
            }

            const aiMessages = input.messages.map((m) => {
              if (m.role === "tool") {
                return Message.tool({ id: m.toolCallId, name: m.name, result: m.text })
              }
              if (m.role === "assistant") {
                if (!m.toolCalls || m.toolCalls.length === 0) return Message.assistant(m.text)
                const parts: Array<ReturnType<typeof Message.text> | ToolCallPart> = []
                if (m.text) parts.push(Message.text(m.text))
                for (const tc of m.toolCalls) {
                  let parsedInput: unknown = {}
                  try {
                    parsedInput = tc.arguments ? JSON.parse(tc.arguments) : {}
                  } catch {
                    parsedInput = { raw: tc.arguments }
                  }
                  parts.push(ToolCallPart.make({ id: tc.id, name: tc.name, input: parsedInput }))
                }
                return Message.assistant(parts)
              }
              return Message.user(m.images?.length ? [
                ...(m.text ? [Message.text(m.text)] : []),
                ...m.images.map((image) => ({ type: "media" as const,
                  media: Media.base64(image.base64, image.mimeType), filename: image.filename })),
              ] : m.text)
            })

            const toolDefs =
              input.tools && input.tools.length > 0
                ? input.tools.map((t) =>
                    ToolDefinition.make({
                      name: t.name,
                      description: t.description,
                      inputSchema: t.inputSchema,
                    }),
                  )
                : undefined

            const sessionID = SessionID.create()
            const request = ai.request({
              model: resolved.model,
              system: systemParts.length > 0 ? systemParts : undefined,
              messages: aiMessages,
              ...(toolDefs ? { tools: toolDefs } : {}),
              ...(input.toolChoice ? { toolChoice: input.toolChoice } : {}),
              ...(input.temperature !== undefined ? { temperature: input.temperature } : {}),
              ...(input.maxTokens !== undefined ? { maxTokens: input.maxTokens } : {}),
              ...(input.reasoningEffort !== undefined ? { providerOptions: { reasoningEffort: input.reasoningEffort } } : {}),
              headers: {
                "x-opencode-session": sessionID,
                "User-Agent": App.useragent(app),
                "x-opencode-client": app.name,
              },
            })
            const prepared = yield* CathorizonGatewayRequest.prepare(request, resolved.ref, {
              sessionID,
              allowURL: (url) => gatewayModelAllowed(resolved.ref.providerID, url),
            })

            let fullText = ""
            let reasoningText = ""
            const toolCalls: GatewayToolCall[] = []
            let finishReason = "stop"
            let promptTokens = 0
            let completionTokens = 0
            const startedAtMs = Date.now()

            yield* llm.stream(prepared.request, prepared.options).pipe(
              Stream.runForEach((event) => {
                if (LLMEvent.is.textDelta(event)) {
                  fullText += event.text
                  input.onDelta({ content: event.text })
                } else if (LLMEvent.is.reasoningDelta(event)) {
                  reasoningText += event.text
                  input.onDelta({ reasoning: event.text })
                } else if (LLMEvent.is.toolCall(event)) {
                  const tc: GatewayToolCall = {
                    id: event.id,
                    name: event.name,
                    arguments:
                      typeof event.input === "string" ? event.input : JSON.stringify(event.input ?? {}),
                  }
                  toolCalls.push(tc)
                  input.onDelta({ toolCall: tc })
                } else if (LLMEvent.is.stepFinish(event)) {
                  if (event.reason?.normalized) {
                    finishReason = event.reason.normalized === "tool-calls" ? "tool_calls" : event.reason.normalized
                  }
                  promptTokens += event.usage?.inputTokens ?? 0
                  completionTokens += event.usage?.outputTokens ?? 0
                }
                return Effect.void
              }),
            )

            // Feed the throughput table. Generation speed varies by two orders
            // of magnitude between models on this gateway, so observing it is
            // the only way to know which one is fast; see LarpcodeFast.
            try {
              LarpcodeFast.record(
                `${resolved.ref.providerID}/${resolved.ref.id}`.toLowerCase(),
                fullText.length,
                Date.now() - startedAtMs,
              )
            } catch {
              /* measurement must never affect a reply */
            }

            return {
              model: `${resolved.ref.providerID}/${resolved.ref.id}`,
              fullText,
              reasoningText,
              toolCalls,
              finishReason,
              usage: { promptTokens, completionTokens, totalTokens: promptTokens + completionTokens },
            }
          }),
          input.signal,
        )
      },
    }

    yield* Effect.promise(() => syncGateway())
  }),
  () =>
    Effect.promise(async () => {
      activeBridge = undefined
      await stopGateway()
    }),
)
