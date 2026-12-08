import { CathorizonBackup } from "@opencode/core/cathorizon-backup"
import { CathorizonHandoff } from "@opencode/core/cathorizon-handoff"
import { CathorizonJbEnhancements } from "@opencode/core/cathorizon-jb-enhancements"
import { CathorizonUsageAnalytics } from "@opencode/core/cathorizon-usage-analytics"
import { Database } from "@opencode/core/database/database"
import { GambiarraCustomProviders } from "@opencode/core/gambiarra-custom-providers"
import { LarpcodeAbliterated } from "@opencode/core/larpcode-abliterated"
import { Session } from "@opencode/core/session"
import * as LarpcodeSettings from "@opencode/util/larpcode-settings"
import { Effect, Option } from "effect"
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"
import { CathorizonClaudeStatus } from "../cathorizon-claude-status"
import { clearCooldowns, getGatewayStatus, getGatewayTelemetry } from "../gambiarra-local-gateway"
import { larpcodePreflight } from "./larpcode-reset"

function jsonError(status: number, code: string, message: string, extra?: Record<string, unknown>) {
  return HttpServerResponse.jsonUnsafe({ ok: false, error: { code, message }, ...(extra ?? {}) }, { status })
}

function parseJsonBody(request: HttpServerRequest.HttpServerRequest) {
  return Effect.gen(function* () {
    const parsed = yield* Effect.result(request.json)
    if (parsed._tag === "Failure") return undefined
    const val = parsed.success
    if (!val || typeof val !== "object" || Array.isArray(val)) return undefined
    return val as Record<string, unknown>
  })
}

export const CatHorizonExtensionsApiLayer = HttpRouter.use((router) =>
  Effect.gen(function* () {
    // Capture optional application-level services at router assembly time so
    // `routes.ts` provides them automatically via `Layer.provideMerge(services)`
    // while isolated tests can mount the router with or without full services.
    const layerDb = yield* Effect.serviceOption(Database.Service)
    const layerSession = yield* Effect.serviceOption(Session.Service)

    const resolveDatabase = Effect.gen(function* () {
      const reqDb = yield* Effect.serviceOption(Database.Service)
      if (Option.isSome(reqDb)) return reqDb.value
      if (Option.isSome(layerDb)) return layerDb.value
      return undefined
    })

    const resolveSession = Effect.gen(function* () {
      const reqSess = yield* Effect.serviceOption(Session.Service)
      if (Option.isSome(reqSess)) return reqSess.value
      if (Option.isSome(layerSession)) return layerSession.value
      return undefined
    })

    const routes = [
      "/_larpcode/gateway/cooldowns/clear",
      "/_larpcode/backups",
      "/_larpcode/backups/snapshot",
      "/_larpcode/backups/restore",
      "/_larpcode/backups/delete",
      "/_larpcode/backups/prune",
      "/_larpcode/usage/analytics",
      "/_larpcode/sessions/recent",
      "/_larpcode/sessions/:sessionID/handoff",
      "/_larpcode/sessions/:sessionID/handoff/create",
      "/_larpcode/claude/status",
      "/_larpcode/claude/usage",
      "/_larpcode/jb/verify-loaded",
      "/_larpcode/jb/agents-sync",
      "/_larpcode/jb/backup-snapshot",
    ] as const

    for (const route of routes) {
      yield* router.add("OPTIONS", route, larpcodePreflight)
    }

    // --- Gateway cooldown clear ---
    yield* router.add(
      "POST",
      "/_larpcode/gateway/cooldowns/clear",
      Effect.sync(() => {
        const result = clearCooldowns()
        return HttpServerResponse.jsonUnsafe({
          ok: true,
          cleared: result.cleared,
          telemetry: getGatewayTelemetry(),
          status: getGatewayStatus(),
        })
      }),
    )

    // --- Named Config & Profile Backups ---
    yield* router.add(
      "GET",
      "/_larpcode/backups",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const url = new URL(request.url, "http://localhost")
        const limitRaw = Number(url.searchParams.get("limit") ?? "100")
        const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : 100
        const kind = url.searchParams.get("kind")?.trim() || undefined
        const targetPath = url.searchParams.get("path")?.trim() || undefined
        return HttpServerResponse.jsonUnsafe(CathorizonBackup.list({ limit, kind, path: targetPath }))
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/backups/snapshot",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = (yield* parseJsonBody(request)) ?? {}
        const target = typeof input.target === "string" ? input.target.trim().toLowerCase() : "config"
        const reason = typeof input.reason === "string" ? input.reason.trim() : "Manual snapshot"
        const customName = typeof input.name === "string" ? input.name.trim() : ""

        let filePath: string
        let kind: string
        let defaultName: string
        if (target === "settings") {
          filePath = LarpcodeSettings.filePath()
          kind = "larpcode-settings"
          defaultName = "larpcode-settings.json"
        } else if (target === "abliterated" || target === "autojb") {
          filePath = LarpcodeAbliterated.filePath()
          kind = "autojb-state"
          defaultName = "larpcode-abliterated.json (Auto JB)"
        } else if (target === "config" || target === "providers") {
          filePath = GambiarraCustomProviders.configFilePath()
          kind = "opencode-config"
          defaultName = "opencode.jsonc (local)"
        } else {
          return jsonError(400, "invalid_target", "target must be one of: config, settings, abliterated")
        }

        const result = CathorizonBackup.recordFileSnapshot({
          name: customName || defaultName,
          path: filePath,
          kind,
          reason,
        })
        if (!result.ok) return jsonError(500, "backup_failed", result.error)
        return HttpServerResponse.jsonUnsafe(result)
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/backups/restore",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        const id = typeof input?.id === "string" ? input.id.trim() : ""
        if (!id) return jsonError(400, "invalid_id", "Backup id is required.")
        const result = CathorizonBackup.restore(id)
        if (!result.ok) return jsonError(400, "restore_failed", result.error)
        return HttpServerResponse.jsonUnsafe(result)
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/backups/delete",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        const id = typeof input?.id === "string" ? input.id.trim() : ""
        if (!id) return jsonError(400, "invalid_id", "Backup id is required.")
        const result = CathorizonBackup.remove(id)
        if (!result.ok) return jsonError(400, "delete_failed", result.error)
        return HttpServerResponse.jsonUnsafe(result)
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/backups/prune",
      Effect.sync(() => {
        const result = CathorizonBackup.prune()
        return HttpServerResponse.jsonUnsafe({ ok: true, ...result })
      }),
    )

    // --- Rich Usage Analytics & 84-Day Heatmap ---
    yield* router.add(
      "GET",
      "/_larpcode/usage/analytics",
      Effect.gen(function* () {
        const db = yield* resolveDatabase
        if (!db) return jsonError(503, "database_unavailable", "Database service is unavailable.")
        const request = yield* HttpServerRequest.HttpServerRequest
        const url = new URL(request.url, "http://localhost")
        const daysParam = Number(url.searchParams.get("days") ?? "84")
        const days = Number.isFinite(daysParam) && daysParam > 0 ? daysParam : 84
        const timezone = url.searchParams.get("timezone")?.trim() || undefined
        const force = url.searchParams.get("force") === "1" || url.searchParams.get("force") === "true"

        const data = yield* CathorizonUsageAnalytics.get({ days, timezone, force }).pipe(
          Effect.provideService(Database.Service, db),
        )
        return HttpServerResponse.jsonUnsafe(data)
      }),
    )

    // --- Sessions Recent & Handoff ---
    yield* router.add(
      "GET",
      "/_larpcode/sessions/recent",
      Effect.gen(function* () {
        const db = yield* resolveDatabase
        if (!db) return jsonError(503, "database_unavailable", "Database service is unavailable.")
        const request = yield* HttpServerRequest.HttpServerRequest
        const url = new URL(request.url, "http://localhost")
        const limitParam = Number(url.searchParams.get("limit") ?? "20")
        const limit = Number.isFinite(limitParam) && limitParam > 0 ? limitParam : 20
        const data = yield* CathorizonHandoff.listRecentSessions(limit).pipe(
          Effect.provideService(Database.Service, db),
        )
        return HttpServerResponse.jsonUnsafe(data)
      }),
    )

    yield* router.add(
      "GET",
      "/_larpcode/sessions/:sessionID/handoff",
      Effect.gen(function* () {
        const db = yield* resolveDatabase
        if (!db) return jsonError(503, "database_unavailable", "Database service is unavailable.")
        const params = yield* HttpRouter.params
        const sessionID = params.sessionID?.trim() ?? ""
        if (!sessionID) return jsonError(400, "invalid_session", "Session ID is required.")
        const result = yield* CathorizonHandoff.buildHandoff(sessionID).pipe(
          Effect.provideService(Database.Service, db),
        )
        if (!result.ok) return jsonError(404, "not_found", result.error)
        return HttpServerResponse.jsonUnsafe(result)
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/sessions/:sessionID/handoff/create",
      Effect.gen(function* () {
        const db = yield* resolveDatabase
        const sessions = yield* resolveSession
        if (!db || !sessions) {
          return jsonError(503, "session_service_unavailable", "Session service is unavailable.")
        }
        const params = yield* HttpRouter.params
        const sessionID = params.sessionID?.trim() ?? ""
        if (!sessionID) return jsonError(400, "invalid_session", "Session ID is required.")
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = (yield* parseJsonBody(request)) ?? {}
        const title = typeof input.title === "string" ? input.title : undefined
        const resume = input.resume === true

        const result = yield* CathorizonHandoff.createContinuationSession(sessionID, { title, resume }).pipe(
          Effect.provideService(Database.Service, db),
          Effect.provideService(Session.Service, sessions),
        )
        if (!result.ok) return jsonError(400, "handoff_create_failed", result.error)
        return HttpServerResponse.jsonUnsafe(result)
      }),
    )

    // --- Claude Code CLI Status & Local Usage ---
    yield* router.add(
      "GET",
      "/_larpcode/claude/status",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const url = new URL(request.url, "http://localhost")
        const refresh = url.searchParams.get("refresh") === "1" || url.searchParams.get("refresh") === "true"
        const status = yield* Effect.promise(() => CathorizonClaudeStatus.getStatus({ refresh }))
        return HttpServerResponse.jsonUnsafe(status)
      }),
    )

    yield* router.add(
      "GET",
      "/_larpcode/claude/usage",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const url = new URL(request.url, "http://localhost")
        const force = url.searchParams.get("force") === "1" || url.searchParams.get("force") === "true"
        const usage = CathorizonClaudeStatus.getUsage({ force })
        return HttpServerResponse.jsonUnsafe(usage)
      }),
    )

    // --- Auto JB+ Additive Enhancements ---
    yield* router.add(
      "GET",
      "/_larpcode/jb/verify-loaded",
      Effect.gen(function* () {
        const db = yield* resolveDatabase
        if (!db) return jsonError(503, "database_unavailable", "Database service is unavailable.")
        const request = yield* HttpServerRequest.HttpServerRequest
        const url = new URL(request.url, "http://localhost")
        const limitParam = Number(url.searchParams.get("limit") ?? "20")
        const limit = Number.isFinite(limitParam) && limitParam > 0 ? limitParam : 20
        const data = yield* CathorizonJbEnhancements.verifyLoaded({ limit }).pipe(
          Effect.provideService(Database.Service, db),
        )
        return HttpServerResponse.jsonUnsafe(data)
      }),
    )

    yield* router.add(
      "GET",
      "/_larpcode/jb/agents-sync",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const url = new URL(request.url, "http://localhost")
        const project = url.searchParams.get("project")?.trim() ?? ""
        if (!project) return jsonError(400, "invalid_project", "Query parameter 'project' is required.")
        const state = CathorizonJbEnhancements.getAgentsSyncState(project)
        if (!state.ok) return jsonError(400, "invalid_project", state.error)
        return HttpServerResponse.jsonUnsafe(state)
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/jb/agents-sync",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        if (!input) return jsonError(400, "invalid_body", "JSON object required")
        const project = typeof input.project === "string" ? input.project.trim() : ""
        const action = input.action === "clear" ? "clear" : input.action === "apply" ? "apply" : undefined
        if (!project || !action) {
          return jsonError(400, "invalid_request", "Both 'project' and 'action' ('apply' | 'clear') are required.")
        }
        const result = CathorizonJbEnhancements.applyAgentsSync({
          project,
          action,
          name: typeof input.name === "string" ? input.name : undefined,
          text: typeof input.text === "string" ? input.text : undefined,
          slug: typeof input.slug === "string" ? input.slug : undefined,
          revision: typeof input.revision === "string" ? input.revision : undefined,
        })
        if (!result.ok) {
          return jsonError(
            result.conflict ? 409 : 400,
            result.conflict ? "revision_conflict" : "agents_sync_failed",
            result.error,
            result.currentRevision !== undefined ? { currentRevision: result.currentRevision } : undefined,
          )
        }
        return HttpServerResponse.jsonUnsafe(result)
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/jb/backup-snapshot",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = (yield* parseJsonBody(request)) ?? {}
        const reason = typeof input.reason === "string" ? input.reason : undefined
        const result = CathorizonJbEnhancements.backupAbliteratedSnapshot(reason)
        if (!result.ok) return jsonError(500, "backup_failed", result.error)
        return HttpServerResponse.jsonUnsafe(result)
      }),
    )
  }),
)
