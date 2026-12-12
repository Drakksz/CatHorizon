import fs from "node:fs/promises"
import syncFs from "node:fs"
import os from "node:os"
import path from "node:path"
import { expect } from "bun:test"
import { CathorizonProviderCredentials } from "@opencode/core/cathorizon-provider-credentials"
import { Credential } from "@opencode/core/credential"
import { GambiarraCustomProviders } from "@opencode/core/gambiarra-custom-providers"
import { Integration } from "@opencode/core/integration"
import { Global } from "@opencode/util/global"
import { Effect, Layer } from "effect"
import { HttpRouter, HttpServer } from "effect/http"
import { testEffect } from "../../core/test/lib/effect"
import { withEnv } from "../../core/test/fixture/env"
import { PluginTestLayer } from "../../core/test/plugin/fixture"
import { GambiarraMarketplaceLayer } from "../src/handlers/gambiarra-marketplace"

const tempRoot = path.resolve(os.tmpdir())
const resolvedConfig = path.resolve(Global.Path.config)
const resolvedData = path.resolve(Global.Path.data)
const testRoot = process.env.CATHORIZON_CURRENT_TEST_ROOT
const offlineGuard = (globalThis as typeof globalThis & {
  __currentIntegrationAudit?: { installed: string[] }
}).__currentIntegrationAudit
function inside(directory: string, file: string) {
  const relative = path.relative(path.resolve(directory), path.resolve(file))
  return relative !== "" && relative !== ".." && !relative.startsWith(".." + path.sep) && !path.isAbsolute(relative)
}
if (
  !testRoot || !inside(testRoot, tempRoot) || !offlineGuard?.installed.includes("fetch") ||
  !process.env.XDG_CONFIG_HOME ||
  !process.env.XDG_DATA_HOME ||
  !inside(testRoot, resolvedConfig) || !inside(testRoot, resolvedData) ||
  !inside(process.env.XDG_CONFIG_HOME, resolvedConfig) ||
  !inside(process.env.XDG_DATA_HOME, resolvedData)
) {
  throw new Error("Provider editor HTTP tests require isolated temporary XDG_CONFIG_HOME and XDG_DATA_HOME")
}

const it = testEffect(PluginTestLayer)
type PublicProvider = Omit<GambiarraCustomProviders.CustomProviderRecord, "apiKey" | "apiKeys" | "headers"> & {
  apiKeyPresent: boolean
  apiKeysConfigured: boolean
  headerNames: string[]
}
const responseBody = (response: Response) => Effect.promise(() => response.json() as Promise<{
  ok: boolean; providers: PublicProvider[]; provider: PublicProvider
}>)

const legacyFixture = Effect.fn(function* (id = "xingchi") {
  const credentials = yield* Credential.Service
  const config = GambiarraCustomProviders.configFilePath()
  const inherited = path.join(path.dirname(Global.Path.config), "legacy-inherited.jsonc")
  const pool = path.join(Global.Path.data, "custom-provider-keys.json")
  const files = [config, inherited, pool]
  const preimages = files.map((file) => syncFs.existsSync(file) ? syncFs.readFileSync(file) : undefined)
  yield* Effect.addFinalizer(() => Effect.sync(() => {
    for (const [index, file] of files.entries()) {
      if (preimages[index] !== undefined) syncFs.writeFileSync(file, preimages[index]!)
      else if (syncFs.existsSync(file)) syncFs.unlinkSync(file)
    }
  }))
  syncFs.mkdirSync(path.dirname(config), { recursive: true })
  syncFs.mkdirSync(Global.Path.data, { recursive: true })
  syncFs.writeFileSync(config, '// local fixture\n{"providers":{},"instructions":["Preserve this option."]}\n')
  if (syncFs.existsSync(pool)) syncFs.unlinkSync(pool)
  const entry = {
    name: "Imported fixture provider",
    package: "@opencode/ai/providers/openai/responses",
    settings: { apiKey: "legacy-private-key", baseURL: "https://provider.example.test/v1", timeout: 12345 },
    headers: { authorization: "Bearer legacy-private-header", "X-Custom": "legacy-custom-header" },
    models: { reasoner: {
      name: "Fixture reasoner", package: "@opencode/ai/providers/openai/responses",
      settings: { reasoningEffort: "high", reasoningSummary: "auto", unknown: { keep: ["future", 3] } },
      headers: { "X-Model": "legacy-model-header" },
      body: { future: [1, { keep: true }] },
      capabilities: { tools: false, input: ["text", "image", "audio"], output: ["text", "audio"] },
      limit: { context: 128000, output: 64000, input: 120000 },
      variants: [{ id: "future-variant", settings: { reasoningEffort: "future" } }],
    }, other: { name: "Other model" } },
  }
  syncFs.writeFileSync(inherited, "// imported fixture: must stay byte-identical\n" + JSON.stringify({ providers: { [id]: entry } }) + "\n")
  const original = syncFs.readFileSync(inherited)
  const server = HttpRouter.toWebHandler(GambiarraMarketplaceLayer.pipe(
    HttpRouter.provideRequest(Layer.succeed(Credential.Service, credentials)),
    Layer.provide(HttpServer.layerServices),
  ), { disableLogger: true })
  yield* Effect.addFinalizer(() => Effect.promise(() => server.dispose()))
  const request = (body?: unknown) => Effect.promise(() => server.handler(new Request(
    "http://127.0.0.1/_larpcode/custom-providers",
    { method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? {} : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body) },
  )))
  return { id, config, inherited, pool, entry, original, request }
})

function redacted(body: unknown, ...additional: string[]) {
  const serialized = JSON.stringify(body)
  for (const secret of ["legacy-private-key", "legacy-private-header", "legacy-custom-header", "legacy-model-header", ...additional]) {
    expect(serialized.includes(secret)).toBe(false)
  }
  expect(serialized.includes(Global.Path.config)).toBe(false)
  expect(serialized.includes('"apiKey":')).toBe(false)
  expect(serialized.includes('"apiKeys":')).toBe(false)
  expect(serialized.includes('"headers":')).toBe(false)
  expect(serialized.includes('"configPath":')).toBe(false)
}

it.live("redacts GET and POST while preserving all model summaries, hidden headers and imported options", () => Effect.gen(function* () {
  const state = yield* legacyFixture()
  const credentials = yield* Credential.Service
  const integrationID = Integration.ID.make(state.id)
  yield* CathorizonProviderCredentials.sync(state.id, "legacy-canonical-key")
  const selected = (yield* credentials.list(integrationID)).at(-1)!
  const account = yield* credentials.create({ integrationID, label: "Other account", activate: false,
    value: Credential.Key.make({ type: "key", key: "legacy-other-account" }) })
  const before = yield* credentials.list(integrationID)
  yield* withEnv({ OPENCODE_CONFIG: state.inherited, CATHORIZON_INHERITED_CONFIG: state.inherited }, () => Effect.gen(function* () {
    const listed = yield* state.request()
    expect(listed.status).toBe(200)
    const body = yield* responseBody(listed)
    redacted(body, "legacy-canonical-key", "legacy-other-account")
    expect(body).toMatchObject({ ok: true, providers: [{ id: state.id, apiKeyPresent: true, apiKeysConfigured: false,
      headerNames: ["authorization", "X-Custom"], models: [{ id: "reasoner", name: "Fixture reasoner",
        package: state.entry.package, context: 128000, output: 64000, tools: false, vision: true }, { id: "other" }] }] })
    const response = yield* state.request({ ...body.providers[0], name: "Renamed through old client", apiKey: undefined, apiKeys: undefined })
    expect(response.status).toBe(200)
    const saved = yield* responseBody(response)
    redacted(saved, "legacy-canonical-key", "legacy-other-account")
    expect(saved.provider.models).toEqual(body.providers[0].models)
    expect(saved.provider.headerNames).toEqual(body.providers[0].headerNames)
    expect(yield* credentials.list(integrationID)).toEqual(before)
    expect(yield* credentials.get(account.id)).toEqual(account)
    expect((yield* credentials.list(integrationID)).at(-1)?.id).toBe(selected.id)
    expect(syncFs.readFileSync(state.inherited)).toEqual(state.original)
    const local = JSON.parse(syncFs.readFileSync(state.config, "utf8").replace(/^\/\/ local fixture\r?\n/, ""))
    expect(local.instructions).toEqual(["Preserve this option."])
    expect(local.providers[state.id].models.reasoner).not.toHaveProperty("settings")
    const effective = GambiarraCustomProviders.list().providers[0]!
    expect(effective.apiKey).toBe(state.entry.settings.apiKey)
    expect(effective.headers).toEqual(state.entry.headers)
    expect(effective.package).toBe(state.entry.package)
    expect(effective.models).toEqual(body.providers[0].models)
    const partial = yield* state.request({ id: state.id, name: "Name-only update" })
    expect(partial.status).toBe(200)
    expect(GambiarraCustomProviders.list().providers[0]!.models).toEqual(effective.models)
    expect(GambiarraCustomProviders.list().providers[0]!.headers).toEqual(effective.headers)
    expect(yield* credentials.list(integrationID)).toEqual(before)
  }))
}))

it.live("preserves an omitted pool and selected accounts and accepts explicit replacement and reset", () => Effect.gen(function* () {
  const state = yield* legacyFixture("freegg")
  const credentials = yield* Credential.Service
  const integrationID = Integration.ID.make(state.id)
  const provider = { id: state.id, name: "Pool fixture", baseURL: state.entry.settings.baseURL,
    package: state.entry.package, apiKey: "legacy-pool-first", apiKeys: ["legacy-pool-first", "legacy-pool-second"],
    headers: state.entry.headers, models: [{ id: "reasoner", tools: false, vision: true }] }
  GambiarraCustomProviders.upsert(provider)
  yield* CathorizonProviderCredentials.sync(state.id, provider.apiKey)
  const user = yield* credentials.create({ integrationID, label: "Selected user", value: Credential.Key.make({ type: "key", key: "legacy-user-choice" }) })
  const before = yield* credentials.list(integrationID)
  const poolBefore = syncFs.readFileSync(state.pool)
  const response = yield* state.request({ id: state.id, name: "Preserve pool" })
  expect(response.status).toBe(200)
  const body = yield* responseBody(response)
  redacted(body, ...provider.apiKeys, "legacy-user-choice")
  expect(body.provider).toMatchObject({ apiKeyPresent: true, apiKeysConfigured: true, headerNames: ["authorization", "X-Custom"] })
  expect(syncFs.readFileSync(state.pool)).toEqual(poolBefore)
  expect(yield* credentials.list(integrationID)).toEqual(before)
  expect((yield* credentials.list(integrationID)).at(-1)?.id).toBe(user.id)
  const replacement = "legacy-explicit-new-key"
  const replaced = yield* state.request({ id: state.id, apiKey: replacement })
  expect(replaced.status).toBe(200)
  redacted(yield* Effect.promise(() => replaced.json()), replacement)
  expect(GambiarraCustomProviders.list().providers[0]!.apiKey).toBe(replacement)
  expect(GambiarraCustomProviders.getApiKeys(state.id)).toEqual([])
  expect((yield* credentials.list(integrationID)).at(-1)?.value).toMatchObject({ type: "key", key: replacement })
  expect(yield* credentials.get(user.id)).toEqual(user)
  const cleared = yield* state.request({ id: state.id, apiKey: "" })
  expect(cleared.status).toBe(200)
  redacted(yield* Effect.promise(() => cleared.json()), replacement)
  expect(GambiarraCustomProviders.list().providers[0]!.apiKey).toBe("")
  expect((yield* credentials.list(integrationID)).at(-1)).toEqual(user)
}))

it.live("omits URL secrets and preserves the original URL when an old client round-trips the public summary", () => Effect.gen(function* () {
  const state = yield* legacyFixture()
  const endpoint = "https://fixture-user:legacy-url-secret@provider.example.test/v1?key=legacy-query-secret#legacy-fragment"
  syncFs.writeFileSync(state.config, JSON.stringify({ providers: { [state.id]: { ...state.entry,
    settings: { ...state.entry.settings, baseURL: endpoint } } } }))
  const response = yield* state.request()
  const body = yield* responseBody(response)
  redacted(body, "fixture-user", "legacy-url-secret", "legacy-query-secret", "legacy-fragment")
  expect(body.providers[0].baseURL).toBe("https://provider.example.test/v1")
  const saved = yield* state.request({ ...body.providers[0], name: "Public URL unchanged" })
  expect(saved.status).toBe(200)
  redacted(yield* Effect.promise(() => saved.json()), "legacy-url-secret", "legacy-query-secret", "legacy-fragment")
  expect(GambiarraCustomProviders.list().providers[0]!.baseURL).toBe(endpoint)
}))

it.live("keeps local unknown settings, arrays, model protocols and header values on a name-only save", () => Effect.gen(function* () {
  const state = yield* legacyFixture()
  const localProvider = { ...state.entry, settings: { ...state.entry.settings, optionsForFuture: ["unknown", { untouched: true }] },
    models: { ...state.entry.models, reasoner: { ...state.entry.models.reasoner,
      package: "@opencode/ai/providers/anthropic", compatibility: { maxTokensField: "max_completion_tokens" } } } }
  syncFs.writeFileSync(state.config, JSON.stringify({ providers: { [state.id]: localProvider }, keep: [1, 2, 3] }))
  const response = yield* state.request({ id: state.id, name: "Only rename" })
  expect(response.status).toBe(200)
  redacted(yield* responseBody(response))
  const stored = JSON.parse(syncFs.readFileSync(state.config, "utf8"))
  expect(stored.keep).toEqual([1, 2, 3])
  expect(stored.providers[state.id].headers).toEqual(localProvider.headers)
  expect(stored.providers[state.id].settings).toEqual(localProvider.settings)
  expect(stored.providers[state.id].settings.optionsForFuture).toEqual(localProvider.settings.optionsForFuture)
  expect(stored.providers[state.id].models.reasoner.settings).toEqual(localProvider.models.reasoner.settings)
  expect(stored.providers[state.id].models.reasoner.body).toEqual(localProvider.models.reasoner.body)
  const capabilities = stored.providers[state.id].models.reasoner.capabilities
  expect(capabilities.tools).toBe(false)
  expect(new Set(capabilities.input)).toEqual(new Set(localProvider.models.reasoner.capabilities.input))
  expect(capabilities.output).toEqual(localProvider.models.reasoner.capabilities.output)
  expect(stored.providers[state.id].models.reasoner.variants).toEqual(localProvider.models.reasoner.variants)
  expect(stored.providers[state.id].models.reasoner.compatibility).toEqual(localProvider.models.reasoner.compatibility)
  expect(stored.providers[state.id].models.reasoner.package).toBe(localProvider.models.reasoner.package)
}))

it.live("returns sanitized validation errors and preserves state for malformed fields or unavailable configuration", () => Effect.gen(function* () {
  const state = yield* legacyFixture()
  syncFs.writeFileSync(state.config, JSON.stringify({ providers: { [state.id]: state.entry } }))
  const before = syncFs.readFileSync(state.config)
  for (const input of [{ id: state.id, apiKey: ["legacy-untrusted-key"] }, { id: state.id, apiKeys: [null, "legacy-untrusted-key"] },
    { id: state.id, models: { invalid: [] } }, { id: state.id, models: [{ settings: { secret: "legacy-untrusted-key" } }] },
    { id: state.id, headers: ["legacy-untrusted-key"] }, { id: "legacy-invalid-\nprivate-id", apiKey: "legacy-untrusted-key" }]) {
    const response = yield* state.request(input)
    expect(response.status).toBe(400)
    redacted(yield* Effect.promise(() => response.json()), "legacy-untrusted-key", "private-id")
    expect(syncFs.readFileSync(state.config)).toEqual(before)
  }
  const invalidUrl = yield* state.request({ id: state.id, baseURL: "invalid-legacy-private-url", apiKey: "legacy-untrusted-key" })
  expect(invalidUrl.status).toBe(400)
  redacted(yield* Effect.promise(() => invalidUrl.json()), "legacy-untrusted-key", "invalid-legacy-private-url")
  expect(syncFs.readFileSync(state.config)).toEqual(before)
  syncFs.rmSync(state.config)
  syncFs.mkdirSync(state.config)
  yield* Effect.addFinalizer(() => Effect.sync(() => syncFs.rmdirSync(state.config)))
  for (const input of [undefined, { id: state.id, name: "Unchanged" }]) {
    const response = yield* state.request(input)
    expect(response.status).toBe(400)
    redacted(yield* Effect.promise(() => response.json()))
    expect(syncFs.statSync(state.config).isDirectory()).toBe(true)
  }
}))

it.live("preserves an omitted editor key and clears it only when a full provider POST explicitly sends an empty apiKey", () =>
  withEnv({ CATHORIZON_AUTH01_FIXTURE_KEY: "environment-fixture-key" }, () =>
    Effect.gen(function* () {
      const credentials = yield* Credential.Service
      const integrations = yield* Integration.Service
      const integrationID = Integration.ID.make("freegg")
      yield* integrations.transform((editor) => {
        editor.method.update({
          integrationID,
          method: { type: "env", names: ["CATHORIZON_AUTH01_FIXTURE_KEY"] },
        })
      })
      const file = GambiarraCustomProviders.configFilePath()
      yield* Effect.promise(async () => {
        await fs.mkdir(path.dirname(file), { recursive: true })
        await fs.writeFile(file, "{}\n")
      })
      const provider = {
        id: "freegg",
        name: "Fixture FreeGG",
        apiKey: "editor-fixture-key",
        baseURL: "https://editor.example.test/v1",
        package: "@opencode/ai/providers/openai-compatible",
        models: [{ id: "fixture-model" }],
      }
      const server = HttpRouter.toWebHandler(
        GambiarraMarketplaceLayer.pipe(
          HttpRouter.provideRequest(Layer.succeed(Credential.Service, credentials)),
          Layer.provide(HttpServer.layerServices),
        ),
      )
      yield* Effect.addFinalizer(() => Effect.promise(() => server.dispose()))
      const post = (body: unknown) => Effect.promise(() => server.handler(new Request(
        "http://127.0.0.1/_larpcode/custom-providers",
        { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) },
      )))

      const saved = yield* post(provider)
      expect(saved.status).toBe(200)
      expect(yield* Effect.promise(() => saved.json())).toMatchObject({ ok: true })
      const editorCredential = (yield* credentials.list(integrationID)).at(-1)!
      expect(editorCredential).toMatchObject({
        label: "CatHorizon provider editor",
        value: { type: "key", key: provider.apiKey, metadata: { cathorizonProviderEditor: true } },
      })
      expect(yield* integrations.connection.active(integrationID)).toMatchObject({
        type: "credential", id: editorCredential.id,
      })

      const preserved = yield* post({ ...provider, apiKey: undefined })
      expect(preserved.status).toBe(200)
      expect(yield* Effect.promise(() => preserved.json())).toMatchObject({ ok: true, provider: { apiKeyPresent: true } })
      expect((yield* credentials.list(integrationID)).at(-1)).toEqual(editorCredential)

      const cleared = yield* post({ ...provider, apiKey: "" })
      expect(cleared.status).toBe(200)
      const publicBody = yield* Effect.promise(() => cleared.json())
      expect(publicBody).toMatchObject({ ok: true, provider: { apiKeyPresent: false } })
      expect(publicBody).not.toHaveProperty("provider.apiKey")
      const config = JSON.parse(yield* Effect.promise(() => fs.readFile(file, "utf8")))
      expect(config.providers.freegg.settings.apiKey).toBe("")
      expect(yield* credentials.list(integrationID)).toEqual([])
      const connection = yield* integrations.connection.active(integrationID)
      expect(connection).toEqual({ type: "env", name: "CATHORIZON_AUTH01_FIXTURE_KEY" })
      expect(yield* integrations.connection.resolve(connection!)).toEqual(
        Credential.Key.make({ type: "key", key: "environment-fixture-key" }),
      )
      expect(process.env.CATHORIZON_AUTH01_FIXTURE_KEY).toBe("environment-fixture-key")
    }),
  ),
)

for (const operation of ["create", "remove"] as const) {
  it.live(`returns an HTTP error when editor credential ${operation} fails after local config persistence`, () =>
    Effect.gen(function* () {
      const credentials = yield* Credential.Service
      const file = GambiarraCustomProviders.configFilePath()
      yield* Effect.promise(async () => {
        await fs.mkdir(path.dirname(file), { recursive: true })
        await fs.writeFile(file, "{}\n")
      })
      const provider = {
        id: "freegg",
        name: "Fixture FreeGG",
        apiKey: "editor-fixture-key",
        baseURL: "https://editor.example.test/v1",
        package: "@opencode/ai/providers/openai-compatible",
        models: [{ id: "fixture-model" }],
      }
      if (operation === "remove") {
        GambiarraCustomProviders.upsert(provider)
        yield* CathorizonProviderCredentials.sync(provider.id, provider.apiKey)
      }
      const broken = Credential.Service.of({
        ...credentials,
        [operation]: () => Effect.die(new Error("private-credential-error")),
      })
      const server = HttpRouter.toWebHandler(
        GambiarraMarketplaceLayer.pipe(
          HttpRouter.provideRequest(Layer.succeed(Credential.Service, broken)),
          Layer.provide(HttpServer.layerServices),
        ),
      )
      yield* Effect.addFinalizer(() => Effect.promise(() => server.dispose()))
      const response = yield* Effect.promise(() => server.handler(new Request(
        `http://127.0.0.1/_larpcode/custom-providers${operation === "remove" ? "/remove" : ""}`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(operation === "remove" ? { id: provider.id } : provider),
        },
      )))
      expect(response.status).toBe(500)
      const body = yield* Effect.promise(() => response.json())
      expect(body).toMatchObject({ ok: false, error: {
        code: operation === "remove" ? "credential_restore_failed" : "credential_sync_failed",
      } })
      expect(JSON.stringify(body)).not.toContain("private-credential-error")
      expect(JSON.stringify(body)).not.toContain(provider.apiKey)
      const persisted = JSON.parse(yield* Effect.promise(() => fs.readFile(file, "utf8")))
      expect(Boolean(persisted.providers?.freegg)).toBe(operation === "create")
      if (operation === "create") expect(yield* credentials.list(Integration.ID.make(provider.id))).toEqual([])
      else yield* CathorizonProviderCredentials.restore(provider.id)
    }),
  )
}
