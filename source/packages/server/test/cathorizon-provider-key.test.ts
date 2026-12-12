import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { expect } from "bun:test"
import { ai } from "@opencode/ai/effect"
import { CathorizonProviderCredentials } from "@opencode/core/cathorizon-provider-credentials"
import { Credential } from "@opencode/core/credential"
import { GambiarraCustomProviders } from "@opencode/core/gambiarra-custom-providers"
import { Integration } from "@opencode/core/integration"
import { Model } from "@opencode/core/model"
import { ModelResolver } from "@opencode/core/model-resolver"
import { Provider } from "@opencode/core/provider"
import { Global } from "@opencode/util/global"
import { Effect, Layer, Option } from "effect"
import { Headers, HttpRouter, HttpServer } from "effect/http"
import { withEnv } from "../../core/test/fixture/env"
import { testEffect } from "../../core/test/lib/effect"
import { PluginTestLayer } from "../../core/test/plugin/fixture"
import { ServerAuth } from "../src/auth"
import { CathorizonProviderProxyLayer } from "../src/handlers/cathorizon-provider-proxy"

const testRoot = process.env.CATHORIZON_CURRENT_TEST_ROOT
const offlineGuard = (globalThis as typeof globalThis & {
  __currentIntegrationAudit?: { installed: string[] }
}).__currentIntegrationAudit
function inside(directory: string, file: string) {
  const relative = path.relative(path.resolve(directory), path.resolve(file))
  return relative !== "" && relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative)
}
if (!testRoot || !path.isAbsolute(testRoot) || !inside(testRoot, os.tmpdir()) ||
    !offlineGuard?.installed.includes("fetch")) {
  throw new Error("Provider key tests require the offline preload and an isolated temporary test root.")
}
for (const [name, directory] of [["XDG_CONFIG_HOME", Global.Path.config], ["XDG_DATA_HOME", Global.Path.data]] as const) {
  if (!process.env[name] || !inside(testRoot, process.env[name]!) || !inside(testRoot, directory) ||
      !inside(process.env[name]!, directory)) {
    throw new Error("Provider key tests require isolated disposable XDG roots.")
  }
}

const it = testEffect(PluginTestLayer)
const endpoint = "/_cathorizon/provider-proxy/provider/key"
const auth = { username: "opencode", password: Option.some("fixture-server-password") }
const authorization = "Basic " + btoa("opencode:fixture-server-password")
const configuredKey = "fixture-inherited-key"
const editorKey = "fixture-edited-key"

const fixture = Effect.fn(function* (id: string, credentials?: Credential.Interface) {
  const service = credentials ?? (yield* Credential.Service)
  const integrations = yield* Integration.Service
  const integrationID = Integration.ID.make(id)
  yield* integrations.transform((editor) => {
    editor.method.update({ integrationID, method: { type: "key", label: "Fixture key" } })
  })
  const config = GambiarraCustomProviders.configFilePath()
  const original = path.join(path.dirname(Global.Path.config), "fixture-inherited-provider.jsonc")
  const keyFile = path.join(path.dirname(original), "fixture-key-reference.txt")
  const pools = path.join(Global.Path.data, "custom-provider-keys.json")
  const files = [config, original, keyFile, pools]
  const previous = files.map((file) => fs.existsSync(file) ? fs.readFileSync(file) : undefined)
  yield* Effect.addFinalizer(() => Effect.sync(() => {
    for (let index = 0; index < files.length; index++) {
      if (previous[index] !== undefined) fs.writeFileSync(files[index]!, previous[index]!)
      else if (fs.existsSync(files[index]!)) fs.unlinkSync(files[index]!)
    }
  }))
  const inheritedProvider = {
    name: "Fixture imported provider",
    package: "@opencode/ai/providers/openai/responses",
    settings: { apiKey: configuredKey, baseURL: "https://provider.example.test/v1", timeout: 34567 },
    headers: { "X-Fixture-Private": "fixture-header-secret" },
    models: { exact: { package: "@opencode/ai/providers/openai/responses",
      settings: { reasoningEffort: "high", maxTokens: 64000 },
      limit: { context: 128000, output: 64000 } } },
  }
  fs.mkdirSync(path.dirname(config), { recursive: true })
  fs.mkdirSync(Global.Path.data, { recursive: true })
  fs.writeFileSync(original, "// inherited fixture; never rewritten\n" + JSON.stringify({ providers: { [id]: inheritedProvider } }) + "\n")
  fs.writeFileSync(keyFile, "fixture-reference-secret\n")
  fs.writeFileSync(config, '// local fixture; preserve unrelated settings\n{"providers":{},"username":"fixture-user"}\n')
  if (fs.existsSync(pools)) fs.unlinkSync(pools)
  const server = HttpRouter.toWebHandler(CathorizonProviderProxyLayer.pipe(
    Layer.provide(Layer.succeed(ServerAuth.Config, auth)),
    HttpRouter.provideRequest(Layer.succeed(Credential.Service, service)),
    Layer.provide(HttpServer.layerServices),
  ), { disableLogger: true })
  yield* Effect.addFinalizer(() => Effect.promise(() => server.dispose()))
  const request = (input?: unknown, headers: Record<string, string> = {}) => Effect.promise(() => server.handler(new Request(
    "http://127.0.0.1" + endpoint + (input === undefined ? "?id=" + encodeURIComponent(id) : ""),
    { method: input === undefined ? "GET" : "POST", headers: { authorization, ...headers,
      ...(input === undefined ? {} : { "content-type": "application/json" }) },
      body: input === undefined ? undefined : JSON.stringify(input) },
  )))
  const before = [config, original, keyFile].map((file) => fs.readFileSync(file))
  const unchanged = () => {
    for (const [index, file] of [config, original, keyFile].entries()) expect(fs.readFileSync(file)).toEqual(before[index])
  }
  return { id, integrationID, original, config, pools, inheritedProvider, request, unchanged }
})

const inheritedEnv = <A, E, R>(file: string, action: () => Effect.Effect<A, E, R>) =>
  withEnv({ OPENCODE_CONFIG: file, CATHORIZON_INHERITED_CONFIG: file }, action)

for (const id of ["xingchi", "freegg", "agentrouter", "agentrouter-gemini"]) {
  it.live(`changes and restores only the ${id} key while keeping both JSONC files byte-identical`, () =>
    Effect.gen(function* () {
      const state = yield* fixture(id)
      const credentials = yield* Credential.Service
      const integrations = yield* Integration.Service
      const previous = yield* credentials.create({ integrationID: state.integrationID,
        label: "Existing fixture account", value: Credential.Key.make({ type: "key", key: "fixture-previous-key" }) })
      const before = yield* credentials.list(state.integrationID)
      yield* inheritedEnv(state.original, () => Effect.gen(function* () {
        const initial = yield* state.request()
        expect(initial.status).toBe(200)
        expect(yield* Effect.promise(() => initial.json())).toMatchObject({ provider: { keyOverridden: false, canRestore: false } })
        const response = yield* state.request({ id, apiKey: editorKey })
        expect(response.status).toBe(200)
        const body = yield* Effect.promise(() => response.json())
        expect(body).toEqual({ ok: true, restored: false,
          provider: { id, apiKeyPresent: true, keyOverridden: true, canRestore: true, keyPoolConfigured: false } })
        for (const secret of [editorKey, configuredKey, "fixture-previous-key", "fixture-header-secret"]) {
          expect(JSON.stringify(body)).not.toContain(secret)
        }
        const connection = yield* integrations.connection.active(state.integrationID)
        const value = yield* integrations.connection.resolve(connection!)
        expect(value).toMatchObject({ type: "key", key: editorKey })
        const model = yield* ModelResolver.fromCatalogModel({
          ...Model.Info.default(Provider.ID.make(id), Model.ID.make("exact")),
          package: "@opencode/ai/providers/openai/responses",
          settings: { ...state.inheritedProvider.settings, reasoningEffort: "high", maxTokens: 64000 },
        }, value)
        expect(model.route.endpoint.baseURL).toBe(state.inheritedProvider.settings.baseURL)
        const headers = yield* model.route.auth.apply({
          request: ai.request({ model, prompt: "Fixture; no network or model call" }),
          method: "POST", url: state.inheritedProvider.settings.baseURL + "/responses",
          headers: Headers.empty, body: "{}",
        })
        expect(headers.authorization).toBe("Bearer " + editorKey)
        state.unchanged()
        const restored = yield* state.request({ id, restore: true })
        expect(restored.status).toBe(200)
        expect(yield* Effect.promise(() => restored.json())).toMatchObject({ restored: true, provider: { keyOverridden: false, canRestore: false } })
        expect(yield* credentials.list(state.integrationID)).toEqual(before)
        expect((yield* integrations.connection.active(state.integrationID))?.type).toBe("credential")
        expect((yield* credentials.list(state.integrationID)).at(-1)?.id).toBe(previous.id)
        state.unchanged()
      }))
    }),
  )
}

it.live("requires authentication and same origin before reading or mutating key state", () => Effect.gen(function* () {
  const state = yield* fixture("xingchi")
  const credentials = yield* Credential.Service
  const before = yield* credentials.list(state.integrationID)
  yield* inheritedEnv(state.original, () => Effect.gen(function* () {
    for (const input of [undefined, { id: state.id, apiKey: editorKey }]) {
      for (const [headers, expected] of [[{ authorization: "" }, 401], [{ origin: "https://foreign.example.test" }, 403],
        [{ "sec-fetch-site": "cross-site" }, 403]] as const) {
        expect((yield* state.request(input, headers)).status).toBe(expected)
      }
    }
    expect(yield* credentials.list(state.integrationID)).toEqual(before)
    state.unchanged()
  }))
}))

it.live("preserves the full editor credential across repeated key-only saves and restores it exactly", () => Effect.gen(function* () {
  const state = yield* fixture("xingchi")
  const credentials = yield* Credential.Service
  yield* CathorizonProviderCredentials.sync(state.id, "fixture-full-editor-key")
  const original = (yield* credentials.list(state.integrationID)).at(-1)!
  const before = yield* credentials.list(state.integrationID)
  yield* inheritedEnv(state.original, () => Effect.gen(function* () {
    for (const key of [editorKey, "fixture-rotated-key"]) {
      expect((yield* state.request({ id: state.id, apiKey: key })).status).toBe(200)
      expect(yield* credentials.get(original.id)).toEqual(original)
      const selected = (yield* credentials.list(state.integrationID)).at(-1)!
      expect(selected.id).not.toBe(original.id)
      expect(selected.value).toMatchObject({ type: "key", key })
    }
    expect((yield* credentials.list(state.integrationID)).length).toBe(2)
    expect((yield* state.request({ id: state.id, restore: true })).status).toBe(200)
    expect(yield* credentials.list(state.integrationID)).toEqual(before)
    state.unchanged()
  }))
}))

it.live("refuses incomplete updates, references, unknown IDs and extra provider fields without changing credentials", () => Effect.gen(function* () {
  const state = yield* fixture("agentrouter")
  const credentials = yield* Credential.Service
  yield* inheritedEnv(state.original, () => Effect.gen(function* () {
    for (const input of [{ id: state.id }, { id: state.id, apiKey: "" }, { id: state.id, apiKey: "{env:KEY}" },
      { id: state.id, apiKey: "{file:relative-key.txt}" }, { id: state.id, apiKey: "fixture\r\nkey" },
      { id: state.id, apiKey: editorKey, restore: true }, { id: state.id, apiKey: editorKey, models: [] },
      { id: state.id, apiKey: "x".repeat(8193) }]) {
      const response = yield* state.request(input)
      expect(response.status).toBe(400)
      expect(yield* credentials.list(state.integrationID)).toEqual([])
    }
    expect((yield* state.request({ id: "missing-provider", apiKey: editorKey })).status).toBe(404)
    state.unchanged()
  }))
}))

it.live("preserves an explicit multi-key pool and rejects a single-key save it would override", () => Effect.gen(function* () {
  const state = yield* fixture("freegg")
  const credentials = yield* Credential.Service
  fs.writeFileSync(state.pools, JSON.stringify({ freegg: ["fixture-pool-first", "fixture-pool-second"] }))
  const before = fs.readFileSync(state.pools)
  yield* inheritedEnv(state.original, () => Effect.gen(function* () {
    const response = yield* state.request({ id: state.id, apiKey: editorKey })
    expect(response.status).toBe(409)
    const body = yield* Effect.promise(() => response.json())
    expect(body).toMatchObject({ ok: false, error: { code: "key_pool_configured" } })
    expect(JSON.stringify(body)).not.toContain("fixture-pool-")
    expect(yield* credentials.list(state.integrationID)).toEqual([])
    expect(fs.readFileSync(state.pools)).toEqual(before)
    state.unchanged()
  }))
}))

it.live("restores the original file reference without copying or resolving it into a credential", () => Effect.gen(function* () {
  const state = yield* fixture("agentrouter")
  const credentials = yield* Credential.Service
  const reference = "{file:fixture-key-reference.txt}"
  const inherited = { providers: { agentrouter: { ...state.inheritedProvider,
    settings: { ...state.inheritedProvider.settings, apiKey: reference } } } }
  fs.writeFileSync(state.original, "// reference fixture\n" + JSON.stringify(inherited) + "\n")
  const before = fs.readFileSync(state.original)
  yield* inheritedEnv(state.original, () => Effect.gen(function* () {
    expect((yield* state.request({ id: state.id, apiKey: editorKey })).status).toBe(200)
    expect((yield* credentials.list(state.integrationID)).at(-1)?.value).toMatchObject({ type: "key", key: editorKey })
    const restored = yield* state.request({ id: state.id, restore: true })
    expect(restored.status).toBe(200)
    expect(yield* credentials.list(state.integrationID)).toEqual([])
    expect(GambiarraCustomProviders.list().providers.find((provider) => provider.id === state.id)?.apiKey).toBe(reference)
    expect(fs.readFileSync(state.original)).toEqual(before)
  }))
}))

it.live("reports credential write failures with a sanitized error and intact configurations", () => Effect.gen(function* () {
  const credentials = yield* Credential.Service
  const broken = Credential.Service.of({ ...credentials,
    create: () => Effect.die(new Error("fixture-private-credential-error")) })
  const state = yield* fixture("xingchi", broken)
  yield* inheritedEnv(state.original, () => Effect.gen(function* () {
    const response = yield* state.request({ id: state.id, apiKey: editorKey })
    expect(response.status).toBe(500)
    const body = yield* Effect.promise(() => response.json())
    expect(body).toMatchObject({ ok: false, error: { code: "credential_sync_failed" } })
    expect(JSON.stringify(body)).not.toContain(editorKey)
    expect(JSON.stringify(body)).not.toContain("fixture-private-credential-error")
    expect(yield* credentials.list(state.integrationID)).toEqual([])
    state.unchanged()
  }))
}))
