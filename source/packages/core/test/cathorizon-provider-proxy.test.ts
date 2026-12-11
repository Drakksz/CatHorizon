import { afterEach, describe, expect, spyOn, test } from "bun:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { parse } from "jsonc-parser"
import { Global } from "@opencode/util/global"
import * as Proxy from "../src/cathorizon-provider-proxy"
import { GambiarraCustomProviders as Providers } from "../src/gambiarra-custom-providers"
import { isPredefinedProvider } from "../src/cathorizon-infinite"

for (const [env, directory] of [["XDG_CONFIG_HOME", Global.Path.config], ["XDG_DATA_HOME", Global.Path.data]] as const) {
  if (!process.env[env] || !path.resolve(directory).startsWith(path.resolve(os.tmpdir()) + path.sep) ||
      !path.resolve(directory).startsWith(path.resolve(process.env[env]!) + path.sep)) {
    throw new Error("Provider proxy tests require disposable temporary XDG_CONFIG_HOME and XDG_DATA_HOME.")
  }
}

const token = "cathorizon-proxy-" + "1".repeat(64)
const proxies: Proxy.ProviderProxy[] = []
const managedFiles = [Proxy.configPath(), Providers.configFilePath(), path.join(Global.Path.data, "custom-provider-keys.json")]
const originals = managedFiles.map((file) => fs.existsSync(file) ? fs.readFileSync(file) : undefined)
const oldConfig = process.env.OPENCODE_CONFIG
const oldInherited = process.env.CATHORIZON_INHERITED_CONFIG

function configuration(route: Partial<Proxy.Route> = {}): Proxy.Configuration {
  return { schemaVersion: 1, enabled: true, port: Proxy.DEFAULT_PORT, token,
    providers: [{ id: "fixture-private", baseURL: "https://provider.example.test/v1", protocols: ["responses", "chat", "gemini"], ...route }] }
}

function proxy(options: Proxy.ProxyOptions = {}) {
  const item = new Proxy.ProviderProxy({ configuration: () => configuration(), ...options })
  proxies.push(item)
  return item
}

function request(suffix: string, body?: string, headers: Record<string, string> = {}) {
  return new Request(`http://127.0.0.1:4198/providers/fixture-private${suffix}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { [Proxy.AUTH_HEADER]: token, "content-type": "application/json", ...headers }, body,
  })
}

afterEach(async () => {
  for (const item of proxies.splice(0)) await item.stop()
  await Proxy.stopProviderProxy()
  for (let index = 0; index < managedFiles.length; index++) {
    const file = managedFiles[index]!
    const original = originals[index]
    if (original) fs.writeFileSync(file, original)
    else if (fs.existsSync(file)) fs.unlinkSync(file)
  }
  if (oldConfig === undefined) delete process.env.OPENCODE_CONFIG
  else process.env.OPENCODE_CONFIG = oldConfig
  if (oldInherited === undefined) delete process.env.CATHORIZON_INHERITED_CONFIG
  else process.env.CATHORIZON_INHERITED_CONFIG = oldInherited
})

describe("CatHorizon provider proxy protocol transport", () => {
  test.each([
    ["/responses", '{"model":"reasoner","input":"fixture","reasoning":{"effort":"high"},"max_output_tokens":128000,"tools":[{"type":"function","name":"own"}]}'],
    ["/chat/completions", '{"model":"chat","messages":[{"role":"user","content":"fixture"}],"stream":true,"temperature":0.25}'],
    ["/models/gemini-fixture:streamGenerateContent?alt=sse&key=fixture-query-key", '{"contents":[{"parts":[{"text":"fixture"}]}],"generationConfig":{"thinkingConfig":{"thinkingBudget":1234}}}'],
  ])("preserves %s bytes, model, headers and query without conversion", async (suffix, body) => {
    const calls: { url: string; init: RequestInit }[] = []
    const item = proxy({ fetch: async (url, init) => {
      calls.push({ url: url.href, init })
      return new Response("data: fixture\n\n", { headers: { "content-type": "text/event-stream", "x-provider-state": "fixture" } })
    } })
    const result = await item.handle(request(suffix, body, { authorization: "Bearer upstream-fixture-key", "x-goog-api-key": "gemini-fixture-key", "x-api-version": "fixture", cookie: "private-cookie", referer: "https://configured-provider.example/", "proxy-authorization": "private-proxy" }))
    expect(result.status).toBe(200)
    expect(await result.text()).toBe("data: fixture\n\n")
    expect(result.headers.get("x-provider-state")).toBe("fixture")
    expect(calls).toHaveLength(1)
    expect(calls[0]!.url).toBe("https://provider.example.test/v1" + suffix)
    expect(new TextDecoder().decode(calls[0]!.init.body as Uint8Array)).toBe(body)
    expect(calls[0]!.init.method).toBe("POST")
    expect(calls[0]!.init.redirect).toBe("manual")
    const headers = new Headers(calls[0]!.init.headers)
    expect(headers.get("authorization")).toBe("Bearer upstream-fixture-key")
    expect(headers.get("x-goog-api-key")).toBe("gemini-fixture-key")
    expect(headers.get("x-api-version")).toBe("fixture")
    if (suffix.startsWith("/responses")) {
      expect(headers.get("cookie")).toBe("private-cookie")
      expect(headers.get("referer")).toBe("https://configured-provider.example/")
    }
    for (const name of [Proxy.AUTH_HEADER, "proxy-authorization", "host"]) expect(headers.has(name)).toBe(false)
  })

  test("streams the first bytes before the upstream completes and cancels only that stream", async () => {
    let source: ReadableStreamDefaultController<Uint8Array> | undefined
    let upstreamSignal: AbortSignal | undefined
    let cancelled = false
    const item = proxy({ fetch: async (_, init) => {
      upstreamSignal = init.signal ?? undefined
      return new Response(new ReadableStream<Uint8Array>({
        start(controller) { source = controller; controller.enqueue(new TextEncoder().encode("first")) },
        cancel() { cancelled = true },
      }))
    } })
    const response = await item.handle(request("/responses", "{}"))
    const reader = response.body!.getReader()
    expect(new TextDecoder().decode((await reader.read()).value)).toBe("first")
    expect(source).toBeDefined()
    expect(upstreamSignal?.aborted).toBe(false)
    await reader.cancel()
    expect(upstreamSignal?.aborted).toBe(true)
    expect(cancelled).toBe(true)
  })

  test("preserves HTTP 429 and Retry-After without retry, fallback or a fabricated 200", async () => {
    let count = 0
    const body = '{"error":{"type":"quota","message":"fixture refusal"}}'
    const item = proxy({ fetch: async () => { count++; return new Response(body, { status: 429,
      headers: { "retry-after": "60", "content-type": "application/json", "set-cookie": "private-cookie", "access-control-allow-origin": "*" } }) } })
    const response = await item.handle(request("/responses", "{}"))
    expect(response.status).toBe(429)
    expect(response.headers.get("retry-after")).toBe("60")
    expect(await response.text()).toBe(body)
    expect(response.headers.get("set-cookie")).toBe("private-cookie")
    expect(response.headers.get("access-control-allow-origin")).toBe("*")
    expect(count).toBe(1)
  })

  test("does not forward the local credential through Connection header nominations", async () => {
    const item = proxy({ fetch: async (_, init) => {
      const headers = new Headers(init.headers)
      expect(headers.has(Proxy.AUTH_HEADER)).toBe(false)
      expect(headers.has("x-local-hop")).toBe(false)
      return new Response(null, { status: 204 })
    } })
    const response = await item.handle(request("/responses", "{}", { connection: "x-local-hop", "x-local-hop": "fixture" }))
    expect(response.status).toBe(204)
  })

  test("refuses missing authentication, browser origins, unknown providers, unsupported protocol and arbitrary paths before transport", async () => {
    let calls = 0
    const item = proxy({ configuration: () => configuration({ protocols: ["chat"] }), fetch: async () => { calls++; return new Response() } })
    expect((await item.handle(new Request("http://127.0.0.1:4198/health"))).status).toBe(200)
    expect((await item.handle(new Request("http://127.0.0.1:4198/providers/fixture-private/models"))).status).toBe(401)
    expect((await item.handle(request("/chat/completions", "{}", { origin: "https://untrusted.example" }))).status).toBe(403)
    for (const suffix of ["/responses", "/reset", "/models/model:generateContent", "/chat/completions?redirect=https://evil.example"]) {
      const response = await item.handle(request(suffix, "{}"))
      if (suffix.includes("?")) { await response.body?.cancel(); continue }
      expect(response.status).toBe(404)
    }
    expect((await item.handle(new Request("http://127.0.0.1:4198/providers/unknown/models", { headers: { [Proxy.AUTH_HEADER]: token } }))).status).toBe(404)
    expect(calls).toBe(1) // A query never selects another origin; the selected Chat route alone remains valid.
  })

  test("rejects redirects without a second request and hides transport exception contents", async () => {
    let calls = 0
    const item = proxy({ fetch: async () => { calls++; return new Response(null, { status: 307,
      headers: { location: "https://other.example/private" } }) } })
    const response = await item.handle(request("/responses", "{}"))
    expect(response.status).toBe(502)
    expect(await response.text()).not.toContain("other.example")
    expect(calls).toBe(1)
    const broken = proxy({ fetch: async () => { throw new Error("fixture-private-token 2001:db8::1") } })
    const failure = await broken.handle(request("/responses", "{}"))
    expect(failure.status).toBe(502)
    const text = await failure.text()
    expect(text).not.toContain("fixture-private-token")
    expect(text).not.toContain("2001:db8::1")
  })

  test.each([
    ["/responses", '{"model":"fixture-model","input":"local","reasoning":{"effort":"high"},"max_output_tokens":64000}'],
    ["/chat/completions", '{"model":"fixture-chat","messages":[{"role":"user","content":"local"}],"reasoning_effort":"high","stream":true}'],
    ["/models/fixture-gemini:streamGenerateContent?alt=sse&key=fixture-query-key", '{"contents":[{"parts":[{"text":"local"}]}],"generationConfig":{"thinkingConfig":{"thinkingBudget":2048}}}'],
  ])("real loopback %s preserves body, credentials, native headers and streaming", async (suffix, body) => {
    const received: string[] = []
    const upstream = Bun.serve({ hostname: "127.0.0.1", port: 0, async fetch(request) {
      const url = new URL(request.url)
      received.push(url.pathname + url.search, await request.text())
      expect(request.headers.get("authorization")).toBe("Bearer fixture-upstream-key")
      expect(request.headers.get("x-goog-api-key")).toBe("fixture-gemini-key")
      expect(request.headers.get("x-native-version")).toBe("fixture-v1")
      expect(request.headers.has(Proxy.AUTH_HEADER)).toBe(false)
      return new Response("data: fixture-only\n\n", { status: 200, headers: { "content-type": "text/event-stream", "x-native-response": "fixture-response" } })
    } })
    try {
      const item = proxy({ configuration: () => configuration({ baseURL: `http://127.0.0.1:${upstream.port}/v1` }) })
      const status = item.start(0)
      const response = await fetch(`${status.baseURL}/providers/fixture-private${suffix}`, {
        method: "POST", body, headers: { [Proxy.AUTH_HEADER]: token, authorization: "Bearer fixture-upstream-key",
          "x-goog-api-key": "fixture-gemini-key", "x-native-version": "fixture-v1" },
      })
      expect(response.status).toBe(200)
      expect(response.headers.get("content-type")).toBe("text/event-stream")
      expect(response.headers.get("x-native-response")).toBe("fixture-response")
      expect(await response.text()).toBe("data: fixture-only\n\n")
      expect(received).toEqual(["/v1" + suffix, body])
      const health = await fetch(status.baseURL + "/health")
      const metadata = await health.json()
      expect(metadata).toEqual({ service: Proxy.SERVICE, schemaVersion: 1, healthy: true })
      expect(JSON.stringify(metadata)).not.toContain(token)
      await item.stop()
      expect(item.status().running).toBe(false)
    } finally { await upstream.stop(true) }
  })
})

describe("CatHorizon provider proxy profile and editor", () => {
  test("starts nothing by default and keeps malformed configuration intact", () => {
    expect(Proxy.readConfiguration().enabled).toBe(false)
    expect(Proxy.startProviderProxy().running).toBe(false)
    fs.mkdirSync(path.dirname(Proxy.configPath()), { recursive: true })
    fs.writeFileSync(Proxy.configPath(), "malformed fixture")
    expect(() => Proxy.readConfiguration()).toThrow("preservado")
    expect(Proxy.startProviderProxy()).toMatchObject({ running: false, configurationValid: false, error: "invalid_configuration" })
    expect(fs.readFileSync(Proxy.configPath(), "utf8")).toBe("malformed fixture")
  })

  test("reports an occupied listener without throwing or taking it over, then recovers", async () => {
    const occupied = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response("unrelated fixture") })
    const item = proxy()
    const port = occupied.port
    try {
      expect(() => item.start(port)).not.toThrow()
      expect(item.status()).toMatchObject({ running: false, error: "listener_unavailable" })
      expect(await (await fetch(`http://127.0.0.1:${port}/health`)).text()).toBe("unrelated fixture")
    } finally { await occupied.stop(true) }
    expect(item.start(port)).toMatchObject({ running: true, port })
    expect(item.status().error).toBeUndefined()
  })

  test("does not turn saved OFF back on when editing a proxied provider", () => {
    Proxy.writeConfiguration({ ...configuration(), enabled: false })
    const prepared = Proxy.prepareBinding({ id: "fixture-private", baseURL: "https://provider.example.test/v1", protocols: ["chat"] })
    expect(prepared.next.enabled).toBe(false)
  })

  test("two API scopes share a listener and active stream; only the last idempotent release stops it", async () => {
    let source: ReadableStreamDefaultController<Uint8Array> | undefined
    const upstream = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response(new ReadableStream<Uint8Array>({
      start(controller) { source = controller; controller.enqueue(new TextEncoder().encode("first")) },
    })) })
    const reservation = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response() })
    const port = reservation.port!
    await reservation.stop(true)
    Proxy.writeConfiguration({ ...configuration({ baseURL: `http://127.0.0.1:${upstream.port}/v1` }), port })
    const first = await Proxy.acquireProviderProxy()
    const second = await Proxy.acquireProviderProxy()
    try {
      expect(first.status.running).toBe(true)
      expect(second.status.port).toBe(first.status.port)
      const response = await fetch(`http://127.0.0.1:${port}/providers/fixture-private/responses`, {
        method: "POST", body: "{}", headers: { [Proxy.AUTH_HEADER]: token },
      })
      const reader = response.body!.getReader()
      expect(new TextDecoder().decode((await reader.read()).value)).toBe("first")
      await Promise.all([first.release(), first.release()])
      expect(Proxy.getProviderProxyStatus().running).toBe(true)
      expect((await fetch(`http://127.0.0.1:${port}/health`)).status).toBe(200)
      source!.enqueue(new TextEncoder().encode("second"))
      expect(new TextDecoder().decode((await reader.read()).value)).toBe("second")
      const ended = reader.read().then((part) => part.done, () => true)
      await second.release()
      await second.release()
      expect(await ended).toBe(true)
      expect(Proxy.getProviderProxyStatus().running).toBe(false)
    } finally {
      await first.release()
      await second.release()
      await upstream.stop(true)
    }
  })

  test("scopes honor saved OFF and explicit enable/disable controls", async () => {
    const reservation = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response() })
    const port = reservation.port!
    await reservation.stop(true)
    Proxy.writeConfiguration({ ...configuration(), enabled: false, port })
    const first = await Proxy.acquireProviderProxy()
    const second = await Proxy.acquireProviderProxy()
    try {
      expect(Proxy.getProviderProxyStatus()).toMatchObject({ enabled: false, running: false })
      expect(await Proxy.configureProviderProxy({ enabled: true })).toMatchObject({ enabled: true, running: true })
      await first.release()
      expect(Proxy.getProviderProxyStatus().running).toBe(true)
      expect(await Proxy.configureProviderProxy({ enabled: false })).toMatchObject({ enabled: false, running: false })
      await second.release()
      expect(Proxy.readConfiguration().enabled).toBe(false)
    } finally { await first.release(); await second.release() }
  })

  test("serializes a last release with a new scope acquiring the same listener", async () => {
    const reservation = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response() })
    const port = reservation.port!
    await reservation.stop(true)
    Proxy.writeConfiguration({ ...configuration(), port })
    const original = await Proxy.acquireProviderProxy()
    const closing = original.release()
    const opening = Proxy.acquireProviderProxy()
    const next = await opening
    try {
      await closing
      expect(next.status).toMatchObject({ running: true, port })
      expect(next.status.error).toBeUndefined()
      expect((await fetch(`http://127.0.0.1:${port}/health`)).status).toBe(200)
    } finally { await next.release() }
  })

  test("concurrent OFF and ON controls leave the final enabled listener usable", async () => {
    const received: string[] = []
    const upstream = Bun.serve({ hostname: "127.0.0.1", port: 0, async fetch(request) {
      received.push(new URL(request.url).pathname, await request.text())
      expect(request.headers.get(Proxy.AUTH_HEADER)).toBeNull()
      return new Response("control race fixture")
    } })
    const reservation = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response() })
    const port = reservation.port!
    await reservation.stop(true)
    Proxy.writeConfiguration({ ...configuration({ baseURL: `http://127.0.0.1:${upstream.port}/v1` }), port })
    const scope = await Proxy.acquireProviderProxy()
    try {
      expect(scope.status.running).toBe(true)
      const disabled = Proxy.configureProviderProxy({ enabled: false })
      const enabled = Proxy.configureProviderProxy({ enabled: true })
      await Promise.all([disabled, enabled])
      expect(Proxy.getProviderProxyStatus()).toMatchObject({ enabled: true, running: true, port })
      expect((await fetch(`http://127.0.0.1:${port}/health`)).status).toBe(200)
      const body = '{"model":"exact","reasoning":{"effort":"high"},"max_output_tokens":64000}'
      const response = await fetch(`http://127.0.0.1:${port}/providers/fixture-private/responses`, {
        method: "POST", body, headers: { [Proxy.AUTH_HEADER]: token },
      })
      expect(await response.text()).toBe("control race fixture")
      expect(received).toEqual(["/v1/responses", body])
    } finally { await scope.release(); await upstream.stop(true) }
  })

  test("an inherited model protocol remains allowed when its package stays in the original JSONC", async () => {
    const received: { path: string; body: string; auth: string | null; header: string | null }[] = []
    const upstream = Bun.serve({ hostname: "127.0.0.1", port: 0, async fetch(request) {
      received.push({ path: new URL(request.url).pathname, body: await request.text(), auth: request.headers.get("authorization"),
        header: request.headers.get("x-native-version") })
      expect(request.headers.has(Proxy.AUTH_HEADER)).toBe(false)
      return new Response("data: inherited fixture\n\n", { headers: { "content-type": "text/event-stream" } })
    } })
    const inherited = path.join(Global.Path.data, "mixed-protocol-fixture.jsonc")
    const original = '// preserve imported model protocol\n' + JSON.stringify({ providers: { "fixture-mixed-imported": {
      package: "@opencode/ai/providers/openai-compatible",
      settings: { baseURL: `http://127.0.0.1:${upstream.port}/v1`, apiKey: "{env:FIXTURE_PRIVATE_KEY}" },
      headers: { "x-native-version": "fixture-v1" },
      models: { chat: {}, reasoner: { package: "@opencode/ai/providers/openai/responses", settings: { reasoningEffort: "high" } } },
    } } })
    fs.mkdirSync(Global.Path.data, { recursive: true })
    fs.mkdirSync(Global.Path.config, { recursive: true })
    fs.writeFileSync(inherited, original)
    fs.writeFileSync(Providers.configFilePath(), '{"providers":{}}')
    process.env.OPENCODE_CONFIG = inherited
    process.env.CATHORIZON_INHERITED_CONFIG = inherited
    try {
      const input = Providers.list().providers.find((entry) => entry.id === "fixture-mixed-imported")!
      const reservation = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response() })
      const port = reservation.port!
      await reservation.stop(true)
      Proxy.writeConfiguration({ schemaVersion: 1, enabled: true, port, token, providers: [] })
      Providers.upsert({ ...input, proxy: true })
      const stored = parse(fs.readFileSync(Providers.configFilePath(), "utf8"))
      expect(stored.providers[input.id].models.reasoner.package).toBeUndefined()
      expect(Proxy.readConfiguration().providers[0]!.protocols).toEqual(["chat", "responses"])
      expect(Providers.list().providers[0]!.models.find((model) => model.id === "reasoner")!.package)
        .toBe("@opencode/ai/providers/openai/responses")
      expect(fs.readFileSync(inherited, "utf8")).toBe(original)
      expect(Proxy.startProviderProxy().running).toBe(true)
      const body = '{"model":"reasoner","input":"fixture","reasoning":{"effort":"high"},"max_output_tokens":64000}'
      const response = await fetch(stored.providers[input.id].settings.baseURL + "/responses", {
        method: "POST", body, headers: { ...stored.providers[input.id].headers, authorization: "Bearer fixture-upstream-key" },
      })
      expect(response.status).toBe(200)
      expect(await response.text()).toBe("data: inherited fixture\n\n")
      expect(received).toEqual([{ path: "/v1/responses", body, auth: "Bearer fixture-upstream-key", header: "fixture-v1" }])
    } finally { fs.unlinkSync(inherited); await Proxy.stopProviderProxy(); await upstream.stop(true) }
  })

  test("an unreadable existing config cannot be overwritten by a provider save", () => {
    const file = Providers.configFilePath()
    fs.mkdirSync(path.dirname(file), { recursive: true })
    const before = '// preserve existing credentials and preferences\n' + JSON.stringify({ theme: "fixture-theme", providers: {
      kept: { settings: { apiKey: "fixture-existing-key", baseURL: "https://existing.example.test/v1" }, models: { exact: {} } },
    } })
    fs.writeFileSync(file, before)
    const read = fs.readFileSync
    const denied = spyOn(fs, "readFileSync").mockImplementation(((input, ...rest) => {
      if (String(input) === file) throw Object.assign(new Error("fixture permission denied"), { code: "EACCES" })
      return read(input, ...rest)
    }) as typeof fs.readFileSync)
    try {
      expect(() => Providers.upsert({ id: "new-fixture", name: "Fixture", baseURL: "https://fixture.example.test/v1", apiKey: "fixture-new-key",
        package: "@opencode/ai/providers/openai-compatible", models: [{ id: "exact" }] })).toThrow("preserved")
    } finally { denied.mockRestore() }
    expect(fs.readFileSync(file, "utf8")).toBe(before)
  })

  test.each([
    ["@opencode/ai/providers/openai/responses", "authorization", "Bearer fixture-discovery-key", false],
    ["@opencode/ai/providers/openai-compatible", "authorization", "Bearer fixture-discovery-key", false],
    ["@opencode/ai/providers/google", "x-goog-api-key", "fixture-discovery-key", true],
  ])("discovers %s with one catalog GET and native authentication", async (providerPackage, keyHeader, keyValue, gemini) => {
    const calls: { method: string; path: string; key: string | null; header: string | null; body: string }[] = []
    const upstream = Bun.serve({ hostname: "127.0.0.1", port: 0, async fetch(request) {
      calls.push({ method: request.method, path: new URL(request.url).pathname, key: request.headers.get(keyHeader),
        header: request.headers.get("x-native-header"), body: await request.text() })
      return Response.json(gemini
        ? { models: [{ name: "models/gemini-fixture", displayName: "Gemini fixture", inputTokenLimit: 65536, outputTokenLimit: 8192 }] }
        : { data: [{ id: "exact-fixture", context_length: 65536, top_provider: { max_completion_tokens: 8192 } }] })
    } })
    try {
      const models = await Providers.probeModels(`http://127.0.0.1:${upstream.port}/${gemini ? "v1beta" : "v1"}`,
        "fixture-discovery-key", { package: providerPackage, headers: { "x-native-header": "retained" } })
      expect(models).toEqual([expect.objectContaining({ id: gemini ? "gemini-fixture" : "exact-fixture", context: 65536, output: 8192 })])
      expect(calls).toEqual([{ method: "GET", path: `/${gemini ? "v1beta" : "v1"}/models`, key: keyValue, header: "retained", body: "" }])
    } finally { await upstream.stop(true) }
  })

  test("discovery refuses redirects before forwarding a private credential to another destination", async () => {
    let calls = 0
    const upstream = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch() {
      calls++
      return new Response(null, { status: 307, headers: { location: "https://unapproved.invalid/private" } })
    } })
    try {
      await expect(Providers.probeModels(`http://127.0.0.1:${upstream.port}/v1`, "fixture-private-key")).rejects.toThrow("HTTP 307")
      expect(calls).toBe(1)
    } finally { await upstream.stop(true) }
  })

  test("marks old 8787 connections as external dependencies and protocol presets contain no vendor credentials", () => {
    for (const value of ["http://127.0.0.1:8787/xingchi/v1", "http://127.1:8787/v1", "http://[::1]:8787/gemini/v1beta"]) {
      expect(Proxy.requiresExternalProxy(value)).toBe(true)
    }
    expect(Proxy.requiresExternalProxy("https://provider.example.test/v1")).toBe(false)
    expect(Proxy.CONNECTION_PRESETS.map((preset) => preset.id)).toEqual(["responses", "chat", "gemini"])
    expect(JSON.stringify(Proxy.CONNECTION_PRESETS)).not.toContain("apiKey")
  })

  test("explicitly migrates one imported 8787 connection to a configured upstream without rewriting its source", () => {
    const inherited = path.join(Global.Path.data, "old-proxy-fixture.jsonc")
    const original = '// immutable external source\n' + JSON.stringify({ providers: { "fixture-existing": {
      package: "@opencode/ai/providers/openai/responses", settings: { baseURL: "http://127.0.0.1:8787/old/v1", apiKey: "{env:FIXTURE_PRIVATE_KEY}" },
      headers: { "x-native-header": "retained" }, models: { exact: { body: { max_output_tokens: 64000 } } },
    } } })
    fs.mkdirSync(Global.Path.data, { recursive: true })
    fs.mkdirSync(Global.Path.config, { recursive: true })
    fs.writeFileSync(inherited, original)
    fs.writeFileSync(Providers.configFilePath(), '{"providers":{}}')
    process.env.OPENCODE_CONFIG = inherited
    process.env.CATHORIZON_INHERITED_CONFIG = inherited
    try {
      const existing = Providers.list().providers[0]!
      expect(Proxy.requiresExternalProxy(existing.baseURL)).toBe(true)
      Providers.upsert({ ...existing, baseURL: "https://upstream.example.test/v1", proxy: true })
      expect(Providers.list().providers[0]).toMatchObject({ baseURL: "https://upstream.example.test/v1", proxy: true, apiKey: "{env:FIXTURE_PRIVATE_KEY}" })
      expect(Proxy.readConfiguration().providers[0]).toMatchObject({ baseURL: "https://upstream.example.test/v1", protocols: ["responses"] })
      expect(fs.readFileSync(inherited, "utf8")).toBe(original)
      expect(fs.readFileSync(Providers.configFilePath(), "utf8")).not.toContain("FIXTURE_PRIVATE_KEY")
    } finally { fs.unlinkSync(inherited) }
  })

  test("imports only a selected provider and retains native settings while preview writes nothing", () => {
    const file = Providers.configFilePath()
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, '// existing local comment\n{"providers":{}}')
    const before = fs.readFileSync(file)
    const document = '// supplied JSONC\n' + JSON.stringify({ providers: {
      "fixture-import": { package: "@opencode/ai/providers/openai/responses", name: "Imported",
        settings: { baseURL: "https://provider.example.test/v1", apiKey: "fixture-private-import-key", headerTimeout: 345678 },
        headers: { "X-Private-Provider": "fixture-header-value" }, body: { store: false },
        models: { exact: { settings: { reasoningEffort: "high" }, limit: { context: 200000, output: 128000 }, body: { max_output_tokens: 128000 } } } },
      "fixture-other": { settings: { baseURL: "https://other.example/v1" }, models: { other: {} } },
    } })
    expect(Providers.importCandidates(document)).toHaveLength(2)
    expect(fs.readFileSync(file)).toEqual(before)
    Providers.importProvider(document, "fixture-import", true)
    const stored = parse(fs.readFileSync(file, "utf8"))
    expect(stored.providers["fixture-other"]).toBeUndefined()
    expect(stored.providers["fixture-import"].settings.headerTimeout).toBe(345678)
    expect(stored.providers["fixture-import"].settings.apiKey).toBe("fixture-private-import-key")
    expect(stored.providers["fixture-import"].models.exact.settings.reasoningEffort).toBe("high")
    expect(stored.providers["fixture-import"].models.exact.body.max_output_tokens).toBe(128000)
    expect(stored.providers["fixture-import"].body).toEqual({ store: false })
    expect(fs.readFileSync(file, "utf8")).toContain("// existing local comment")
  })

  test("stores the native protocol selection, credentials and comments only in the owned profile", () => {
    const file = Providers.configFilePath()
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, '// retain user comment\n{"theme":"fixture","providers":{}}\n')
    const record = { id: "fixture-custom", name: "Fixture", baseURL: "https://provider.example.test/v1", apiKey: "fixture-upstream-key",
      package: "@opencode/ai/providers/openai/responses", models: [{ id: "exact-model", context: 128000, output: 32000 }], proxy: true }
    const saved = Providers.upsert(record)
    const config = parse(fs.readFileSync(file, "utf8"))
    const proxyConfig = Proxy.readConfiguration()
    expect(config.providers[record.id].settings.baseURL).toBe(Proxy.proxyBaseURL(record.id))
    expect(config.providers[record.id].settings.apiKey).toBe(record.apiKey)
    expect(config.providers[record.id].headers[Proxy.AUTH_HEADER]).toBe(proxyConfig.token)
    expect(proxyConfig.providers).toEqual([{ id: record.id, baseURL: record.baseURL, protocols: ["responses"] }])
    expect(JSON.stringify(proxyConfig)).not.toContain(record.apiKey)
    expect(fs.readFileSync(file, "utf8")).toContain("// retain user comment")
    expect(config.theme).toBe("fixture")
    expect(saved.provider.proxy).toBe(true)
    const listed = Providers.list().providers[0]!
    expect(listed.baseURL).toBe(record.baseURL)
    expect(listed.proxy).toBe(true)
    expect(listed.headers?.[Proxy.AUTH_HEADER]).toBeUndefined()
    expect(isPredefinedProvider(record.id)).toBe(false)
    Providers.upsert({ ...listed, proxy: false })
    const direct = parse(fs.readFileSync(file, "utf8"))
    expect(direct.providers[record.id].settings.baseURL).toBe(record.baseURL)
    expect(direct.providers[record.id].headers[Proxy.AUTH_HEADER]).toBeUndefined()
    expect(Proxy.readConfiguration().providers).toEqual([])
  })

  test("preserves imported reference expressions and external fixture bytes", () => {
    const inherited = path.join(Global.Path.data, "external-fixture.jsonc")
    const body = '// immutable imported fixture\n' + JSON.stringify({ providers: { "fixture-imported": {
      package: "@opencode/ai/providers/google", settings: { baseURL: "https://gemini.example.test/v1beta", apiKey: "{file:keys/fixture.txt}" },
      models: { gemini: { settings: { thinkingBudget: 2048 }, body: { retained: true } } },
    } } })
    fs.mkdirSync(Global.Path.data, { recursive: true })
    fs.mkdirSync(Global.Path.config, { recursive: true })
    fs.writeFileSync(inherited, body)
    process.env.OPENCODE_CONFIG = inherited
    process.env.CATHORIZON_INHERITED_CONFIG = inherited
    fs.writeFileSync(Providers.configFilePath(), "{\"providers\":{}}")
    try {
      const entry = Providers.list().providers[0]!
      Providers.upsert({ ...entry, proxy: true })
      const overlay = parse(fs.readFileSync(Providers.configFilePath(), "utf8"))
      expect(overlay.providers[entry.id].settings.apiKey).toBeUndefined()
      expect(Providers.list().providers[0]!.apiKey).toBe("{file:keys/fixture.txt}")
      expect(fs.readFileSync(inherited, "utf8")).toBe(body)
      expect(Proxy.readConfiguration().providers[0]!.protocols).toEqual(["gemini"])
      Providers.remove(entry.id)
      expect(Proxy.readConfiguration().providers).toEqual([])
      expect(fs.readFileSync(inherited, "utf8")).toBe(body)
    } finally { fs.unlinkSync(inherited) }
  })

  test.each(["opencode", "pollinations", "beaverai", "ovhcloud", "kilo-free", "vireonix", "jarvisclaw", "apisfreellm", "miklium"])("does not reclassify or intercept Infinite %s", (id) => {
    expect(() => Proxy.prepareBinding({ id, baseURL: "https://provider.example.test/v1", protocols: ["chat"] })).toThrow("Infinite")
    expect(isPredefinedProvider(id)).toBe(true)
  })

  test.each(["http://127.0.0.1:4198/providers/fixture", "http://localhost:4199/v1", "https://user:secret@provider.example/v1", "https://provider.example/v1?key=private"])("refuses recursion and secrets in base URLs: %s", (baseURL) => {
    expect(() => Proxy.validateRoute({ id: "fixture-private", baseURL, protocols: ["chat"] })).toThrow()
  })

  test("keeps per-model protocols, limits and options while rejecting incompatible endpoint overrides", () => {
    const file = Providers.configFilePath()
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, JSON.stringify({ providers: { "fixture-mixed": {
      package: "@opencode/ai/providers/openai", settings: { baseURL: "https://provider.example.test/v1", timeout: 10000 },
      models: { one: { package: "@opencode/ai/providers/openai-compatible", settings: { reasoningEffort: "high" },
        body: { max_completion_tokens: 128000 }, limit: { context: 200000, output: 128000 } } },
    } } }))
    const input = Providers.list().providers[0]!
    Providers.upsert({ ...input, proxy: true })
    const saved = parse(fs.readFileSync(file, "utf8"))
    expect(saved.providers[input.id].models.one.settings.reasoningEffort).toBe("high")
    expect(saved.providers[input.id].models.one.body.max_completion_tokens).toBe(128000)
    expect(saved.providers[input.id].settings.timeout).toBe(10000)
    expect(Proxy.readConfiguration().providers[0]!.protocols).toEqual(["responses", "chat"])
    saved.providers[input.id].models.one.settings.baseURL = "https://other.example/v1"
    const before = JSON.stringify(saved)
    fs.writeFileSync(file, before)
    expect(() => Providers.upsert({ ...Providers.list().providers[0]!, proxy: true })).toThrow("URL base própria")
    expect(fs.readFileSync(file, "utf8")).toBe(before)
  })
})
