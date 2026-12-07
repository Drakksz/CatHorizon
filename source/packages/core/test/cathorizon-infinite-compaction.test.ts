import { describe, expect } from "bun:test"
import { LanguageModel, LLMClient, type LLMRequest } from "@opencode/ai/effect"
import { OpenAIChat } from "@opencode/ai/protocols"
import { TestLLM } from "@opencode/ai/testing"
import { Agent } from "@opencode/core/agent"
import { Bus } from "@opencode/core/bus"
import { Database } from "@opencode/core/database/database"
import { AppNodeBuilder } from "@opencode/core/effect/app-node-builder"
import { llmClient } from "@opencode/core/effect/app-node-platform"
import { Instructions } from "@opencode/core/instructions/index"
import { Location } from "@opencode/core/location"
import { PluginHooks } from "@opencode/core/plugin/hooks"
import { Project } from "@opencode/core/project"
import { ProjectTable } from "@opencode/core/project/sql"
import { AbsolutePath } from "@opencode/core/schema"
import { Session } from "@opencode/core/session"
import { SessionCompaction } from "@opencode/core/session/compaction"
import { SessionEvent } from "@opencode/core/session/event"
import { SessionMessage } from "@opencode/core/session/message"
import { SessionModelRequest } from "@opencode/core/session/model-request"
import { SessionProjector } from "@opencode/core/session/projector"
import { SessionRunnerModel } from "@opencode/core/session/runner/model"
import { SessionTable } from "@opencode/core/session/sql"
import { SessionStore } from "@opencode/core/session/store"
import { LayerNode } from "@opencode/util/effect/layer-node"
import { DateTime, Effect, Layer, Schema, Stream } from "effect"
import { testEffect } from "./lib/effect"

const summary = "## Objective\n- Summary from the selected fixture model"
let observed: LLMRequest[] = []
const client = Layer.mock(LLMClient.Service)({
  stream: (request: LLMRequest) => {
    observed.push(request)
    return Stream.fromIterable(TestLLM.text(summary, "provider-summary"))
  },
  generate: () => Effect.die("Only compaction streaming is allowed"),
})
const it = testEffect(AppNodeBuilder.build(
  LayerNode.group([
    Database.node, Bus.node, SessionProjector.node, SessionStore.node,
    SessionCompaction.node, SessionModelRequest.node, PluginHooks.node,
  ]),
  [
    Bus.node.replace(Bus.configured({ persist: true })),
    llmClient.replace(client),
    Location.node.replace(Location.boundNode({ directory: AbsolutePath.make("/project") })),
  ],
))

const setup = Effect.fnUntraced(function* (providerID: string) {
  observed = []
  const db = (yield* Database.Service).db
  const sessionID = Session.ID.create()
  yield* db.insert(ProjectTable)
    .values({ id: Project.ID.global, worktree: AbsolutePath.make("/project"), sandboxes: [] })
    .onConflictDoNothing().run().pipe(Effect.orDie)
  yield* db.insert(SessionTable).values({
    id: sessionID, project_id: Project.ID.global, slug: sessionID,
    directory: "/project", title: "Infinite scope fixture", version: "test",
  }).run().pipe(Effect.orDie)
  const session = yield* (yield* SessionStore.Service).get(sessionID)
  if (!session) return yield* Effect.die("Fixture session missing")
  const model = SessionRunnerModel.resolved(
    LanguageModel.make({ id: "fixture-summary", provider: providerID, route: OpenAIChat.route }),
    { capabilities: { tools: true, input: ["text"], output: ["text"] }, cost: [], limit: { context: 200_000, output: 32_000 } },
  )
  const messages: SessionMessage.Info[] = Array.from({ length: 4 }, (_, index) => [
    SessionMessage.User.make({
      id: SessionMessage.ID.create(), type: "user", text: `Question ${index}: ${"history ".repeat(6000)}`,
      time: { created: DateTime.makeUnsafe(index * 2) },
    }),
    Schema.decodeUnknownSync(SessionMessage.Assistant)({
      id: SessionMessage.ID.create(), type: "assistant", agent: Agent.defaultID,
      model: model.ref, content: [{ type: "text", text: `Answer ${index}` }],
      time: { created: index * 2 + 1, completed: index * 2 + 2 },
    }),
  ]).flat()
  return {
    session, model, messages,
    agent: { id: Agent.defaultID, info: Agent.Info.default(Agent.defaultID) },
    initial: [{ key: Instructions.Key.make("test/infinite-scope"), text: "Fixture instructions" }],
    tools: { definitions: [], execute: () => Effect.die("Compaction must not execute tools") },
  }
})

describe("CatHorizon predefined compaction scope", () => {
  for (const providerID of ["xingchi", "freegg", "agentrouter", "agentrouter-gemini", "custom-free"]) {
    it.effect(`${providerID} automatic compaction requests a normal provider summary`, () =>
      Effect.gen(function* () {
        const context = yield* setup(providerID)
        const compaction = yield* SessionCompaction.Service
        const store = yield* SessionStore.Service
        const hooks = yield* PluginHooks.Service
        let compactionHooks = 0
        yield* hooks.register("session", "compaction", () => Effect.sync(() => { compactionHooks++ }))

        expect(yield* compaction.compact({ reason: "auto", context, estimate: { measured: 400_000, estimated: 0 } }))
          .toEqual({ status: "completed" })
        expect(observed).toHaveLength(1)
        expect(String(observed[0]?.model.provider)).toBe(providerID)
        expect(JSON.stringify(observed[0]?.messages.at(-1))).toContain("Summarize only what")
        expect(compactionHooks).toBe(1)
        expect(yield* store.context(context.session.id)).toMatchObject([{ type: "compaction", summary }])
      }),
    )
  }

  it.effect("a private overflow follows the normal provider summary path", () =>
    Effect.gen(function* () {
      const context = yield* setup("agentrouter-gemini")
      const compaction = yield* SessionCompaction.Service

      expect(yield* compaction.compact({ reason: "overflow", context })).toEqual({ status: "completed" })
      expect(observed).toHaveLength(1)
      expect(String(observed[0]?.model.provider)).toBe("agentrouter-gemini")
    }),
  )

  it.effect("OVH automatic compaction preserves the local summary with no model call", () =>
    Effect.gen(function* () {
      const context = yield* setup("ovhcloud")
      const compaction = yield* SessionCompaction.Service

      expect(yield* compaction.compact({ reason: "auto", context, estimate: { measured: 400_000, estimated: 0 } }))
        .toEqual({ status: "completed" })
      expect(observed).toHaveLength(0)
      const messages = yield* (yield* SessionStore.Service).context(context.session.id)
      const checkpoint = messages.find((message) => message.type === "compaction" && message.status === "completed")
      expect(checkpoint).toBeDefined()
      if (checkpoint?.type === "compaction" && checkpoint.status === "completed") {
        expect(checkpoint.summary).toContain("Question 0")
        expect(checkpoint.summary).not.toBe(summary)
      }
    }),
  )

  it.effect("manual compaction still requests a model summary for OVH", () =>
    Effect.gen(function* () {
      const context = yield* setup("ovhcloud")
      const inputID = SessionMessage.ID.create()
      yield* (yield* Bus.Service).publish(SessionEvent.Compaction.Started, {
        sessionID: context.session.id, reason: "manual", inputID,
      })
      expect(yield* (yield* SessionCompaction.Service).compact({ reason: "manual", context, inputID }))
        .toEqual({ status: "completed" })
      expect(observed).toHaveLength(1)
    }),
  )

  it.effect("auto=false still skips automatic and overflow compaction for private and predefined providers", () =>
    Effect.gen(function* () {
      const compaction = yield* SessionCompaction.Service
      yield* compaction.transform((editor) => editor.configure({ auto: false }))
      for (const providerID of ["xingchi", "ovhcloud"]) {
        const context = yield* setup(providerID)
        for (const reason of ["auto", "overflow"] as const)
          expect(yield* compaction.compact({ reason, context, estimate: { measured: 400_000, estimated: 0 } }))
            .toEqual({ status: "skipped" })
        expect(observed).toHaveLength(0)
      }
    }),
  )
})
