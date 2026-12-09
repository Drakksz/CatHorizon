import { afterEach, beforeEach, expect, test } from "bun:test"
import { Effect, Exit, Stream } from "effect"
import { PassThrough } from "node:stream"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Tool } from "@opencode/schema/tool"
import { Browser } from "../src/rpc.js"
import { BrowserTools } from "../src/tools.js"
import * as ExternalBrowser from "../src/external/runtime.js"
import { createPipe } from "../src/external/cdp.js"
import { ExternalPage } from "../src/external/page.js"

const saved = new Map<string, string | undefined>()
beforeEach(() => {
  for (const name of ["CATHORIZON_BROWSER", "CATHORIZON_BROWSER_EXECUTABLE"]) saved.set(name, process.env[name])
  process.env.CATHORIZON_BROWSER = "external"
  process.env.CATHORIZON_BROWSER_EXECUTABLE = "C:/nonexistent-cathorizon-browser-contract.exe"
})
afterEach(() => {
  for (const [name, value] of saved) {
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
  }
  saved.clear()
})

function fixture(deny = false) {
  const tools = new Map<string, Tool.Info>()
  const permissions: { action: string; resources: readonly string[] }[] = []
  const ctx = {
    location: { directory: "C:/browser-fixture", project: { directory: "C:/browser-fixture" } },
    session: { get: () => Effect.succeed({ location: { directory: "C:/browser-fixture" } }) },
    event: { subscribe: () => Stream.never },
    permission: { assert: (input: { action: string; resources: readonly string[] }) => {
      permissions.push(input)
      return deny ? Effect.fail(new Tool.Error({ message: "DENIED_BROWSER_CONTRACT" })) : Effect.void
    } },
    skill: { transform: (fn: (editor: { add: () => void }) => void) => Effect.sync(() => fn({ add() {} })) },
    tool: { transform: (fn: (editor: { namespace: () => void; add: (tool: Tool.Info) => void }) => void) => Effect.sync(() => fn({
      namespace() {}, add(tool) { tools.set(`${tool.options?.namespace}.${tool.name}`, tool) },
    })) },
  } as unknown as Pick<Context, "session" | "location" | "event" | "permission" | "skill" | "tool">
  const invocation = { sessionID: "ses_browser_contract", agent: "build", messageID: "msg_browser_contract", id: "call_browser_contract", progress: () => Effect.void } as unknown as Tool.Context
  return { ctx, tools, permissions, invocation }
}

test("target and inspection of unopened tabs never launch the configured executable", async () => {
  const { ctx } = fixture()
  await Effect.runPromise(Effect.scoped(Effect.gen(function* () {
    const browser = yield* ExternalBrowser.make(ctx)
    const open = yield* browser.target("ses_browser_contract" as never, { type: "tabs.open", url: "http://127.0.0.1:1/" })
    expect(yield* open.inspect()).toEqual({ resources: ["http://127.0.0.1:1/"], key: "new-tab" })
    expect(browser.hasSession("ses_browser_contract" as never)).toBe(false)
    const list = yield* browser.target("ses_browser_contract" as never, { type: "tabs.list" })
    expect(yield* list.inspect()).toEqual({ resources: ["tabs.list"], key: "empty-inventory" })
    expect(browser.hasSession("ses_browser_contract" as never)).toBe(false)
  })))
})

test("denied canonical tabs.open/list executors reach permission and never launch", async () => {
  const f = fixture(true)
  await Effect.runPromise(Effect.scoped(Effect.gen(function* () {
    const browser = yield* ExternalBrowser.make(f.ctx)
    yield* BrowserTools.register(f.ctx, browser)
    for (const [name, input] of [["browser.tabs.open", { url: "http://127.0.0.1:1/" }], ["browser.tabs.list", {}]] as const) {
      const outcome = yield* Effect.exit(f.tools.get(name)!.execute(input, f.invocation))
      expect(Exit.isFailure(outcome)).toBe(true)
      expect(String(outcome)).toContain("DENIED_BROWSER_CONTRACT")
      expect(browser.hasSession(f.invocation.sessionID)).toBe(false)
    }
    expect(f.permissions.map(input => input.action)).toEqual(["browser", "browser"])
    expect(f.permissions[0].resources).toEqual(["http://127.0.0.1:1/"])
  })))
})

test("allowed empty tab inventory stays lazy and preserves the canonical output", async () => {
  const f = fixture()
  await Effect.runPromise(Effect.scoped(Effect.gen(function* () {
    const browser = yield* ExternalBrowser.make(f.ctx)
    yield* BrowserTools.register(f.ctx, browser)
    const result = yield* f.tools.get("browser.tabs.list")!.execute({}, f.invocation)
    expect(result.output).toEqual({ tabs: [], focusedTabID: null })
    expect(f.permissions).toHaveLength(1)
    expect(browser.hasSession(f.invocation.sessionID)).toBe(false)
  })))
})

test("unsupported external operations fail explicitly before starting a browser", async () => {
  const { ctx } = fixture()
  await Effect.runPromise(Effect.scoped(Effect.gen(function* () {
    const browser = yield* ExternalBrowser.make(ctx)
    const actions: Browser.Action[] = [{ type: "preview", path: "private.html" }, { type: "lighthouse", tabID: Browser.TabID.make(`tab_${crypto.randomUUID()}`) }]
    for (const action of actions) {
      const result = yield* Effect.exit(browser.target("ses_browser_contract" as never, action))
      expect(Exit.isFailure(result)).toBe(true)
      expect(String(result)).toContain("browser.unsupported")
    }
  })))
})

test("CDP cancellation rejects once, ignores a late reply and leaves later commands usable", async () => {
  const input = new PassThrough(), output = new PassThrough()
  const pipe = createPipe(input, output)
  let packet = ""
  input.on("data", chunk => { packet += chunk.toString() })
  const controller = new AbortController()
  const error = new Error("CANCELLED_CDP_CONTRACT")
  const request = pipe.send("Runtime.evaluate", { expression: "fixture" }, "session_fixture", controller.signal)
  const rejection = request.then(() => undefined, failure => failure)
  controller.abort(error)
  expect(await rejection).toBe(error)
  const first = JSON.parse(packet.split("\0")[0])
  output.write(JSON.stringify({ id: first.id, result: { unexpected: true } }) + "\0")
  packet = ""
  const second = pipe.send("Browser.getVersion")
  const next = JSON.parse(packet.split("\0")[0])
  output.write(JSON.stringify({ id: next.id, result: { product: "fixture" } }) + "\0")
  expect(await second).toEqual({ product: "fixture" })
  pipe.close(); input.destroy(); output.destroy()
})

test("page evaluation propagates AbortSignal to the real CDP pending call", async () => {
  const input = new PassThrough(), output = new PassThrough()
  const cdp = createPipe(input, output)
  const page = new ExternalPage(cdp, "target_fixture", "session_fixture", "unused-fixture", {})
  let expression = ""
  input.on("data", chunk => {
    const command = JSON.parse(chunk.toString().split("\0")[0])
    if (command.method === "Runtime.evaluate") expression = command.params.expression
    else output.write(JSON.stringify({ id: command.id, result: {} }) + "\0")
  })
  const controller = new AbortController()
  const result = page.execute({ type: "evaluate", tabID: page.state.id, script: "new Promise(()=>{})" }, [], controller.signal)
  const rejected = result.then(() => undefined, failure => failure)
  expect(expression).toBe("new Promise(()=>{})")
  controller.abort(new Error("CANCELLED_PAGE_CONTRACT"))
  expect(String(await rejected)).toContain("CANCELLED_PAGE_CONTRACT")
  await page.close()
  cdp.close(); input.destroy(); output.destroy()
})
