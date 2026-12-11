import { Effect, Stream } from "effect"
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"
import {
  closeWebModelLogin,
  disconnectWebModel,
  getWebModelsStatusFresh,
  refreshWebModelQuota,
  resetWebModelCooldown,
  selectWebModelAccount,
  selectWebModelBrowser,
  startWebModelLogin,
  testWebModelProvider,
  verifyWebModelLogin,
} from "@opencode/core/web-models/manager"
import { isWebModelProviderId } from "@opencode/core/web-models/types"
import { ServerAuth } from "../auth"
import { authorizedRequest } from "../middleware/authorization"
import { larpcodePreflight } from "./larpcode-reset"

/** O layer valida o mesmo contrato de senha/pairing do router principal antes de cada ação. */
export const webModelActions = {
  status: getWebModelsStatusFresh,
  browser: selectWebModelBrowser,
  login: startWebModelLogin,
  verify: verifyWebModelLogin,
  close: closeWebModelLogin,
  disconnect: disconnectWebModel,
  test: testWebModelProvider,
  select: selectWebModelAccount,
  reset: resetWebModelCooldown,
  quota: refreshWebModelQuota,
}

function jsonError(status: number, code: string, message: string) {
  return HttpServerResponse.jsonUnsafe({ ok: false, error: { code, message } }, { status })
}

function bodyObject(request: HttpServerRequest.HttpServerRequest) {
  return Effect.gen(function* () {
    const length = request.headers["content-length"]
    if (length !== undefined && (!/^\d+$/.test(length) || !Number.isSafeInteger(Number(length))))
      return { error: "invalid_body" as const }
    if (length !== undefined && Number(length) > 8192) return { error: "body_too_large" as const }
    const chunks: Uint8Array[] = []
    let size = 0
    const read = yield* Effect.result(Stream.runForEach(request.stream, (chunk) => {
      size += chunk.byteLength
      if (size > 8192) return Effect.fail("body_too_large" as const)
      chunks.push(Uint8Array.from(chunk))
      return Effect.void
    }).pipe(Effect.mapError((error) => error === "body_too_large" ? error : "invalid_body" as const)))
    if (read._tag === "Failure") return { error: read.failure }
    if (length !== undefined && Number(length) !== size) return { error: "invalid_body" as const }
    try {
      const input: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks, size)))
      if (!input || typeof input !== "object" || Array.isArray(input)) return { error: "invalid_body" as const }
      return { input: input as Record<string, unknown> }
    } catch { return { error: "invalid_body" as const } }
  })
}

export const GambiarraWebModelsLayer = HttpRouter.use((router) =>
  Effect.gen(function* () {
    const auth = yield* ServerAuth.Config
    const access = Effect.gen(function* () {
      const request = yield* HttpServerRequest.HttpServerRequest
      if (ServerAuth.required(auth) && !(yield* authorizedRequest(request, auth)))
        return jsonError(401, "authentication_required", "Autenticação CatHorizon necessária.")
      if (request.headers.origin) {
        const origin = URL.parse(request.headers.origin)
        const own = new URL(request.url, `http://${request.headers.host ?? "127.0.0.1"}`)
        if (!origin || origin.origin !== own.origin) return jsonError(403, "origin_refused", "Origem recusada.")
      }
      if (request.headers["sec-fetch-site"] === "cross-site") return jsonError(403, "origin_refused", "Origem recusada.")
    })
    const actions = ["browser", "login", "verify", "close-browser", "disconnect", "test", "select-account", "reset-cooldown", "refresh-quota"] as const
    for (const action of ["status", ...actions]) yield* router.add("OPTIONS", `/_larpcode/web-models/${action}`, larpcodePreflight)

    yield* router.add("GET", "/_larpcode/web-models/status", Effect.gen(function* () {
      const denied = yield* access
      if (denied) return denied
      const result = yield* Effect.result(Effect.tryPromise(() => webModelActions.status()))
      if (result._tag === "Failure") return jsonError(500, "status_failed", "Não foi possível ler o estado dos Web Models.")
      return HttpServerResponse.jsonUnsafe({ ok: true, ...result.success })
    }))

    for (const action of actions) {
      yield* router.add("POST", `/_larpcode/web-models/${action}`, Effect.gen(function* () {
        const denied = yield* access
        if (denied) return denied
        const request = yield* HttpServerRequest.HttpServerRequest
        const body = yield* bodyObject(request)
        if (body.error === "body_too_large") return jsonError(413, "body_too_large", "O corpo da requisição excede 8192 bytes.")
        if (body.error || !body.input) return jsonError(400, "invalid_body", "Informe um objeto JSON válido.")
        const input = body.input
        if (action === "browser") {
          if ((input.path !== undefined && typeof input.path !== "string") ||
              (input.installChromium !== undefined && typeof input.installChromium !== "boolean") ||
              (input.path === undefined && input.installChromium !== true))
            return jsonError(400, "invalid_path", "Informe path ou selecione um navegador existente.")
          const result = yield* Effect.result(Effect.tryPromise(() => webModelActions.browser(
            typeof input.path === "string" ? input.path : "auto", { installChromium: input.installChromium === true })))
          if (result._tag === "Failure") return jsonError(500, "browser_select_failed", "Não foi possível alterar o navegador dos Web Models.")
          if (!result.success.ok) return jsonError(400, "browser_unavailable", "Selecione um navegador Chromium existente; instalação automática não disponível.")
          return HttpServerResponse.jsonUnsafe({ ok: true, ...result.success.status })
        }

        const provider = input.provider
        if (typeof provider !== "string" || !isWebModelProviderId(provider))
          return jsonError(400, "invalid_provider", "Provedor Web Model inválido.")
        const accountId = input.accountId
        if (accountId !== undefined && (typeof accountId !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(accountId)))
          return jsonError(400, "invalid_account", "ID de conta Web Model inválido.")
        if ((input.addNew !== undefined && typeof input.addNew !== "boolean") || (input.addNew === true && accountId !== undefined))
          return jsonError(400, "invalid_account", "Use accountId ou addNew, sem combinar as duas opções.")
        if (action === "select-account" && !accountId) return jsonError(400, "invalid_account", "Informe a conta que deseja selecionar.")

        const result = yield* Effect.result(Effect.tryPromise(async () => {
          const selected = typeof accountId === "string" ? accountId : undefined
          switch (action) {
            case "login": return webModelActions.login(provider, { accountId: selected, addNew: input.addNew === true })
            case "verify": return webModelActions.verify(provider, selected)
            case "close-browser": return webModelActions.close(provider, selected)
            case "disconnect": return webModelActions.disconnect(provider, selected)
            case "test": return webModelActions.test(provider, selected)
            case "select-account": return webModelActions.select(provider, selected!)
            case "reset-cooldown": return webModelActions.reset(provider, selected)
            case "refresh-quota": return webModelActions.quota(provider, selected)
          }
        }))
        // Detalhes de adapters/JSON/cookies não atravessam a API, nem em falhas inesperadas.
        if (result._tag === "Failure") return jsonError(500, "web_model_operation_failed", "Não foi possível concluir a ação dos Web Models.")
        const value = result.success
        if (!value.ok) return jsonError(400, "web_model_action_failed", "A ação não foi concluída; verifique conta, navegador e quota no provedor.")
        return HttpServerResponse.jsonUnsafe({
          ok: true, ...value.status,
          ...("accountId" in value ? { accountId: value.accountId } : {}),
          ...("connected" in value ? { connected: value.connected } : {}),
          ...("reply" in value ? { reply: value.reply } : {}),
          ...("localOnly" in value ? { localOnly: value.localOnly } : {}),
        })
      }))
    }
  }),
)
