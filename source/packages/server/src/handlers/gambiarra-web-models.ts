import { Effect } from "effect"
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"
import {
  closeWebModelLogin,
  disconnectWebModel,
  getWebModelsStatusFresh,
  startWebModelLogin,
  testWebModelProvider,
  verifyWebModelLogin,
} from "@opencode/core/web-models/manager"
import { isWebModelProviderId, type WebModelProviderId } from "@opencode/core/web-models/types"
import { larpcodePreflight } from "./larpcode-reset"

function jsonError(status: number, code: string, message: string) {
  return HttpServerResponse.jsonUnsafe({ ok: false, error: { code, message } }, { status })
}

function readProviderFromBody(request: HttpServerRequest.HttpServerRequest) {
  return Effect.gen(function* () {
    const parsed = yield* Effect.result(request.json)
    if (parsed._tag === "Failure") return undefined
    const val = parsed.success
    if (!val || typeof val !== "object" || Array.isArray(val)) return undefined
    const raw = (val as Record<string, unknown>).provider
    if (typeof raw !== "string" || !isWebModelProviderId(raw)) return undefined
    return raw as WebModelProviderId
  })
}

export const GambiarraWebModelsLayer = HttpRouter.use((router) =>
  Effect.gen(function* () {
    const routes = [
      "/_larpcode/web-models/status",
      "/_larpcode/web-models/login",
      "/_larpcode/web-models/verify",
      "/_larpcode/web-models/close-browser",
      "/_larpcode/web-models/disconnect",
      "/_larpcode/web-models/test",
    ] as const

    for (const route of routes) {
      yield* router.add("OPTIONS", route, larpcodePreflight)
    }

    yield* router.add(
      "GET",
      "/_larpcode/web-models/status",
      Effect.gen(function* () {
        const status = yield* Effect.promise(() => getWebModelsStatusFresh())
        return HttpServerResponse.jsonUnsafe({ ok: true, ...status })
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/web-models/login",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const provider = yield* readProviderFromBody(request)
        if (!provider) return jsonError(400, "invalid_provider", "Provedor Web Model inválido.")
        const res = yield* Effect.promise(() => startWebModelLogin(provider))
        if (!res.ok) return jsonError(400, "browser_error", res.error ?? "Falha ao abrir navegador integrado.")
        return HttpServerResponse.jsonUnsafe({ ok: true, ...res.status })
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/web-models/verify",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const provider = yield* readProviderFromBody(request)
        if (!provider) return jsonError(400, "invalid_provider", "Provedor Web Model inválido.")
        const res = yield* Effect.promise(() => verifyWebModelLogin(provider))
        return HttpServerResponse.jsonUnsafe({
          ok: res.ok,
          connected: res.connected,
          accountLabel: res.accountLabel,
          error: res.error ? { code: "not_connected", message: res.error } : undefined,
          ...res.status,
        })
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/web-models/close-browser",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const provider = yield* readProviderFromBody(request)
        if (!provider) return jsonError(400, "invalid_provider", "Provedor Web Model inválido.")
        const res = yield* Effect.promise(() => closeWebModelLogin(provider))
        return HttpServerResponse.jsonUnsafe({ ok: true, ...res.status })
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/web-models/disconnect",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const provider = yield* readProviderFromBody(request)
        if (!provider) return jsonError(400, "invalid_provider", "Provedor Web Model inválido.")
        const res = yield* Effect.promise(() => disconnectWebModel(provider))
        return HttpServerResponse.jsonUnsafe({ ok: true, ...res.status })
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/web-models/test",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const provider = yield* readProviderFromBody(request)
        if (!provider) return jsonError(400, "invalid_provider", "Provedor Web Model inválido.")
        const res = yield* Effect.promise(() => testWebModelProvider(provider))
        return HttpServerResponse.jsonUnsafe({
          ok: res.ok,
          reply: res.reply,
          error: res.error ? { code: "test_failed", message: res.error } : undefined,
          ...res.status,
        })
      }),
    )
  }),
)
