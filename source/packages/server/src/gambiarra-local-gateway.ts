import http from "node:http"
import { randomUUID } from "node:crypto"
import {
  ai,
  LLMClient,
  LLMEvent,
  Message,
  SystemPart,
  ToolCallPart,
  ToolChoice,
  ToolDefinition,
} from "@opencode/ai/effect"
import { LarpcodeAbliterated } from "@opencode/core/larpcode-abliterated"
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

export type GatewayStatus = {
  enabled: boolean
  running: boolean
  port: number
  baseURL: string
  apiKeyHint: string
  error?: string
}

type GatewayToolCall = {
  id: string
  name: string
  arguments: string
}

type GatewayMessage =
  | { role: "user"; text: string }
  | { role: "assistant"; text: string; toolCalls?: GatewayToolCall[] }
  | { role: "tool"; toolCallId: string; name: string; text: string }

type GatewayToolDef = {
  name: string
  description: string
  inputSchema: JsonSchema.JsonSchema
}

type RuntimeBridge = {
  listModels: () => Promise<GatewayModelEntry[]>
  streamChat: (input: {
    model?: string
    system: string[]
    messages: GatewayMessage[]
    tools?: GatewayToolDef[]
    toolChoice?: ToolChoice
    temperature?: number
    maxTokens?: number
    onDelta: (chunk: { content?: string; reasoning?: string; toolCall?: GatewayToolCall }) => void
  }) => Promise<{
    model: string
    fullText: string
    reasoningText: string
    toolCalls: GatewayToolCall[]
    finishReason: string
  }>
}

let server: http.Server | undefined
let activePort = 4199
let running = false
let lastError: string | undefined
let activeBridge: RuntimeBridge | undefined

function setCors(res: http.ServerResponse) {
  res.setHeader("access-control-allow-origin", "*")
  res.setHeader("access-control-allow-methods", "GET, POST, OPTIONS")
  res.setHeader("access-control-allow-headers", "authorization, content-type, x-api-key")
  res.setHeader("access-control-max-age", "86400")
}

function sendJson(res: http.ServerResponse, status: number, body: unknown) {
  setCors(res)
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" })
  res.end(JSON.stringify(body))
}

function readBody(req: http.IncomingMessage, maxBytes = 8 * 1024 * 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on("data", (chunk: Buffer) => {
      size += chunk.length
      if (size > maxBytes) {
        req.destroy()
        reject(new Error("Request body too large"))
        return
      }
      chunks.push(chunk)
    })
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")))
    req.on("error", reject)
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

async function handleRequest(req: http.IncomingMessage, res: http.ServerResponse) {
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
    sendJson(res, 200, { ok: true, service: "CatHorizon Local OpenAI Gateway", baseURL: `http://127.0.0.1:${activePort}/v1` })
    return
  }

  if (req.method === "GET" && (pathname === "/v1/models" || pathname === "/models")) {
    try {
      const models = await bridge.listModels()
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

  if (req.method === "POST" && (pathname === "/v1/chat/completions" || pathname === "/chat/completions")) {
    let payload: Record<string, unknown>
    try {
      const raw = await readBody(req)
      const parsed = JSON.parse(raw) as unknown
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        sendJson(res, 400, { error: { message: "JSON object required", type: "invalid_request_error" } })
        return
      }
      payload = parsed as Record<string, unknown>
    } catch (cause) {
      sendJson(res, 400, { error: { message: `Invalid JSON: ${String(cause)}`, type: "invalid_request_error" } })
      return
    }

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
          typeof msg.tool_call_id === "string" && msg.tool_call_id ? msg.tool_call_id : `call_${randomUUID().slice(0, 8)}`
        const toolName =
          (typeof msg.name === "string" && msg.name.trim()) || toolNameById.get(toolCallId) || "tool"
        messages.push({ role: "tool", toolCallId, name: toolName, text: text || "{}" })
      } else if (text) {
        messages.push({ role: "user", text })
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

    const requestedModel = typeof payload.model === "string" ? payload.model.trim() : undefined
    const stream = payload.stream === true
    const temperature = typeof payload.temperature === "number" ? payload.temperature : undefined
    const maxTokens =
      typeof payload.max_completion_tokens === "number"
        ? payload.max_completion_tokens
        : typeof payload.max_tokens === "number"
          ? payload.max_tokens
          : undefined

    const completionId = `chatcmpl-${randomUUID().replace(/-/g, "").slice(0, 24)}`
    const created = Math.floor(Date.now() / 1000)

    if (stream) {
      setCors(res)
      res.writeHead(200, {
        "content-type": "text/event-stream; charset=utf-8",
        "cache-control": "no-cache, no-transform",
        connection: "keep-alive",
      })
      const writeChunk = (modelId: string, delta: Record<string, unknown>, finishReason: string | null = null) => {
        if (res.writableEnded) return
        res.write(
          `data: ${JSON.stringify({
            id: completionId,
            object: "chat.completion.chunk",
            created,
            model: modelId,
            choices: [{ index: 0, delta, finish_reason: finishReason }],
          })}\n\n`,
        )
      }
      let modelLabel = requestedModel || "gambiarra"
      let toolIndex = 0
      writeChunk(modelLabel, { role: "assistant" })
      try {
        const result = await bridge.streamChat({
          model: requestedModel,
          system,
          messages,
          ...(parsedTools.length > 0 ? { tools: parsedTools } : {}),
          ...(toolChoice ? { toolChoice } : {}),
          temperature,
          maxTokens,
          onDelta: (chunk) => {
            if (chunk.reasoning) writeChunk(modelLabel, { reasoning_content: chunk.reasoning })
            if (chunk.content) writeChunk(modelLabel, { content: chunk.content })
            if (chunk.toolCall) {
              writeChunk(modelLabel, {
                tool_calls: [
                  {
                    index: toolIndex++,
                    id: chunk.toolCall.id,
                    type: "function",
                    function: {
                      name: chunk.toolCall.name,
                      arguments: chunk.toolCall.arguments,
                    },
                  },
                ],
              })
            }
          },
        })
        modelLabel = result.model
        writeChunk(
          modelLabel,
          {},
          result.toolCalls.length > 0 ? "tool_calls" : result.finishReason || "stop",
        )
        if (!res.writableEnded) {
          res.write("data: [DONE]\n\n")
          res.end()
        }
      } catch (cause) {
        if (!res.writableEnded) {
          res.write(
            `data: ${JSON.stringify({ error: { message: cause instanceof Error ? cause.message : String(cause) } })}\n\n`,
          )
          res.write("data: [DONE]\n\n")
          res.end()
        }
      }
      return
    }

    try {
      const result = await bridge.streamChat({
        model: requestedModel,
        system,
        messages,
        ...(parsedTools.length > 0 ? { tools: parsedTools } : {}),
        ...(toolChoice ? { toolChoice } : {}),
        temperature,
        maxTokens,
        onDelta: () => {},
      })
      sendJson(res, 200, {
        id: completionId,
        object: "chat.completion",
        created,
        model: result.model,
        choices: [
          {
            index: 0,
            message: {
              role: "assistant",
              content: result.fullText || (result.toolCalls.length > 0 ? null : ""),
              ...(result.reasoningText ? { reasoning_content: result.reasoningText } : {}),
              ...(result.toolCalls.length > 0
                ? {
                    tool_calls: result.toolCalls.map((tc) => ({
                      id: tc.id,
                      type: "function",
                      function: { name: tc.name, arguments: tc.arguments },
                    })),
                  }
                : {}),
            },
            finish_reason: result.toolCalls.length > 0 ? "tool_calls" : result.finishReason || "stop",
          },
        ],
        usage: {
          prompt_tokens: 0,
          completion_tokens: 0,
          total_tokens: 0,
        },
      })
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause)
      const status = /not found/i.test(message) ? 404 : 500
      sendJson(res, status, { error: { message, type: "api_error" } })
    }
    return
  }

  sendJson(res, 404, { error: { message: `Not found: ${pathname}`, type: "invalid_request_error" } })
}

export async function stopGateway(): Promise<void> {
  const current = server
  server = undefined
  running = false
  if (!current) return
  await new Promise<void>((resolve) => {
    current.close(() => resolve())
  })
}

export async function startGateway(port = LarpcodeSettings.resolved().localGatewayPort): Promise<GatewayStatus> {
  await stopGateway()
  lastError = undefined
  activePort = port
  const next = http.createServer((req, res) => {
    void handleRequest(req, res)
  })
  return new Promise((resolve) => {
    next.once("error", (err) => {
      running = false
      lastError = err.message
      resolve(getGatewayStatus())
    })
    next.listen(port, "127.0.0.1", () => {
      server = next
      running = true
      lastError = undefined
      resolve(getGatewayStatus())
    })
  })
}

export async function syncGateway(): Promise<GatewayStatus> {
  const cfg = LarpcodeSettings.resolved()
  if (!cfg.localGatewayEnabled) {
    await stopGateway()
    return getGatewayStatus()
  }
  if (running && activePort === cfg.localGatewayPort) return getGatewayStatus()
  return startGateway(cfg.localGatewayPort)
}

export function getGatewayStatus(): GatewayStatus {
  const cfg = LarpcodeSettings.resolved()
  const port = running ? activePort : cfg.localGatewayPort
  return {
    enabled: cfg.localGatewayEnabled,
    running,
    port,
    baseURL: `http://127.0.0.1:${port}/v1`,
    apiKeyHint: "gambiarra-local (any key accepted)",
    error: lastError,
  }
}

export async function listGatewayModels(): Promise<GatewayModelEntry[]> {
  if (!activeBridge) return []
  return activeBridge.listModels().catch(() => [])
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
    const locServices = locations.get(Location.Ref.make({ directory: AbsolutePath.make(global.config) }))

    const runInLocation = <A, E>(eff: Effect.Effect<A, E, Model.Service | ModelResolver.Service>) =>
      Effect.runPromise(eff.pipe(Effect.provide(locServices)))

    activeBridge = {
      listModels: async () => {
        return runInLocation(
          Effect.gen(function* () {
            const models = yield* Model.Service
            // Explicitly only chat/text models; image-only models stay isolated to GambiarraImage.
            const list = yield* models.available(["chat"])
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
            const models = yield* Model.Service
            const resolver = yield* ModelResolver.Service

            const available = yield* models.available(["chat"])
            const chatModels = available.filter((m) => (m.type ?? "chat") === "chat")

            let ref: Model.Ref | undefined
            if (input.model) {
              const slash = input.model.indexOf("/")
              if (slash > 0) {
                const providerID = input.model.slice(0, slash)
                const modelID = input.model.slice(slash + 1)
                const exact = chatModels.find((m) => m.providerID === providerID && m.id === modelID)
                if (exact) ref = { providerID: exact.providerID, id: exact.id }
              }
              if (!ref) {
                const byId = chatModels.find(
                  (m) => m.id === input.model || `${m.providerID}/${m.id}` === input.model,
                )
                if (byId) ref = { providerID: byId.providerID, id: byId.id }
              }
              if (!ref && slash > 0) {
                ref = Model.Ref.make({
                  providerID: Provider.ID.make(input.model.slice(0, slash)),
                  id: Model.ID.make(input.model.slice(slash + 1)),
                })
              }
            }

            const resolved = yield* resolver.resolve(ref)
            if (!resolved) {
              throw new Error(
                input.model
                  ? `Model not found or unavailable: ${input.model}`
                  : "No chat model is currently available in CatHorizon",
              )
            }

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
              return Message.user(m.text)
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

            const request = ai.request({
              model: resolved.model,
              system: systemParts.length > 0 ? systemParts : undefined,
              messages: aiMessages,
              ...(toolDefs ? { tools: toolDefs } : {}),
              ...(input.toolChoice ? { toolChoice: input.toolChoice } : {}),
              ...(input.temperature !== undefined ? { temperature: input.temperature } : {}),
              ...(input.maxTokens !== undefined ? { maxOutputTokens: input.maxTokens } : {}),
              headers: { "x-opencode-session": SessionID.create() },
            })

            let fullText = ""
            let reasoningText = ""
            const toolCalls: GatewayToolCall[] = []
            let finishReason = "stop"
            const startedAt = Date.now()

            yield* llm.stream(request).pipe(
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
                Date.now() - startedAt,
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
            }
          }),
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
