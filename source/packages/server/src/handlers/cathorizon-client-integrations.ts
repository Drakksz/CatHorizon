import {
  createClientIntegrations, IntegrationError, isClientID,
  type ClientID, type ClientIntegrations,
} from "@opencode/core/cathorizon-client-integrations"
import { ByteSize, Effect } from "effect"
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"
import { ServerAuth } from "../auth"
import { authorizedRequest } from "../middleware/authorization"

const prefixes = ["/_cathorizon/client-integrations", "/_larpcode/unlimited"] as const
const responseHeaders = { "cache-control": "no-store", "referrer-policy": "no-referrer" }
const aliases: Record<string, ClientID> = { claudecode: "claude-code", "claude code": "claude-code",
  "claude-code": "claude-code", codex: "codex", cursor: "cursor", antigravity: "antigravity" }

function failure(status: number, code: string) {
  return HttpServerResponse.jsonUnsafe({ ok: false, error: { code,
    message: "Operação não aplicada. Revise o plano, a compatibilidade e a configuração do cliente." } },
  { status, headers: responseHeaders })
}
function success(value: unknown) { return HttpServerResponse.jsonUnsafe(value, { headers: responseHeaders }) }
function requireInput(condition: unknown, code = "invalid_input"): asserts condition {
  if (!condition) throw new IntegrationError(code)
}
function client(input: Record<string, unknown>): ClientID {
  const values = [input.client, input.clientId, input.agentId].filter((value) => value !== undefined)
  const normalized = values.map((value) => typeof value === "string" ? aliases[value.toLowerCase()] : undefined)
  requireInput(normalized.length > 0 && normalized.every((value) => value && value === normalized[0]), "invalid_client")
  return normalized[0]!
}
function exact(input: Record<string, unknown>, names: readonly string[]) {
  requireInput(Object.keys(input).every((key) => ["client", "clientId", "agentId", ...names].includes(key)), "unexpected_input_field")
}
function confirmation(input: Record<string, unknown>) {
  requireInput(input.confirm === true && typeof input.planId === "string" && /^[a-f0-9]{32}$/.test(input.planId) &&
    typeof input.planHash === "string" && /^[a-f0-9]{64}$/.test(input.planHash), "reviewed_plan_required")
  return { clientId: client(input), planId: input.planId, planHash: input.planHash, consent: true }
}
function errorResponse(error: unknown) {
  const code = error instanceof IntegrationError ? error.code : "integration_unavailable"
  return failure(code === "integration_unavailable" ? 503 : /(?:plan|changed|edited|conflict|backup|manual_export|configuration|state)/.test(code) ? 409 : 400, code)
}

// Production dependencies are resolved on a request, never at module import or layer construction.
const defaultManager = createClientIntegrations({
  gateway: async () => {
    const { getGatewayStatus } = await import("../gambiarra-local-gateway")
    const current = getGatewayStatus()
    return { port: current.port, apiKey: current.apiKey, enabled: current.enabled, running: current.running }
  },
  models: async () => (await import("../gambiarra-local-gateway")).listGatewayModels(),
})

/** Main owns registration in routes.ts. Tests inject a manager whose HOME is a disposable fixture. */
export function makeClientIntegrationsLayer(manager: ClientIntegrations) {
  return HttpRouter.use((router) => Effect.gen(function* () {
    const auth = yield* ServerAuth.Config
    const access = Effect.gen(function* () {
      const request = yield* HttpServerRequest.HttpServerRequest
      if (!ServerAuth.required(auth)) return failure(503, "server_authentication_required")
      if (!(yield* authorizedRequest(request, auth))) return failure(401, "authentication_required")
      const own = URL.parse(request.url, `http://${request.headers.host ?? "127.0.0.1"}`)
      if (!own || !["127.0.0.1", "localhost", "[::1]"].includes(own.hostname)) return failure(403, "local_management_required")
      if (request.headers.origin && URL.parse(request.headers.origin)?.origin !== own.origin ||
          request.headers["sec-fetch-site"] === "cross-site") return failure(403, "origin_refused")
    })
    const body = Effect.gen(function* () {
      const request = yield* HttpServerRequest.HttpServerRequest
      if (!/^application\/json(?:\s*;|$)/i.test(request.headers["content-type"] ?? "")) return
      const length = request.headers["content-length"]
      if (length !== undefined && (!/^\d+$/.test(length) || Number(length) > 8192)) return
      const result = yield* Effect.result(request.text.pipe(
        Effect.provideService(HttpServerRequest.MaxBodySize, ByteSize.bytes(8192)),
      ))
      if (result._tag === "Failure" || Buffer.byteLength(result.success) > 8192) return
      try {
        const value: unknown = JSON.parse(result.success)
        return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined
      } catch { return }
    })
    for (const prefix of prefixes) {
      yield* router.add("GET", prefix, Effect.gen(function* () {
        const denied = yield* access
        if (denied) return denied
        const request = yield* HttpServerRequest.HttpServerRequest
        const url = new URL(request.url, "http://127.0.0.1")
        const inspect = url.searchParams.get("inspect") === "1"
        const id = url.searchParams.get("client")
        if (inspect && (!isClientID(id) || url.searchParams.get("consent") !== "1")) return failure(400, "explicit_client_consent_required")
        const result = yield* Effect.result(Effect.tryPromise({
          try: () => manager.getStatus(inspect ? { clientId: id as ClientID, consent: true } : {}), catch: (error) => error,
        }))
        return result._tag === "Success" ? success(result.success) : errorResponse(result.failure)
      }))
      for (const action of ["plan", "toggle", "model", "restore", "sync", "export"] as const) {
        yield* router.add("POST", `${prefix}/${action}`, Effect.gen(function* () {
          const denied = yield* access
          if (denied) return denied
          const input = yield* body
          if (!input) return failure(400, "json_object_required")
          const result = yield* Effect.result(Effect.tryPromise({ try: async () => {
            if (action === "sync" || action === "export") {
              exact(input, ["planId", "planHash", "confirm", ...(action === "export" ? ["includeCredential"] : [])])
              const confirmed = confirmation(input)
              if (action === "sync") return manager.sync(confirmed)
              requireInput(input.includeCredential === undefined || typeof input.includeCredential === "boolean")
              return manager.exportPlan({ ...confirmed, includeCredential: input.includeCredential === true })
            }
            exact(input, action === "toggle" ? ["enabled", "model"] : action === "plan" ? ["operation", "model"] : action === "model" ? ["model"] : [])
            const clientId = client(input)
            let operation: "configure" | "restore" = action === "restore" ? "restore" : "configure"
            if (action === "toggle") {
              requireInput(typeof input.enabled === "boolean")
              operation = input.enabled ? "configure" : "restore"
            }
            if (action === "plan") {
              requireInput(input.operation === undefined || input.operation === "configure" || input.operation === "restore")
              operation = input.operation === "restore" ? "restore" : "configure"
            }
            requireInput(input.model === undefined || typeof input.model === "string" && input.model.length > 0 && input.model.length <= 256)
            let model = input.model as string | undefined
            if (operation === "configure" && !model) {
              const status = await manager.getStatus()
              model = status.clients.find((entry) => entry.id === clientId)?.selectedModel ?? undefined
            }
            requireInput(operation === "restore" || !!model, "model_required")
            return manager.getPlan({ clientId, operation, model, consent: true })
          }, catch: (error) => error }))
          return result._tag === "Success" ? success(result.success) : errorResponse(result.failure)
        }))
      }
    }
  }))
}

export const CatHorizonClientIntegrationsLayer = makeClientIntegrationsLayer(defaultManager)
