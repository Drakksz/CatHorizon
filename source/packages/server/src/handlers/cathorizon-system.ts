import {
  CatHorizonDiagnostics,
  isAllowedRepairAction,
  runDiagnostics,
  runRepair,
  type DiagnosticsOptions,
  type DiagnosticsReport,
  type RepairAction,
  type RepairResult,
} from "@opencode/core/cathorizon-diagnostics"
import {
  CatHorizonUpdater,
  checkForUpdate,
  downloadUpdate,
  getUpdateStatus,
  type UpdateStatus,
} from "@opencode/core/cathorizon-updater"
import { Global } from "@opencode/util/global"
import { Effect } from "effect"
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"
import { ServerInfo } from "../server-info"
import { larpcodePreflight } from "./larpcode-reset"

export {
  CatHorizonDiagnostics,
  CatHorizonUpdater,
  isAllowedRepairAction,
  runDiagnostics,
  runRepair,
  getUpdateStatus,
  checkForUpdate,
  downloadUpdate,
  type DiagnosticsOptions,
  type DiagnosticsReport,
  type RepairAction,
  type RepairResult,
  type UpdateStatus,
}

const currentServerVersion = Effect.gen(function* () {
  const info = yield* Effect.serviceOption(ServerInfo.Service)
  return info._tag === "Some" ? info.value.app.version : undefined
})

const currentDataDir = Effect.gen(function* () {
  const global = yield* Effect.serviceOption(Global.Service)
  return global._tag === "Some" ? global.value.data : undefined
})

export const CatHorizonSystemLayer = HttpRouter.use((router) =>
  Effect.gen(function* () {
    yield* router.add("OPTIONS", "/_larpcode/diagnostics", larpcodePreflight)
    yield* router.add("OPTIONS", "/_larpcode/diagnostics/repair", larpcodePreflight)
    yield* router.add("OPTIONS", "/_larpcode/updates/status", larpcodePreflight)
    yield* router.add("OPTIONS", "/_larpcode/updates/check", larpcodePreflight)
    yield* router.add("OPTIONS", "/_larpcode/updates/download", larpcodePreflight)

    yield* router.add(
      "GET",
      "/_larpcode/diagnostics",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const url = new URL(request.url, "http://localhost")
        const probeParam = (url.searchParams.get("probe") ?? "").trim().toLowerCase()
        const probe = probeParam === "1" || probeParam === "true" || probeParam === "yes"
        const version = yield* currentServerVersion
        const dataDir = yield* currentDataDir
        const report = yield* Effect.promise(() => runDiagnostics({ probe, version, dataDir }))
        return HttpServerResponse.jsonUnsafe(report)
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/diagnostics/repair",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const parsed = yield* Effect.result(request.json)
        if (parsed._tag === "Failure" || !parsed.success || typeof parsed.success !== "object" || Array.isArray(parsed.success)) {
          return HttpServerResponse.jsonUnsafe({ ok: false, error: "JSON object with action required" }, { status: 400 })
        }
        const action = (parsed.success as Record<string, unknown>).action
        if (!isAllowedRepairAction(action)) {
          return HttpServerResponse.jsonUnsafe(
            { ok: false, error: "Invalid repair action. Allowed: reconnect_warp, restart_tor, clear_free_cooldown" },
            { status: 400 },
          )
        }
        const result = yield* Effect.promise(() => runRepair(action))
        return HttpServerResponse.jsonUnsafe(result, { status: result.ok ? 200 : 502 })
      }),
    )

    yield* router.add(
      "GET",
      "/_larpcode/updates/status",
      Effect.gen(function* () {
        const version = yield* currentServerVersion
        return HttpServerResponse.jsonUnsafe(getUpdateStatus({ currentVersion: version }))
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/updates/check",
      Effect.gen(function* () {
        const version = yield* currentServerVersion
        const status = yield* Effect.promise(() => checkForUpdate({ currentVersion: version }))
        return HttpServerResponse.jsonUnsafe(status)
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/updates/download",
      Effect.gen(function* () {
        const version = yield* currentServerVersion
        const status = yield* Effect.promise(() => downloadUpdate({ currentVersion: version }))
        return HttpServerResponse.jsonUnsafe(status, { status: status.ok ? 200 : 502 })
      }),
    )
  }),
)
