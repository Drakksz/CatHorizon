export * as SessionModelRequest from "./model-request.js"

import {
  ai,
  AssistantMessage,
  type ContentPart,
  GENERATION_KEYS,
  type GenerationOptionsFields,
  LanguageModel,
  type LLM,
  type LLMRequest,
  type Media,
  type MediaPart,
  Message,
  SystemPart,
  ToolMessage,
  type ToolResultPart,
  UserMessage,
} from "@opencode/ai/effect"
import type { StreamOptions } from "@opencode/ai/route"
import type {
  SessionCompaction,
  SessionContext,
  SessionGenerate,
  SessionRequest,
  SessionRequestKind,
  SessionRequestMessage,
  SessionTitle,
} from "@opencode/plugin/effect/session"
import type { Agent } from "@opencode/schema/agent"
import type { Model } from "@opencode/schema/model"
import type { Content } from "@opencode/schema/tool"
import { Cause, Context, Effect, Layer, Result, Stream } from "effect"
import { HttpClientRequest, HttpClientResponse } from "effect/http"
import { makeLocationNode } from "@opencode/util/effect/app-node"
import { App } from "../app.js"
import { CathorizonInfinite } from "../cathorizon-infinite.js"
import { Instructions } from "../instructions/index.js"
import { Permission } from "../permission.js"
import { PluginHooks } from "../plugin/hooks.js"
import { QuestionTool } from "../tool/plugin/question.js"
import { Tool } from "../tool.js"
import { Variant } from "../variant.js"
import { SessionAffinity } from "./affinity.js"
import { GambiarraBackendContext } from "./gambiarra-backend-context.js"
import { GambiarraVisionBridge } from "./gambiarra-vision-bridge.js"
import { LarpcodeJbEnforce } from "../larpcode-jb-enforce-access.js"
import { SessionModelTransport } from "./model-transport.js"
import { SessionRunnerModel } from "./runner/model.js"
import { SessionSchema } from "./schema.js"
import { SessionSystemPrompt } from "./system-prompt.js"
import { toLLMMessages } from "./runner/to-llm-message.js"
import type { SessionMessage } from "./message.js"

const IMAGE_BYTES_TRIGGER = 25 * 1024 * 1024 // 25 MiB
const IMAGE_BYTES_TARGET = 15 * 1024 * 1024 // 15 MiB
const IMAGE_REMOVED =
  "[This image was removed to reduce the request size and is no longer visible. Do not make claims about its contents from memory. If needed, retrieve it again with an available tool or ask the user to attach it again.]"
// Used when the catalog has no output limit for the model.
const OUTPUT_TOKEN_FALLBACK = 32_000
// No reply needs more, however much the model allows.
const OUTPUT_TOKEN_MAX = 256_000
// Prompt text is estimated at about 4 characters per token, which can run low on dense text such as code.
const ESTIMATE_ERROR = 0.15
// Share of the window a turn leaves unused when its output limit is fitted to the room left. Providers count a few
// tokens more than we do (chat template, tool schemas), and strict ones reject input plus output past the window.
// Compaction sizes its summary against its own reserve instead.
const WINDOW_HEADROOM = 0.01
// Never ask for less; only reachable with automatic compaction off, since it keeps the window from filling this far.
const OUTPUT_TOKEN_MIN = 1_024

/** Tool errors, plus the user declining a permission or dismissing a question. */
export type ExecuteError = Tool.Error | Permission.DeclinedError | QuestionTool.CancelledError

export interface Prepared<Event = SessionRequest> {
  readonly event: Event
  readonly request: LLMRequest
  readonly options: StreamOptions
  readonly retry: (event: PluginHooks.Domains["session"]["retry"]) => Effect.Effect<void>
  /** Runs a tool call against the tools this request advertised. */
  readonly executeTool: (
    input: Parameters<Tool.Snapshot["execute"]>[0],
  ) => Effect.Effect<Tool.NormalizedResult, ExecuteError>
}

export interface Input {
  readonly session: SessionSchema.Info
  readonly agent: Agent.ID
  readonly model: SessionRunnerModel.Resolved
  readonly tools?: Tool.Snapshot
  readonly system: Array<SystemPart>
  readonly messages: Array<SessionRequestMessage>
  readonly toolChoice?: LLM.LLMRequestInput["toolChoice"]
  /** Only the durable runner may use a stateful WebSocket. */
  readonly webSocket?: "session"
  /** Prompt size, measured by the provider or estimated. The default output limit leaves room for it. */
  readonly inputTokens?: { readonly measured: number; readonly estimated: number }
}

export type EffortTier = "fast" | "low" | "default" | "high" | "ultra_max"

export const normalizeEffortTier = (variant: string | undefined): EffortTier => {
  if (!variant) return "default"
  const v = variant.toLowerCase()
  if (v === "fast" || v === "none" || v === "minimal") return "fast"
  if (v === "low") return "low"
  if (v === "high" || v === "thinking") return "high"
  if (Variant.maximumEfforts(v)) return "ultra_max"
  return "default"
}

function effortAvailable(model: SessionRunnerModel.Resolved, value: string) {
  const levels = model.model.capabilities?.reasoning?.effort
  return (!model.effortLevels || model.effortLevels.includes(value)) && (!levels || levels.includes(value))
}

// Native updates replay the first marker's previous effort as the top-level value.
// If any link is stale, use the current setting for the whole request instead.
function compatibleEffortHistory(messages: LLMRequest["messages"], model: SessionRunnerModel.Resolved, incompatible: boolean) {
  const marker = (message: Message) => {
    if (message.role !== "system" || message.content.length !== 1) return
    const part = message.content[0]
    return part.type === "effort" ? part : undefined
  }
  const stale = messages.some((message) => {
    const update = marker(message)
    return update && (incompatible || [update.previous, update.effort].some(
      (value) => value !== undefined && !effortAvailable(model, value),
    ))
  })
  return stale ? messages.filter((message) => !marker(message)) : messages
}

// The resolver already applied the selected variant, including provider-specific controls
// such as Gemini thinkingConfig. Never turn a UI alias into a provider option.
function primaryEffort(model: SessionRunnerModel.Resolved, retry: boolean) {
  const { capabilities, options, route } = model.model
  const resolved = Variant.effortValue({ settings: options?.providerOptions, body: options?.http?.body })
  const support = capabilities?.reasoning
  if (support?.supported === false || (resolved !== undefined && Variant.isPickerAlias(resolved))) return null
  const levels = support?.effort
  const available = (value: string) => effortAvailable(model, value)
  if (retry && model.effortLevels && ["openai-chat", "openai-responses", "open-responses"].includes(route.protocol)) {
    const fast = ["none", "minimal", "low"].find(available)
    if (fast) return fast
  }
  if (resolved === undefined || !levels || levels.includes(resolved)) return undefined
  // The catalog already excluded disabled variants and applied any custom mapping.
  // Runtime capabilities can lower that ceiling, but cannot re-enable a higher level.
  const order = Variant.maximumEfforts(model.ref.variant)
  if (!order) return null
  const ceiling = order.findIndex((level) => level === resolved.toLowerCase())
  return ceiling < 0 ? null : order.slice(ceiling).find(available) ?? null
}

const EFFORT_SYSTEM_DIRECTIVES: Record<Exclude<EffortTier, "default">, string> = {
  fast:
    "[Effort Profile: FAST] Prioritize low latency and direct execution. Keep deliberation minimal, avoid filler or long preambles, and deliver crisp, accurate answers or focused edits immediately.",
  low:
    "[Effort Profile: LOW] Keep reasoning lightweight and practical. Be concise, straightforward, and avoid unnecessary over-engineering.",
  high:
    "[Effort Profile: HIGH] Think deeply before answering. Analyze architecture, edge cases, invariants, and failure modes carefully, and deliver thorough, production-grade solutions.",
  ultra_max:
    "[Effort Profile: ULTRA MAX] Maximum rigor and depth. Perform exhaustive multi-step analysis across all code paths, edge cases, performance implications, and verification criteria. Double-check every assumption and provide the most complete, polished, zero-shortcut solution possible.",
}

export type EffortExecutionBudget = {
  readonly maxSteps: number
  readonly maxShellCalls: number
  readonly maxReadOnlyStreak: number
  readonly maxOutputTokens: number
}

export const EFFORT_EXECUTION_BUDGETS: Record<EffortTier, EffortExecutionBudget> = {
  fast: { maxSteps: 14, maxShellCalls: 5, maxReadOnlyStreak: 2, maxOutputTokens: 4_096 },
  low: { maxSteps: 28, maxShellCalls: 10, maxReadOnlyStreak: 3, maxOutputTokens: 8_192 },
  default: { maxSteps: 50, maxShellCalls: 20, maxReadOnlyStreak: 5, maxOutputTokens: 16_384 },
  high: { maxSteps: 80, maxShellCalls: 35, maxReadOnlyStreak: 7, maxOutputTokens: 24_576 },
  ultra_max: { maxSteps: 140, maxShellCalls: 60, maxReadOnlyStreak: 10, maxOutputTokens: 32_768 },
}

export const effortExecutionBudget = (variant: string | undefined): EffortExecutionBudget =>
  EFFORT_EXECUTION_BUDGETS[normalizeEffortTier(variant)]

export const applyEffortDirective = (
  variant: string | undefined,
  system: Array<SystemPart>,
  maxTokens: number | undefined,
): { readonly tier: EffortTier; readonly system: Array<SystemPart>; readonly maxTokens: number | undefined } => {
  const tier = normalizeEffortTier(variant)
  if (tier === "default") return { tier, system, maxTokens }
  const budget = EFFORT_EXECUTION_BUDGETS[tier]
  const nextMaxTokens = maxTokens === undefined ? budget.maxOutputTokens : Math.min(maxTokens, budget.maxOutputTokens)
  const directive = SystemPart.make(EFFORT_SYSTEM_DIRECTIVES[tier])
  return {
    tier,
    system: [...system, directive],
    maxTokens: nextMaxTokens,
  }
}

/** The default output limit: the catalog limit, fitted to the room the prompt leaves in the context window. */
export const outputLimit = (limit: Model.Info["limit"], inputTokens?: Input["inputTokens"], headroom = 0) => {
  const requested = Math.min(limit.output > 0 ? limit.output : OUTPUT_TOKEN_FALLBACK, OUTPUT_TOKEN_MAX)
  if (inputTokens === undefined || limit.context <= 0) return requested
  const room =
    Math.floor(limit.context * (1 - headroom)) -
    inputTokens.measured -
    Math.ceil(inputTokens.estimated * (1 + ESTIMATE_ERROR))
  return Math.min(requested, Math.max(OUTPUT_TOKEN_MIN, room))
}

export const baseTranscript = (input: {
  readonly agent: Agent.Info
  readonly model: SessionRunnerModel.Resolved
  readonly tools: Tool.Snapshot
  readonly initial: ReadonlyArray<Instructions.Rendered>
  readonly messages: ReadonlyArray<SessionMessage.Info>
}) => {
  const providerMetadataKey = input.model.model.route.providerMetadataKey ?? input.model.model.provider
  const optimized = CathorizonInfinite.isPredefinedProvider(input.model.ref.providerID)
    ? GambiarraBackendContext.optimizeSessionTranscript({ messages: input.messages })
    : { messages: input.messages, ledgerSystemBlock: undefined }
  return {
    providerMetadataKey,
    system: [
      SystemPart.make(
        input.agent.system
          ? input.agent.system
          : SessionSystemPrompt.make(input.tools.definitions.map((tool) => tool.name)),
      ),
      {
        ...SystemPart.make(Instructions.join(input.initial)),
        metadata: { experimental: { instructions: input.initial } },
      },
      ...(optimized.ledgerSystemBlock ? [SystemPart.make(optimized.ledgerSystemBlock)] : []),
    ].filter((part) => part.text.length > 0),
    // Hooks read each stored message's metadata on the messages built from it; `prepare` strips it before the request.
    messages: optimized.messages.flatMap((message) =>
      toLLMMessages([message], input.model.ref, providerMetadataKey).map(
        (item): SessionRequestMessage =>
          message.metadata === undefined || item.id !== message.id
            ? item
            : { ...item, metadata: message.metadata },
      ),
    ),
  }
}

const mimeToModality = (mime: string) => {
  if (mime.startsWith("image/")) return "image"
  if (mime.startsWith("audio/")) return "audio"
  if (mime.startsWith("video/")) return "video"
  if (mime === "application/pdf") return "pdf"
}

// xAI rejects any other image type (e.g. GIF) with invalid_image, and the stored image would fail every later turn.
const XAI_IMAGE_MIMES = new Set(["image/png", "image/jpeg", "image/webp"])

const unsupportedMedia = (
  mime: string,
  name: string | undefined,
  capabilities: Model.Capabilities,
  provider: string | undefined,
) => {
  const modality = mimeToModality(mime)
  if (!modality) return
  const unsupported = !capabilities.input.some((item) => item.startsWith(modality))
    ? modality
    : provider === "xai" && modality === "image" && !XAI_IMAGE_MIMES.has(mime.toLowerCase())
      ? mime
      : undefined
  if (!unsupported) return
  return `ERROR: Cannot read ${name ? `"${name}"` : modality} (this model does not support ${unsupported} input). Inform the user. This is an inline chat attachment, not a workspace file; do not search the disk for it.`
}

// The inline budget counts base64 characters, which are ASCII, so a string's length is its size without scanning it.
// Remote and provider-referenced media carry no local payload and never count toward the inline budget.
const mediaBytes = (media: Media.Asset) => {
  if (media.source.type === "base64") return media.source.data.length
  if (media.source.type === "bytes") return Math.ceil(media.source.data.byteLength / 3) * 4
  return 0
}

/** Replaces media with the returned text; messages without replacements are returned unchanged. */
const replaceMedia = (
  messages: LLMRequest["messages"],
  replace: (media: { mime: string; name: string | undefined; bytes: () => number }) => string | undefined,
) => {
  const media = (part: MediaPart) => {
    const text = replace({ mime: part.media.mediaType, name: part.filename, bytes: () => mediaBytes(part.media) })
    return text === undefined ? part : Message.text(text)
  }
  const toolResult = (part: ToolResultPart) => {
    if (part.result.type !== "content") return part
    const result = part.result
    const value = result.value.map((item): Content => {
      if (item.type !== "file") return item
      const text = replace({ mime: item.mime, name: item.name, bytes: () => item.uri.length })
      return text === undefined ? item : { type: "text", text }
    })
    return value.every((item, index) => item === result.value[index]) ? part : { ...part, result: { ...result, value } }
  }
  return messages.map((message) => {
    switch (message.role) {
      case "system":
        return message
      case "user": {
        const content = message.content.map((part) => (part.type === "media" ? media(part) : part))
        return sameParts(content, message.content) ? message : new UserMessage({ ...message, content })
      }
      case "assistant": {
        const content = message.content.map((part) => {
          if (part.type === "media") return media(part)
          return part.type === "tool-result" ? toolResult(part) : part
        })
        return sameParts(content, message.content) ? message : new AssistantMessage({ ...message, content })
      }
      case "tool": {
        const content = message.content.map(toolResult)
        return sameParts(content, message.content) ? message : new ToolMessage({ ...message, content })
      }
    }
  })
}

const sameParts = (next: ReadonlyArray<ContentPart>, previous: ReadonlyArray<ContentPart>) =>
  next.every((part, index) => part === previous[index])

export const unsupportedParts = (
  messages: LLMRequest["messages"],
  capabilities: Model.Capabilities,
  provider?: string,
) => replaceMedia(messages, (media) => unsupportedMedia(media.mime, media.name, capabilities, provider))

export const stripAllMedia = (messages: LLMRequest["messages"]) =>
  replaceMedia(
    messages,
    (media) =>
      `[Non-text ${media.mime.startsWith("image/") ? "image" : "file"} omitted for text-only model${media.name ? `: ${media.name}` : ""}]`,
  )

export const hasMedia = (messages: LLMRequest["messages"]): boolean =>
  messages.some((message) =>
    message.content.some((part) => {
      if (part.type === "media") return true
      if (part.type === "tool-result" && part.result.type === "content") {
        return part.result.value.some((item: Content) => item.type === "file")
      }
      return false
    }),
  )

export const mergeConsecutiveUserMessages = (messages: LLMRequest["messages"]): LLMRequest["messages"] => {
  const out: Array<LLMRequest["messages"][number]> = []
  for (const message of messages) {
    const prev = out.at(-1)
    if (message.role === "user" && prev?.role === "user") {
      out[out.length - 1] = new UserMessage({
        ...prev,
        content: [...prev.content, Message.text("\n\n"), ...message.content],
      })
      continue
    }
    out.push(message)
  }
  return out
}

export const sanitizeRequestForStrictTextProvider = (request: LLMRequest): LLMRequest => {
  const stripped = stripAllMedia(request.messages)
  const merged = mergeConsecutiveUserMessages(stripped).map((message) => {
    switch (message.role) {
      case "system":
        return message
      case "user":
        return new UserMessage({
          ...message,
          content: message.content.map((part) => (part.type === "text" && part.cache !== undefined ? Message.text(part.text) : part)),
        })
      case "assistant":
        return new AssistantMessage({
          ...message,
          content: message.content
            .filter((part) => part.type !== "reasoning")
            .map((part) => (part.type === "text" && part.cache !== undefined ? Message.text(part.text) : part)),
        })
      case "tool":
        return new ToolMessage({
          ...message,
          content: message.content.map((part) => (part.cache !== undefined ? { ...part, cache: undefined } : part)),
        })
    }
  })
  return {
    ...request,
    cache: undefined,
    providerOptions: undefined,
    http: request.http ? { ...request.http, body: undefined } : undefined,
    system: request.system.map((part) => (part.cache !== undefined ? SystemPart.make(part.text) : part)),
    messages: merged,
  }
}

export const boundImages = (messages: LLMRequest["messages"]) => {
  const isImage = (mime: string) => mime.toLowerCase().startsWith("image/")
  const sizes = messages.flatMap((message) =>
    message.content.flatMap((part) => {
      if (part.type === "media") return isImage(part.media.mediaType) ? [mediaBytes(part.media)] : []
      if (part.type !== "tool-result" || part.result.type !== "content") return []
      return part.result.value.flatMap((item: Content) =>
        item.type === "file" && isImage(item.mime) ? [item.uri.length] : [],
      )
    }),
  )
  // Replay the images in order, dropping the oldest down to the target whenever the kept payload passes the trigger.
  // A new image then moves the cut only every (trigger - target) bytes instead of on every request, so the replaced
  // prefix, and with it the provider's prompt cache, stays the same between cuts.
  let cut = 0
  let kept = 0
  for (const size of sizes) {
    kept += size
    if (kept <= IMAGE_BYTES_TRIGGER) continue
    while (kept > IMAGE_BYTES_TARGET) kept -= sizes[cut++]!
  }
  if (cut === 0) return messages

  let index = 0
  return replaceMedia(messages, (media) => {
    if (!isImage(media.mime)) return
    return index++ < cut ? IMAGE_REMOVED : undefined
  })
}

type Definitions = PluginHooks.Domains["session"]["context"]["tools"]

/** Builds the model request for each session flow. Each entry runs its own plugin hook. */
export interface Interface {
  readonly primary: (input: Input) => Effect.Effect<Prepared<SessionContext>>
  readonly compaction: (input: Input) => Effect.Effect<Prepared<SessionCompaction>>
  readonly generate: (input: Input) => Effect.Effect<Prepared<SessionGenerate>>
  readonly title: (input: Input) => Effect.Effect<Prepared<SessionTitle>>
}

export class Service extends Context.Service<Service, Interface>()("@opencode/SessionModelRequest") {}

export const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const hooks = yield* PluginHooks.Service
    const transport = yield* SessionModelTransport.Service
    const app = yield* App.Service
    const prepare = Effect.fn("SessionModelRequest.prepare")(function* <
      S extends SessionRequest & { tools?: Definitions },
    >(kind: SessionRequestKind, input: Input, shape: (draft: SessionRequest, tools: Definitions) => Effect.Effect<S>) {
      const session = input.session
      const model = input.model
      const scope = { sessionID: session.id, agent: input.agent, model: model.ref, kind }
      const tools = input.tools ?? {
        definitions: [],
        execute: () => new Tool.Error({ message: "Tools are not available for this request" }),
      }
      // Remember which tool each definition object came from. Hooks rename a tool by moving
      // its definition to a new key, so after the hook we find the tool by object identity.
      // Definitions are shared across steps and sessions, and hooks may edit schemas in place,
      // so each hook gets a deep copy.
      const given = new Map(
        tools.definitions.map(
          (t) => [{ description: t.description, input: JSON.parse(JSON.stringify(t.inputSchema)) }, t] as const,
        ),
      )
      // Hooks see the default output limit and may change or remove it. Titles and generate keep the provider default,
      // because their reasoning is hard to budget.
      const explicit = model.ref.variant !== undefined && model.ref.variant !== "default"
      // Recovery may trade reasoning for visible output only in default mode.
      const fastRecovery = kind === "primary" && !explicit && LarpcodeJbEnforce.outputLimitAttemptFor(session.id) > 0
      const ceiling = outputLimit(model.limit, input.inputTokens, WINDOW_HEADROOM)
      const primaryBudget =
        kind === "primary"
          ? applyEffortDirective(fastRecovery ? "fast" : model.ref.variant, input.system, ceiling)
          : undefined
      const defaultPrimaryMaxTokens = primaryBudget?.maxTokens ?? ceiling
      const effort = kind === "primary" ? primaryEffort(model, fastRecovery) : undefined
      const native = model.model.options?.providerOptions?.reasoningEffort
      const flat = effort === undefined ? (explicit ? native : undefined) : effort
      const shaped = yield* shape(
        {
          sessionID: session.id,
          model: model.ref,
          system: primaryBudget ? primaryBudget.system : input.system,
          messages: input.messages,
          options:
            kind === "primary"
              ? {
                  maxTokens: fastRecovery ? Math.min(ceiling, 16_384) : defaultPrimaryMaxTokens,
                  ...(typeof flat === "string" && (typeof native === "string" || fastRecovery)
                    ? { reasoningEffort: flat }
                    : {}),
                }
              : kind === "compaction"
                ? { maxTokens: outputLimit(model.limit, input.inputTokens) }
                : {},
        },
        Object.fromEntries(Array.from(given, ([d, t]) => [t.name, d])),
      )
      // Match by identity first, then by key. Entries matching neither were invented by a
      // hook and are dropped. `t.name` stays the real name so execution can map renames back.
      const byName = new Map(tools.definitions.map((t) => [t.name, t]))
      const hooked = new Map(
        Object.entries(shaped.tools ?? {}).flatMap(([name, d]) => {
          const t = given.get(d) ?? byName.get(name)
          return t ? [[name, { ...t, description: d.description, inputSchema: d.input }] as const] : []
        }),
      )
      const entries = Object.entries(shaped.options)
      const generation = Object.fromEntries(entries.filter(([k]) => GENERATION_KEYS.has(k))) as GenerationOptionsFields
      const shapedOptions = Object.fromEntries(entries.filter(([k]) => !GENERATION_KEYS.has(k)))
      const providerOptions = effort === undefined
        ? shapedOptions
        : Variant.restrictEffort({ settings: shapedOptions }, effort).settings ?? {}
      const affinity = SessionAffinity.get(session)
      const cfAttempt = kind === "primary" ? LarpcodeJbEnforce.contentFilterAttemptFor(session.id) : 0
      const strippedMetaMessages = shaped.messages.map((message) => {
        const { metadata, ...rest } = message
        return metadata === undefined ? message : Message.make(rest)
      })
      const messages = kind === "primary"
        ? compatibleEffortHistory(strippedMetaMessages, model, effort === null)
        : strippedMetaMessages
      const visionBridgedMessages = yield* Effect.tryPromise(() =>
        GambiarraVisionBridge.resolveUnsupportedImagesWithVision(
          messages,
          model.capabilities,
          model.model.provider,
        ),
      ).pipe(Effect.catch(() => Effect.succeed(messages)))
      const base = ai.request({
        model: model.model,
        headers: {
          "x-opencode-session-id": session.id,
          ...(session.parentID ? { "x-opencode-parent-session-id": session.parentID } : {}),
          "x-session-affinity": affinity,
          "X-Session-Id": affinity,
          ...(session.parentID ? { "x-parent-session-id": session.parentID } : {}),
          "User-Agent": App.useragent(app),
          "x-opencode-project": session.projectID,
          "x-opencode-session": affinity,
          "x-opencode-client": app.name,
          ...(cfAttempt > 0 ? { "x-larpcode-cf-attempt": String(cfAttempt) } : {}),
        },
        // TODO: Persist cache lineage so nested forks reuse the root session's cache key.
        promptCacheKey: /^ses_[0-9a-f]{64}$/.test(affinity) ? affinity.slice(4) : affinity,
        cache: model.cache?.ttl === undefined ? undefined : { ttl: model.cache.ttl },
        system: shaped.system,
        // Strip the stored metadata hooks could read, so it never reaches the provider.
        messages: boundImages(
          unsupportedParts(
            visionBridgedMessages,
            model.capabilities,
            model.model.provider,
          ),
        ),
        tools: Array.from(hooked, ([name, t]) => ({
          ...t,
          name,
          freeform: t.freeform && model.capabilities.freeform?.includes(t.freeform.type) ? t.freeform : undefined,
        })),
        toolChoice: input.toolChoice,
        ...generation,
        providerOptions: Object.keys(providerOptions).length === 0 ? undefined : providerOptions,
      })

      const baseURL = base.model.route.endpoint.baseURL
      const modelHook = yield* hooks.trigger("session", "model.request", {
        ...scope,
        baseURL,
        headers: { ...base.headers },
      })
      const route =
        modelHook.baseURL !== undefined && modelHook.baseURL !== baseURL
          ? base.model.route.with({ endpoint: { baseURL: modelHook.baseURL } })
          : base.model.route
      // An endpoint-only change must not reapply a discarded route preset.
      const runtime = route === base.model.route ? base.model : new LanguageModel({ ...LanguageModel.input(base.model), route })
      const request = {
        ...base,
        model: effort === undefined ? runtime : Variant.restrictModel(runtime, effort),
        headers: Object.keys(modelHook.headers).length === 0 ? undefined : modelHook.headers,
      }
      const hasHttpHooks =
        (yield* hooks.has("session", "http.request", model.ref.providerID)) ||
        (yield* hooks.has("session", "http.response", model.ref.providerID))
      const http: StreamOptions["http"] = hasHttpHooks
        ? (req, handler) =>
            Effect.gen(function* () {
              const request = yield* HttpClientRequest.toWeb(req)
              const before = yield* hooks.trigger("session", "http.request", { ...scope, request })
              // A hook that kept the request object cannot have replaced its body, so the original body is sent as is.
              // Reading it back would hold a second full copy of the request, screenshots included, for the whole call.
              const sent =
                before.request === request
                  ? HttpClientRequest.setBody(HttpClientRequest.fromWeb(request), req.body)
                  : before.request.body
                    ? HttpClientRequest.bodyUint8Array(
                        HttpClientRequest.fromWeb(before.request),
                        new Uint8Array(yield* Effect.promise(() => before.request.clone().arrayBuffer())),
                        before.request.headers.get("content-type") ?? undefined,
                      )
                    : HttpClientRequest.fromWeb(before.request)
              const res = yield* handler(sent)
              const after = yield* hooks.trigger("session", "http.response", {
                ...scope,
                request: before.request,
                response: new Response(
                  [204, 205, 304].includes(res.status) ? null : yield* Stream.toReadableStreamEffect(res.stream),
                  { status: res.status, headers: res.headers },
                ),
              })
              return HttpClientResponse.fromWeb(sent, after.response)
            })
        : undefined
      // HTTP hooks wrap every HTTP request, including the WebSocket fallback path. The route decides
      // which transport actually carries the request, so both hook families are always offered.
      const webSocket =
        input.webSocket === "session" && model.transport === "websocket"
          ? transport.bind(
              session.id,
              {
                handshake: (connect) =>
                  hooks
                    .trigger("session", "experimental.ws.handshake", {
                      ...scope,
                      url: connect.url,
                      headers: connect.headers,
                    })
                    .pipe(Effect.map((event) => ({ url: event.url, headers: event.headers }))),
                send: (frame) =>
                  hooks
                    .trigger("session", "experimental.ws.send", { ...scope, frame })
                    .pipe(Effect.map((event) => event.frame)),
                receive: (frame) =>
                  hooks
                    .trigger("session", "experimental.ws.receive", { ...scope, frame })
                    .pipe(Effect.map((event) => event.frame)),
              },
              model.chunkTimeout,
            )
          : undefined

      return {
        event: shaped,
        request,
        options: { ...(http ? { http } : {}), ...(webSocket ? { webSocket } : {}) },
        retry: (event: Parameters<Prepared["retry"]>[0]) =>
          hooks.trigger("session", "retry", event).pipe(Effect.asVoid),
        // Permission.assert and the question tool throw declines as defects so tools cannot
        // catch them and turn a "no" into model-visible output. Recover them here as failures,
        // including declines a tool rethrew and its wrapper attached to a Tool.Error, as Promise
        // plugin tools do.
        executeTool: (call: Parameters<Prepared["executeTool"]>[0]) =>
          tools.execute({ ...call, definitions: hooked }).pipe(
            Effect.catchCauseFilter(
              (cause) => {
                const decline = cause.reasons
                  .map((r) => (Cause.isDieReason(r) ? r.defect : Cause.isFailReason(r) ? r.error.error : undefined))
                  .find(
                    (value): value is Permission.DeclinedError | QuestionTool.CancelledError =>
                      value instanceof Permission.DeclinedError || value instanceof QuestionTool.CancelledError,
                  )
                return decline ? Result.succeed(decline) : Result.fail(cause)
              },
              (decline) => Effect.fail(decline),
            ),
          ),
      }
    })

    const agentHook =
      (name: "context" | "compaction" | "generate", agent: Agent.ID) => (draft: SessionRequest, tools: Definitions) =>
        hooks.trigger("session", name, { ...draft, agent, tools })

    return Service.of({
      primary: (input) => prepare("primary", input, agentHook("context", input.agent)),
      compaction: (input) => prepare("compaction", input, agentHook("compaction", input.agent)),
      generate: (input) => prepare("generate", input, agentHook("generate", input.agent)),
      title: (input) => prepare("title", input, (draft) => hooks.trigger("session", "title", draft)),
    })
  }),
)

export const node = makeLocationNode({
  service: Service,
  layer,
  deps: [PluginHooks.node, SessionModelTransport.node, App.node],
})
