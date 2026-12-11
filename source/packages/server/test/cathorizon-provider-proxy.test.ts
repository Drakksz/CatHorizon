import { afterEach, expect, test } from "bun:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { Effect, Layer, Option } from "effect"
import { HttpRouter, HttpServer } from "effect/http"
import { Global } from "@opencode/util/global"
import { CathorizonProviderProxy } from "@opencode/core/cathorizon-provider-proxy"
import { GambiarraCustomProviders } from "@opencode/core/gambiarra-custom-providers"
import { Credential } from "@opencode/core/credential"
import { Integration } from "@opencode/schema/integration"
import { testEffect } from "../../core/test/lib/effect"
import { PluginTestLayer } from "../../core/test/plugin/fixture"
import { CathorizonProviderProxyLayer } from "../src/handlers/cathorizon-provider-proxy"
import { ServerAuth } from "../src/auth"
import { gatewayModelAllowed } from "../src/gambiarra-local-gateway"

for (const [name, directory] of [["XDG_CONFIG_HOME", Global.Path.config], ["XDG_DATA_HOME", Global.Path.data]] as const) {
  if (!process.env[name] || !directory.startsWith(path.resolve(os.tmpdir()) + path.sep) ||
      !directory.startsWith(path.resolve(process.env[name]!) + path.sep)) {
    throw new Error("Provider proxy HTTP tests require isolated disposable XDG roots.")
  }
}

const files = [CathorizonProviderProxy.configPath(), GambiarraCustomProviders.configFilePath(), path.join(Global.Path.data, "custom-provider-keys.json")]
const preimages = files.map((file) => fs.existsSync(file) ? fs.readFileSync(file) : undefined)
const auth = { username: "opencode", password: Option.some("fixture-server-password") }
const authorization = "Basic " + btoa("opencode:fixture-server-password")
const lifecycle: (() => Promise<void>)[] = []

afterEach(async () => {
  for (const dispose of lifecycle.splice(0)) await dispose()
  await CathorizonProviderProxy.stopProviderProxy()
  for (let index = 0; index < files.length; index++) {
    if (preimages[index]) fs.writeFileSync(files[index]!, preimages[index]!)
    else if (fs.existsSync(files[index]!)) fs.unlinkSync(files[index]!)
  }
})

function web() {
  const unexpectedCredential = () => Effect.die(new Error("Preview and status routes must not access credentials."))
  const server = HttpRouter.toWebHandler(CathorizonProviderProxyLayer.pipe(
    Layer.provide(Layer.succeed(ServerAuth.Config, auth)), Layer.provide(HttpServer.layerServices),
    HttpRouter.provideRequest(Layer.succeed(Credential.Service, Credential.Service.of({
      all: unexpectedCredential, list: unexpectedCredential, get: unexpectedCredential, refresh: unexpectedCredential,
      create: unexpectedCredential, activate: unexpectedCredential, update: unexpectedCredential, remove: unexpectedCredential,
    }))),
  ), { disableLogger: true })
  lifecycle.push(() => server.dispose())
  return server
}

function request(route: string, input?: unknown, headers: Record<string, string> = {}) {
  return new Request("http://127.0.0.1" + route, { method: input === undefined ? "GET" : "POST",
    headers: { authorization, ...(input === undefined ? {} : { "content-type": "application/json" }), ...headers },
    body: input === undefined ? undefined : JSON.stringify(input) })
}

test("management endpoints require server authentication and refuse cross-origin requests", async () => {
  const server = web()
  const route = "/_cathorizon/provider-proxy"
  expect((await server.handler(request(route, undefined, { authorization: "" }))).status).toBe(401)
  expect((await server.handler(request(route, undefined, { authorization: "Basic " + btoa("opencode:wrong") }))).status).toBe(401)
  expect((await server.handler(request(route, undefined, { origin: "https://other.example" }))).status).toBe(403)
  expect((await server.handler(request(route, undefined, { "sec-fetch-site": "cross-site" }))).status).toBe(403)
  const response = await server.handler(request(route))
  expect(response.status).toBe(200)
  expect(await response.json()).toMatchObject({ ok: true, status: { enabled: false, running: false } })
})

test("protocol presets disclose transparent relay behavior without promising private proxy compatibility", async () => {
  const response = await web().handler(request("/_cathorizon/provider-proxy/presets"))
  expect(response.status).toBe(200)
  expect(await response.json()).toMatchObject({ ok: true, transparentRelay: true,
    privateProxyTransformationsIncluded: false, upstreamAndCredentialRequired: true,
    presets: [{ id: "responses" }, { id: "chat" }, { id: "gemini" }] })
})

test("catalog discovery uses a single local fixture GET without invoking a model", async () => {
  const requests: string[] = []
  const upstream = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch(request) {
    requests.push(request.method + " " + new URL(request.url).pathname)
    expect(request.headers.get("x-goog-api-key")).toBe("fixture-private-probe-key")
    return Response.json({ models: [{ name: "models/exact", inputTokenLimit: 32768, outputTokenLimit: 4096 }] })
  } })
  try {
    const response = await web().handler(request("/_cathorizon/provider-proxy/probe", {
      baseURL: `http://127.0.0.1:${upstream.port}/v1beta`, package: "@opencode/ai/providers/google", apiKey: "fixture-private-probe-key",
    }))
    expect(response.status).toBe(200)
    const body = await response.json()
    expect(body).toMatchObject({ ok: true, modelCalled: false, models: [{ id: "exact", context: 32768, output: 4096 }] })
    expect(JSON.stringify(body)).not.toContain("fixture-private-probe-key")
    expect(requests).toEqual(["GET /v1beta/models"])
  } finally { await upstream.stop(true) }
})

test("preview accepts JSONC without writing or returning private keys, header values, URL credentials or query", async () => {
  const server = web()
  const before = files.map((file) => fs.existsSync(file) ? fs.readFileSync(file) : undefined)
  const configuration = '// user-selected import\n' + JSON.stringify({ providers: {
    "fixture-preview": { package: "@opencode/ai/providers/openai/responses", settings: {
      baseURL: "https://user:fixture-url-secret@provider.example.test/v1?key=fixture-query-secret", apiKey: "fixture-private-key" },
      headers: { authorization: "Bearer fixture-header-secret" }, models: { exact: {} } },
  } })
  const response = await server.handler(request("/_cathorizon/provider-proxy/import/preview", { configuration }))
  expect(response.status).toBe(200)
  const body = await response.json()
  expect(body).toMatchObject({ ok: true, configurationSaved: false,
    providers: [{ id: "fixture-preview", baseURL: "https://provider.example.test/v1", apiKeyPresent: true, headerNames: ["authorization"] }] })
  for (const secret of ["fixture-url-secret", "fixture-query-secret", "fixture-private-key", "fixture-header-secret"]) {
    expect(JSON.stringify(body)).not.toContain(secret)
  }
  for (let index = 0; index < files.length; index++) {
    expect(fs.existsSync(files[index]!) ? fs.readFileSync(files[index]!) : undefined).toEqual(before[index])
  }
})

test("corrupt proxy configuration remains visible and intact while management stays available", async () => {
  fs.mkdirSync(path.dirname(CathorizonProviderProxy.configPath()), { recursive: true })
  fs.writeFileSync(CathorizonProviderProxy.configPath(), "corrupt fixture-private-key")
  const response = await web().handler(request("/_cathorizon/provider-proxy"))
  expect(response.status).toBe(200)
  const body = await response.json()
  expect(body).toMatchObject({ status: { configurationValid: false, running: false, error: "invalid_configuration" } })
  expect(JSON.stringify(body)).not.toContain("fixture-private-key")
  expect(fs.readFileSync(CathorizonProviderProxy.configPath(), "utf8")).toBe("corrupt fixture-private-key")
})

test("invalid and relative-file imports leave the local provider file untouched", async () => {
  const file = GambiarraCustomProviders.configFilePath()
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, '// unchanged\n{"providers":{}}')
  const before = fs.readFileSync(file)
  const response = await web().handler(request("/_cathorizon/provider-proxy/import", {
    id: "fixture-file", proxy: true, configuration: { providers: { "fixture-file": {
      package: "@opencode/ai/providers/openai-compatible", settings: { baseURL: "https://provider.example.test/v1", apiKey: "{file:relative-key.txt}" }, models: { exact: {} },
    } } },
  }))
  expect(response.status).toBe(400)
  expect(fs.readFileSync(file)).toEqual(before)
})

test("gateway excludes renamed private proxy routes, default/custom ports and old 8787 aliases", () => {
  for (const host of ["127.0.0.1", "127.1", "2130706433", "localhost", "[::1]", "[::ffff:127.0.0.1]"]) {
    for (const url of [`http://${host}:4198`, `http://${host}:43891/providers/renamed-private`, `http://${host}:8787/v1`, `http://${host}:4199/v1`]) {
      expect(gatewayModelAllowed("renamed-account", url)).toBe(false)
    }
  }
  for (const id of ["xingchi", "freegg", "agentrouter", "agentrouter-gemini"]) {
    expect(gatewayModelAllowed(id, "https://provider.example/v1")).toBe(false)
  }
  expect(gatewayModelAllowed("ordinary-custom", "https://provider.example/v1")).toBe(true)
  expect(gatewayModelAllowed("ollama", "http://127.0.0.1:11434/v1")).toBe(true)
})

const it = testEffect(PluginTestLayer)
it.live("saves one selected imported provider and canonical credential without leaking either into the response", () =>
  Effect.gen(function* () {
    const credentials = yield* Credential.Service
    const server = HttpRouter.toWebHandler(CathorizonProviderProxyLayer.pipe(
      Layer.provide(Layer.succeed(ServerAuth.Config, auth)),
      HttpRouter.provideRequest(Layer.succeed(Credential.Service, credentials)),
      Layer.provide(HttpServer.layerServices),
    ), { disableLogger: true })
    yield* Effect.addFinalizer(() => Effect.promise(() => server.dispose()))
    const oldAutostart = process.env.CATHORIZON_PROVIDER_PROXY_AUTOSTART
    process.env.CATHORIZON_PROVIDER_PROXY_AUTOSTART = "0"
    yield* Effect.addFinalizer(() => Effect.sync(() => {
      if (oldAutostart === undefined) delete process.env.CATHORIZON_PROVIDER_PROXY_AUTOSTART
      else process.env.CATHORIZON_PROVIDER_PROXY_AUTOSTART = oldAutostart
    }))
    const response = yield* Effect.promise(() => server.handler(request("/_cathorizon/provider-proxy/import", {
      id: "fixture-import-http", proxy: true, configuration: { providers: {
        "fixture-import-http": { package: "@opencode/ai/providers/openai/responses", settings: {
          baseURL: "https://provider.example.test/v1", apiKey: "fixture-import-http-private-key", timeout: 34567 },
          models: { exact: { settings: { reasoningEffort: "high" }, limit: { context: 128000, output: 64000 } } } },
        unused: { settings: { baseURL: "https://unused.example/v1", apiKey: "fixture-unused-key" }, models: { other: {} } },
      } },
    })))
    expect(response.status).toBe(200)
    const body = yield* Effect.promise(() => response.json())
    expect(body).toMatchObject({ ok: true, provider: { id: "fixture-import-http", proxy: true, apiKeyPresent: true } })
    expect(JSON.stringify(body)).not.toContain("fixture-import-http-private-key")
    expect(JSON.stringify(body)).not.toContain("fixture-unused-key")
    expect(JSON.stringify(body)).not.toContain(CathorizonProviderProxy.readConfiguration().token)
    expect(GambiarraCustomProviders.list().providers.map((entry) => entry.id)).toEqual(["fixture-import-http"])
    expect((yield* credentials.list(Integration.ID.make("fixture-import-http"))).at(-1)?.value).toMatchObject({ type: "key", key: "fixture-import-http-private-key" })
    const saved = JSON.parse(fs.readFileSync(GambiarraCustomProviders.configFilePath(), "utf8"))
    expect(saved.providers["fixture-import-http"].settings.timeout).toBe(34567)
    expect(saved.providers["fixture-import-http"].models.exact.settings.reasoningEffort).toBe("high")
    expect(CathorizonProviderProxy.getProviderProxyStatus().running).toBe(false)
  }),
)

it.live("an authenticated provider save routes real HTTP to its upstream and concurrent controls preserve credentials", () =>
  Effect.gen(function* () {
    const credentials = yield* Credential.Service
    const server = HttpRouter.toWebHandler(CathorizonProviderProxyLayer.pipe(
      Layer.provide(Layer.succeed(ServerAuth.Config, auth)),
      HttpRouter.provideRequest(Layer.succeed(Credential.Service, credentials)),
      Layer.provide(HttpServer.layerServices),
    ), { disableLogger: true })
    yield* Effect.addFinalizer(() => Effect.promise(() => server.dispose()))
    const observed: { path: string; auth: string | null; body: string }[] = []
    const upstream = Bun.serve({ hostname: "127.0.0.1", port: 0, async fetch(request) {
      expect(request.headers.has(CathorizonProviderProxy.AUTH_HEADER)).toBe(false)
      observed.push({ path: new URL(request.url).pathname, auth: request.headers.get("authorization"), body: await request.text() })
      return new Response("data: upstream fixture\n\n", { headers: { "content-type": "text/event-stream" } })
    } })
    yield* Effect.addFinalizer(() => Effect.promise(() => upstream.stop(true)))
    const reservation = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response() })
    const port = reservation.port!
    yield* Effect.promise(() => reservation.stop(true))
    const enabled = yield* Effect.promise(() => server.handler(request("/_cathorizon/provider-proxy", { enabled: true, port })))
    expect(enabled.status).toBe(200)
    const provider = { id: "fixture-relay-http", name: "Fixture", package: "@opencode/ai/providers/openai/responses",
      baseURL: `http://127.0.0.1:${upstream.port}/v1`, apiKey: "fixture-relay-http-key", proxy: true, models: [{ id: "exact" }] }
    const saved = yield* Effect.promise(() => server.handler(request("/_cathorizon/provider-proxy/provider", provider)))
    expect(saved.status).toBe(200)
    const savedBody = yield* Effect.promise(() => saved.text())
    expect(savedBody).not.toContain(provider.apiKey)
    const updated = yield* Effect.promise(() => server.handler(request("/_cathorizon/provider-proxy/provider", { ...provider, apiKey: undefined })))
    expect(updated.status).toBe(200)
    const active = (yield* credentials.list(Integration.ID.make(provider.id))).at(-1)
    expect(active?.value).toMatchObject({ type: "key", key: provider.apiKey })
    const file = JSON.parse(fs.readFileSync(GambiarraCustomProviders.configFilePath(), "utf8")).providers[provider.id]
    const body = '{"model":"exact","input":"fixture","reasoning":{"effort":"high"},"max_output_tokens":64000}'
    const relayResponse = yield* Effect.promise(() => fetch(file.settings.baseURL + "/responses", {
      method: "POST", body, headers: { ...file.headers, authorization: `Bearer ${provider.apiKey}` },
    }))
    expect(relayResponse.status).toBe(200)
    expect(yield* Effect.promise(() => relayResponse.text())).toBe("data: upstream fixture\n\n")
    expect(observed).toEqual([{ path: "/v1/responses", auth: `Bearer ${provider.apiKey}`, body }])
    const transitions = yield* Effect.promise(() => Promise.all([
      server.handler(request("/_cathorizon/provider-proxy", { enabled: false })),
      server.handler(request("/_cathorizon/provider-proxy", { enabled: true })),
    ]))
    expect(transitions.map((response) => response.status)).toEqual([200, 200])
    expect(CathorizonProviderProxy.getProviderProxyStatus()).toMatchObject({ enabled: true, running: true })
  }),
)
