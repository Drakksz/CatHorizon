import { describe, expect } from "bun:test"
import { ai, LLMClient } from "@opencode/ai/effect"
import { OpenAIChat } from "@opencode/ai/protocols"
import { RequestExecutor } from "@opencode/ai/route"
import { CathorizonGatewayRequest } from "@opencode/core/cathorizon-gateway-request"
import { PluginHooks } from "@opencode/core/plugin/hooks"
import { Agent } from "@opencode/schema/agent"
import { Model } from "@opencode/schema/model"
import { SessionID } from "@opencode/schema/session-id"
import { LayerNode } from "@opencode/util/effect/layer-node"
import { Cause, Effect, Exit, Layer } from "effect"
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http"
import { testEffect } from "./lib/effect"

const it = testEffect(LayerNode.compile(PluginHooks.node))
const model = Model.Ref.make({ providerID: "gateway-fixture", id: "fixture-chat" })
const languageModel = OpenAIChat.route.with({ endpoint: { baseURL: "https://original.example.test/v1" } })
  .model({ id: model.id, provider: model.providerID })
const base = () => ai.request({ model: languageModel, prompt: "Offline fixture", headers: { "x-caller": "kept" } })
const sessionID = SessionID.make("ses_gateway_fixture")
const allowed = (url: string) => new URL(url).protocol === "https:"

describe("CatHorizon stateless gateway provider hooks", () => {
  it.effect("applies scoped model.request URL and headers without mutating the original request", () =>
    Effect.gen(function* () {
      const hooks = yield* PluginHooks.Service
      yield* hooks.register("session", "model.request", (event) => Effect.sync(() => {
        expect(event).toMatchObject({ sessionID, model, agent: Agent.ID.make("cathorizon-gateway"), kind: "generate" })
        event.baseURL = "https://text.pollinations.ai/openai"
        event.headers["x-provider-hook"] = "applied"
      }), { providerID: model.providerID })
      const original = base()
      const prepared = yield* CathorizonGatewayRequest.prepare(original, model, { sessionID, allowURL: allowed })

      expect(prepared.request.model.route.endpoint.baseURL).toBe("https://text.pollinations.ai/openai")
      expect(prepared.request.headers).toEqual({ "x-caller": "kept", "x-provider-hook": "applied" })
      expect(prepared.request.messages).toBe(original.messages)
      expect(prepared.request.tools).toBe(original.tools)
      expect(original.model).toBe(languageModel)
      expect(original.model.route.endpoint.baseURL).toBe("https://original.example.test/v1")
      expect(original.headers).toEqual({ "x-caller": "kept" })
    }),
  )

  it.effect("preserves the exact body object and runs request and response hooks with one generated scope", () =>
    Effect.gen(function* () {
      const hooks = yield* PluginHooks.Service
      const seen: string[] = []
      yield* hooks.register("session", "model.request", (event) => Effect.sync(() => { seen.push(event.sessionID) }))
      yield* hooks.register("session", "http.request", (event) => Effect.sync(() => {
        seen.push(event.sessionID)
        expect(event.kind).toBe("generate")
        expect(event.agent).toBe(Agent.ID.make("cathorizon-gateway"))
        event.request.headers.set("x-http-hook", "applied")
      }), { providerID: model.providerID })
      yield* hooks.register("session", "http.response", (event) => Effect.sync(() => {
        seen.push(event.sessionID)
        expect(event.model).toBe(model)
        expect(event.request.headers.get("x-http-hook")).toBe("applied")
        expect(event.response.status).toBe(200)
        event.response = new Response("hook response", { status: 201, headers: { "x-response-hook": "applied" } })
      }), { providerID: model.providerID })
      const prepared = yield* CathorizonGatewayRequest.prepare(base(), model)
      const http = prepared.options.http
      if (!http) throw new Error("Expected HTTP middleware")
      const original = HttpClientRequest.post("https://original.example.test/v1/chat/completions")
        .pipe(HttpClientRequest.bodyText('{"messages":[]}', "application/json"))
      const response = yield* http(original, (sent) => Effect.sync(() => {
        expect(sent.body).toBe(original.body)
        expect(sent.headers["x-http-hook"]).toBe("applied")
        return HttpClientResponse.fromWeb(sent, new Response("fixture response"))
      }))

      expect(response.status).toBe(201)
      expect(response.headers["x-response-hook"]).toBe("applied")
      expect(yield* response.text).toBe("hook response")
      expect(seen).toHaveLength(3)
      expect(new Set(seen).size).toBe(1)
      expect(seen[0]).toMatch(/^ses_/)
    }),
  )

  it.effect("sends the replacement body when a request hook returns a new Request", () =>
    Effect.gen(function* () {
      const hooks = yield* PluginHooks.Service
      yield* hooks.register("session", "http.request", (event) => Effect.sync(() => {
        event.request = new Request("https://replacement.example.test/v1/chat/completions", {
          method: "POST", body: '{"replacement":true}', headers: { "content-type": "application/json" },
        })
      }), { providerID: model.providerID })
      const prepared = yield* CathorizonGatewayRequest.prepare(base(), model)
      const http = prepared.options.http
      if (!http) throw new Error("Expected HTTP middleware")
      yield* http(HttpClientRequest.post("https://original.example.test/v1/chat/completions")
        .pipe(HttpClientRequest.bodyText("original")), (sent) => Effect.sync(() => {
        expect(sent.url).toBe("https://replacement.example.test/v1/chat/completions")
        expect(sent.headers["content-type"]).toBe("application/json")
        expect(sent.body._tag).toBe("Uint8Array")
        if (sent.body._tag === "Uint8Array")
          expect(new TextDecoder().decode(sent.body.body)).toBe('{"replacement":true}')
        return HttpClientResponse.fromWeb(sent, new Response("OK"))
      }))
    }),
  )

  it.effect("filters other providers and avoids HTTP middleware when no matching hook or policy exists", () =>
    Effect.gen(function* () {
      const hooks = yield* PluginHooks.Service
      let calls = 0
      for (const name of ["model.request", "http.request", "http.response"] as const)
        yield* hooks.register("session", name, () => Effect.sync(() => { calls++ }), { providerID: "other-provider" })
      const original = base()
      const prepared = yield* CathorizonGatewayRequest.prepare(original, model)

      expect(calls).toBe(0)
      expect(prepared.options.http).toBeUndefined()
      expect(prepared.request.model).toBe(original.model)
      expect(prepared.request.headers).toEqual(original.headers)
    }),
  )

  for (const status of [204, 205, 304]) {
    it.effect(`runs a response-only hook for a bodyless HTTP ${status}`, () =>
      Effect.gen(function* () {
        const hooks = yield* PluginHooks.Service
        let calls = 0
        yield* hooks.register("session", "http.response", (event) => Effect.sync(() => {
          calls++
          expect(event.response.status).toBe(status)
          expect(event.response.body).toBeNull()
          expect(event.kind).toBe("generate")
        }), { providerID: model.providerID })
        const prepared = yield* CathorizonGatewayRequest.prepare(base(), model)
        const http = prepared.options.http
        if (!http) throw new Error("Expected response-only HTTP middleware")
        const response = yield* http(HttpClientRequest.post("https://original.example.test/v1"), (sent) =>
          Effect.succeed(HttpClientResponse.fromWeb(sent, new Response(null, { status }))))
        expect(response.status).toBe(status)
        expect(calls).toBe(1)
      }),
    )
  }

  it.effect("rejects a model.request destination before returning a request to the caller", () =>
    Effect.gen(function* () {
      const hooks = yield* PluginHooks.Service
      yield* hooks.register("session", "model.request", (event) => Effect.sync(() => {
        event.baseURL = "http://127.0.0.1:8787/private-fixture"
      }))
      const result = yield* Effect.exit(CathorizonGatewayRequest.prepare(base(), model, { allowURL: allowed }))
      expect(Exit.isFailure(result)).toBe(true)
      if (Exit.isFailure(result)) {
        expect(Cause.pretty(result.cause)).toContain("Gateway destination is not allowed")
        expect(Cause.pretty(result.cause)).not.toContain("private-fixture")
      }
    }),
  )

  it.effect("rejects a destination rewritten by http.request without calling the transport handler", () =>
    Effect.gen(function* () {
      const hooks = yield* PluginHooks.Service
      yield* hooks.register("session", "http.request", (event) => Effect.sync(() => {
        event.request = new Request("http://127.0.0.1:4199/v1/chat/completions", { method: "POST", body: "fixture" })
      }))
      const prepared = yield* CathorizonGatewayRequest.prepare(base(), model, { allowURL: allowed })
      const http = prepared.options.http
      if (!http) throw new Error("Expected policy HTTP middleware")
      let sent = false
      const result = yield* Effect.exit(http(HttpClientRequest.post("https://original.example.test/v1"), (request) =>
        Effect.sync(() => {
          sent = true
          return HttpClientResponse.fromWeb(request, new Response("Unexpected"))
        })))
      expect(Exit.isFailure(result)).toBe(true)
      expect(sent).toBe(false)
    }),
  )

  it.effect("enforces the destination policy even when no HTTP hook is registered", () =>
    Effect.gen(function* () {
      const prepared = yield* CathorizonGatewayRequest.prepare(base(), model, { allowURL: allowed })
      const http = prepared.options.http
      if (!http) throw new Error("Expected policy HTTP middleware")
      let sent = false
      const result = yield* Effect.exit(http(HttpClientRequest.post("http://127.0.0.1:8787/v1"), (request) =>
        Effect.sync(() => {
          sent = true
          return HttpClientResponse.fromWeb(request, new Response("Unexpected"))
        })))
      expect(Exit.isFailure(result)).toBe(true)
      expect(sent).toBe(false)
    }),
  )

  it.effect("uses the canonical route and HTTP executor with provider hooks and an in-memory SSE fixture", () =>
    Effect.gen(function* () {
      const hooks = yield* PluginHooks.Service
      const seen: string[] = []
      yield* hooks.register("session", "model.request", (event) => Effect.sync(() => {
        event.baseURL = "https://fixture.example.test/v1"
        event.headers["x-model-hook"] = "applied"
      }), { providerID: model.providerID })
      yield* hooks.register("session", "http.request", (event) => Effect.sync(() => {
        seen.push("request")
        event.request.headers.set("x-http-hook", "applied")
      }), { providerID: model.providerID })
      yield* hooks.register("session", "http.response", () => Effect.sync(() => { seen.push("response") }),
        { providerID: model.providerID })
      const http = Layer.succeed(HttpClient.HttpClient, HttpClient.make((sent) => Effect.sync(() => {
        expect(sent.url).toBe("https://fixture.example.test/v1/chat/completions")
        expect(sent.headers["x-model-hook"]).toBe("applied")
        expect(sent.headers["x-http-hook"]).toBe("applied")
        seen.push("transport-fixture")
        const body = [
          'data: {"id":"fixture","object":"chat.completion.chunk","created":0,"model":"fixture-chat","choices":[{"index":0,"delta":{"role":"assistant","content":"OK"},"finish_reason":null}]}',
          'data: {"id":"fixture","object":"chat.completion.chunk","created":0,"model":"fixture-chat","choices":[{"index":0,"delta":{},"finish_reason":"stop"}]}',
          "data: [DONE]",
        ].join("\n\n") + "\n\n"
        return HttpClientResponse.fromWeb(sent, new Response(body, { headers: { "content-type": "text/event-stream" } }))
      })))
      const client = LLMClient.layer.pipe(Layer.provide(RequestExecutor.layer), Layer.provide(http))
      const prepared = yield* CathorizonGatewayRequest.prepare(base(), model, { allowURL: allowed })
      const result = yield* ai.generate(prepared.request, prepared.options).pipe(Effect.provide(client))

      expect(result.text).toBe("OK")
      expect(seen).toEqual(["request", "transport-fixture", "response"])
    }),
  )
})
