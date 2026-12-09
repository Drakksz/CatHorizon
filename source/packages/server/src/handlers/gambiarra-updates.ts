import { Effect } from "effect"
import { HttpRouter, HttpServerResponse } from "effect/http"
import { startUpdateInstall } from "@opencode/core/gambiarra-updater"
import { ServerInfo } from "../server-info"
import { larpcodePreflight } from "./larpcode-reset"

export const GambiarraUpdatesLayer = HttpRouter.use((router) =>
  Effect.gen(function* () {
    // CatHorizonSystemLayer owns status, check and download. Keep one handler per route.
    yield* router.add("OPTIONS", "/_larpcode/updates/install", larpcodePreflight)
    yield* router.add(
      "POST",
      "/_larpcode/updates/install",
      Effect.gen(function* () {
        const server = yield* Effect.serviceOption(ServerInfo.Service)
        const currentVersion = server._tag === "Some" ? server.value.app.version : undefined
        const result = yield* Effect.result(Effect.tryPromise({
          try: () => startUpdateInstall({ currentVersion }),
          catch: (error) => error,
        }))
        if (result._tag === "Failure") {
          return HttpServerResponse.jsonUnsafe({
            ok: false,
            error: result.failure instanceof Error ? result.failure.message : String(result.failure),
            installationStarted: false,
          }, { status: 500 })
        }
        const status = result.success
        return HttpServerResponse.jsonUnsafe(status, {
          status: status.ok && status.ready ? 202 : status.busy ? 409 : 502,
        })
      }),
    )
  }),
)
