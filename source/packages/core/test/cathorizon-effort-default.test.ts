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
import { ConfigMigrateV1 } from "../src/v1/config/migrate.js"
import { LarpcodeJbEnforce } from "../src/larpcode-jb-enforce-access.js"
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
const send = Effect.fn(function* (
  info: Model.Info,
  tier: string,
  options: { previous?: string; levels?: string[]; supported?: boolean; outputLimitAttempt?: number } = {},
) {
  const variant = Model.VariantID.make(tier)
  const ref = Model.Ref.make({ providerID: info.providerID, id: info.id, variant })
  const resolved = yield* ModelResolver.resolveModel(info, variant)
  const model =
    options.levels || options.supported !== undefined
      ? LanguageModel.update(resolved, {
          capabilities: { reasoning: { supported: options.supported ?? true, effort: options.levels } },
        })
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
  const activeSession = options.outputLimitAttempt ? Session.Info.make({ ...session, id: Session.ID.create() }) : session
  if (options.outputLimitAttempt) LarpcodeJbEnforce.setOutputLimitAttempt(activeSession.id, options.outputLimitAttempt)
  const prepared = yield* requests.primary({
    session: activeSession,
    agent: Agent.ID.make("build"),
    model: {
      model,
      ref,
      capabilities: info.capabilities,
      limit: info.limit,
      cost: info.cost,
      effortLevels: Variant.effortLevels(info),
    },
    system: [],
    messages: [...toLLMMessages(history, ref), Message.user("Fixture")],
  }).pipe(Effect.ensuring(Effect.sync(() => {
    if (options.outputLimitAttempt) LarpcodeJbEnforce.setOutputLimitAttempt(activeSession.id, 0)
  })))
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
  return { ...sent[0]!, options: prepared.request.providerOptions }
})

describe("CatHorizon concrete reasoning controls", () => {
  const levels = ["none", "minimal", "low", "medium", "high", "xhigh", "max"]

  test("migrates an explicit V1 opt-out without clearing inferred levels on other models", () => {
    const migrated = ConfigMigrateV1.migrateProvider("fixture", {
      models: { plain: { reasoning: false }, inferred: { reasoning: true }, tools: { tool_call: true, reasoning: false } },
    })
    expect(migrated.models?.plain?.capabilities?.reasoning).toEqual({ supported: false })
    expect(migrated.models?.inferred?.capabilities).toBeUndefined()
    expect(migrated.models?.tools?.capabilities).toMatchObject({ tools: true, reasoning: { supported: false } })
  })

  test("only reports unmapped legacy model flags as unsupported", () => {
    const result = ConfigNormalize.normalize({
      provider: { fixture: { models: { plain: { reasoning: false, attachment: true }, inferred: { reasoning: true } } } },
    })
    if (result.type !== "normalized") throw new Error("Expected a normalized legacy provider")
    expect(result.encoded).toMatchObject({
      providers: { fixture: { models: { plain: { capabilities: { reasoning: { supported: false } } } } } },
    })
    const unsupported = result.diagnostics.filter((item) => item.kind === "unsupported").map((item) => item.path.join("."))
    expect(unsupported).not.toContain("provider.fixture.models.plain.reasoning")
    expect(unsupported).toContain("provider.fixture.models.plain.attachment")
    expect(unsupported).toContain("provider.fixture.models.inferred.reasoning")
  })

  it.effect("keeps every manual Responses and Chat level distinct from its execution budget", () =>
    Effect.gen(function* () {
      const caps = [4_096, 4_096, 8_192, 128_000, 24_576, 32_768, 32_768]
      for (const [index, tier] of levels.entries()) {
        const responses = yield* send(catalog("openai/responses", "controls", levels), tier)
        expect(responses.body).toMatchObject({ reasoning: { effort: tier }, max_output_tokens: caps[index] })
        expect(responses.body).not.toHaveProperty("reasoning_effort")
        const chat = yield* send(catalog("openai-compatible", "controls", levels), tier)
        expect(chat.body.reasoning_effort).toBe(tier)
        expect(chat.body).not.toHaveProperty("reasoning")
      }
    }),
  )

  it.effect("applies ID-only levels over inherited defaults, without overwriting an explicit mapping", () =>
    Effect.gen(function* () {
      const variants = levels.map((id) => ({ id: Model.VariantID.make(id), headers: { "x-level": id } }))
      const info = {
        ...catalog("openai/responses", "named"),
        variants,
        body: { reasoning: { effort: "max", summary: "concise" }, store: false },
      }
      for (const tier of levels) {
        const request = yield* send(info, tier)
        expect(request.body).toMatchObject({ reasoning: { effort: tier, summary: "concise" }, store: false })
      }
      const mapped = { ...info, variants: [{ id: Model.VariantID.make("low"), settings: { reasoningEffort: "minimal" } }] }
      expect((yield* send(mapped, "low")).body.reasoning).toMatchObject({ effort: "minimal" })
      expect((yield* send(info, "default")).body.reasoning).toMatchObject({ effort: "max" })
      expect(info.body.reasoning.effort).toBe("max")
    }),
  )

  it.effect("uses only the resolved fallback, including minimal, and never guesses a level for a plain model", () =>
    Effect.gen(function* () {
      for (const tier of ["fast", "low", "ultra_max"]) {
        const minimal = catalog("openai-compatible", "only-minimal", ["minimal"])
        expect((yield* send(minimal, tier)).body.reasoning_effort).toBe("minimal")
      }
      for (const tier of ["fast", ...levels, "thinking", "balanced", "ultra_max"]) {
        const plain = catalog("openai/responses", "plain", ["default"])
        const request = yield* send(plain, tier, { levels: ["high", "max"] })
        expect(request.body).not.toHaveProperty("reasoning")
        expect(request.options?.reasoningEffort).toBeUndefined()
      }
    }),
  )

  it.effect("filters disabled choices for ordinary tiers and chooses the highest enabled real ID", () =>
    Effect.gen(function* () {
      const source = catalog("openai-compatible", "disabled", ["low", "high", "minimal", "MAX", "xhigh"])
      const variants = source.variants.map((item) =>
        item.id === "high" || item.id === "low" || item.id === "MAX"
          ? { ...item, settings: { ...item.settings, disabled: true } }
          : item,
      )
      const info = { ...source, variants }
      expect((yield* send(info, "ultra_max")).body.reasoning_effort).toBe("xhigh")
      expect((yield* send(info, "low")).body.reasoning_effort).toBe("minimal")
      expect((yield* send(info, "high")).body).not.toHaveProperty("reasoning_effort")
      const custom = { ...source, variants: [{ id: Model.VariantID.make("private"), settings: { disabled: true } }] }
      const unavailable = yield* ModelResolver.withVariant(custom, Model.VariantID.make("private")).pipe(Effect.flip)
      expect(unavailable._tag).toBe("SessionRunnerModel.VariantUnavailableError")
    }),
  )

  it.effect("uses the native controls for manual choices and preserves unrelated body fields", () =>
    Effect.gen(function* () {
      const gemini = {
        ...catalog("google", "gemini-3-flash", ["minimal", "low", "medium", "high"]),
        body: { generationConfig: { thinkingConfig: { thinkingLevel: "low" }, topK: 7 } },
      }
      const google = yield* send(gemini, "minimal")
      expect(google.body.generationConfig).toMatchObject({ thinkingConfig: { thinkingLevel: "minimal" }, topK: 7 })
      expect(google.options?.reasoningEffort).toBeUndefined()
      const claude = {
        ...catalog("anthropic", "claude-opus-4-8", ["low", "medium", "max"]),
        body: { output_config: { effort: "medium" } },
      }
      expect((yield* send(claude, "ultra_max")).body.output_config).toMatchObject({ effort: "max" })
      const router = {
        ...catalog("openrouter", "reasoner", ["low", "medium", "high"]),
        body: { reasoning: { effort: "medium", exclude: true } },
      }
      const request = yield* send(router, "high")
      expect(request.body.reasoning).toMatchObject({ effort: "high", exclude: true })
      for (const key of ["reasoning_effort", "reasoningEffort", "reasoningSummary", "chat_template_kwargs"]) {
        expect(request.body).not.toHaveProperty(key)
      }
    }),
  )

  it.effect("retains toggle and budget controls when the effort list has no usable level", () =>
    Effect.gen(function* () {
      const base = catalog("google", "gemini-2.5-flash")
      const toggle = Variant.supports({ supported: true, toggle: true, effort: ["default"] })
      const info = { ...base, variants: Variant.resolve(base, toggle) }
      const on = yield* send(info, "ultra_max")
      expect(on.body.generationConfig).toMatchObject({ thinkingConfig: { thinkingBudget: -1 } })
      const off = yield* send(info, "none")
      expect(off.body.generationConfig).toMatchObject({ thinkingConfig: { thinkingBudget: 0 } })
      expect(off.options?.reasoningEffort).toBeUndefined()
      const budget = Variant.supports({ supported: true, budget: { min: 1024, max: 8000 }, effort: [] })
      const bounded = { ...base, variants: Variant.resolve(base, budget) }
      expect((yield* send(bounded, "ultra_max")).body.generationConfig).toMatchObject({ thinkingConfig: { thinkingBudget: 8000 } })
    }),
  )

  it.effect("honors an incompatible runtime ceiling without upgrading xhigh or reviving disabled levels", () =>
    Effect.gen(function* () {
      const info = catalog("openai-compatible", "limited", ["high", "max"])
      expect((yield* send(info, "ultra_max", { levels: ["high", "xhigh"] })).body.reasoning_effort).toBe("high")
      const manual = catalog("openai/responses", "manual", ["xhigh", "max"])
      for (const runtime of [{ levels: ["max"] }, { levels: [] }, { supported: false }]) {
        const request = yield* send(manual, "xhigh", runtime)
        expect(request.body).not.toHaveProperty("reasoning")
      }
    }),
  )

  it.effect("respects disabled names and negative reasoning capabilities when loading configured variants", () =>
    Effect.gen(function* () {
      const doc = new Document({
        type: "document",
        info: Schema.decodeUnknownSync(Info)({
          providers: {
            fixture: {
              package: "@opencode/ai/providers/openai/responses",
              settings: { baseURL: endpoint, apiKey: "fixture" },
              models: {
                plain: {
                  capabilities: { reasoning: { supported: false } },
                  variants: [{ id: "max" }, { id: "style", headers: { "x-style": "custom" } }],
                },
                limited: {
                  capabilities: { reasoning: { supported: true, effort: ["high", "MAX", "ultra_max", "default"] } },
                  variants: [{ id: "max", settings: { disabled: true } }, { id: "MAX" }],
                },
                legacy: { variants: [{ id: "XHIGH", settings: { disabled: true } }] },
              },
            },
          },
        }),
      })
      const [plain, limited, legacy] = yield* Effect.gen(function* () {
        const host = yield* PluginHost.make(yield* Plugin.Service, "effort")
        yield* ConfigProviderPlugin.Plugin.effect(host).pipe(Effect.provide(Config.testLayer([doc])))
        const models = yield* Model.Service
        return yield* Effect.forEach(["plain", "limited", "legacy"], (id) =>
          models.get(Provider.ID.make("fixture"), Model.ID.make(id)),
        )
      }).pipe(Effect.provide(PluginTestLayer))
      if (!plain || !limited || !legacy) throw new Error("Missing configured effort model")
      expect(plain.variants.map((item) => item.id)).toEqual([Model.VariantID.make("style")])
      expect((yield* send(plain, "ultra_max")).body).not.toHaveProperty("reasoning")
      expect(limited.variants.map((item) => item.id)).toEqual([Model.VariantID.make("high")])
      for (const candidate of [limited, legacy]) {
        expect((yield* send(candidate, "ultra_max")).body.reasoning).toMatchObject({ effort: "high" })
      }
    }),
  )

  it.effect("keeps custom variants manual and resolves ranked IDs using their native mapping", () =>
    Effect.gen(function* () {
      const named = (id: string, effort: string) => ({ id: Model.VariantID.make(id), settings: { reasoningEffort: effort } })
      const source = catalog("openai-compatible", "manual", ["default", "fast", "ultra_max", "persistent", "ultra"])
      expect(source.variants).toEqual([])
      const custom = { ...source, variants: [named("Precise", "vendor-native")] }
      expect((yield* send(custom, "ultra_max")).body).not.toHaveProperty("reasoning_effort")
      expect((yield* send(custom, "Precise")).body.reasoning_effort).toBe("vendor-native")
      const variants = [named("low", "low"), named("Balanced", "medium"), named("ultra_max", "ultra_max")]
      expect((yield* send({ ...source, variants }, "ultra_max")).body.reasoning_effort).toBe("medium")
      const ranked = [...variants, named("Thinking", "high"), named("xhigh", "xhigh"), named("MAX", "max")]
      const full = { ...source, variants: ranked }
      expect((yield* send(full, "ultra_max")).body.reasoning_effort).toBe("max")
      expect((yield* send(full, "xhigh")).body.reasoning_effort).toBe("xhigh")
      expect((yield* send(full, "high")).body.reasoning_effort).toBe("high")
    }),
  )

  it.effect("turns native thinking off without inheriting an enabled effort", () =>
    Effect.gen(function* () {
      const source = catalog("anthropic", "claude-opus-4-8", ["none", "max"])
      const claude = {
        ...source,
        settings: { ...source.settings, effort: "max" },
        body: { thinking: { type: "adaptive" }, output_config: { effort: "max" } },
      }
      const off = yield* send(claude, "none")
      expect(off.body.thinking).toMatchObject({ type: "disabled" })
      expect(off.body).not.toHaveProperty("output_config")
      const gemini = {
        ...catalog("google", "gemini-2.5-flash"),
        variants: [{ id: Model.VariantID.make("none") }, { id: Model.VariantID.make("thinking") }],
        body: { generationConfig: { thinkingConfig: { thinkingLevel: "high" } } },
      }
      for (const [tier, budget] of [["none", 0], ["ultra_max", -1]] as const) {
        const request = yield* send(gemini, tier)
        expect(request.body.generationConfig).toMatchObject({ thinkingConfig: { thinkingBudget: budget } })
        expect(request.body.generationConfig).not.toHaveProperty("thinkingConfig.thinkingLevel")
      }
    }),
  )
})

describe("CatHorizon effort precedence on the wire", () => {
  it.effect("does not let a route preset stand in for an unavailable level", () =>
    Effect.gen(function* () {
      const info = catalog("openai/responses", "gpt-5.4", ["max"])
      expect((yield* send(info, "default")).body.reasoning).toMatchObject({ effort: "medium" })
      expect((yield* send(info, "minimal")).body).not.toHaveProperty("reasoning")
      expect((yield* send(info, "ultra_max")).body.reasoning).toMatchObject({ effort: "max" })
      const plain = catalog("openai/responses", "gpt-5.4", ["default"])
      expect((yield* send(plain, "ultra_max")).body).not.toHaveProperty("reasoning")
    }),
  )

  it.effect("does not inherit a higher or disabled effort when there is no eligible fallback", () =>
    Effect.gen(function* () {
      const base = catalog("openai/responses", "manual", ["max"])
      for (const info of [
        { ...base, settings: { ...base.settings, reasoningEffort: "max" } },
        { ...base, body: { reasoning: { effort: "max" }, store: false } },
      ]) {
        expect((yield* send(info, "xhigh")).body).not.toHaveProperty("reasoning.effort")
        expect((yield* send(info, "default")).body.reasoning).toMatchObject({ effort: "max" })
      }
      const chat = catalog("openai-compatible", "disabled", ["low", "high"])
      const disabled = {
        ...chat,
        settings: { ...chat.settings, reasoningEffort: "high" },
        body: { reasoning_effort: "high", temperature: 0.3 },
        variants: chat.variants.map((item) => item.id === "high" ? { ...item, settings: { disabled: true } } : item),
      }
      const { body } = yield* send(disabled, "high", { levels: ["high", "low"] })
      expect(body).not.toHaveProperty("reasoning_effort")
      expect(body.temperature).toBe(0.3)
      expect((yield* send(disabled, "ultra_max")).body.reasoning_effort).toBe("low")
    }),
  )

  it.effect("combines a named level with unrelated settings, body and headers, preserving explicit mappings", () =>
    Effect.gen(function* () {
      const low = {
        id: Model.VariantID.make("low"),
        settings: { temperature: 0.4 },
        headers: { "x-style": "brief" },
        body: { store: false, reasoning: { summary: "concise" } },
      }
      const info = {
        ...catalog("openai/responses", "named"),
        variants: [low],
        body: { reasoning: { effort: "max" } },
      }
      const selected = yield* ModelResolver.withVariant(info, low.id)
      expect(selected.headers).toMatchObject(low.headers)
      expect(selected.settings).toMatchObject({ temperature: 0.4, reasoningEffort: "low" })
      expect((yield* send(info, "low")).body).toMatchObject({ store: false, reasoning: { effort: "low", summary: "concise" } })
      const mapped = { ...low, body: { reasoning: { effort: "minimal" } } }
      expect((yield* send({ ...info, variants: [mapped] }, "low")).body.reasoning).toMatchObject({ effort: "minimal" })
      expect(info.body.reasoning.effort).toBe("max")
    }),
  )

  it.effect("enforces runtime restrictions on explicit HTTP overrides and inherited defaults", () =>
    Effect.gen(function* () {
      const chat = catalog("openai-compatible", "wire")
      const info = {
        ...chat,
        settings: { ...chat.settings, reasoningEffort: "high" },
        variants: [{ id: Model.VariantID.make("high"), body: { reasoning_effort: "high", temperature: 0.5 } }],
      }
      for (const runtime of [{ supported: false }, { levels: [] }, { levels: ["low"] }]) {
        const { body } = yield* send(info, "high", runtime)
        expect(body).not.toHaveProperty("reasoning_effort")
        expect(body.temperature).toBe(0.5)
      }
      const base = catalog("openai/responses", "wire", ["high", "max"])
      const responses = { ...base, body: { reasoning: { effort: "max" }, store: false } }
      const unsupported = yield* send(responses, "default", { supported: false })
      expect(unsupported.body).not.toHaveProperty("reasoning")
      expect(unsupported.body.store).toBe(false)
      expect((yield* send(responses, "default")).body.reasoning).toMatchObject({ effort: "max" })
    }),
  )

  it.effect("applies native runtime ceilings without emitting foreign keys or discarding sibling options", () =>
    Effect.gen(function* () {
      const google = {
        ...catalog("google", "gemini-3-flash", ["low", "high"]),
        body: { generationConfig: { topK: 7 } },
      }
      const claude = {
        ...catalog("anthropic", "claude-opus-4-8", ["low", "max"]),
        body: { output_config: { effort: "max", fixture: true } },
      }
      const router = {
        ...catalog("openrouter", "router", ["low", "max"]),
        body: { reasoning: { exclude: true } },
      }
      const off = { supported: false }
      const limited = { levels: ["low"] }
      const disabled = yield* send(claude, "ultra_max", off)
      expect(disabled.body.output_config).toEqual({ fixture: true })
      expect(disabled.body).not.toHaveProperty("thinking")
      expect((yield* send(claude, "ultra_max", limited)).body.output_config).toEqual({ effort: "low", fixture: true })
      expect((yield* send(google, "high", limited)).body).not.toHaveProperty("generationConfig.thinkingConfig.thinkingLevel")
      const gemini = yield* send(google, "ultra_max", limited)
      expect(gemini.body.generationConfig).toMatchObject({ topK: 7, thinkingConfig: { thinkingLevel: "low" } })
      expect(gemini.body).not.toHaveProperty("reasoning_effort")
      expect((yield* send(google, "high", off)).body).not.toHaveProperty("generationConfig.thinkingConfig")
      expect((yield* send(router, "ultra_max", limited)).body.reasoning).toEqual({ effort: "low", exclude: true })
      expect((yield* send(router, "max", off)).body.reasoning).toEqual({ exclude: true })
    }),
  )

  it.effect("replaces Gemini's opposite control across settings and body, including a zero budget", () =>
    Effect.gen(function* () {
      const base = catalog("google", "gemini-3-flash", ["low"])
      const info = {
        ...base,
        settings: { ...base.settings, thinkingConfig: { thinkingBudget: 2048 } },
        body: { generationConfig: { topK: 7, thinkingConfig: { thinkingBudget: 2000 } } },
      }
      const level = yield* send(info, "low")
      expect(level.body.generationConfig).toMatchObject({ topK: 7, thinkingConfig: { thinkingLevel: "low" } })
      expect(level.body.generationConfig).not.toHaveProperty("thinkingConfig.thinkingBudget")
      const manual = {
        ...base,
        settings: { ...base.settings, thinkingConfig: { thinkingLevel: "low" } },
        body: { generationConfig: { topK: 8, thinkingConfig: { thinkingLevel: "high" } } },
        variants: [{ id: Model.VariantID.make("custom-off"), body: { generationConfig: { thinkingConfig: { thinkingBudget: 0 } } } }],
      }
      const budget = yield* send(manual, "custom-off")
      expect(budget.body.generationConfig).toMatchObject({ topK: 8, thinkingConfig: { thinkingBudget: 0 } })
      expect(budget.body.generationConfig).not.toHaveProperty("thinkingConfig.thinkingLevel")
      expect((yield* send(info, "default")).body.generationConfig).toMatchObject({ thinkingConfig: { thinkingBudget: 2000 } })
    }),
  )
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

  it.effect("sends the current effort at the root of Xingchi Responses after switching, unless updates are explicit", () =>
    Effect.gen(function* () {
      const levels = ["low", "medium", "high", "xhigh", "max", "ultra", "persistent"]
      const source = catalog("openai/responses", astra, levels, "xingchi")
      const info = {
        ...source,
        settings: { ...source.settings, reasoningEffort: "max" },
        variants: levels.map((id) => ({ id: Model.VariantID.make(id), settings: { reasoningEffort: id } })),
      }
      for (const [previous, level] of [["xhigh", "max"], ["max", "xhigh"], ["high", "max"]]) {
        const { body } = yield* send(info, level, { previous })
        expect(body.reasoning).toMatchObject({ effort: level })
        expect(body.input).toMatchObject([{ role: "user" }])
      }
      const optIn = { ...info, compatibility: { ...info.compatibility, supportsEffortUpdates: true } }
      const { body } = yield* send(optIn, "max", { previous: "xhigh" })
      expect(body.reasoning).toMatchObject({ effort: "xhigh" })
      expect(body.input).toContainEqual({ type: "configuration_update", reasoning: { effort: "max" } })
    }),
  )

  it.effect("keeps selected effort and model output ceilings during both empty-output retries", () =>
    Effect.gen(function* () {
      const info = catalog("openai/responses", astra, ["low", "high", "xhigh", "max"], "xingchi")
      for (const outputLimitAttempt of [1, 2]) {
        for (const level of ["max", "xhigh", "ultra_max", "high"]) {
          const { body } = yield* send(info, level, { previous: "xhigh", outputLimitAttempt })
          expect(body.reasoning).toMatchObject({ effort: level === "ultra_max" ? "max" : level })
          expect(body.max_output_tokens).toBe(level === "high" ? 24_576 : 32_768)
          expect(JSON.stringify(body)).not.toContain("[Effort Profile: FAST]")
        }
        const limited = { ...info, limit: { ...info.limit, output: 2048 } }
        const { body } = yield* send(limited, "max", { levels: ["low", "xhigh"], outputLimitAttempt })
        expect(body).toMatchObject({ reasoning: { effort: "xhigh" }, max_output_tokens: 2048 })
        const fallback = yield* send(info, "default", { outputLimitAttempt })
        expect(fallback.body).toMatchObject({ reasoning: { effort: "low" }, max_output_tokens: 16_384 })
      }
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

  it.effect("drops stale effort history when the original level is no longer available", () =>
    Effect.gen(function* () {
      const both = catalog("openai", astra, ["high", "max"])
      const limited = catalog("openai", astra, ["high"])
      for (const { body } of [
        yield* send(both, "high", { previous: "max", levels: ["high"] }),
        yield* send(limited, "high", { previous: "max" }),
      ]) {
        expect(body.reasoning).toMatchObject({ effort: "high" })
        expect(body.input).toHaveLength(1)
        expect(body.input).toMatchObject([{ role: "user" }])
      }
      const disabled = yield* send(both, "default", { previous: "max", supported: false })
      expect(disabled.body).not.toHaveProperty("reasoning")
      expect(disabled.body.input).toHaveLength(1)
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
              uppercase: { id: astra, variants: { MAX: { disabled: true } } },
            },
          },
        },
      })
      if (result.type !== "normalized") throw new Error("Expected a legacy provider")
      const document = new Document({ type: "document", info: Schema.decodeUnknownSync(Info)(result.encoded) })
      // Keep the plugin graph (which owns its own HTTP executor) confined to catalog loading.
      const { disabled, alias, excluded, uppercase } = yield* Effect.gen(function* () {
        const host = yield* PluginHost.make(yield* Plugin.Service, "effort")
        yield* ConfigProviderPlugin.Plugin.effect(host).pipe(Effect.provide(Config.testLayer([document])))
        const models = yield* Model.Service
        const providerID = Provider.ID.make("xingchi")
        const disabled = yield* models.get(providerID, Model.ID.make(astra))
        const alias = yield* models.get(providerID, Model.ID.make("alias"))
        const excluded = yield* models.get(providerID, Model.ID.make("excluded"))
        const uppercase = yield* models.get(providerID, Model.ID.make("uppercase"))
        if (!disabled || !alias || !excluded || !uppercase) throw new Error("Expected all catalog models")
        return { disabled, alias, excluded, uppercase }
      }).pipe(Effect.provide(PluginTestLayer))
      expect((yield* send(alias, "ultra_max")).body).toMatchObject({ model: astra, reasoning: { effort: "max" } })
      expect((yield* send(disabled, "default")).body.reasoning).toMatchObject({ effort: "high" })
      for (const info of [disabled, excluded, uppercase]) {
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
