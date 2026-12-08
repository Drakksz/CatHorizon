import fs from "node:fs/promises"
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
if (
  !process.env.XDG_CONFIG_HOME ||
  !process.env.XDG_DATA_HOME ||
  !resolvedConfig.startsWith(tempRoot + path.sep) ||
  !resolvedData.startsWith(tempRoot + path.sep)
) {
  throw new Error("Provider editor HTTP tests require isolated temporary XDG_CONFIG_HOME and XDG_DATA_HOME")
}

const it = testEffect(PluginTestLayer)

it.live("clears editor credentials and restores environment auth when a full provider POST omits apiKey", () =>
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

      const cleared = yield* post({ ...provider, apiKey: undefined })
      expect(cleared.status).toBe(200)
      expect(yield* Effect.promise(() => cleared.json())).toMatchObject({ ok: true, provider: { apiKey: "" } })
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
