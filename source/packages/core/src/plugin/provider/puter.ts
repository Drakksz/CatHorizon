import { define } from "@opencode/plugin/effect/plugin"
import type { SessionHttpResponse } from "@opencode/plugin/effect/session"
import { Duration, Effect, FiberSet, Schedule, Schema } from "effect"
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http"
import { Config } from "../../config.js"
import { Model } from "../../model.js"
import { Provider } from "../../provider.js"
import type { PluginInternal } from "../internal.js"
import { foldSettings } from "./configured.js"
import { activeCredential } from "./credential-settings.js"
import { ProviderRefresh } from "./refresh.js"

const PROVIDER_ID = "puter"
const PROVIDER_NAME = "Puter"
const PUTER_API_BASE = "https://api.puter.com"
const PUTER_DRIVERS_URL = `${PUTER_API_BASE}/drivers/call`
const PUTER_MODELS_URL = `${PUTER_API_BASE}/puterai/chat/models`
const REFRESH_INTERVAL: Duration.Input = "15 minutes"

const ModelsCatalog = Schema.Struct({
  models: Schema.Array(Schema.String),
})

const CURATED_FALLBACK_MODELS = [
  "openai/gpt-5.5",
  "anthropic/claude-opus-5-5",
  "anthropic/claude-sonnet-5-5",
  "google/gemini-3.8-flash",
  "google/gemini-4-neon",
  "x-ai/grok-4.7",
  "z-ai/glm-5.3",
  "deepseek/deepseek-v4-pro",
  "deepseek/deepseek-v4.1-flash",
  "qwen/qwen4-max",
] as const

function driverForModel(modelId: string): { driver: string; model: string } {
  const colonIdx = modelId.indexOf(":")
  if (colonIdx > 0) {
    return {
      driver: modelId.slice(0, colonIdx),
      model: modelId.slice(colonIdx + 1),
    }
  }
  if (modelId.startsWith("anthropic/")) return { driver: "anthropic", model: modelId }
  if (modelId.startsWith("google/")) return { driver: "google", model: modelId }
  if (modelId.startsWith("x-ai/")) return { driver: "x-ai", model: modelId }
  if (modelId.startsWith("deepseek/")) return { driver: "deepseek", model: modelId }
  if (modelId.startsWith("z-ai/")) return { driver: "z-ai", model: modelId }
  return { driver: "openai-completion", model: modelId }
}

function cleanDisplayName(rawId: string): string {
  const idx = rawId.indexOf(":")
  return idx > 0 ? rawId.slice(idx + 1) : rawId
}

function toOpenAIResponse(puterJson: unknown, model: string): Record<string, unknown> {
  const obj = puterJson && typeof puterJson === "object" ? (puterJson as Record<string, unknown>) : {}
  const result = obj.result && typeof obj.result === "object" ? (obj.result as Record<string, unknown>) : obj
  const msg = result.message && typeof result.message === "object" ? (result.message as Record<string, unknown>) : undefined
  const text =
    typeof msg?.content === "string"
      ? msg.content
      : Array.isArray(msg?.content)
        ? msg.content
            .map((p) => (p && typeof p === "object" && typeof (p as { text?: unknown }).text === "string" ? (p as { text: string }).text : ""))
            .join("")
        : typeof result.text === "string"
          ? result.text
          : JSON.stringify(result)
  const toolCalls = Array.isArray(msg?.tool_calls) ? msg.tool_calls : undefined
  return {
    id: `puter_${Date.now()}`,
    object: "chat.completion",
    created: Math.floor(Date.now() / 1000),
    model,
    choices: [
      {
        index: 0,
        message: {
          role: "assistant",
          content: text,
          ...(toolCalls ? { tool_calls: toolCalls } : {}),
        },
        finish_reason: toolCalls && toolCalls.length > 0 ? "tool_calls" : "stop",
      },
    ],
  }
}

export const PuterPlugin: PluginInternal.InternalPlugin = define({
  id: "larpcode.provider.puter",
  effect: Effect.fn(function* (ctx) {
    const http = HttpClient.filterStatusOk(yield* HttpClient.HttpClient)
    const config = yield* Config.Service

    const resolveKey = Effect.gen(function* () {
      const entries = yield* config.entries()
      const settings = foldSettings(entries, PROVIDER_ID, undefined)
      const active = yield* activeCredential(ctx, PROVIDER_ID)
      const envKey = process.env.PUTER_AUTH_TOKEN || process.env.PUTER_API_KEY
      const credKey = active.credential?.type === "key" ? active.credential.key : undefined
      const cfgKey = typeof settings?.apiKey === "string" && settings.apiKey.trim() ? settings.apiKey.trim() : undefined
      return (credKey || cfgKey || envKey || "").trim()
    })

    const state = {
      models: [...CURATED_FALLBACK_MODELS] as string[],
      apiKey: yield* resolveKey,
    }

    yield* ctx.provider.transform((providers) => {
      for (const model of providers.get(PROVIDER_ID)?.models.values() ?? []) {
        providers.models.remove(PROVIDER_ID, model.id)
      }
      // Puter enforces User-Pays auth on every /drivers/call request (401 token_missing
      // without an account token), so only expose Puter models when a token is set.
      if (!state.apiKey) return
      providers.update(PROVIDER_ID, (provider) => {
        provider.name = PROVIDER_NAME
        provider.activation = "enabled"
        provider.package = "@opencode/ai/providers/openai-compatible"
        provider.settings = {
          baseURL: `${PUTER_API_BASE}/v1`,
          provider: PROVIDER_ID,
          apiKey: state.apiKey,
        }
      })

      // Keep one clean entry per logical model name, preferring curated/direct entries.
      const seen = new Set<string>()
      for (const rawId of state.models) {
        const display = cleanDisplayName(rawId)
        if (!display || seen.has(display)) continue
        seen.add(display)
        providers.models.update(PROVIDER_ID, display, (model) => {
          model.modelID = Model.ID.make(rawId)
          model.name = display
          model.capabilities = {
            tools: true,
            input: ["text", "image"],
            output: ["text"],
          }
          model.limit.context = 200_000
          model.limit.output = 32_768
        })
      }
    })

    const puterRef = Provider.ID.make(PROVIDER_ID)

    // Translate OpenAI /chat/completions calls into Puter's /drivers/call
    // ("interface": "puter-chat-completion", "method": "complete").
    yield* ctx.session.hook(
      "http.request",
      (evt) =>
        Effect.gen(function* () {
          if (!/\/chat\/completions(?:\?|$)/.test(evt.request.url)) return
          const raw = yield* Effect.promise(() =>
            evt.request
              .clone()
              .text()
              .catch(() => ""),
          )
          if (!raw) return
          let parsed: Record<string, unknown>
          try {
            parsed = JSON.parse(raw) as Record<string, unknown>
          } catch {
            return
          }
          const rawModel = typeof parsed.model === "string" ? parsed.model : "openai/gpt-5.5"
          const { driver, model } = driverForModel(rawModel)
          const token = (yield* resolveKey) || state.apiKey
          const headers = new Headers({ "content-type": "application/json" })
          if (token) headers.set("authorization", `Bearer ${token}`)
          const driverPayload = {
            interface: "puter-chat-completion",
            driver,
            method: "complete",
            args: {
              messages: parsed.messages ?? [],
              model,
              ...(Array.isArray(parsed.tools) && parsed.tools.length > 0 ? { tools: parsed.tools } : {}),
              ...(typeof parsed.temperature === "number" ? { temperature: parsed.temperature } : {}),
              ...(typeof parsed.max_tokens === "number" ? { max_tokens: parsed.max_tokens } : {}),
              stream: false,
            },
          }
          evt.request = new Request(PUTER_DRIVERS_URL, {
            method: "POST",
            headers,
            body: JSON.stringify(driverPayload),
          })
        }).pipe(Effect.catch(() => Effect.void)),
      { providerID: puterRef },
    )

    yield* ctx.session.hook(
      "http.response",
      (evt: SessionHttpResponse) =>
        Effect.gen(function* () {
          if (!evt.request.url.startsWith(PUTER_DRIVERS_URL)) return
          const bodyText = yield* Effect.promise(() =>
            evt.response
              .clone()
              .text()
              .catch(() => ""),
          )
          if (!evt.response.ok) {
            if (evt.response.status === 401) {
              evt.response = Response.json(
                {
                  error: {
                    type: "authentication_error",
                    message:
                      "Puter requires a User-Pays Puter auth token (set PUTER_AUTH_TOKEN or add your Puter token in Provider Settings).",
                  },
                },
                { status: 401 },
              )
            }
            return
          }
          try {
            const parsed = JSON.parse(bodyText) as unknown
            void evt.response.body?.cancel().catch(() => undefined)
            evt.response = Response.json(toOpenAIResponse(parsed, "puter"), { status: 200 })
          } catch {
            /* keep original response if non-JSON */
          }
        }).pipe(Effect.catch(() => Effect.void)),
      { providerID: puterRef },
    )

    const refresh = Effect.fn("PuterPlugin.refresh")(function* () {
      const req = HttpClientRequest.get(PUTER_MODELS_URL).pipe(HttpClientRequest.acceptJson)
      const res = yield* http
        .execute(req)
        .pipe(Effect.flatMap(HttpClientResponse.schemaBodyJson(ModelsCatalog)), Effect.timeout("15 seconds"))
      if (res.models.length === 0) return
      const merged = Array.from(new Set([...CURATED_FALLBACK_MODELS, ...res.models]))
      state.models = merged
      state.apiKey = yield* resolveKey
      yield* ctx.provider.reload()
    })

    const attempt = Effect.suspend(() => refresh().pipe(Effect.catch(() => Effect.void)))
    yield* attempt.pipe(Effect.repeat(Schedule.spaced(REFRESH_INTERVAL)), Effect.forkScoped)
    const background = yield* FiberSet.make()
    yield* ProviderRefresh.onSwitch(PROVIDER_ID, FiberSet.run(background, attempt))
  }),
})
