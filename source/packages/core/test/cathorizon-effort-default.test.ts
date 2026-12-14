import { describe, expect, test } from "bun:test"
import { ai, LanguageModel, LLMClient, Message } from "@opencode/ai/effect"
import { RequestExecutor } from "@opencode/ai/route"
import { Config } from "@opencode/core/config"
import { ConfigNormalize } from "@opencode/core/config/normalize"
import { ConfigProviderPlugin } from "@opencode/core/config/plugin/provider"
import { Location } from "@opencode/core/location"
import { Model } from "@opencode/core/model"
import { ModelResolver } from "@opencode/core/model-resolver"
import { Plugin } from "@opencode/core/plugin"
import { PluginHost } from "@opencode/core/plugin/host"
import { Project } from "@opencode/core/project"
import { Provider } from "@opencode/core/provider"
import { AbsolutePath } from "@opencode/core/schema"
import { SessionMessage } from "@opencode/core/session/message"
import { SessionModelRequest, applyEffortDirective, normalizeEffortTier } from "@opencode/core/session/model-request"
import { toLLMMessages } from "@opencode/core/session/runner/to-llm-message"
import { Variant } from "@opencode/core/variant"
import { Agent } from "@opencode/schema/agent"
import { Document, Info } from "@opencode/schema/config"
import { Money } from "@opencode/schema/money"
import { Session } from "@opencode/schema/session"
import { LayerNode } from "@opencode/util/effect/layer-node"
import { DateTime, Effect, Layer, Schema } from "effect"
import { HttpClient, HttpClientResponse } from "effect/http"
import { testEffect } from "./lib/effect"
import { PluginTestLayer } from "./plugin/fixture"

describe("CatHorizon default effort preserves provider output limits", () => {
  test("an unselected or normal effort keeps the provider's full output allowance", () => {
    const system: Parameters<typeof applyEffortDirective>[1] = []
    for (const variant of [undefined, "default", "medium"]) {
      const result = applyEffortDirective(variant, system, 128_000)
      expect(result.tier).toBe("default")
      expect(result.maxTokens).toBe(128_000)
      expect(result.system).toBe(system)
    }
  })

  test("a lower configured allowance and an unspecified limit stay unchanged", () => {
    expect(applyEffortDirective(undefined, [], 2_048).maxTokens).toBe(2_048)
    expect(applyEffortDirective(undefined, [], undefined).maxTokens).toBeUndefined()
  })

  test("explicit effort choices retain their budgets and system directives", () => {
    const system: Parameters<typeof applyEffortDirective>[1] = []
    const fast = applyEffortDirective("fast", system, 128_000)
    const high = applyEffortDirective("high", system, 128_000)
    expect(fast.maxTokens).toBe(4_096)
    expect(high.maxTokens).toBe(24_576)
    expect(fast.system).toHaveLength(1)
    expect(high.system).toHaveLength(1)
    expect(system).toHaveLength(0)
    expect(applyEffortDirective("high", [], 2_048).maxTokens).toBe(2_048)
  })

  test("ultra_max keeps the previous Xingchi Sol maximum and budget aliases", async () => {
    const info = catalog("openai/responses", "gpt-6.1-sol", undefined, "xingchi")
    expect(info.variants.map((v) => String(v.id))).toContain("max")
    const resolved = await Effect.runPromise(ModelResolver.withVariant(info, Model.VariantID.make("ultra_max")))
    expect(resolved.settings?.reasoningEffort).toBe("max")

    for (const v of ["ultra_max", "max", "xhigh", "ultra", "persistent"]) {
      expect(normalizeEffortTier(v)).toBe("ultra_max")
    }
  })
})

const requestLayer = LayerNode.compile(SessionModelRequest.node)
const it = testEffect(requestLayer)
const session = Session.Info.make({
  id: Session.ID.make("ses_effort_fixture"),
  projectID: Project.ID.global,
  location: Location.Ref.make({ directory: AbsolutePath.make("/effort") }),
  time: { created: DateTime.makeUnsafe(0), updated: DateTime.makeUnsafe(0) },
  tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
  cost: Money.USD.zero,
})
const endpoint = "https://effort.example.test/v1"
const astra = "gpt-6.3-astra"

function catalog(pkg: string, id: string, values?: string[], provider = "fixture") {
  const model = Model.Info.make({
    ...Model.Info.default(Provider.ID.make(provider), Model.ID.make(id)),
    package: `@opencode/ai/providers/${pkg}`,
    settings: { baseURL: endpoint, apiKey: "fixture" },
    limit: { context: 500_000, output: 128_000 },
  })
  const support = values && Variant.supports({ supported: true, effort: values })
  return { ...model, variants: Variant.resolve(model, support) }
}

function responseEvents(url: string) {
  if (url.endsWith("/responses")) return [{ type: "response.completed", response: { id: "resp_fixture", output: [] } }]
  if (url.endsWith("/chat/completions")) return [{ choices: [{ index: 0, delta: {}, finish_reason: "stop" }] }]
  if (url.endsWith("/messages")) return [{ type: "message_delta", delta: { stop_reason: "end_turn" } }, { type: "message_stop" }]
  if (url.includes(":streamGenerateContent"))
    return [{ candidates: [{ content: { role: "model", parts: [{ text: "OK" }] }, finishReason: "STOP" }] }]
  throw new Error("Unexpected fixture protocol")
}

// Capture the final bytes at the in-memory executor. compileRequest.body alone misses http.body overlays.
const send = Effect.fn(function* (info: Model.Info, tier: string, options: { previous?: string; levels?: string[] } = {}) {
  const variant = Model.VariantID.make(tier)
  const ref = Model.Ref.make({ providerID: info.providerID, id: info.id, variant })
  const resolved = yield* ModelResolver.resolveModel(info, variant)
  const model = options.levels
    ? LanguageModel.update(resolved, { capabilities: { reasoning: { supported: true, effort: options.levels } } })
    : resolved
  const history = options.previous
    ? [SessionMessage.ModelSelected.make({
        type: "model-switched",
        id: SessionMessage.ID.make("msg_effort"),
        model: ref,
        previous: Model.Ref.make({ ...ref, variant: Model.VariantID.make(options.previous) }),
        time: { created: DateTime.makeUnsafe(0) },
      })]
    : []
  const requests = yield* SessionModelRequest.Service
  const prepared = yield* requests.primary({
    session,
    agent: Agent.ID.make("build"),
    model: { model, ref, capabilities: info.capabilities, limit: info.limit, cost: info.cost },
    system: [],
    messages: [...toLLMMessages(history, ref), Message.user("Fixture")],
  })
  const sent: Array<{ url: string; body: Record<string, unknown> }> = []
  const http = HttpClient.make((request) =>
    Effect.sync(() => {
      if (request.body._tag !== "Uint8Array") throw new Error("Expected JSON bytes")
      sent.push({ url: request.url, body: JSON.parse(new TextDecoder().decode(request.body.body)) })
      const stream = responseEvents(request.url).map((e) => `data: ${JSON.stringify(e)}\n\n`).join("")
      const response = new Response(stream, { headers: { "content-type": "text/event-stream" } })
      return HttpClientResponse.fromWeb(request, response)
    }),
  )
  const client = LLMClient.layer.pipe(
    Layer.provide(RequestExecutor.layer),
    Layer.provide(Layer.succeed(HttpClient.HttpClient, http)),
  )
  yield* ai.generate(prepared.request, prepared.options).pipe(Effect.provide(client))
  expect(sent).toHaveLength(1)
  return sent[0]!
})

describe("CatHorizon Ultra Max on the wire", () => {
  it.effect("uses max on Xingchi Astra despite a lower provider body default; DEFAULT remains intact", () =>
    Effect.gen(function* () {
      const source = catalog("openai/responses", astra, undefined, "xingchi")
      const info = {
        ...source,
        settings: { ...source.settings, reasoningEffort: "xhigh" },
        body: { reasoning: { effort: "xhigh", summary: "concise" }, store: false },
      }
      for (const tier of ["ultra_max", "max"]) {
        const { url, body } = yield* send(info, tier)
        expect(url).toBe(`${endpoint}/responses`)
        expect(body).toMatchObject({
          model: astra, stream: true, store: false, max_output_tokens: 32_768,
          reasoning: { effort: "max", summary: "concise" },
        })
        expect(body).not.toHaveProperty("reasoning_effort")
      }
      expect((yield* send(info, "default")).body).toMatchObject({
        max_output_tokens: 128_000,
        reasoning: { effort: "xhigh", summary: "concise" },
      })
      expect(info.body.reasoning.effort).toBe("xhigh")
    }),
  )

  it.effect("uses advertised levels, including ceilings below high, and never sends the UI alias", () =>
    Effect.gen(function* () {
      for (const ceiling of ["max", "xhigh", "high", "medium", "low"]) {
        const info = catalog("openai/responses", astra, ["default", "low", ceiling], "xingchi")
        for (const tier of ["ultra_max", "max", "ultra", "persistent"]) {
          expect((yield* send(info, tier)).body.reasoning).toMatchObject({ effort: ceiling })
        }
      }
      const plain = catalog("openai/responses", "fixture-model", ["default"])
      expect((yield* send(plain, "ultra_max")).body).not.toHaveProperty("reasoning")
    }),
  )

  it.effect("keeps explicit xhigh and native configuration_update when a conversation switches to max", () =>
    Effect.gen(function* () {
      const info = catalog("openai", astra, ["xhigh", "max"])
      expect((yield* send(info, "xhigh")).body.reasoning).toMatchObject({ effort: "xhigh" })
      const { body } = yield* send(info, "max", { previous: "xhigh" })
      expect(body.reasoning).toMatchObject({ effort: "xhigh" })
      expect(body.input).toContainEqual({ type: "configuration_update", reasoning: { effort: "max" } })
    }),
  )

  it.effect("honors disabled max after importing a legacy provider", () =>
    Effect.gen(function* () {
      const result = ConfigNormalize.normalize({
        provider: {
          xingchi: {
            npm: "@ai-sdk/openai",
            options: { baseURL: endpoint, apiKey: "fixture", body: { reasoning: { effort: "high" } } },
            models: {
              [astra]: { variants: { max: { disabled: true, reasoningEffort: "max" }, xhigh: {}, high: {} } },
              alias: { id: astra },
              excluded: { id: astra, variants: { max: { disabled: true } } },
            },
          },
        },
      })
      if (result.type !== "normalized") throw new Error("Expected a legacy provider")
      const document = new Document({ type: "document", info: Schema.decodeUnknownSync(Info)(result.encoded) })
      // Keep the plugin graph (which owns its own HTTP executor) confined to catalog loading.
      const { disabled, alias, excluded } = yield* Effect.gen(function* () {
        const host = yield* PluginHost.make(yield* Plugin.Service, "effort")
        yield* ConfigProviderPlugin.Plugin.effect(host).pipe(Effect.provide(Config.testLayer([document])))
        const models = yield* Model.Service
        const providerID = Provider.ID.make("xingchi")
        const disabled = yield* models.get(providerID, Model.ID.make(astra))
        const alias = yield* models.get(providerID, Model.ID.make("alias"))
        const excluded = yield* models.get(providerID, Model.ID.make("excluded"))
        if (!disabled || !alias || !excluded) throw new Error("Expected all catalog models")
        return { disabled, alias, excluded }
      }).pipe(Effect.provide(PluginTestLayer))
      expect((yield* send(alias, "ultra_max")).body).toMatchObject({ model: astra, reasoning: { effort: "max" } })
      expect((yield* send(disabled, "default")).body.reasoning).toMatchObject({ effort: "high" })
      for (const info of [disabled, excluded]) {
        const levels = info.variants.map((variant) => String(variant.id))
        expect(levels).not.toContain("max")
        expect(levels).toContain("xhigh")
        for (const tier of ["ultra_max", "max", "xhigh"]) {
          expect((yield* send(info, tier)).body.reasoning).toMatchObject({ effort: "xhigh" })
        }
        const runtime = yield* send(info, "ultra_max", { levels: ["xhigh", "max"] })
        expect(runtime.body.reasoning).toMatchObject({ effort: "xhigh" })
      }
    }),
  )

  it.effect("respects runtime effort ceilings and explicit xhigh even when max is advertised", () =>
    Effect.gen(function* () {
      const info = catalog("openai-compatible/responses", "runtime", ["high", "xhigh", "max"])
      const levels = ["high", "max", "xhigh"]
      expect((yield* send(info, "ultra_max", { levels })).body.reasoning).toMatchObject({ effort: "max" })
      expect((yield* send(info, "xhigh", { levels })).body.reasoning).toMatchObject({ effort: "xhigh" })
      expect((yield* send(info, "max", { levels: ["high"] })).body.reasoning).toMatchObject({ effort: "high" })
    }),
  )

  it.effect("preserves native Messages and OpenRouter effort shapes", () =>
    Effect.gen(function* () {
      const claude = catalog("anthropic", "claude-opus-4-8", ["xhigh", "max"])
      const messages = yield* send(claude, "ultra_max")
      expect(messages.body.output_config).toMatchObject({ effort: "max" })
      expect(messages.body).not.toHaveProperty("reasoning_effort")
      const router = yield* send(catalog("openrouter", "reasoner", ["max", "xhigh"]), "ultra_max")
      expect(router.body.reasoning).toMatchObject({ effort: "max" })
      expect(router.body).not.toHaveProperty("reasoning_effort")
    }),
  )

  it.effect("does not advertise max to arbitrary Responses hosts or infer it from a matching name", () =>
    Effect.gen(function* () {
      for (const id of [astra, "gpt-5.4"]) {
        const info = catalog("openai/responses", id)
        expect(info.variants.map((item) => item.id)).not.toContain("max")
        expect((yield* send(info, "ultra_max")).body.reasoning).toMatchObject({ effort: "xhigh" })
      }
    }),
  )

  it.effect("keeps Chat Completions flat, with variant overrides ahead of the inherited body", () =>
    Effect.gen(function* () {
      const info = { ...catalog("openai-compatible", "chat", ["xhigh", "max"]), body: { reasoning_effort: "xhigh" } }
      const { url, body } = yield* send(info, "ultra_max")
      expect(url).toBe(`${endpoint}/chat/completions`)
      expect(body.reasoning_effort).toBe("max")
      expect(body).not.toHaveProperty("reasoning")
      const variants = [{ id: Model.VariantID.make("max"), body: { reasoning_effort: "high" } }]
      expect((yield* send({ ...info, variants }, "max")).body.reasoning_effort).toBe("high")
    }),
  )

  it.effect("keeps Gemini's native thinking control without OpenAI fields", () =>
    Effect.gen(function* () {
      const { body } = yield* send(catalog("google", "gemini-3-pro", ["low", "high"]), "ultra_max")
      expect(body.generationConfig).toMatchObject({ thinkingConfig: { thinkingLevel: "high" } })
      expect(body).not.toHaveProperty("reasoning_effort")
      expect(body).not.toHaveProperty("reasoning")
    }),
  )
})
