import { importSession, MAX_INPUT_BYTES, MigrationError, type ImportResult } from "@opencode/core/cathorizon-session-migration"
import { ByteSize, Effect } from "effect"
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"
import { ServerAuth } from "../auth"
import { authorizedRequest } from "../middleware/authorization"

export const SessionMigrationRoute = "/_cathorizon/session-migration/import"
const headers = { "cache-control": "no-store", "referrer-policy": "no-referrer", "x-content-type-options": "nosniff" }
const json = (value: unknown, status = 200) => HttpServerResponse.jsonUnsafe(value, { status, headers })
const failure = (status: number, code: string) => json({ error: { code,
  message: "Importação não aplicada. Confira o arquivo exportado, o destino e os limites informados." } }, status)

/** Main owns routes.ts. The injected operation uses the canonical native transfer service. */
export function makeSessionMigrationLayer<R>(operation: (input: unknown) => Effect.Effect<ImportResult, MigrationError, R>,
  maxBodyBytes = MAX_INPUT_BYTES) {
  return HttpRouter.use((router) => Effect.gen(function* () {
    const auth = yield* ServerAuth.Config
    const services = yield* Effect.context<R>()
    yield* router.add("POST", SessionMigrationRoute, Effect.gen(function* () {
      const request = yield* HttpServerRequest.HttpServerRequest
      if (!ServerAuth.required(auth)) return failure(503, "server_authentication_required")
      if (!(yield* authorizedRequest(request, auth))) return failure(401, "authentication_required")
      if (!request.headers.host) return failure(403, "local_management_required")
      const own = URL.parse(request.url, `http://${request.headers.host}`)
      if (!own || !["127.0.0.1", "localhost", "[::1]"].includes(own.hostname)) return failure(403, "local_management_required")
      const origin = request.headers.origin
      if ((origin !== undefined && URL.parse(origin)?.origin !== own.origin) || request.headers["sec-fetch-site"] === "cross-site")
        return failure(403, "origin_refused")
      if (!/^application\/json(?:\s*;|$)/i.test(request.headers["content-type"] ?? "")) return failure(415, "json_required")
      const length = request.headers["content-length"]
      if (length !== undefined && (!/^\d+$/.test(length) || Number(length) > maxBodyBytes)) return failure(413, "limit_exceeded")
      const body = yield* Effect.result(request.text.pipe(
        Effect.provideService(HttpServerRequest.MaxBodySize, ByteSize.bytes(maxBodyBytes)),
      ))
      if (body._tag === "Failure") {
        const reason = body.failure.reason
        return failure(reason._tag === "RequestParseError" && reason.reason === "BodyTooLarge" ? 413 : 400,
          reason._tag === "RequestParseError" && reason.reason === "BodyTooLarge" ? "limit_exceeded" : "invalid_input")
      }
      if (Buffer.byteLength(body.success) > maxBodyBytes) return failure(413, "limit_exceeded")
      let input: unknown
      try { input = JSON.parse(body.success) } catch { return failure(400, "invalid_input") }
      return yield* operation(input).pipe(
        Effect.provideContext(services),
        Effect.map((result) => json(result)),
        Effect.catch((error) => Effect.succeed(failure(error.code === "limit_exceeded" ? 413
          : ["source_changed", "destination_conflict", "parent_not_imported"].includes(error.code) ? 409 : 400, error.code))),
        Effect.catchDefect(() => Effect.succeed(failure(500, "migration_failed"))),
      )
    }))
  }))
}

export const sessionMigrationLayer = makeSessionMigrationLayer(importSession)
