import { describe, expect } from "bun:test"
import { ai } from "@opencode/ai/effect"
import { Bus } from "@opencode/core/bus"
import { CathorizonProviderCredentials } from "@opencode/core/cathorizon-provider-credentials"
import { Credential } from "@opencode/core/credential"
import { Integration } from "@opencode/core/integration"
import { Model } from "@opencode/core/model"
import { ModelResolver } from "@opencode/core/model-resolver"
import { Provider } from "@opencode/core/provider"
import { Effect } from "effect"
import { Headers } from "effect/http"
import { withEnv } from "./fixture/env"
import { testEffect } from "./lib/effect"
import { PluginTestLayer } from "./plugin/fixture"

const it = testEffect(PluginTestLayer)
const label = "CatHorizon provider editor"

const setup = Effect.fn(function* (id: string) {
  const integrations = yield* Integration.Service
  const integrationID = Integration.ID.make(id)
  yield* integrations.transform((editor) => {
    editor.method.update({ integrationID, method: { type: "env", names: ["CATHORIZON_EDITOR_FIXTURE_KEY"] } })
    editor.method.update({ integrationID, method: { type: "key", label: "Fixture API key" } })
  })
  return integrationID
})

const authorization = Effect.fn(function* (integrationID: Integration.ID) {
  const integrations = yield* Integration.Service
  const connection = yield* integrations.connection.active(integrationID)
  const credential = connection ? yield* integrations.connection.resolve(connection) : undefined
  const model = yield* ModelResolver.fromCatalogModel({
    ...Model.Info.default(Provider.ID.make(integrationID), Model.ID.make("editor-fixture")),
    package: "@opencode/ai/providers/openai-compatible",
    settings: { apiKey: "configured-fixture-key", baseURL: "https://editor.example.test/v1" },
  }, credential)
  const headers = yield* model.route.auth.apply({
    request: ai.request({ model, prompt: "Fixture; no model call" }),
    method: "POST",
    url: "https://editor.example.test/v1/chat/completions",
    headers: Headers.empty,
    body: "{}",
  })
  return headers.authorization
})

describe("CatHorizon provider editor credentials", () => {
  for (const id of ["agentrouter", "xingchi", "freegg"]) {
    it.effect(`uses the ${id} editor key instead of an environment key and restores the environment`, () =>
      withEnv({ CATHORIZON_EDITOR_FIXTURE_KEY: "environment-fixture-key" }, () =>
        Effect.gen(function* () {
          const integrationID = yield* setup(id)
          const credentials = yield* Credential.Service
          const bus = yield* Bus.Service
          const events: string[] = []
          yield* bus.listen((event) => Effect.sync(() => events.push(event.type)))
          expect(yield* authorization(integrationID)).toBe("Bearer environment-fixture-key")

          yield* CathorizonProviderCredentials.sync(id, "editor-fixture-key")
          const editor = (yield* credentials.list(integrationID)).at(-1)!
          expect(editor.label).toBe(label)
          expect(yield* authorization(integrationID)).toBe("Bearer editor-fixture-key")
          expect(events).toContain(Credential.Event.Updated.type)
          expect(events).toContain(Credential.Event.Switched.type)

          yield* CathorizonProviderCredentials.sync(id, "rotated-fixture-key")
          expect((yield* credentials.list(integrationID)).map((row) => row.id)).toEqual([editor.id])
          expect(yield* authorization(integrationID)).toBe("Bearer rotated-fixture-key")

          yield* CathorizonProviderCredentials.restore(id)
          expect(yield* credentials.list(integrationID)).toEqual([])
          expect(yield* authorization(integrationID)).toBe("Bearer environment-fixture-key")
          expect(process.env.CATHORIZON_EDITOR_FIXTURE_KEY).toBe("environment-fixture-key")
        }),
      ),
    )
  }

  it.effect("preserves existing accounts and restores the exact previous selection rather than the newest account", () =>
    Effect.gen(function* () {
      const integrationID = yield* setup("xingchi")
      const credentials = yield* Credential.Service
      const older = yield* credentials.create({
        integrationID, label, value: Credential.Key.make({ type: "key", key: "older-fixture-key" }),
      })
      yield* credentials.create({
        integrationID, label: "User account", value: Credential.Key.make({ type: "key", key: "newer-fixture-key" }),
      })
      yield* credentials.activate(older.id)
      const before = yield* credentials.list(integrationID)
      yield* CathorizonProviderCredentials.sync("xingchi", "editor-fixture-key")
      yield* CathorizonProviderCredentials.sync("xingchi", "rotated-fixture-key")
      expect(yield* authorization(integrationID)).toBe("Bearer rotated-fixture-key")
      yield* CathorizonProviderCredentials.restore("xingchi")
      expect(yield* credentials.list(integrationID)).toEqual(before)
      expect(yield* authorization(integrationID)).toBe("Bearer older-fixture-key")
    }),
  )

  it.effect("keeps a later user selection when restoring an inactive editor credential", () =>
    Effect.gen(function* () {
      const integrationID = yield* setup("agentrouter")
      const credentials = yield* Credential.Service
      const first = yield* credentials.create({
        integrationID, value: Credential.Key.make({ type: "key", key: "first-fixture-key" }),
      })
      const second = yield* credentials.create({
        integrationID, value: Credential.Key.make({ type: "key", key: "second-fixture-key" }),
      })
      yield* credentials.activate(first.id)
      yield* CathorizonProviderCredentials.sync("agentrouter", "editor-fixture-key")
      yield* credentials.activate(second.id)
      yield* CathorizonProviderCredentials.restore("agentrouter")
      expect((yield* credentials.list(integrationID)).at(-1)).toEqual(second)
      expect(yield* authorization(integrationID)).toBe("Bearer second-fixture-key")

      yield* CathorizonProviderCredentials.sync("agentrouter", "next-fixture-key")
      yield* CathorizonProviderCredentials.restore("agentrouter")
      expect((yield* credentials.list(integrationID)).at(-1)).toEqual(second)
    }),
  )

  for (const key of ["", "{env:CATHORIZON_EDITOR_FIXTURE_KEY}", "{file:relative-key.txt}", "prefix-{env:KEY}"]) {
    it.effect(`does not store a literal editor credential for ${key || "an empty key"}`, () =>
      Effect.gen(function* () {
        const integrationID = yield* setup("freegg")
        const credentials = yield* Credential.Service
        yield* CathorizonProviderCredentials.sync("freegg", key)
        expect(yield* credentials.list(integrationID)).toEqual([])
        yield* CathorizonProviderCredentials.sync("freegg", "editor-fixture-key")
        yield* CathorizonProviderCredentials.sync("freegg", key)
        expect(yield* credentials.list(integrationID)).toEqual([])
      }),
    )
  }

  for (const operation of ["create", "update", "activate", "remove"] as const) {
    it.effect(`reports a ${operation} failure without reporting credential success or changing user credentials`, () =>
      Effect.gen(function* () {
        const integrationID = yield* setup("freegg")
        const credentials = yield* Credential.Service
        const user = yield* credentials.create({
          integrationID, label: "User account", value: Credential.Key.make({ type: "key", key: "user-fixture-key" }),
        })
        if (operation !== "create") yield* CathorizonProviderCredentials.sync("freegg", "editor-fixture-key")
        const broken = Credential.Service.of({
          ...credentials,
          [operation]: () => Effect.die(new Error("private-fixture-error")),
        })
        const action = operation === "remove"
          ? CathorizonProviderCredentials.restore("freegg")
          : CathorizonProviderCredentials.sync("freegg", "changed-fixture-key")
        const result = yield* action.pipe(Effect.provideService(Credential.Service, broken), Effect.result)
        expect(result._tag).toBe("Failure")
        if (result._tag === "Failure") expect(result.failure.message).not.toContain("private-fixture-error")
        expect(yield* credentials.get(user.id)).toEqual(user)
      }),
    )
  }
})
