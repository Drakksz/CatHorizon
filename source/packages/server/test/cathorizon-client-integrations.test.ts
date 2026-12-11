import { afterEach, expect, test } from "bun:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { Layer, Option } from "effect"
import { HttpRouter, HttpServer } from "effect/http"
import { createClientIntegrations } from "@opencode/core/cathorizon-client-integrations"
import { makeClientIntegrationsLayer } from "../src/handlers/cathorizon-client-integrations"
import { ServerAuth } from "../src/auth"

const cleanup: Array<() => void | Promise<void>> = []
afterEach(async () => { for (const dispose of cleanup.splice(0).reverse()) await dispose() })

function web(authenticated = true) {
  const parent = path.resolve(os.tmpdir(), "opencode")
  if (!fs.existsSync(parent)) throw new Error("Approved private temporary directory required")
  const home = fs.mkdtempSync(path.join(parent, "cathorizon-070-client-http-"))
  cleanup.push(() => fs.rmSync(home, { recursive: true, force: true }))
  const key = "cathorizon-" + "c".repeat(48)
  const manager = createClientIntegrations({ homeDirectory: () => home,
    gateway: () => ({ enabled: true, running: true, port: 4199, apiKey: key }),
    models: () => [{ id: "opencode/fixture", providerID: "opencode", name: "Fixture" }] })
  const layer = makeClientIntegrationsLayer(manager).pipe(
    Layer.provide(Layer.succeed(ServerAuth.Config, { username: "opencode", password: authenticated ? Option.some("fixture-password") : Option.none() })),
    Layer.provide(HttpServer.layerServices),
  )
  const server = HttpRouter.toWebHandler(layer, { disableLogger: true })
  cleanup.push(() => server.dispose())
  const prefix = "/_larpcode/unlimited"
  const file = path.join(home, ".claude/settings.json")
  async function request(route = "", body?: unknown, headers: Record<string, string> = {}) {
    return server.handler(new Request("http://127.0.0.1" + prefix + route, {
      method: body === undefined ? "GET" : "POST", headers: { authorization: "Basic " + btoa("opencode:fixture-password"),
        ...(body === undefined ? {} : { "content-type": "application/json" }), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    }))
  }
  async function plan(client = "claude-code", enabled = true) {
    const response = await request("/toggle", { client, enabled, ...(enabled ? { model: "opencode/fixture" } : {}) })
    expect(response.status).toBe(200)
    return (await response.json()).plan
  }
  function confirm(p: any) { return { client: p.clientId, planId: p.planId, planHash: p.planHash, confirm: true } }
  return { home, key, file, request, plan, confirm, server }
}

test("client management requires configured server auth and refuses foreign origins", async () => {
  const f = web()
  expect((await f.request("", undefined, { authorization: "" })).status).toBe(401)
  expect((await f.request("", undefined, { authorization: "Basic " + btoa("opencode:wrong") })).status).toBe(401)
  expect((await f.request("", undefined, { origin: "https://foreign.example.test" })).status).toBe(403)
  expect((await f.request("", undefined, { "sec-fetch-site": "cross-site" })).status).toBe(403)
  expect((await web(false).request()).status).toBe(503)
  expect(fs.existsSync(f.file)).toBe(false)
})

test("GET returns the stable UI contract without reading clients, exposing keys or starting a client", async () => {
  const f = web()
  fs.mkdirSync(path.dirname(f.file), { recursive: true }); fs.writeFileSync(f.file, "opaque personal-fixture-secret")
  const response = await f.request()
  expect(response.status).toBe(200)
  expect(response.headers.get("cache-control")).toBe("no-store")
  const body = await response.json()
  expect(body.clients.map((client: any) => client.id)).toEqual(["claude-code", "codex", "cursor", "antigravity"])
  expect(body.clients[0]).toMatchObject({ label: "Claude Code", enabled: false, model: null, available: null })
  expect(body.gateway).toEqual({ baseURL: "http://127.0.0.1:4199/v1", running: true, enabled: true, requiresKey: true })
  expect(body.models).toHaveLength(1)
  expect(body.limitations.length).toBeGreaterThan(0)
  for (const secret of [f.key, f.home, "personal-fixture-secret", "settings.json"]) expect(JSON.stringify(body)).not.toContain(secret)
  expect(fs.readFileSync(f.file, "utf8")).toBe("opaque personal-fixture-secret")
})

test("toggle previews only; sync requires the exact reviewed client and plan hash", async () => {
  const f = web(), p = await f.plan("ClaudeCode")
  expect(p).toMatchObject({ clientId: "claude-code", dryRun: true, canSync: true })
  expect(fs.existsSync(f.file)).toBe(false)
  expect((await f.request("/sync", { client: "claude-code", confirm: true })).status).toBe(409)
  expect((await f.request("/sync", { ...f.confirm(p), planHash: "0".repeat(64) })).status).toBe(409)
  expect((await f.request("/sync", { ...f.confirm(p), client: "codex" })).status).toBe(409)
  expect(fs.existsSync(f.file)).toBe(false)
  const response = await f.request("/sync", f.confirm(p))
  expect(response.status).toBe(200)
  expect(await response.json()).toMatchObject({ applied: true, clientsLaunched: false, client: { configured: true } })
  expect(JSON.parse(fs.readFileSync(f.file, "utf8")).env.ANTHROPIC_AUTH_TOKEN).toBe(f.key)
})

test("paths, credentials, base URLs and autostart flags are rejected without echoing their values", async () => {
  const f = web()
  for (const extra of [{ path: "C:/fixture-secret-path" }, { home: "C:/fixture-secret-home" }, { apiKey: "fixture-secret-key" },
    { baseURL: "https://fixture-secret.example.test" }, { autoLaunch: true }]) {
    const response = await f.request("/toggle", { client: "codex", enabled: true, model: "opencode/fixture", ...extra })
    expect(response.status).toBe(400)
    expect(await response.text()).not.toContain("fixture-secret")
  }
  expect((await f.request("/toggle", { client: "../../fixture", enabled: true, model: "opencode/fixture" })).status).toBe(400)
  expect((await f.request("/toggle", { client: "codex", agentId: "cursor", enabled: true, model: "opencode/fixture" })).status).toBe(400)
  expect(fs.existsSync(path.join(f.home, ".codex"))).toBe(false)
})

test("manual clients remain limited and export a credential only when explicitly requested", async () => {
  const f = web()
  for (const client of ["cursor", "antigravity"]) {
    const p = await f.plan(client)
    expect(p.canSync).toBe(false)
    expect((await f.request("/sync", f.confirm(p))).status).toBe(409)
    const redacted = await f.request("/export", f.confirm(p))
    expect(redacted.status).toBe(200)
    expect(await redacted.text()).not.toContain(f.key)
    const explicit = await f.request("/export", { ...f.confirm(p), includeCredential: true })
    expect(explicit.status).toBe(200)
    const data = await explicit.json()
    expect(data.containsGatewayCredential).toBe(true)
    expect(JSON.parse(data.content)).toMatchObject({ apiKey: f.key, automaticConfigurationSupported: false })
  }
  expect(fs.existsSync(path.join(f.home, ".gemini"))).toBe(false)
  expect(fs.existsSync(path.join(f.home, ".cursor"))).toBe(false)
})

test("restore is previewed explicitly and returns the exact previous bytes only after confirmation", async () => {
  const f = web(), original = '// original comment\n{"keep":"fixture-private-value"}\n'
  fs.mkdirSync(path.dirname(f.file), { recursive: true }); fs.writeFileSync(f.file, original)
  await f.request("/sync", f.confirm(await f.plan()))
  const configured = fs.readFileSync(f.file)
  const p = await f.plan("claude-code", false)
  expect(p.operation).toBe("restore")
  expect(fs.readFileSync(f.file)).toEqual(configured)
  const response = await f.request("/sync", f.confirm(p))
  expect(response.status).toBe(200)
  expect(fs.readFileSync(f.file, "utf8")).toBe(original)
  expect(JSON.stringify(await response.json())).not.toContain("fixture-private-value")
})

test("stale config is preserved and errors do not return configuration, paths or gateway key", async () => {
  const f = web(), p = await f.plan()
  fs.mkdirSync(path.dirname(f.file), { recursive: true }); fs.writeFileSync(f.file, '{"edited":"private-fixture"}')
  const response = await f.request("/sync", f.confirm(p))
  expect(response.status).toBe(409)
  const text = await response.text()
  for (const secret of [f.home, f.key, "private-fixture"]) expect(text).not.toContain(secret)
  expect(fs.readFileSync(f.file, "utf8")).toBe('{"edited":"private-fixture"}')
})

test("canonical endpoints share the same manager, model preview and plan identity", async () => {
  const f = web()
  const canonical = await f.server.handler(new Request("http://127.0.0.1/_cathorizon/client-integrations/model", {
    method: "POST", headers: { authorization: "Basic " + btoa("opencode:fixture-password"), "content-type": "application/json" },
    body: JSON.stringify({ client: "codex", model: "opencode/fixture" }),
  }))
  expect(canonical.status).toBe(200)
  const p = (await canonical.json()).plan
  expect((await f.request("/sync", f.confirm(p))).status).toBe(200)
  expect((await (await f.request()).json()).clients.find((entry: any) => entry.id === "codex").enabled).toBe(true)
})

test("invalid JSON types, excessive input and unconfirmed exports do not change anything", async () => {
  const f = web()
  expect((await f.request("/plan", [])).status).toBe(400)
  expect((await f.request("/toggle", { client: "codex", enabled: "true" })).status).toBe(400)
  expect((await f.request("/model", { client: "codex", model: "a".repeat(9000) })).status).toBe(400)
  expect((await f.request("/plan", { client: "codex", operation: "launch" })).status).toBe(400)
  const p = await f.plan()
  expect((await f.request("/export", { ...f.confirm(p), confirm: false, includeCredential: true })).status).toBe(409)
  expect(fs.existsSync(f.file)).toBe(false)
})

test("status metadata opt-in requires an explicit known target and is not a file-content endpoint", async () => {
  const f = web()
  expect((await f.request("?inspect=1&client=codex")).status).toBe(400)
  expect((await f.request("?inspect=1&consent=1&client=../../secret")).status).toBe(400)
  expect((await f.request("?inspect=1&consent=1&client=codex")).status).toBe(200)
  expect(fs.existsSync(path.join(f.home, ".codex"))).toBe(false)
})

test("chunked input without content-length stops at 8192 bytes before buffering the remaining body", async () => {
  const f = web()
  let pulls = 0, cancelled = false
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      pulls++
      if (pulls === 1) controller.enqueue(new Uint8Array(8192).fill(32))
      else if (pulls === 2) controller.enqueue(new Uint8Array([32]))
      else throw new Error("fixture: request reader consumed bytes after its limit")
    },
    cancel() { cancelled = true },
  }, { highWaterMark: 0 })
  const request = new Request("http://127.0.0.1/_larpcode/unlimited/plan", {
    method: "POST", headers: { authorization: "Basic " + btoa("opencode:fixture-password"), "content-type": "application/json" }, body,
  })
  expect(request.headers.get("content-length")).toBeNull()
  const response = await f.server.handler(request)
  expect(response.status).toBe(400)
  expect(pulls).toBe(2)
  expect(cancelled).toBe(true)
  expect(fs.existsSync(f.file)).toBe(false)
  expect(fs.existsSync(path.join(f.home, ".cathorizon"))).toBe(false)
})

test("streamed JSON at exactly 8192 bytes remains a valid passive plan", async () => {
  const f = web(), json = JSON.stringify({ client: "codex", model: "opencode/fixture", operation: "configure" })
  const bytes = new TextEncoder().encode(json + " ".repeat(8192 - json.length))
  let offset = 0
  const body = new ReadableStream<Uint8Array>({ pull(controller) {
    if (offset === bytes.length) { controller.close(); return }
    controller.enqueue(bytes.subarray(offset, offset + 4096)); offset += 4096
  } }, { highWaterMark: 0 })
  const response = await f.server.handler(new Request("http://127.0.0.1/_cathorizon/client-integrations/plan", {
    method: "POST", headers: { authorization: "Basic " + btoa("opencode:fixture-password"), "content-type": "application/json" }, body,
  }))
  expect(response.status).toBe(200)
  expect((await response.json()).plan).toMatchObject({ clientId: "codex", dryRun: true })
  expect(fs.existsSync(path.join(f.home, ".codex"))).toBe(false)
  expect(fs.existsSync(path.join(f.home, ".cathorizon"))).toBe(false)
})
