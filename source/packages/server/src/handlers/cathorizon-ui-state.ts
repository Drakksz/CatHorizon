import { CatHorizonUiState as UiState } from "@opencode/core/cathorizon-ui-state"
import { Effect, Schema, Stream } from "effect"
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"
import { ServerAuth } from "../auth"
import { authorizedRequest } from "../middleware/authorization"
import { CorsConfig, isAllowedRequestOrigin } from "../cors"

const StateBody = Schema.Struct({ state: Schema.Record(Schema.String, Schema.Unknown) })
const noStore = { "cache-control": "no-store", "x-content-type-options": "nosniff" }

function failure(error: unknown) {
  const safe = error instanceof UiState.UiStateError ? error
    : new UiState.UiStateError(500, "ui_storage_failed", "UI storage operation failed.")
  return HttpServerResponse.jsonUnsafe({ ok: false, error: { code: safe.code, message: safe.message } }, {
    status: safe.status, headers: noStore,
  })
}

const readBody = Effect.fnUntraced(function* (request: HttpServerRequest.HttpServerRequest, limit: number) {
  const length = request.headers["content-length"]
  if (length !== undefined && (!/^\d+$/.test(length) || !Number.isSafeInteger(Number(length))))
    return yield* Effect.fail(new UiState.UiStateError(400, "invalid_size", "Invalid request size."))
  if (length !== undefined && Number(length) > limit)
    return yield* Effect.fail(new UiState.UiStateError(413, "body_too_large", "Request body exceeds its size limit."))
  const chunks: Uint8Array[] = []
  let size = 0
  yield* Stream.runForEach(request.stream, (chunk) => {
    size += chunk.byteLength
    if (size > limit) return Effect.fail(new UiState.UiStateError(413, "body_too_large", "Request body exceeds its size limit."))
    chunks.push(Uint8Array.from(chunk))
    return Effect.void
  }).pipe(Effect.mapError((error) => error instanceof UiState.UiStateError ? error
    : new UiState.UiStateError(400, "invalid_body", "Could not read request body.")))
  if (length !== undefined && size !== Number(length))
    return yield* Effect.fail(new UiState.UiStateError(400, "invalid_size", "Request size does not match its content length."))
  return Buffer.concat(chunks, size)
})

/** These management routes share the main server's password/pairing policy. */
export const CatHorizonUiStateLayer = HttpRouter.use((router) => Effect.gen(function* () {
  const auth = yield* ServerAuth.Config
  const access = Effect.gen(function* () {
    const request = yield* HttpServerRequest.HttpServerRequest
    if (ServerAuth.required(auth) && !(yield* authorizedRequest(request, auth)))
      return failure(new UiState.UiStateError(401, "authentication_required", "Autenticação CatHorizon necessária."))
    const cors = yield* CorsConfig
    if (request.headers["sec-fetch-site"] === "cross-site"
      || !isAllowedRequestOrigin(request.headers.origin, request.headers.host, cors))
      return failure(new UiState.UiStateError(403, "origin_refused", "Origem recusada."))
  })

  for (const route of ["/_larpcode/ui-state", "/_larpcode/ui-wallpaper"] as const) {
    yield* router.add("OPTIONS", route, Effect.gen(function* () {
      const request = yield* HttpServerRequest.HttpServerRequest
      const cors = yield* CorsConfig
      if (!isAllowedRequestOrigin(request.headers.origin, request.headers.host, cors))
        return failure(new UiState.UiStateError(403, "origin_refused", "Origem recusada."))
      return HttpServerResponse.empty({ status: 204, headers: {
        ...noStore,
        "access-control-allow-methods": "GET, POST, DELETE, OPTIONS",
        "access-control-allow-headers": "authorization, content-type",
        ...(request.headers.origin ? { "access-control-allow-origin": request.headers.origin, vary: "origin" } : {}),
      } })
    }))
  }

  yield* router.add("GET", "/_larpcode/ui-state", Effect.gen(function* () {
    const denied = yield* access
    if (denied) return denied
    return yield* Effect.try(() => HttpServerResponse.jsonUnsafe({ ok: true, state: UiState.getState() }, { headers: noStore }))
      .pipe(Effect.catch((error) => Effect.succeed(failure(error.cause))))
  }))

  yield* router.add("POST", "/_larpcode/ui-state", Effect.gen(function* () {
    const denied = yield* access
    if (denied) return denied
    const request = yield* HttpServerRequest.HttpServerRequest
    const result = yield* Effect.result(Effect.gen(function* () {
      const bytes = yield* readBody(request, UiState.MAX_JSON_BYTES)
      const input = yield* Effect.try({
        try: () => Schema.decodeUnknownSync(StateBody)(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes))),
        catch: () => new UiState.UiStateError(400, "invalid_body", "state object required"),
      })
      return yield* Effect.try({ try: () => UiState.updateState(input.state), catch: (error) => error })
    }))
    return result._tag === "Failure" ? failure(result.failure)
      : HttpServerResponse.jsonUnsafe({ ok: true, ...result.success }, { headers: noStore })
  }))

  yield* router.add("GET", "/_larpcode/ui-wallpaper", Effect.gen(function* () {
    const denied = yield* access
    if (denied) return denied
    const result = yield* Effect.result(Effect.try({ try: () => UiState.readWallpaper(), catch: (error) => error }))
    if (result._tag === "Failure") return failure(result.failure)
    return result.success ? HttpServerResponse.raw(result.success.bytes, { contentType: result.success.mime, headers: noStore })
      : HttpServerResponse.empty({ status: 404, headers: noStore })
  }))

  yield* router.add("POST", "/_larpcode/ui-wallpaper", Effect.gen(function* () {
    const denied = yield* access
    if (denied) return denied
    const request = yield* HttpServerRequest.HttpServerRequest
    const type = request.headers["content-type"] ?? "image/png"
    if (!type.split(";", 1)[0].trim().toLowerCase().startsWith("image/"))
      return failure(new UiState.UiStateError(400, "invalid_image_type", "image/* content-type required"))
    const result = yield* Effect.result(Effect.gen(function* () {
      const bytes = yield* readBody(request, UiState.MAX_WALLPAPER_BYTES)
      return yield* Effect.try({ try: () => UiState.saveWallpaper(bytes, type), catch: (error) => error })
    }))
    return result._tag === "Failure" ? failure(result.failure)
      : HttpServerResponse.jsonUnsafe({ ok: true, ...result.success }, { headers: noStore })
  }))

  yield* router.add("DELETE", "/_larpcode/ui-wallpaper", Effect.gen(function* () {
    const denied = yield* access
    if (denied) return denied
    const result = yield* Effect.result(Effect.try({ try: () => UiState.clearWallpaper(), catch: (error) => error }))
    return result._tag === "Failure" ? failure(result.failure)
      : HttpServerResponse.jsonUnsafe({ ok: true }, { headers: noStore })
  }))
}))
