export * as CathorizonGatewayRequest from "./cathorizon-gateway-request.js"

import { LanguageModel, type LLMRequest } from "@opencode/ai/effect"
import type { StreamOptions } from "@opencode/ai/route"
import type { SessionModelRequest } from "@opencode/plugin/effect/session"
import { Agent } from "@opencode/schema/agent"
import type { Model } from "@opencode/schema/model"
import { SessionID } from "@opencode/schema/session-id"
import { Effect, Stream } from "effect"
import { HttpClientRequest, HttpClientResponse } from "effect/http"
import { PluginHooks } from "./plugin/hooks.js"

export interface Options {
  readonly sessionID?: SessionID
  readonly allowURL?: (url: string) => boolean
}

/**
 * Reuse the canonical provider hooks for a stateless gateway call. The small HTTP
 * envelope matches SessionModelRequest without creating Session storage, tools or
 * retry state; the caller supplies the model and its canonical request headers.
 */
export const prepare = Effect.fn("CathorizonGatewayRequest.prepare")(function* (
  base: LLMRequest,
  model: Model.Ref,
  options: Options = {},
) {
  const hooks = yield* PluginHooks.Service
  const scope = {
    sessionID: options.sessionID ?? SessionID.create(),
    agent: Agent.ID.make("cathorizon-gateway"),
    model,
    kind: "generate" as const,
  }
  const baseURL = base.model.route.endpoint.baseURL
  const modelHook = yield* hooks.trigger("session", "model.request", {
    ...scope,
    baseURL,
    headers: { ...base.headers },
  } satisfies SessionModelRequest)
  const route = modelHook.baseURL !== undefined && modelHook.baseURL !== baseURL
    ? base.model.route.with({ endpoint: { baseURL: modelHook.baseURL } })
    : base.model.route
  if (route.endpoint.baseURL !== undefined && options.allowURL?.(route.endpoint.baseURL) === false)
    return yield* Effect.die(new Error("Gateway destination is not allowed"))
  const request: LLMRequest = {
    ...base,
    model: route === base.model.route ? base.model : LanguageModel.update(base.model, { route }),
    headers: Object.keys(modelHook.headers).length === 0 ? undefined : modelHook.headers,
  }
  const hasHttpHooks =
    (yield* hooks.has("session", "http.request", model.providerID)) ||
    (yield* hooks.has("session", "http.response", model.providerID))
  const http: StreamOptions["http"] = hasHttpHooks || options.allowURL !== undefined
    ? (req, handler) => Effect.gen(function* () {
        const original = yield* HttpClientRequest.toWeb(req)
        const before = yield* hooks.trigger("session", "http.request", { ...scope, request: original })
        // A kept Request retains the exact original body object, including streamed bodies.
        const sent = before.request === original
          ? HttpClientRequest.setBody(HttpClientRequest.fromWeb(original), req.body)
          : before.request.body
            ? HttpClientRequest.bodyUint8Array(
                HttpClientRequest.fromWeb(before.request),
                new Uint8Array(yield* Effect.promise(() => before.request.clone().arrayBuffer())),
                before.request.headers.get("content-type") ?? undefined,
              )
            : HttpClientRequest.fromWeb(before.request)
        if (options.allowURL?.(sent.url) === false)
          return yield* Effect.die(new Error("Gateway destination is not allowed"))
        const response = yield* handler(sent)
        const after = yield* hooks.trigger("session", "http.response", {
          ...scope,
          request: before.request,
          response: new Response(
            [204, 205, 304].includes(response.status) ? null : yield* Stream.toReadableStreamEffect(response.stream),
            { status: response.status, headers: response.headers },
          ),
        })
        return HttpClientResponse.fromWeb(sent, after.response)
      })
    : undefined
  return { request, options: { ...(http ? { http } : {}) } satisfies StreamOptions }
})
