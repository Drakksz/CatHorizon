import { CathorizonProviderProxy } from "@opencode/core/cathorizon-provider-proxy"
import { GambiarraCustomProviders } from "@opencode/core/gambiarra-custom-providers"
import { CathorizonProviderCredentials } from "@opencode/core/cathorizon-provider-credentials"
import { Effect } from "effect"
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"
import { ServerAuth } from "../auth"
import { authorizedRequest } from "../middleware/authorization"

function failure(status: number, code: string, message: string) {
  return HttpServerResponse.jsonUnsafe({ ok: false, error: { code, message } }, { status })
}

const access = Effect.gen(function* () {
  const request = yield* HttpServerRequest.HttpServerRequest
  const config = yield* ServerAuth.Config
  if (ServerAuth.required(config) && !(yield* authorizedRequest(request, config))) {
    return failure(401, "authentication_required", "Autenticação CatHorizon necessária.")
  }
  if (request.headers.origin) {
    const origin = URL.parse(request.headers.origin)
    const own = new URL(request.url, `http://${request.headers.host ?? "127.0.0.1"}`)
    if (!origin || origin.origin !== own.origin) return failure(403, "origin_refused", "Origem recusada.")
  }
  if (request.headers["sec-fetch-site"] === "cross-site") return failure(403, "origin_refused", "Origem recusada.")
})

const inputObject = Effect.gen(function* () {
  const request = yield* HttpServerRequest.HttpServerRequest
  if (!request.headers["content-type"]?.toLowerCase().startsWith("application/json")) return
  const result = yield* Effect.result(request.json)
  return result._tag === "Success" && result.success && typeof result.success === "object" && !Array.isArray(result.success)
    ? result.success as Record<string, unknown> : undefined
})

function publicProvider(provider: GambiarraCustomProviders.CustomProviderRecord) {
  const { apiKey, apiKeys, headers, ...entry } = provider
  const url = URL.parse(entry.baseURL)
  const baseURL = url ? url.origin + url.pathname : entry.baseURL
  return { ...entry, baseURL, externalProxyRequired: CathorizonProviderProxy.requiresExternalProxy(entry.baseURL),
    apiKeyPresent: Boolean(apiKey || apiKeys?.length), headerNames: Object.keys(headers ?? {}) }
}

/** Merge into the authenticated main server route graph; the relay port never exposes management APIs. */
export const CathorizonProviderProxyLayer = HttpRouter.use((router) => Effect.gen(function* () {
  const auth = yield* ServerAuth.Config
  const checkAccess = access.pipe(Effect.provideService(ServerAuth.Config, auth))
  yield* router.add("GET", "/_cathorizon/provider-proxy/presets", Effect.gen(function* () {
    const denied = yield* checkAccess
    if (denied) return denied
    return HttpServerResponse.jsonUnsafe({ ok: true, presets: CathorizonProviderProxy.CONNECTION_PRESETS,
      transparentRelay: true, privateProxyTransformationsIncluded: false, upstreamAndCredentialRequired: true })
  }))

  yield* router.add("POST", "/_cathorizon/provider-proxy/probe", Effect.gen(function* () {
    const denied = yield* checkAccess
    if (denied) return denied
    const input = yield* inputObject
    if (!input || typeof input.baseURL !== "string" || typeof input.package !== "string") {
      return failure(400, "invalid_probe", "Informe baseURL e package para consultar apenas o catálogo de modelos.")
    }
    const headers: Record<string, string> = {}
    if (input.headers && typeof input.headers === "object" && !Array.isArray(input.headers)) {
      for (const [name, value] of Object.entries(input.headers)) if (typeof value === "string") headers[name] = value
    }
    const result = yield* Effect.result(Effect.tryPromise(() => GambiarraCustomProviders.probeModels(
      input.baseURL as string, typeof input.apiKey === "string" ? input.apiKey : undefined,
      { package: input.package as string, headers },
    )))
    if (result._tag === "Failure") return failure(502, "model_discovery_failed", "Não foi possível consultar o catálogo. Verifique URL, protocolo, autenticação e disponibilidade.")
    return HttpServerResponse.jsonUnsafe({ ok: true, models: result.success, modelCalled: false,
      externalProxyRequired: CathorizonProviderProxy.requiresExternalProxy(input.baseURL) })
  }))
  yield* router.add("GET", "/_cathorizon/provider-proxy/providers", Effect.gen(function* () {
    const denied = yield* checkAccess
    if (denied) return denied
    const result = yield* Effect.result(Effect.try(() => GambiarraCustomProviders.list()))
    if (result._tag === "Failure") return failure(400, "provider_configuration_invalid", "A configuração existente foi preservada e precisa de revisão.")
    return HttpServerResponse.jsonUnsafe({ ok: true, providers: result.success.providers.map(publicProvider) })
  }))

  yield* router.add("GET", "/_cathorizon/provider-proxy", Effect.gen(function* () {
    const denied = yield* checkAccess
    if (denied) return denied
    const result = yield* Effect.result(Effect.try(() => CathorizonProviderProxy.getProviderProxyStatus()))
    if (result._tag === "Failure") return failure(503, "invalid_proxy_configuration", "A configuração do proxy foi preservada e precisa de revisão.")
    return HttpServerResponse.jsonUnsafe({ ok: true, status: result.success })
  }))

  yield* router.add("POST", "/_cathorizon/provider-proxy", Effect.gen(function* () {
    const denied = yield* checkAccess
    if (denied) return denied
    const input = yield* inputObject
    if (!input || typeof input.enabled !== "boolean" || input.port !== undefined && typeof input.port !== "number") {
      return failure(400, "invalid_proxy_settings", "Informe enabled booleano e, opcionalmente, port numérico.")
    }
    const result = yield* Effect.result(Effect.tryPromise(() => CathorizonProviderProxy.configureProviderProxy({
      enabled: input.enabled as boolean, ...(typeof input.port === "number" ? { port: input.port } : {}),
    })))
    if (result._tag === "Failure") return failure(400, "proxy_configuration_failed", "Não foi possível configurar/iniciar o proxy. Verifique a porta e as rotas existentes.")
    if (result.success.error) return HttpServerResponse.jsonUnsafe({ ok: false, status: result.success }, { status: 503 })
    return HttpServerResponse.jsonUnsafe({ ok: true, status: result.success })
  }))

  yield* router.add("POST", "/_cathorizon/provider-proxy/provider", Effect.gen(function* () {
    const denied = yield* checkAccess
    if (denied) return denied
    const input = yield* inputObject
    if (!input || typeof input.id !== "string" || typeof input.baseURL !== "string" ||
        typeof input.package !== "string" || typeof input.proxy !== "boolean" || !Array.isArray(input.models)) {
      return failure(400, "invalid_provider", "Informe id, baseURL, package, models e proxy booleano.")
    }
    const models: GambiarraCustomProviders.CustomProviderModelInput[] = []
    for (const value of input.models) {
      if (typeof value === "string" && value.trim()) { models.push({ id: value.trim() }); continue }
      if (!value || typeof value !== "object" || Array.isArray(value)) return failure(400, "invalid_model", "Modelo inválido.")
      const model = value as Record<string, unknown>
      if (typeof model.id !== "string" || !model.id.trim()) return failure(400, "invalid_model", "ID do modelo necessário.")
      models.push({ id: model.id, name: typeof model.name === "string" ? model.name : undefined,
        package: model.package === null ? null : typeof model.package === "string" ? model.package : undefined,
        context: typeof model.context === "number" ? model.context : undefined,
        output: typeof model.output === "number" ? model.output : undefined,
        tools: typeof model.tools === "boolean" ? model.tools : undefined,
        vision: typeof model.vision === "boolean" ? model.vision : undefined })
    }
    const headers: Record<string, string> = {}
    if (input.headers && typeof input.headers === "object" && !Array.isArray(input.headers)) {
      for (const [name, value] of Object.entries(input.headers)) if (typeof value === "string") headers[name] = value
    }
    const saved = yield* Effect.result(Effect.try(() => {
      const previous = GambiarraCustomProviders.list().providers.find((entry) => entry.id === String(input.id).toLowerCase())
      return GambiarraCustomProviders.upsert({
      id: input.id as string, name: typeof input.name === "string" ? input.name : input.id as string,
      baseURL: input.baseURL as string, package: input.package as string,
      apiKey: typeof input.apiKey === "string" ? input.apiKey : previous?.apiKey ?? "",
      apiKeys: Array.isArray(input.apiKeys) || typeof input.apiKeys === "string"
        ? GambiarraCustomProviders.parseApiKeys(input.apiKeys) : undefined,
      proxy: input.proxy as boolean, models, headers: Object.keys(headers).length ? headers : undefined,
      })
    }))
    if (saved._tag === "Failure") return failure(400, "provider_save_failed", "O provedor não foi salvo. Verifique URL, protocolo e IDs personalizados.")
    const credentials = yield* Effect.result(CathorizonProviderCredentials.sync(saved.success.provider.id, saved.success.provider.apiKey))
    if (credentials._tag === "Failure") return failure(500, "credential_sync_failed", "A configuração local foi salva, mas a credencial não foi atualizada.")
    const started = yield* Effect.result(Effect.try(() => CathorizonProviderProxy.startProviderProxy()))
    if (started._tag === "Failure") return failure(503, "proxy_start_failed", "O provedor foi salvo, mas o proxy não iniciou. Verifique a porta local.")
    if (started.success.error) return HttpServerResponse.jsonUnsafe({ ok: false, status: started.success,
      error: { code: "proxy_start_failed", message: "O provedor foi salvo, mas o proxy não iniciou. Verifique a porta local." } }, { status: 503 })
    // Credentials remain in their canonical editor/config store and are never returned by this management endpoint.
    return HttpServerResponse.jsonUnsafe({ ok: true, configPath: saved.success.configPath,
      provider: publicProvider(saved.success.provider), status: started.success })
  }))

  yield* router.add("POST", "/_cathorizon/provider-proxy/import/preview", Effect.gen(function* () {
    const denied = yield* checkAccess
    if (denied) return denied
    const input = yield* inputObject
    const result = yield* Effect.result(Effect.try(() => GambiarraCustomProviders.importCandidates(input?.configuration)))
    if (result._tag === "Failure") return failure(400, "invalid_import", "Forneça um documento JSON/JSONC com provedores.")
    return HttpServerResponse.jsonUnsafe({ ok: true, providers: result.success.map(publicProvider), configurationSaved: false })
  }))

  yield* router.add("POST", "/_cathorizon/provider-proxy/import", Effect.gen(function* () {
    const denied = yield* checkAccess
    if (denied) return denied
    const input = yield* inputObject
    if (!input || typeof input.id !== "string" || typeof input.proxy !== "boolean") {
      return failure(400, "invalid_import", "Selecione id e proxy explicitamente para importar um provedor.")
    }
    const result = yield* Effect.result(Effect.try(() => GambiarraCustomProviders.importProvider(input.configuration, input.id as string, input.proxy as boolean)))
    if (result._tag === "Failure") return failure(400, "provider_import_failed", "Importação recusada. Verifique o provedor e a URL. Referências de arquivo devem usar o arquivo original em modo somente leitura.")
    const credentials = yield* Effect.result(CathorizonProviderCredentials.sync(result.success.provider.id, result.success.provider.apiKey))
    if (credentials._tag === "Failure") return failure(500, "credential_sync_failed", "Configuração salva; a credencial ainda precisa ser sincronizada.")
    const status = CathorizonProviderProxy.startProviderProxy()
    return HttpServerResponse.jsonUnsafe({ ok: !status.error, provider: publicProvider(result.success.provider), status },
      { status: status.error ? 503 : 200 })
  }))
}))
