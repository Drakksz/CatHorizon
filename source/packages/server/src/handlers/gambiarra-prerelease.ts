import { Effect } from "effect"
import { HttpRouter, HttpServerResponse } from "effect/http"
import { getPrereleaseStatus } from "@opencode/core/gambiarra-prerelease"
export { isPrereleaseEnforced, verifyPrereleaseEntitlement } from "@opencode/core/gambiarra-prerelease"
import { larpcodePreflight } from "./larpcode-reset"

export const GambiarraPrereleaseLayer = HttpRouter.use((router) =>
  Effect.gen(function* () {
    for (const route of ["/_larpcode/prerelease/status", "/_larpcode/prerelease/verify", "/_larpcode/prerelease/exit"] as const) {
      yield* router.add("OPTIONS", route, larpcodePreflight)
    }
    const status = Effect.sync(() => HttpServerResponse.jsonUnsafe({ ok: true, ...getPrereleaseStatus() }))
    yield* router.add("GET", "/_larpcode/prerelease/status", status)
    yield* router.add("POST", "/_larpcode/prerelease/verify", status)
    yield* router.add("POST", "/_larpcode/prerelease/exit", Effect.sync(() =>
      HttpServerResponse.jsonUnsafe({
        ok: false,
        exiting: false,
        error: "Nenhum bloqueio remoto está ativo. Use o controle de fechar do aplicativo.",
      }, { status: 409 }),
    ))
  }),
)
