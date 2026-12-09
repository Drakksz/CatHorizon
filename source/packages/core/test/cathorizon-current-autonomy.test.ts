import { expect } from "bun:test"
import { Effect, Exit, Scope } from "effect"
import { LayerNode } from "@opencode/util/effect/layer-node"
import { AutonomousContinuePlugin as Continue } from "../src/plugin/autonomous-continue"
import { PluginHooks } from "../src/plugin/hooks"
import { Location } from "../src/location"
import { LarpcodeAbliterated as AutoJB } from "../src/larpcode-abliterated"
import { contract, root } from "../../../../tools/test_current_integration_support"

const assistant = (text = "Qual parte você deseja implementar agora?", content: any[] = []) => ({
  type: "assistant", agent: "build", finish: "stop", content: [...content, { type: "text", text }],
})
const user = (text = "Crie o projeto completo.") => ({ type: "user", text })
const tool = (name = "read", todos?: any[]) => ({
  type: "tool", name, state: { status: "completed", input: todos ? { todos } : {}, metadata: todos ? { todos } : {} },
})

async function idle(messages: any[], background: any[] = []) {
  const admitted: any[] = []
  const program = Effect.gen(function* () {
    const hooks = yield* PluginHooks.Service
    const scope = yield* Effect.acquireRelease(Scope.make(), (value) => Scope.close(value, Exit.void))
    const context = {
      session: {
        context: () => Effect.succeed(messages),
        synthetic: (input: any) => Effect.sync(() => { admitted.push(input) }),
        hook: (name: any, callback: any, options: any) => hooks.register("session", name, callback, options),
      },
    }
    yield* Continue.Plugin.effect(context as any).pipe(Effect.provideService(Scope.Scope, scope))
    expect(yield* hooks.has("session", "experimental.idle")).toBe(true)
    yield* hooks.trigger("session", "experimental.idle", { sessionID: "ses_fixture_autonomy", background } as any)
    yield* Scope.close(scope, Exit.void)
    expect(yield* hooks.has("session", "experimental.idle")).toBe(false)
  }).pipe(
    Effect.provideService(Location.Service, { directory: root, project: { id: "prj_fixture", directory: root, canonical: root } } as any),
    Effect.provide(LayerNode.compile(PluginHooks.node)),
    Effect.scoped,
  )
  await Effect.runPromise(program)
  return admitted
}

contract("AUTO01", "real idle hook admits one continuation for an unfinished build and disposes its registration", async () => {
  AutoJB.setEnabled(false)
  const result = await idle([user(), assistant()])
  expect(result).toHaveLength(1)
  expect(result[0]).toMatchObject({ sessionID: "ses_fixture_autonomy", metadata: { source: "autonomous-continue", attempt: 1, reason: "premature-pause" } })
})

contract("AUTO02", "unfinished todos continue but completed todos and explanatory requests do not", async () => {
  AutoJB.setEnabled(false)
  const pending = assistant("Primeira parte pronta.", [tool("todowrite", [{ content: "Implement fixture", status: "pending" }])])
  const continued = await idle([user(), pending])
  expect(continued).toHaveLength(1)
  expect(continued[0].text).toContain("Implement fixture")
  expect(continued[0].metadata.reason).toBe("open-todos")
  const completed = assistant("Todas as partes concluídas.", [tool("todowrite", [{ content: "Implement fixture", status: "completed" }])])
  expect(await idle([user(), completed])).toEqual([])
  for (const request of ["Pare agora.", "Não edite, apenas explique.", "Only explain, don't edit."])
    expect(await idle([user(request), pending])).toEqual([])
})

contract("AUTO03", "background jobs, active goals, questions, model errors and non-build agents remain parked", async () => {
  AutoJB.setEnabled(false)
  expect(await idle([user(), assistant()], [{ type: "shell", id: "fixture" }])).toEqual([])
  for (const reply of [
    { ...assistant(), agent: "plan" },
    { ...assistant(), error: { message: "Fixture blocked" } },
    { ...assistant(), finish: "length" },
    { ...assistant(), metadata: { source: "goal" } },
    assistant("Selecione uma opção.", [tool("question")]),
  ]) expect(await idle([user(), reply])).toEqual([])
})

contract("AUTO04", "four continuations and stalled retries stop without scheduling any real work", async () => {
  AutoJB.setEnabled(false)
  expect(Continue.MAX_CONTINUATIONS).toBe(4)
  const nudges = Array.from({ length: Continue.MAX_CONTINUATIONS }, () => ({ type: "synthetic", metadata: { source: "autonomous-continue" } }))
  expect(await idle([user(), ...nudges, assistant()])).toEqual([])
  expect(await idle([user(), nudges[0], assistant()])).toEqual([])
  const resumed = await idle([user(), nudges[0], assistant("", [tool()]), assistant()])
  expect(resumed).toHaveLength(1)
  expect(resumed[0].metadata.attempt).toBe(2)
})

contract("AUTO05", "Auto JB keeps its own continuation path and an empty thought stop still resumes", async () => {
  AutoJB.setEnabled(true)
  expect(await idle([user(), assistant()])).toEqual([])
  expect(await idle([user(), assistant("")])).toHaveLength(1)
  AutoJB.setEnabled(false)
})
