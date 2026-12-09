import { afterEach, expect } from "bun:test"
import fs from "node:fs"
import path from "node:path"
import { Effect, Layer } from "effect"
import { FSUtil } from "@opencode/util/fs-util"
import { LayerNode } from "@opencode/util/effect/layer-node"
import { Database } from "../src/database/database"
import { Plugin } from "../src/plugin/service"
import { PluginHooks } from "../src/plugin/hooks"
import { ProjectTable } from "../src/project/sql"
import { SessionTable, SessionMessageTable } from "../src/session/sql"
import { SessionPrompt } from "../src/session/prompt"
import { CatHorizonStudioState as Studio } from "../src/cathorizon-studio-state"
import { GambiarraPromptEnhancer as Enhancer } from "../src/gambiarra-prompt-enhancer"
import { contract, root } from "../../../../tools/test_current_integration_support"

const originalFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = originalFetch })
const workspace = path.join(root, "session-workspace")
fs.mkdirSync(workspace, { recursive: true })
const session: any = { id: "ses_current_fixture", location: { directory: workspace } }
const layer = LayerNode.compile(LayerNode.group([Database.node, FSUtil.node, PluginHooks.node]))
const run = (body: () => Effect.Effect<any, any, any>) => Effect.runPromise(
  body().pipe(Effect.provide(layer), Effect.provide(Layer.mock(Plugin.Service, { awaitActivation: Effect.void })), Effect.scoped),
)
const prepare = (text: string, metadata?: any) => SessionPrompt.prepare({ session, messageID: "msg_current_fixture" as any, input: { text, metadata } })

contract("PREP01", "automatic mode preserves authored display bytes and the real prompt hook before admission", async () => {
  Enhancer.setEnabled(true)
  Enhancer.setMode("auto")
  Studio.updateState({ promptEnhancer: { enabled: true, mode: "auto" } })
  const raw = "  Corrija parse(42), preserve a porta 6065 e não edite config.json.\r\n"
  const rewritten = "Corrija parse(42) preservando a porta 6065 e sem editar config.json; valide o teste correspondente."
  const requests: any[] = []
  globalThis.fetch = (async (_input, init) => {
    requests.push(JSON.parse(String(init?.body)))
    return new Response(JSON.stringify({ choices: [{ message: { content: rewritten } }] }))
  }) as typeof fetch
  const item = await run(() => Effect.gen(function* () {
    const hooks = yield* PluginHooks.Service
    yield* hooks.register("session", "prompt", (event) => Effect.sync(() => { event.prompt.text += "\nHOOK_SENTINEL_57" }))
    return yield* prepare(raw, { displayText: raw, comments: [{ fixture: "retained" }] })
  }))
  expect(item.payload.text).toBe(rewritten)
  expect(item.payload.metadata.displayText).toBe(raw)
  expect(item.payload.metadata.comments).toEqual([{ fixture: "retained" }])
  expect(item.payload.metadata.promptEnhancer.original).toBe(raw + "\nHOOK_SENTINEL_57")
  expect(requests).toHaveLength(2)
  expect(requests[0].messages[1].content).toContain("HOOK_SENTINEL_57")
})

contract("PREP02", "raw tags, commands, code and exact-format requests stay byte-identical in automatic admission", async () => {
  Enhancer.setEnabled(true)
  Studio.updateState({ promptEnhancer: { enabled: true, mode: "ultra" } })
  let calls = 0
  globalThis.fetch = (async () => { calls++; throw new Error("Bypass must not call a backend") }) as typeof fetch
  for (const raw of [
    "Refatore o parser sem mudar a API. #raw",
    "Refatore o parser sem mudar a API. #noenhance",
    "Refatore o parser sem mudar a API. #skip",
    "/fix fixture", "!git status", "Add-Content C:\\fixture.txt -Value test",
    "```ts\nconst parse = () => 42\n```", "Explique usando só JSON.", "Explain in a single line.",
  ]) {
    const bypassed = SessionPrompt.shouldBypassAutomaticEnhancement(raw)
    if (!bypassed) throw new Error(`Literal bypass rejected ${JSON.stringify({ raw, normalized: raw.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(), codepoints: [...raw].map((value) => value.codePointAt(0)) })}`)
    expect(bypassed).toBe(true)
    const item = await run(() => prepare(raw))
    expect(item.payload.text).toBe(raw)
  }
  expect(calls).toBe(0)
})

contract("PREP03", "saved OFF disables both enhancement paths and existing metadata is not rewritten", async () => {
  Enhancer.setEnabled(false)
  Studio.updateState({ promptEnhancer: { enabled: false } })
  const raw = "Implemente o parser preservando todos os identificadores.\r\n"
  const metadata = { displayText: raw, comments: [], fixture: "metadata" }
  const item = await run(() => prepare(raw, metadata))
  expect(item.payload.text).toBe(raw)
  expect(item.payload.metadata).toEqual(metadata)
})

contract("PREP04", "recent history is bounded, chronological and isolated to the requested session", async () => {
  await run(() => Effect.gen(function* () {
    const { db } = yield* Database.Service
    yield* db.insert(ProjectTable).values({ id: "global" as any, worktree: workspace as any, sandboxes: [] }).onConflictDoNothing().run()
    for (const id of [session.id, "ses_foreign_fixture"]) {
      yield* db.insert(SessionTable).values({ id, project_id: "global" as any, slug: id, directory: workspace as any, version: "fixture" }).run()
    }
    for (let index = 0; index < 14; index++) {
      yield* db.insert(SessionMessageTable).values({ id: `msg_current_history_${index}` as any, session_id: session.id, type: "user", seq: index, data: { text: `history-${index}` } as any }).run()
    }
    yield* db.insert(SessionMessageTable).values({ id: "msg_current_history_assistant" as any, session_id: session.id, type: "assistant", seq: 14, data: { content: [{ type: "text", text: "Assistant fixture" }, { type: "tool", state: { input: { path: "src/parser.ts" } } }] } as any }).run()
    yield* db.insert(SessionMessageTable).values({ id: "msg_foreign_history" as any, session_id: "ses_foreign_fixture" as any, type: "user", seq: 100, data: { text: "FOREIGN_SESSION_SENTINEL_91" } as any }).run()
    const history = yield* SessionPrompt.loadRecentEnhancerHistory(session.id)
    expect(history).toHaveLength(6)
    expect(history[0]).toMatchObject({ role: "user", text: "history-9" })
    expect(history[5].text).toContain("Assistant fixture")
    expect(history[5].text).toContain("src/parser.ts")
    expect(JSON.stringify(history)).not.toContain("FOREIGN_SESSION_SENTINEL_91")
  }))
})
