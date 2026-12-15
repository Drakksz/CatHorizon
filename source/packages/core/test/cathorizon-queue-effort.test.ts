import { expect } from "bun:test"
import { Context, Effect, Layer } from "effect"
import { HttpClient, HttpClientResponse } from "effect/http"
import { LLMClient, RequestExecutor } from "@opencode/ai/route"
import { Agent } from "@opencode/core/agent"
import { Bus } from "@opencode/core/bus"
import { Config } from "@opencode/core/config"
import { Database } from "@opencode/core/database/database"
import { AppNodeBuilder } from "@opencode/core/effect/app-node-builder"
import { LayerNodePlatform } from "@opencode/core/effect/app-node-platform"
import { InstructionDiscovery } from "@opencode/core/instruction-discovery"
import { InstructionBuiltIns } from "@opencode/core/instructions/builtins"
import { Instructions } from "@opencode/core/instructions/index"
import { Location } from "@opencode/core/location"
import { LocationServiceMap } from "@opencode/core/location-service-map"
import { McpInstructions } from "@opencode/core/mcp/instructions"
import { Model } from "@opencode/core/model"
import { Permission } from "@opencode/core/permission"
import { Plugin } from "@opencode/core/plugin"
import { PluginSupervisor } from "@opencode/core/plugin/supervisor"
import { Project } from "@opencode/core/project"
import { Provider } from "@opencode/core/provider"
import { ReferenceInstructions } from "@opencode/core/reference/instructions"
import { AbsolutePath } from "@opencode/core/schema"
import { Session } from "@opencode/core/session"
import { SessionExecution } from "@opencode/core/session/execution"
import { SessionInbox } from "@opencode/core/session/inbox"
import { SessionRunner } from "@opencode/core/session/runner/index"
import { SessionRunnerLLM } from "@opencode/core/session/runner/llm"
import { SkillInstructions } from "@opencode/core/skill/instructions"
import { Snapshot } from "@opencode/core/snapshot"
import { LayerNode } from "@opencode/util/effect/layer-node"
import { offlineModels } from "./fixture/models"
import { promptLocationNode } from "./fixture/prompt-location"
import { testEffect } from "./lib/effect"
import { permissionLayer } from "./lib/permission"
import { globalProjectNode } from "./lib/project"

if (!process.env.OPENCODE_TEST_HOME || !process.env.XDG_CONFIG_HOME || !process.env.XDG_DATA_HOME || process.env.OPENCODE_DB !== ":memory:")
  throw new Error("Queue effort tests require an isolated HOME, XDG directories and in-memory SQLite")

const directory = AbsolutePath.make(process.env.OPENCODE_TEST_HOME)
const providerID = Provider.ID.make("xingchi")
const modelID = Model.ID.make("gpt-6.3-astra")
const agent = Agent.ID.make("build")
const ref = (variant: string) => Model.Ref.make({ id: modelID, providerID, variant: Model.VariantID.make(variant) })
const requested = (variant: string) => ({ modelID, providerID, variant })
const endpoint = "https://queue.example.test/v1"
const catalog = Model.Info.make({
  ...Model.Info.default(providerID, modelID),
  package: "@opencode/ai/providers/openai/responses",
  settings: { baseURL: endpoint, apiKey: "fixture", reasoningEffort: "xhigh" },
  body: { reasoning: { effort: "xhigh" }, store: false },
  variants: ["low", "medium", "high", "xhigh", "max", "ultra", "persistent"].map((id) => ({ id: Model.VariantID.make(id) })),
  limit: { context: 500_000, output: 128_000 },
})

type Body = { model: string; reasoning?: { effort: string }; input: Array<{ type: string; reasoning?: { effort: string } }> }
// Responses can freeze the initial effort and change it at a later turn boundary.
const effective = (body: Body) =>
  body.input.findLast((part) => part.type === "configuration_update")?.reasoning?.effort ?? body.reasoning?.effort

type Fixture = {
  catalog: Model.Info
  bodies: Body[]
  truncate: number
  onRequest?: (index: number) => Effect.Effect<void>
}
class Wire extends Context.Service<Wire, Fixture>()("test/queue-effort") {}

// Intercept serialized Responses bytes after both the native encoder and the HTTP body overlay.
const it = testEffect(Layer.unwrap(Effect.sync(() => {
  const wire: Fixture = { catalog, bodies: [], truncate: 0 }
  const http = HttpClient.make((request) => Effect.gen(function* () {
    if (request.url !== `${endpoint}/responses` || request.body._tag !== "Uint8Array") throw new Error("Unexpected request")
    const count = wire.bodies.push(JSON.parse(new TextDecoder().decode(request.body.body)))
    if (wire.onRequest) yield* wire.onRequest(count)
    const response = { id: `resp_${count}`, output: [] }
    const terminal = count <= wire.truncate
      ? { type: "response.incomplete", response: { ...response, incomplete_details: { reason: "max_output_tokens" } } }
      : { type: "response.completed", response }
    return HttpClientResponse.fromWeb(request, new Response(`data: ${JSON.stringify(terminal)}\n\n`, {
      headers: { "content-type": "text/event-stream" },
    }))
  }))
  const client = LLMClient.layer.pipe(Layer.provide(RequestExecutor.layer), Layer.provide(Layer.succeed(HttpClient.HttpClient, http)))
  const empty = { load: () => Effect.succeed(Instructions.empty) }
  const runner = AppNodeBuilder.build(
    LayerNode.group([Database.node, Bus.node, Agent.node, Session.node, SessionRunnerLLM.node]),
    [
      offlineModels,
      LayerNodePlatform.llmClient.replace(client),
      Model.node.replace(Layer.mock(Model.Service, {
        available: () => Effect.succeed([wire.catalog]),
        get: (provider, id) => Effect.succeed(provider === providerID && id === modelID ? wire.catalog : undefined),
      })),
      Location.node.replace(Location.boundNode({ directory })),
      LocationServiceMap.node.replace(promptLocationNode),
      Project.node.replace(globalProjectNode),
      Snapshot.node.replace(Snapshot.noopLayer),
      Permission.node.replace(permissionLayer()),
      Config.node.replace(Config.testLayer()),
      PluginSupervisor.node.replace(Layer.empty),
      Plugin.node.replace(Layer.mock(Plugin.Service, { awaitActivation: Effect.void })),
      SessionExecution.node.replace(SessionExecution.noopLayer),
      InstructionBuiltIns.node.replace(Layer.mock(InstructionBuiltIns.Service, empty)),
      InstructionDiscovery.node.replace(Layer.mock(InstructionDiscovery.Service, { ...empty, global: true, project: true })),
      SkillInstructions.node.replace(Layer.mock(SkillInstructions.Service, empty)),
      ReferenceInstructions.node.replace(Layer.mock(ReferenceInstructions.Service, empty)),
      McpInstructions.node.replace(Layer.mock(McpInstructions.Service, empty)),
    ],
  )
  return Layer.merge(runner, Layer.succeed(Wire, wire))
})))

const setup = Effect.fnUntraced(function* (variant = "xhigh") {
  const sessions = yield* Session.Service
  const runner = yield* SessionRunner.Service
  const wire = yield* Wire
  yield* (yield* Agent.Service).transform((editor) => editor.update(agent, (entry) => { entry.mode = "primary" }))
  const { id: sessionID } = yield* sessions.create({ location: { directory }, title: "Queue", agent, model: ref(variant) })
  const prompt = (model?: unknown, delivery: SessionInbox.Delivery = "queue") => sessions.prompt({
    sessionID, text: "Fixture", delivery, resume: false, metadata: { promptEnhancerReviewed: true, model, agent: "other" },
  })
  const messages = sessions.context(sessionID)
  const assistants = messages.pipe(Effect.map((items) => items.filter((m) => m.type === "assistant")))
  const drain = runner.drain({ sessionID, force: false })
  return { wire, prompt, drain, messages, assistants, sessions, sessionID, runner }
})

it.effect("applies queued max only after the active xhigh request, then restores the session selection", () =>
  Effect.gen(function* () {
    const s = yield* setup()
    yield* s.prompt(undefined, "steer")
    s.wire.onRequest = (index) => Effect.gen(function* () {
      if (index !== 1) return
      yield* s.prompt(requested("max"))
      yield* s.prompt(requested("low"))
      yield* s.prompt()
      expect(yield* s.sessions.inbox(s.sessionID)).toHaveLength(3)
      expect((yield* s.sessions.get(s.sessionID)).model).toEqual(ref("xhigh"))
    }).pipe(Effect.orDie)
    yield* s.drain
    const expected = ["xhigh", "max", "low", "xhigh"]
    expect(s.wire.bodies.map((body) => body.reasoning?.effort)).toEqual(expected)
    expect((yield* s.assistants).map((m) => m.model)).toEqual(expected.map(ref))
    expect((yield* s.assistants).every((m) => m.agent === agent && m.finish === "stop")).toBe(true)
    expect((yield* s.sessions.get(s.sessionID)).model).toEqual(ref("xhigh"))
    expect((yield* s.messages).some((m) => m.type === "model-switched")).toBe(false)
  }),
)

it.effect("keeps queued max and neutral continuation text on both empty length recoveries", () =>
  Effect.gen(function* () {
    const s = yield* setup()
    s.wire.truncate = 2
    yield* s.prompt(requested("max"))
    yield* s.drain
    expect(s.wire.bodies.map((body) => body.reasoning?.effort)).toEqual(["max", "max", "max"])
    expect((yield* s.assistants).map((m) => m.model)).toEqual([ref("max"), ref("max"), ref("max")])
    const notices = (yield* s.messages).filter((m) => m.type === "synthetic")
    expect(notices).toHaveLength(2)
    for (const notice of notices) {
      expect(notice.text).toContain("hit the output token limit")
      expect(notice.text).not.toContain("Skip extended reasoning")
    }
  }),
)

it.effect("retains the default-mode recovery directive and stops after two length retries", () =>
  Effect.gen(function* () {
    const s = yield* setup("default")
    s.wire.truncate = 3
    yield* s.prompt()
    expect(yield* s.drain.pipe(Effect.flip)).toMatchObject({ error: { type: "output-limit" } })
    expect(s.wire.bodies).toHaveLength(3)
    const notices = (yield* s.messages).filter((m) => m.type === "synthetic")
    expect(notices).toHaveLength(2)
    expect(notices.every((m) => m.text.includes("Skip extended reasoning"))).toBe(true)
  }),
)

it.effect("rejects foreign, disabled, missing, alias, custom and malformed hints, steers and synthetic input", () =>
  Effect.gen(function* () {
    const s = yield* setup()
    s.wire.catalog = { ...catalog, variants: [
      ...catalog.variants.filter((v) => v.id !== "high"),
      { id: Model.VariantID.make("high"), settings: { disabled: true, reasoningEffort: "high" } },
      { id: Model.VariantID.make("custom"), settings: { reasoningEffort: "max" } },
    ] }
    const hints = [
      { ...requested("max"), providerID: "foreign" }, { ...requested("max"), modelID: "other" },
      requested("high"), requested("minimal"), requested("custom"), requested("ultra"), requested("ultra_max"),
      { variant: "max" }, { ...requested("max"), variant: ["max"] }, null,
    ]
    yield* s.prompt(requested("max"), "steer")
    for (const hint of hints) yield* s.prompt(hint)
    yield* s.sessions.synthetic({ sessionID: s.sessionID, text: "Fixture", delivery: "queue", resume: false, metadata: { model: requested("max") } })
    yield* s.drain
    expect(s.wire.bodies).toHaveLength(hints.length + 2)
    expect(s.wire.bodies.every((body) => body.model === modelID && body.reasoning?.effort === "xhigh")).toBe(true)
    expect((yield* s.assistants).map((m) => m.model)).toEqual(Array(hints.length + 2).fill(ref("xhigh")))
    expect(yield* s.sessions.get(s.sessionID)).toMatchObject({ agent, model: ref("xhigh") })
  }),
)

it.effect("a later explicit selection beats queued metadata, even after switching back", () =>
  Effect.gen(function* () {
    const s = yield* setup()
    yield* s.prompt(requested("max"))
    for (const level of ["low", "xhigh"]) yield* s.sessions.switchModel({ sessionID: s.sessionID, model: ref(level) })
    yield* s.drain
    expect((yield* s.assistants).map((m) => m.model)).toEqual([ref("xhigh")])
    expect(s.wire.bodies.map(effective)).toEqual(["xhigh"])
  }),
)

it.effect("resamples explicit choices between attempts without consuming the next queued prompt", () =>
  Effect.gen(function* () {
    const s = yield* setup()
    s.wire.truncate = 1
    yield* s.prompt(requested("max"))
    s.wire.onRequest = (index) => Effect.gen(function* () {
      if (index === 1) {
        yield* s.sessions.switchModel({ sessionID: s.sessionID, model: ref("low") })
        yield* s.prompt(requested("high"))
      }
      if (index === 2) expect(yield* s.sessions.inbox(s.sessionID)).toHaveLength(1)
    }).pipe(Effect.orDie)
    yield* s.drain
    expect(s.wire.bodies.map(effective)).toEqual(["max", "low", "high"])
    expect((yield* s.assistants).map((m) => m.model)).toEqual([ref("max"), ref("low"), ref("high")])
    expect((yield* s.sessions.get(s.sessionID)).model).toEqual(ref("low"))
  }),
)

it.effect("does not reapply a queued level removed and restored between attempts", () =>
  Effect.gen(function* () {
    const s = yield* setup()
    s.wire.truncate = 2
    yield* s.prompt(requested("max"))
    s.wire.onRequest = (index) => Effect.sync(() => {
      s.wire.catalog = index === 1 ? { ...catalog, variants: catalog.variants.filter((v) => v.id !== "max") } : catalog
    })
    yield* s.drain
    expect(s.wire.bodies.map(effective)).toEqual(["max", "xhigh", "xhigh"])
    expect((yield* s.assistants).map((m) => m.model)).toEqual([ref("max"), ref("xhigh"), ref("xhigh")])
  }),
)

it.effect("does not infer a queued selection from an already projected user message on resume", () =>
  Effect.gen(function* () {
    const s = yield* setup()
    yield* s.prompt(requested("max"))
    expect(yield* SessionInbox.promote((yield* Database.Service).db, yield* Bus.Service, s.sessionID, "input")).toBe(1)
    yield* s.runner.drain({ sessionID: s.sessionID, force: true })
    expect((yield* s.messages)[0]).toMatchObject({ type: "user", metadata: { model: requested("max") } })
    expect(s.wire.bodies.map((body) => body.reasoning?.effort)).toEqual(["xhigh"])
    expect((yield* s.assistants).map((m) => m.model)).toEqual([ref("xhigh")])
  }),
)
