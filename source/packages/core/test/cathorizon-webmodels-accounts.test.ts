import { afterAll, afterEach, beforeEach, expect, spyOn, test } from "bun:test"
import fs from "node:fs"
import path from "node:path"
import { Global } from "@opencode/util/global"
import { Layer, Option } from "effect"
import { HttpRouter, HttpServer } from "effect/http"
import { WebModelAccountStore, availableAccounts } from "../src/web-models/accounts"
import { WebModelBrowserStore } from "../src/web-models/browser"
import { inspectWebModelQuota, runClaudeWeb2Api, WebLimitError, WebPlanRequiredError } from "../src/web-models/adapters"
import { ALL_WEB_MODELS } from "../src/web-models/types"
import type { CdpClient } from "../src/web-models/cdp"
import * as manager from "../src/web-models/manager"
import { GambiarraWebModelsLayer, webModelActions } from "../../server/src/handlers/gambiarra-web-models"
import { ServerAuth } from "../../server/src/auth"

const root = process.env.CATHORIZON_WEBMODELS_TEST_ROOT
if (!root || ![process.env.XDG_CONFIG_HOME, process.env.XDG_DATA_HOME, process.env.HOME, process.env.USERPROFILE, process.env.TEMP]
  .every((value) => value && path.resolve(value).startsWith(path.resolve(root) + path.sep)))
  throw new Error("Web Model account tests require isolated HOME/XDG/TEMP roots")
if (!path.resolve(Global.Path.data).startsWith(path.resolve(root) + path.sep)) throw new Error("Unexpected data directory")
const storage = path.join(Global.Path.data, "web-models")
const store = new WebModelAccountStore(storage)
const browserStore = new WebModelBrowserStore(storage)
const browser = path.join(root, "fixture-browser.exe")
fs.writeFileSync(browser, "fixture; never executed")
const runtime = manager.webModelRuntime
const restorers: Array<() => void> = []
let port = 26000
let launchCount = 0
let generationCount = 0
let closedCount = 0
let authentication = true
let quotaResult: Awaited<ReturnType<typeof inspectWebModelQuota>> = undefined
let generation: (args: unknown[]) => Promise<{ text: string; reasoning?: string }>
const model = ALL_WEB_MODELS.find((item) => item.provider === "chatgpt")!

function replace<K extends keyof typeof runtime>(key: K, implementation: (typeof runtime)[K]) {
  const previous = runtime[key]
  runtime[key] = implementation
  restorers.push(() => { runtime[key] = previous })
}

const processes = new Map<number, { finish: () => void; closed: boolean }>()
replace("findFreeLocalPort", async () => ++port)
replace("pickOrCreatePageTarget", async (value) => ({ id: "fixture", type: "page", title: "fixture", url: "about:blank", webSocketDebuggerUrl: `ws://fixture/${value}` }))
replace("spawn", ((args: string[]) => {
  launchCount++
  const value = Number(args.find((arg) => arg.startsWith("--remote-debugging-port="))!.split("=")[1])
  let finish!: () => void
  const exited = new Promise<number>((resolve) => { finish = () => resolve(0) })
  processes.set(value, { finish, closed: false })
  return { exited, kill() { processes.get(value)!.closed = true; finish() } }
}) as typeof runtime.spawn)
replace("connect", (async (url: string) => {
  const value = Number(url.split("/").at(-1))
  const proc = processes.get(value)!
  return {
    isOpen: () => !proc.closed,
    close: () => { proc.closed = true },
    send: async (name: string) => { if (name === "Browser.close") { closedCount++; proc.closed = true; proc.finish() } },
    enableCoreDomains: async () => {}, enableLightweightBlocking: async () => {}, waitForDocumentReady: async () => {},
    navigate: async () => {}, getCookies: async () => [], setCookies: async () => {},
    evalValue: async (script: string) => script === "navigator.userAgent" ? "Fixture Chromium" : {},
  } as unknown as CdpClient
}) as typeof runtime.connect)
replace("inspectProviderSession", async () => ({ authenticated: authentication, cookiesCount: 0, accountLabel: "Fixture", planTier: "free" }))
replace("inspectWebModelQuota", async () => quotaResult)
replace("waitForProviderHydration", async () => {})
replace("prepareWarmTurn", async () => true)
replace("isCdpWindowAlive", async () => true)
replace("pause", async () => {})
replace("runChatGptWeb2Api", (async (...args: unknown[]) => { generationCount++; return generation(args) }) as typeof runtime.runChatGptWeb2Api)

beforeEach(async () => {
  await manager.closeWebModelBrowsers()
  fs.rmSync(storage, { recursive: true, force: true })
  browserStore.select(browser)
  launchCount = generationCount = closedCount = 0
  authentication = true
  quotaResult = undefined
  generation = async () => ({ text: "fixture response" })
})
afterEach(async () => { await manager.closeWebModelBrowsers() })
afterAll(() => { for (const restore of restorers.reverse()) restore() })

function connected(id = "default", provider = "chatgpt" as const) {
  store.create(provider, { accountId: id })
  store.update(provider, id, { connected: true, accountLabel: id })
}

test("legacy migration preserves status, profile bytes and opaque metadata without writes during status", () => {
  fs.mkdirSync(path.join(storage, "profiles/chatgpt"), { recursive: true })
  const cookies = path.join(storage, "profiles/chatgpt/Cookies")
  fs.writeFileSync(cookies, "legacy cookies sentinel")
  fs.writeFileSync(store.file, JSON.stringify({ chatgpt: { connected: true, accountLabel: "Existing", userAgent: "Original", customMetadata: "preserved" } }))
  const before = fs.readFileSync(store.file)
  const status = manager.getWebModelsStatus().providers.find((row) => row.id === "chatgpt")!
  expect(status.accounts[0]).toMatchObject({ id: "default", connected: true, accountLabel: "Existing" })
  expect(status.profileDir).toBe(path.dirname(cookies))
  expect(fs.readFileSync(store.file)).toEqual(before)
  store.create("chatgpt", { addNew: true })
  expect(store.read().chatgpt.slots[0]).toMatchObject({ id: "default", connected: true, userAgent: "Original", customMetadata: "preserved" })
  expect(fs.readFileSync(cookies, "utf8")).toBe("legacy cookies sentinel")
  expect(launchCount).toBe(0)
})

test("corrupt account file is never replaced when a new slot is requested", () => {
  fs.writeFileSync(store.file, "{ broken: credential-sentinel")
  const bytes = fs.readFileSync(store.file)
  expect(() => store.create("chatgpt", { addNew: true })).toThrow("arquivo preservado")
  expect(fs.readFileSync(store.file)).toEqual(bytes)
})

test("strict IDs prevent traversal, aliases and duplicate slots", () => {
  connected()
  for (const id of ["../original", "a/b", "a\\b", "", ".."]) expect(() => store.profileDirectory("chatgpt", id)).toThrow()
  expect(() => store.select("chatgpt", "missing")).toThrow()
  expect(store.read().chatgpt.slots).toHaveLength(1)
})

test("in-memory clock respects expiry without rewriting observed exhausted quota", () => {
  const clock = new WebModelAccountStore(path.join(root, "clock"), () => 1000)
  clock.create("chatgpt")
  clock.update("chatgpt", "default", { connected: true, cooldownUntil: new Date(5000).toISOString(), quota: { status: "exhausted", resetAt: new Date(5000).toISOString(), source: "live_api" } })
  expect(availableAccounts(clock.read().chatgpt, 4000).ready).toHaveLength(0)
  expect(availableAccounts(clock.read().chatgpt, 5001).ready).toHaveLength(1)
  expect(clock.get("chatgpt").quota?.status).toBe("exhausted")
})

test("local reset preserves remote quota and does not make exhausted account available", () => {
  connected()
  store.update("chatgpt", "default", { cooldownUntil: new Date(Date.now() + 60000).toISOString(), quota: { status: "exhausted", remaining: 0, source: "live_api" } })
  expect(manager.resetWebModelCooldown("chatgpt").localOnly).toBe(true)
  expect(store.get("chatgpt").quota).toEqual({ status: "exhausted", remaining: 0, source: "live_api" })
  expect(availableAccounts(store.read().chatgpt).ready).toHaveLength(0)
})

test("quota accounting decrements only request counters, never token or percentage quotas", () => {
  connected()
  for (const unit of ["requests", "tokens", "percent"] as const) {
    store.update("chatgpt", "default", { quota: { status: "ready", remaining: 8, unit, source: "live_api" } })
    store.recordUsage("chatgpt", "default")
    expect(store.get("chatgpt").quota?.remaining).toBe(unit === "requests" ? 7 : 8)
    expect(store.get("chatgpt").quota?.source).toBe(unit === "requests" ? "estimated" : "live_api")
  }
})

test("status exposes canonical account/browser fields and does no CDP or model work", async () => {
  connected()
  const status = await manager.getWebModelsStatusFresh()
  const provider = status.providers[0]
  expect(provider.accounts).toEqual(provider.slots)
  expect(provider).toMatchObject({ id: "chatgpt", activeAccountId: "default", totalAccountsCount: 1, readyAccountsCount: 1 })
  expect(provider.browser?.path).toBe(browser)
  expect(provider.availableBrowsers.some((row) => row.path === browser)).toBe(true)
  expect(status.selectedBrowserPath).toBe(browser)
  expect(launchCount).toBe(0)
  expect(generationCount).toBe(0)
})

test("account-specific login verification and disconnect leave other profiles intact", async () => {
  connected()
  const legacy = store.profileDirectory("chatgpt", "default")
  fs.writeFileSync(path.join(legacy, "Cookies"), "untouched")
  const login = await manager.startWebModelLogin("chatgpt", { addNew: true })
  const id = login.accountId!
  expect(id).not.toBe("default")
  expect(store.profileDirectory("chatgpt", id)).not.toBe(legacy)
  expect((await manager.verifyWebModelLogin("chatgpt", id)).ok).toBe(true)
  await manager.selectWebModelAccount("chatgpt", id)
  await manager.disconnectWebModel("chatgpt", id)
  expect(store.read().chatgpt.slots.map((row) => row.id)).toEqual(["default"])
  expect(fs.readFileSync(path.join(legacy, "Cookies"), "utf8")).toBe("untouched")
  expect(generationCount).toBe(0)
})

test("browser selection only closes owned browsers and preserves account directories", async () => {
  connected()
  const directory = store.profileDirectory("chatgpt")
  fs.writeFileSync(path.join(directory, "Cookies"), "keep")
  await manager.executeWebModelCompletion(model, "fixture")
  const before = store.read()
  await manager.selectWebModelBrowser(browser)
  expect(closedCount).toBe(1)
  expect(store.read()).toEqual(before)
  expect(fs.readFileSync(path.join(directory, "Cookies"), "utf8")).toBe("keep")
})

test("confirmed account limit selects another account before output while preserving effort and handoff", async () => {
  connected()
  connected("second")
  generation = async (args) => {
    if (generationCount === 1) throw new WebLimitError("HTTP 429", { retryAfter: "120", isAccountQuotaLimit: true })
    expect(args[1]).toBe("full handoff")
    expect(args[3]).toBe("ultra_max")
    return { text: "second response" }
  }
  await manager.executeWebModelCompletion(model, "first prompt", undefined, { effort: "ultra_max", rolloverPrompt: "full handoff", sessionKey: "one" })
  expect(generationCount).toBe(2)
  expect(store.read().chatgpt.activeAccountId).toBe("second")
  expect(store.get("chatgpt", "default").quota?.status).toBe("exhausted")
})

test("partial reasoning prevents replay or account switch and preserves first failure", async () => {
  connected()
  connected("second")
  const received: string[] = []
  generation = async (args) => {
    ;(args[4] as { onReasoningDelta: (delta: string) => void }).onReasoningDelta("partial")
    throw new WebLimitError("HTTP 429", { isAccountQuotaLimit: true })
  }
  await expect(manager.executeWebModelCompletion(model, "fixture", { onReasoningDelta: (delta) => received.push(delta) })).rejects.toThrow()
  expect(received).toEqual(["partial"])
  expect(generationCount).toBe(1)
  expect(store.read().chatgpt.activeAccountId).toBe("default")
})

test("consumer callback failure never replays a model request or updates quota as successful", async () => {
  connected()
  connected("second")
  generation = async (args) => {
    ;(args[4] as { onTextDelta: (delta: string) => void }).onTextDelta("output")
    return { text: "output" }
  }
  await expect(manager.executeWebModelCompletion(model, "fixture", { onTextDelta: () => { throw new Error("consumer failed") } })).rejects.toThrow("consumer failed")
  expect(generationCount).toBe(1)
  expect(store.get("chatgpt", "default").lastUsedAt).toBeUndefined()
})

test("all exhausted returns 429 JSON before SSE and before any browser launch", async () => {
  connected()
  store.update("chatgpt", "default", { quota: { status: "exhausted", source: "live_api", resetAt: new Date(Date.now() + 60000).toISOString() } })
  const response = await manager.handleWebModelOpenAiFetch("http://fixture", { body: JSON.stringify({ model: model.id, stream: true, messages: [{ role: "user", content: "fixture" }] }) })
  expect(response.status).toBe(429)
  expect(response.headers.get("content-type")).toBe("application/json")
  expect(launchCount).toBe(0)
  expect(generationCount).toBe(0)
})

test("quota refresh preserves prior remote observation on unavailable result", async () => {
  connected()
  const prior = { status: "exhausted", remaining: 0, source: "live_api" } as const
  store.update("chatgpt", "default", { quota: prior })
  expect((await manager.refreshWebModelQuota("chatgpt")).ok).toBe(false)
  expect(store.get("chatgpt").quota).toEqual(prior)
  quotaResult = { status: "ready", remaining: 6, unit: "requests", source: "live_api" }
  expect((await manager.refreshWebModelQuota("chatgpt")).ok).toBe(true)
  expect(store.get("chatgpt").quota?.remaining).toBe(6)
  expect(generationCount).toBe(0)
})

test("quota adapter normalizes units and unknown results without interpreting absence as availability", async () => {
  const cdp = (value: unknown) => ({ evalValue: async () => value }) as unknown as CdpClient
  expect(await inspectWebModelQuota(cdp({ remaining: 2, total: 10, unit: "requests" }), "grok")).toMatchObject({ remaining: 2, status: "low", unit: "requests", source: "live_api" })
  expect(await inspectWebModelQuota(cdp({ utilization: 100, resetAt: "2030-01-01T00:00:00Z" }), "claude")).toMatchObject({ status: "exhausted", utilizationPct: 100, windowLabel: "5h" })
  expect(await inspectWebModelQuota(cdp({}), "gemini")).toMatchObject({ status: "unknown", source: "estimated" })
  expect(await inspectWebModelQuota(cdp(null), "grok")).toBeUndefined()
})

test("HTTP actions validate before dispatch and convert unexpected errors to sanitized 500", async () => {
  const server = HttpRouter.toWebHandler(GambiarraWebModelsLayer.pipe(Layer.provide(HttpServer.layerServices), Layer.provide(ServerAuth.Config.layer)))
  const action = spyOn(webModelActions, "select").mockImplementation(async () => { throw new Error("secret-cookie=DO_NOT_OUTPUT; raw credential body") })
  try {
    const request = (name: string, body: unknown) => server.handler(new Request(`http://127.0.0.1/_larpcode/web-models/${name}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }))
    expect((await request("select-account", { provider: "chatgpt", accountId: "../original" })).status).toBe(400)
    expect(action).not.toHaveBeenCalled()
    const failed = await request("select-account", { provider: "chatgpt", accountId: "default" })
    expect(failed.status).toBe(500)
    const body = await failed.text()
    expect(body).not.toContain("DO_NOT_OUTPUT")
    expect(body).not.toContain("raw credential")
    expect(body).toContain("web_model_operation_failed")
    const status = await server.handler(new Request("http://127.0.0.1/_larpcode/web-models/status"))
    expect(await status.json()).toMatchObject({ ok: true, providers: expect.any(Array), availableBrowsers: expect.any(Array) })
    expect((await request("browser", { installChromium: true })).status).toBe(400)
    expect(launchCount).toBe(0)
  } finally { action.mockRestore(); await server.dispose() }
})

test("permanent plan denial does not create a new conversation in the same account", async () => {
  connected()
  generation = async () => { throw new WebPlanRequiredError("fixture", "paid model") }
  await expect(manager.executeWebModelCompletion(model, "fixture")).rejects.toMatchObject({ status: 403 })
  expect(generationCount).toBe(1)
})

test("all registered management routes enforce the existing server password before dispatch", async () => {
  const server = HttpRouter.toWebHandler(GambiarraWebModelsLayer.pipe(
    Layer.provide(HttpServer.layerServices), Layer.provide(ServerAuth.Config.configLayer({ password: Option.some("fixture-only") })),
  ))
  const deniedDispatch = spyOn(webModelActions, "login")
  try {
    for (const name of ["browser", "login", "verify", "close-browser", "disconnect", "test", "select-account", "reset-cooldown", "refresh-quota"]) {
      const response = await server.handler(new Request(`http://127.0.0.1/_larpcode/web-models/${name}`, {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ provider: "chatgpt", accountId: "default" }),
      }))
      expect(response.status).toBe(401)
    }
    expect(deniedDispatch).not.toHaveBeenCalled()
    expect((await server.handler(new Request("http://127.0.0.1/_larpcode/web-models/status"))).status).toBe(401)
    const status = await server.handler(new Request("http://127.0.0.1/_larpcode/web-models/status", { headers: { authorization: `Basic ${Buffer.from("opencode:fixture-only").toString("base64")}` } }))
    expect(status.status).toBe(200)
    expect(launchCount).toBe(0)
  } finally { deniedDispatch.mockRestore(); await server.dispose() }
})

test("explicit account does not fall back to another slot on quota refusal", async () => {
  connected()
  connected("second")
  generation = async () => { throw new WebLimitError("HTTP 429", { isAccountQuotaLimit: true }) }
  await expect(manager.executeWebModelCompletion(model, "fixture", undefined, { accountId: "default" })).rejects.toMatchObject({ status: 429 })
  expect(generationCount).toBe(1)
  expect(store.read().chatgpt.activeAccountId).toBe("default")
})

test("successful explicit verification clears stale authentication block without manufacturing quota", async () => {
  connected()
  store.update("chatgpt", "default", { quota: { status: "auth_error", source: "live_api" } })
  expect(availableAccounts(store.read().chatgpt).ready).toHaveLength(0)
  expect((await manager.verifyWebModelLogin("chatgpt", "default")).ok).toBe(true)
  expect(store.get("chatgpt").quota).toMatchObject({ status: "unknown", source: "estimated" })
  expect(availableAccounts(store.read().chatgpt).ready).toHaveLength(1)
})

test("unknown account operations do not create or delete a profile", async () => {
  connected()
  const before = fs.readFileSync(store.file)
  expect((await manager.selectWebModelAccount("chatgpt", "missing")).ok).toBe(false)
  expect((await manager.disconnectWebModel("chatgpt", "missing")).ok).toBe(false)
  expect(manager.resetWebModelCooldown("chatgpt", "missing").ok).toBe(false)
  expect(fs.readFileSync(store.file)).toEqual(before)
  expect(launchCount).toBe(0)
})

test("real adapter binding propagates quota metadata and rejects consumer callback failure with cleanup", async () => {
  const claude = ALL_WEB_MODELS.find((item) => item.provider === "claude")!
  let runId = ""
  let unsubscribed = 0
  let event: Record<string, unknown> = { done: true, limitReached: true, accountLimit: true, retryAfter: "120", error: "HTTP 429" }
  const cdp = {
    ensureBinding: async () => {},
    evalValue: async (source: string) => { runId = JSON.parse(/const cfg = (\{[^\r\n]+\});/.exec(source)![1]).runId; return true },
    onBinding: (_name: string, callback: (body: string) => void) => {
      queueMicrotask(() => callback(JSON.stringify({ id: runId, ...event })))
      return () => { unsubscribed++ }
    },
    isOpen: () => true,
  } as unknown as CdpClient
  const started = Date.now()
  try { await runClaudeWeb2Api(cdp, "fixture", claude); throw new Error("Expected quota refusal") }
  catch (error) {
    expect(error).toBeInstanceOf(WebLimitError)
    expect((error as WebLimitError).isAccountQuotaLimit).toBe(true)
    expect(Date.parse((error as WebLimitError).resetAt!)).toBeGreaterThanOrEqual(started + 120000)
  }
  event = { r: "partial", done: true, t: "fixture response" }
  await expect(runClaudeWeb2Api(cdp, "fixture", claude, "default", { onReasoningDelta: () => { throw new Error("consumer fixture failure") } }))
    .rejects.toThrow("consumidor interrompeu")
  expect(unsubscribed).toBe(2)
})

test("new HTTP endpoint contracts work with synthetic accounts without browser or model dispatch", async () => {
  connected()
  connected("second")
  store.update("chatgpt", "second", { cooldownUntil: new Date(Date.now() + 60000).toISOString(), quota: { status: "exhausted", source: "live_api", remaining: 0 } })
  const server = HttpRouter.toWebHandler(GambiarraWebModelsLayer.pipe(Layer.provide(HttpServer.layerServices), Layer.provide(ServerAuth.Config.layer)))
  try {
    const request = (action: string, body: unknown) => server.handler(new Request(`http://127.0.0.1/_larpcode/web-models/${action}`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
    }))
    const select = await request("select-account", { provider: "chatgpt", accountId: "second" })
    expect(select.status).toBe(200)
    expect((await select.json() as any).providers[0].activeAccountId).toBe("second")
    const reset = await request("reset-cooldown", { provider: "chatgpt", accountId: "second" })
    expect(reset.status).toBe(200)
    const cleared: any = await reset.json()
    expect(cleared.localOnly).toBe(true)
    expect(cleared.providers[0].accounts[1].quota.status).toBe("exhausted")
    expect(cleared.providers[0].accounts[1].cooldownUntil).toBeUndefined()
    const quota = await request("refresh-quota", { provider: "claude" })
    expect(quota.status).toBe(400)
    expect(await quota.json()).toMatchObject({ ok: false, error: { code: "web_model_action_failed" } })
    const automatic = await request("browser", { path: "auto" })
    expect(automatic.status).toBe(200)
    expect((await automatic.json() as any).selectedBrowserPath).toBeUndefined()
    const unknown = await request("select-account", { provider: "chatgpt", accountId: "missing" })
    expect(unknown.status).toBe(400)
    expect(launchCount).toBe(0)
    expect(generationCount).toBe(0)
  } finally { await server.dispose() }
})

test("last plugin scope closes its bridge exactly once while shared owners keep it alive", async () => {
  const stop = { count: 0 }
  const serve = spyOn(Bun, "serve").mockImplementation((() => ({ port: 29000, stop: async () => { stop.count++ } })) as unknown as typeof Bun.serve)
  try {
    const [first, second] = await Promise.all([manager.acquireWebModelsScope(), manager.acquireWebModelsScope()])
    expect(first.bridge).toEqual(second.bridge)
    expect(serve).toHaveBeenCalledTimes(1)
    await first.release()
    expect(stop.count).toBe(0)
    await second.release()
    await second.release()
    expect(stop.count).toBe(1)
    const third = await manager.acquireWebModelsScope()
    expect(serve).toHaveBeenCalledTimes(2)
    await third.release()
    expect(stop.count).toBe(2)
    expect(launchCount).toBe(0)
  } finally { serve.mockRestore() }
})

test("plugin reacquisition waits for last-owner cleanup before creating another bridge", async () => {
  let finish!: () => void
  const stopped = new Promise<void>((resolve) => { finish = resolve })
  const serve = spyOn(Bun, "serve").mockImplementation((() => ({ port: 29001, stop: () => stopped })) as unknown as typeof Bun.serve)
  try {
    const first = await manager.acquireWebModelsScope()
    const closing = first.release()
    const pending = manager.acquireWebModelsScope()
    await Promise.resolve()
    await Promise.resolve()
    expect(serve).toHaveBeenCalledTimes(1)
    finish()
    await closing
    const next = await pending
    expect(serve).toHaveBeenCalledTimes(2)
    await next.release()
  } finally { finish(); serve.mockRestore() }
})

test("chunked management bodies stop at 8192 bytes without buffering the remaining stream or dispatching", async () => {
  const server = HttpRouter.toWebHandler(GambiarraWebModelsLayer.pipe(Layer.provide(HttpServer.layerServices), Layer.provide(ServerAuth.Config.layer)))
  const dispatch = spyOn(webModelActions, "login")
  let pulled = 0
  let cancelled = false
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      pulled++
      controller.enqueue(new Uint8Array(4096).fill(32))
      if (pulled >= 64) controller.close()
    },
    cancel() { cancelled = true },
  })
  try {
    const response = await server.handler(new Request("http://127.0.0.1/_larpcode/web-models/login", {
      method: "POST", headers: { "content-type": "application/json", "transfer-encoding": "chunked" }, body: stream,
    }))
    expect(response.status).toBe(413)
    expect(await response.json()).toMatchObject({ ok: false, error: { code: "body_too_large" } })
    expect(pulled).toBeLessThan(6)
    expect(cancelled).toBe(true)
    expect(dispatch).not.toHaveBeenCalled()
    expect(launchCount).toBe(0)
    expect(generationCount).toBe(0)
  } finally { dispatch.mockRestore(); await server.dispose() }
})
