import { afterEach, beforeEach, expect, test } from "bun:test"
import { Effect, Exit, Stream } from "effect"
import { mkdtemp, readdir, rm } from "node:fs/promises"
import { createServer } from "node:net"
import os from "node:os"
import path from "node:path"
import { PassThrough } from "node:stream"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Tool } from "@opencode/schema/tool"
import { Browser } from "../src/rpc.js"
import { BrowserTools } from "../src/tools.js"
import * as ExternalBrowser from "../src/external/runtime.js"
import { browserProxy, resolveEgress } from "../src/external/launcher.js"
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

test("resolveEgress matches launch.ps1/network.ps1 precedence and ignores stale forceTor when egress is warp", () => {
  expect(resolveEgress({ egress: "warp", forceTor: true }, {})).toBe("warp")
  expect(resolveEgress({ forceTor: true }, {})).toBe("tor")
  expect(resolveEgress({ egress: "tor" }, { LARPCODE_FORCE_TOR: "off" })).toBe("warp")
  expect(resolveEgress({ egress: "warp" }, { LARPCODE_FORCE_TOR: "yes" })).toBe("tor")
  expect(resolveEgress({ egress: "warp" }, { LARPCODE_FORCE_TOR: "on" })).toBe("tor")
  expect(resolveEgress({ egress: "tor" }, { LARPCODE_FORCE_TOR: "no" })).toBe("warp")
  expect(resolveEgress({ egress: "tor" }, { LARPCODE_EGRESS: "warp", LARPCODE_FORCE_TOR: "1" })).toBe("warp")
  expect(resolveEgress({ egress: "warp" }, { LARPCODE_EGRESS: "tor", LARPCODE_FORCE_TOR: "0" })).toBe("tor")
})

test("browserProxy reads CATHORIZON_WARP_PROXY/CATHORIZON_TOR_PROXY and normalizes socks5h to socks5", async () => {
  const server = createServer()
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve))
  const address = server.address()
  if (!address || typeof address === "string") throw new Error("Expected TCP address")
  const envKeys = [
    "CATHORIZON_BROWSER_PROXY", "HTTPS_PROXY", "https_proxy", "HTTP_PROXY", "http_proxy", "ALL_PROXY", "all_proxy",
    "LARPCODE_EGRESS", "LARPCODE_FORCE_TOR", "LARPCODE_WARP_PROXY", "CATHORIZON_WARP_PROXY", "LARPCODE_TOR_PROXY", "CATHORIZON_TOR_PROXY", "XDG_DATA_HOME",
  ]
  const prior = new Map<string, string | undefined>(envKeys.map(key => [key, process.env[key]]))
  const xdg = await mkdtemp(path.join(os.tmpdir(), "cathorizon-proxy-xdg-"))
  try {
    for (const key of envKeys) delete process.env[key]
    process.env.XDG_DATA_HOME = xdg
    process.env.LARPCODE_EGRESS = "warp"
    process.env.CATHORIZON_WARP_PROXY = `socks5h://127.0.0.1:${address.port}`
    expect(await browserProxy()).toBe(`socks5://127.0.0.1:${address.port}`)

    delete process.env.CATHORIZON_WARP_PROXY
    process.env.LARPCODE_EGRESS = "tor"
    process.env.CATHORIZON_TOR_PROXY = `socks5h://127.0.0.1:${address.port}`
    expect(await browserProxy()).toBe(`socks5://127.0.0.1:${address.port}`)
  } finally {
    for (const [key, value] of prior) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    await new Promise<void>(resolve => server.close(() => resolve()))
    await rm(xdg, { recursive: true, force: true })
  }
})

test("createPipe handles chunked multi-frame messages and rejects >128 MiB messages", async () => {
  const input = new PassThrough(), output = new PassThrough()
  const pipe = createPipe(input, output)
  const sent: any[] = []
  input.on("data", chunk => {
    for (const part of chunk.toString().split("\0").filter(Boolean)) sent.push(JSON.parse(part))
  })
  const first = pipe.send("Test.one")
  const second = pipe.send("Test.two")
  const payload = JSON.stringify({ id: sent[0].id, result: { ok: 1 } }) + "\0" + JSON.stringify({ id: sent[1].id, result: { ok: 2 } }) + "\0"
  for (let i = 0; i < payload.length; i += 7) output.write(Buffer.from(payload.slice(i, i + 7)))
  expect(await first).toEqual({ ok: 1 })
  expect(await second).toEqual({ ok: 2 })

  const oversized = pipe.send("Test.huge")
  const hugeErr = oversized.then(() => undefined, err => err)
  output.write(Buffer.alloc(128 * 1024 * 1024 + 1, 0x41))
  expect(String(await hugeErr)).toContain("128 MiB bound")
  pipe.close(); input.destroy(); output.destroy()
})

test("startPageSession clears attachFailures when an unattached target is destroyed", async () => {
  const input = new PassThrough(), output = new PassThrough()
  const cdp = createPipe(input, output)
  const directory = await mkdtemp(path.join(os.tmpdir(), "cathorizon-rt-"))
  let closedBrowser = false
  input.on("data", chunk => {
    for (const part of chunk.toString().split("\0").filter(Boolean)) {
      const cmd = JSON.parse(part)
      if (cmd.method === "Target.getTargets") {
        output.write(JSON.stringify({ id: cmd.id, result: { targetInfos: [] } }) + "\0")
      } else if (cmd.method === "Target.attachToTarget" && cmd.params?.targetId === "bad_target") {
        output.write(JSON.stringify({ id: cmd.id, error: { message: "Target crashed" } }) + "\0")
      } else {
        output.write(JSON.stringify({ id: cmd.id, result: {} }) + "\0")
      }
    }
  })
  const controller = new AbortController()
  const session = await ExternalBrowser.startPageSession(controller.signal, AbortSignal.timeout(5000), async () => ({
    cdp,
    directory,
    executable: "mock",
    pid: 1,
    exited: new Promise<void>(() => {}),
    close: async () => { closedBrowser = true; cdp.close() },
  }))
  try {
    output.write(JSON.stringify({ method: "Target.targetCreated", params: { targetInfo: { targetId: "bad_target", type: "page" } } }) + "\0")
    await new Promise(resolve => setTimeout(resolve, 30))
    await expect(session.request({ type: "tabs.list" }, [], undefined, AbortSignal.timeout(2000))).rejects.toThrow("failed to attach")

    output.write(JSON.stringify({ method: "Target.targetDestroyed", params: { targetId: "bad_target" } }) + "\0")
    const list = await session.request({ type: "tabs.list" }, [], undefined, AbortSignal.timeout(2000))
    expect(list.value).toEqual({ tabs: [], focusedTabID: null })
  } finally {
    await session.close()
    expect(closedBrowser).toBe(true)
    input.destroy(); output.destroy()
    await rm(directory, { recursive: true, force: true })
  }
})

test("ExternalPage fixes screenshot scroll ordering, snapshot boxes, press(+), OOPIF routing, cpu/trace cleanup and failed upload cleanup", async () => {
  const input = new PassThrough(), output = new PassThrough()
  const cdp = createPipe(input, output)
  const directory = await mkdtemp(path.join(os.tmpdir(), "cathorizon-page-"))
  const page = new ExternalPage(cdp, "target_main", "session_main", directory, {})
  const log: { method: string; params: any; sessionId?: string }[] = []
  let scrolledY = 0
  let failNextStopCpu = true
  let failNextTraceEnd = true
  let failSetFileInput = true
  let capturedClip: any = null

  input.on("data", chunk => {
    for (const part of chunk.toString().split("\0").filter(Boolean)) {
      const cmd = JSON.parse(part)
      log.push({ method: cmd.method, params: cmd.params, sessionId: cmd.sessionId })
      const reply = (result: object) => output.write(JSON.stringify({ id: cmd.id, result }) + "\0")
      const fail = (message: string) => output.write(JSON.stringify({ id: cmd.id, error: { message } }) + "\0")
      if (cmd.method === "Page.getFrameTree") {
        reply({ frameTree: { frame: { id: "frame_main", url: "https://example.test/" }, childFrames: [{ frame: { id: "frame_oopif", url: "https://child.test/" } }] } })
      } else if (cmd.method === "Accessibility.getFullAXTree") {
        reply({ nodes: [{ nodeId: "1", role: { value: "button" }, name: { value: "Go" }, backendDOMNodeId: 42, properties: [{ name: "focusable", value: { value: true } }], childIds: [] }] })
      } else if (cmd.method === "DOM.scrollIntoViewIfNeeded") {
        scrolledY = 300
        reply({})
      } else if (cmd.method === "DOM.getBoxModel") {
        reply({ model: { border: [10, 20, 110, 20, 110, 70, 10, 70] } })
      } else if (cmd.method === "Page.getLayoutMetrics") {
        reply({ cssVisualViewport: { pageX: 0, pageY: scrolledY, clientWidth: 1280, clientHeight: 720 }, cssContentSize: { width: 1280, height: 2000 } })
      } else if (cmd.method === "Page.captureScreenshot") {
        capturedClip = cmd.params.clip
        reply({ data: Buffer.from("jpeg-bytes").toString("base64") })
      } else if (cmd.method === "Network.getResponseBody") {
        reply({ body: `body-from-${cmd.sessionId}`, base64Encoded: false })
      } else if (cmd.method === "Profiler.stop") {
        if (failNextStopCpu) { failNextStopCpu = false; fail("Profiler stop error") }
        else reply({ profile: { startTime: 0, endTime: 1000, nodes: [], samples: [], timeDeltas: [] } })
      } else if (cmd.method === "Tracing.end") {
        if (failNextTraceEnd) { failNextTraceEnd = false; fail("Tracing end error") }
        else {
          reply({})
          output.write(JSON.stringify({ method: "Tracing.tracingComplete", params: { stream: "stream_1", dataLossOccurred: false } }) + "\0")
        }
      } else if (cmd.method === "IO.read") {
        reply({ data: '{"traceEvents":[]}', base64Encoded: false, eof: true })
      } else if (cmd.method === "DOM.setFileInputFiles") {
        if (failSetFileInput) { failSetFileInput = false; fail("Node is not a file input") }
        else reply({})
      } else {
        reply({})
      }
    }
  })

  try {
    const signal = AbortSignal.timeout(5000)

    // 1. snapshot({ boxes: true }) must NOT call DOM.scrollIntoViewIfNeeded
    await page.execute({ type: "snapshot", tabID: page.state.id, boxes: true }, [], signal)
    expect(log.some(entry => entry.method === "DOM.getBoxModel")).toBe(true)
    expect(log.some(entry => entry.method === "DOM.scrollIntoViewIfNeeded")).toBe(false)

    // 2. screenshot(ref) must scroll BEFORE Page.getLayoutMetrics and use post-scroll pageY (300 + 20 = 320)
    log.length = 0
    await page.execute({ type: "screenshot", tabID: page.state.id, ref: Browser.Ref.make("e1") }, [], signal)
    const scrollIdx = log.findIndex(entry => entry.method === "DOM.scrollIntoViewIfNeeded")
    const metricsIdx = log.findIndex(entry => entry.method === "Page.getLayoutMetrics")
    expect(scrollIdx).toBeGreaterThanOrEqual(0)
    expect(metricsIdx).toBeGreaterThan(scrollIdx)
    expect(capturedClip?.y).toBe(320)

    // 3. press("+") and press("Control++")
    log.length = 0
    await page.execute({ type: "press", tabID: page.state.id, key: "+" }, [], signal)
    await page.execute({ type: "press", tabID: page.state.id, key: "Control++" }, [], signal)
    const keyDowns = log.filter(entry => entry.method === "Input.dispatchKeyEvent" && entry.params.type === "keyDown")
    expect(keyDowns).toHaveLength(2)
    expect(keyDowns[0].params).toMatchObject({ key: "+", windowsVirtualKeyCode: 187, modifiers: 0, text: "+" })
    expect(keyDowns[1].params).toMatchObject({ key: "+", windowsVirtualKeyCode: 187, modifiers: 2 })
    expect(keyDowns[1].params.text).toBeUndefined()

    // 4. OOPIF attach -> click & network.get use child sessionID -> detach cleans up
    output.write(JSON.stringify({ method: "Target.attachedToTarget", sessionId: "session_main", params: { sessionId: "oopif_1", targetInfo: { targetId: "t_oopif", type: "iframe" } } }) + "\0")
    output.write(JSON.stringify({ method: "Page.frameNavigated", sessionId: "oopif_1", params: { frame: { id: "frame_oopif", parentId: "frame_main", url: "https://child.test/" } } }) + "\0")
    output.write(JSON.stringify({ method: "Network.requestWillBeSent", sessionId: "oopif_1", params: { requestId: "req_oopif", timestamp: 1, type: "Fetch", request: { url: "https://child.test/api", method: "GET", headers: {} } } }) + "\0")
    output.write(JSON.stringify({ method: "Network.loadingFinished", sessionId: "oopif_1", params: { requestId: "req_oopif", timestamp: 1.5 } }) + "\0")
    await page.execute({ type: "snapshot", tabID: page.state.id, frameID: "frame_oopif" }, [], signal)
    const oopifRef = [...page.refs.keys()][0]
    log.length = 0
    await page.execute({ type: "click", tabID: page.state.id, ref: Browser.Ref.make(oopifRef) }, [], signal)
    const mouseClicks = log.filter(entry => entry.method === "Input.dispatchMouseEvent")
    expect(mouseClicks.length).toBeGreaterThanOrEqual(2)
    expect(mouseClicks.every(entry => entry.sessionId === "oopif_1")).toBe(true)

    const netRes = await page.execute({ type: "network.get", tabID: page.state.id, id: "req_oopif", includeBody: true }, [], signal)
    expect((netRes.value as any).responseBody).toEqual({ state: "text", text: "body-from-oopif_1", truncated: false })

    output.write(JSON.stringify({ method: "Target.detachedFromTarget", params: { sessionId: "oopif_1" } }) + "\0")
    expect(page.sessions.has("oopif_1")).toBe(false)
    expect(page.refs.size).toBe(0)

    // 5. stopCpu / stopTrace cleanup after failure allows restarting
    await page.execute({ type: "cpu.start", tabID: page.state.id }, [], signal)
    await expect(page.execute({ type: "cpu.stop", tabID: page.state.id }, [], signal)).rejects.toThrow("Profiler stop error")
    await page.execute({ type: "cpu.start", tabID: page.state.id }, [], signal)
    await page.execute({ type: "cpu.stop", tabID: page.state.id }, [], signal)

    await page.execute({ type: "trace.start", tabID: page.state.id }, [], signal)
    await expect(page.execute({ type: "trace.stop", tabID: page.state.id }, [], signal)).rejects.toThrow("Tracing end error")
    await page.execute({ type: "trace.start", tabID: page.state.id }, [], signal)
    await page.execute({ type: "trace.stop", tabID: page.state.id }, [], signal)

    // 6. Failed upload removes temporary directory on disk
    await page.execute({ type: "snapshot", tabID: page.state.id }, [], signal)
    const mainRef = [...page.refs.keys()][0]
    await expect(page.execute(
      { type: "files.upload", tabID: page.state.id, ref: Browser.Ref.make(mainRef), paths: ["a.txt"] },
      [{ id: Browser.FileID.make(`file_${crypto.randomUUID()}`), name: "a.txt", mime: "text/plain", data: new Uint8Array([1, 2, 3]) }],
      signal,
    )).rejects.toThrow("Node is not a file input")
    const uploadEntries = await readdir(path.join(directory, "uploads")).catch(() => [])
    expect(uploadEntries).toHaveLength(0)
  } finally {
    await page.close()
    cdp.close(); input.destroy(); output.destroy()
    await rm(directory, { recursive: true, force: true })
  }
})
