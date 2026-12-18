import { CatHorizonScanner } from "@opencode/core/cathorizon-scanner"
import { CatHorizonStudioCatalog } from "@opencode/core/cathorizon-studio-catalog"
import { CatHorizonStudioMedia } from "@opencode/core/cathorizon-studio-media"
import { CatHorizonStudioState } from "@opencode/core/cathorizon-studio-state"
import { GambiarraPromptEnhancer } from "@opencode/core/gambiarra-prompt-enhancer"
import { enhancePrompt } from "@opencode/core/cathorizon-prompt-enhancer"
import { Effect } from "effect"
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"
import { larpcodePreflight } from "./larpcode-reset"

function jsonError(status: number, code: string, message: string) {
  return HttpServerResponse.jsonUnsafe({ ok: false, error: { code, message } }, { status })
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

export const CatHorizonStudioLayer = HttpRouter.use((router) =>
  Effect.gen(function* () {
    const routes = [
      "/_larpcode/studio/state",
      "/_larpcode/studio/prompts/preview",
      "/_larpcode/studio/wallpaper",
      "/_larpcode/studio/scanner/scan",
      "/_larpcode/studio/media",
      "/_larpcode/studio/media/control",
      "/_larpcode/studio/catalog",
      "/_larpcode/studio/catalog/install",
      "/_larpcode/studio/catalog/job",
      "/_larpcode/studio/catalog/cancel",
      "/_larpcode/studio/catalog/test-mcp",
    ] as const
    for (const route of routes) {
      yield* router.add("OPTIONS", route, larpcodePreflight)
    }

    // --- Studio State ---
    yield* router.add(
      "GET",
      "/_larpcode/studio/state",
      Effect.sync(() => {
        const state = CatHorizonStudioState.getState()
        const pe = GambiarraPromptEnhancer.getState()
        return HttpServerResponse.jsonUnsafe({
          ok: true,
          state: {
            ...state,
            promptEnhancer: {
              ...state.promptEnhancer,
              enabled: pe.enabled,
              mode: pe.mode,
            },
          },
          statePath: CatHorizonStudioState.stateFilePath(),
        })
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/studio/state",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        if (!input) return jsonError(400, "invalid_body", "JSON object required")
        const saved = yield* Effect.result(
          Effect.try({
            try: () =>
              input.reset === true
                ? CatHorizonStudioState.resetState()
                : CatHorizonStudioState.updateState(input),
            catch: (cause) => cause,
          }),
        )
        if (saved._tag === "Failure") {
          const msg = saved.failure instanceof Error ? saved.failure.message : String(saved.failure)
          return jsonError(400, "studio_state_error", msg)
        }
        if (
          input.reset === true ||
          (input.promptEnhancer && typeof input.promptEnhancer === "object" && !Array.isArray(input.promptEnhancer))
        ) {
          const pe = saved.success.promptEnhancer
          try {
            GambiarraPromptEnhancer.updateState({ enabled: pe.enabled, mode: pe.mode })
          } catch {
            /* Keep Studio save successful if Enhancer mirror fails. */
          }
        }
        return HttpServerResponse.jsonUnsafe({ ok: true, state: saved.success })
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/studio/prompts/preview",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const body = yield* parseJsonBody(request)
        if (typeof body?.text !== "string" || !body.text.trim() || body.text.length > 16000)
          return jsonError(400, "invalid_text", "Informe um texto de até 16.000 caracteres.")
        const mode = body.mode ?? CatHorizonStudioState.getState().promptEnhancer.mode
        if (mode !== "auto" && mode !== "architect" && mode !== "surgical" && mode !== "ultra")
          return jsonError(400, "invalid_mode", "Modo de aprimoramento desconhecido.")
        return HttpServerResponse.jsonUnsafe({ ok: true, text: enhancePrompt(body.text, { enabled: true, mode }) })
      }),
    )

    // --- Custom Wallpaper ---
    yield* router.add(
      "GET",
      "/_larpcode/studio/wallpaper",
      Effect.sync(() => {
        const wp = CatHorizonStudioState.readWallpaper()
        if (!wp) return HttpServerResponse.empty({ status: 404, headers: { "cache-control": "no-store" } })
        return HttpServerResponse.raw(wp.bytes, {
          status: 200,
          contentType: wp.mime,
          headers: {
            "content-type": wp.mime,
            "cache-control": "no-store",
            "x-content-type-options": "nosniff",
            etag: `"${wp.rev}"`,
          },
        })
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/studio/wallpaper",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const contentType = (request.headers["content-type"] || "").toLowerCase()
        if (contentType.includes("application/json")) {
          const input = yield* parseJsonBody(request)
          if (!input) return jsonError(400, "invalid_body", "JSON object required")
          const saved = yield* Effect.result(
            Effect.try({
              try: () => {
                if (typeof input.path === "string" && input.path.trim()) {
                  return CatHorizonStudioState.saveWallpaperFromPath(input.path)
                }
                if (typeof input.dataBase64 === "string" && input.dataBase64.trim()) {
                  const stripped = input.dataBase64.replace(/^data:[^;]+;base64,/i, "").trim()
                  // Pre-check base64 length to cap decoded size <= 25 MiB
                  if (stripped.length > Math.ceil((CatHorizonStudioState.MAX_WALLPAPER_BYTES * 4) / 3) + 16) {
                    throw new Error("A imagem excede o limite de 25 MiB.")
                  }
                  const bytes = Buffer.from(stripped, "base64")
                  return CatHorizonStudioState.saveWallpaperBuffer(
                    bytes,
                    typeof input.name === "string" ? input.name : undefined,
                  )
                }
                throw new Error("Informe path ou dataBase64 da imagem.")
              },
              catch: (cause) => cause,
            }),
          )
          if (saved._tag === "Failure") {
            const msg = saved.failure instanceof Error ? saved.failure.message : String(saved.failure)
            return jsonError(400, "invalid_wallpaper", msg)
          }
          return HttpServerResponse.jsonUnsafe({ ok: true, state: saved.success })
        }

        // Raw binary upload (image/png, image/jpeg, image/webp, image/gif, image/bmp, application/octet-stream)
        const rawLen = Number(request.headers["content-length"] || 0)
        if (Number.isFinite(rawLen) && rawLen > CatHorizonStudioState.MAX_WALLPAPER_BYTES) {
          return jsonError(413, "wallpaper_too_large", "A imagem excede o limite de 25 MiB.")
        }
        const bufResult = yield* Effect.result(request.arrayBuffer)
        if (bufResult._tag === "Failure") {
          return jsonError(400, "invalid_body", "Falha ao ler bytes da imagem.")
        }
        const bytes = new Uint8Array(bufResult.success)
        const url = new URL(request.url, "http://localhost")
        const fileName = url.searchParams.get("name") || undefined
        const saved = yield* Effect.result(
          Effect.try({
            try: () => CatHorizonStudioState.saveWallpaperBuffer(bytes, fileName),
            catch: (cause) => cause,
          }),
        )
        if (saved._tag === "Failure") {
          const msg = saved.failure instanceof Error ? saved.failure.message : String(saved.failure)
          return jsonError(400, "invalid_wallpaper", msg)
        }
        return HttpServerResponse.jsonUnsafe({ ok: true, state: saved.success })
      }),
    )

    yield* router.add(
      "DELETE",
      "/_larpcode/studio/wallpaper",
      Effect.sync(() => {
        const state = CatHorizonStudioState.clearWallpaper()
        return HttpServerResponse.jsonUnsafe({ ok: true, state })
      }),
    )

    // --- 100% Offline Static Security Scanner ---
    yield* router.add(
      "POST",
      "/_larpcode/studio/scanner/scan",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        if (!input || typeof input.path !== "string") {
          return jsonError(400, "invalid_path", "Informe o campo path (pasta, arquivo ou .zip).")
        }
        const result = CatHorizonScanner.scanPath(input.path)
        return HttpServerResponse.jsonUnsafe(result, { status: result.ok ? 200 : 400 })
      }),
    )

    // --- Windows Local Media Controls (Spotify / Spicetify / SoundCloud) ---
    yield* router.add(
      "GET",
      "/_larpcode/studio/media",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const url = new URL(request.url, "http://localhost")
        const source = url.searchParams.get("source") || "auto"
        const refresh = url.searchParams.get("refresh") === "1"
        const state = yield* Effect.promise(() => CatHorizonStudioMedia.getMediaState({ source, refresh }))
        return HttpServerResponse.jsonUnsafe(state)
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/studio/media/control",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        if (!input || typeof input.action !== "string") {
          return jsonError(400, "invalid_action", "Informe a ação de mídia (toggle, play, pause, next, prev, seek, launch).")
        }
        const state = yield* Effect.promise(() =>
          CatHorizonStudioMedia.controlMedia({
            action: input.action,
            source: input.source,
            position: input.position,
          }),
        )
        return HttpServerResponse.jsonUnsafe(state, { status: state.ok ? 200 : 400 })
      }),
    )

    // --- Curated Safe Dev Catalog (Skills & MCPs) ---
    yield* router.add(
      "GET",
      "/_larpcode/studio/catalog",
      Effect.sync(() => HttpServerResponse.jsonUnsafe(CatHorizonStudioCatalog.listCatalog())),
    )

    yield* router.add(
      "POST",
      "/_larpcode/studio/catalog/install",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        if (!input || !Array.isArray(input.ids)) {
          return jsonError(400, "invalid_ids", "Informe ids como lista de itens do catálogo.")
        }
        const ids = input.ids.filter((x): x is string => typeof x === "string")
        const overrides =
          input.overrides && typeof input.overrides === "object" && !Array.isArray(input.overrides)
            ? (input.overrides as Record<string, CatHorizonStudioCatalog.McpOverrideInput>)
            : undefined
        const started = yield* Effect.result(
          Effect.try({
            try: () => CatHorizonStudioCatalog.startInstallJob(ids, overrides),
            catch: (cause) => cause,
          }),
        )
        if (started._tag === "Failure") {
          const msg = started.failure instanceof Error ? started.failure.message : String(started.failure)
          return jsonError(400, "install_failed", msg)
        }
        return HttpServerResponse.jsonUnsafe(started.success)
      }),
    )

    yield* router.add(
      "GET",
      "/_larpcode/studio/catalog/job",
      Effect.sync(() =>
        HttpServerResponse.jsonUnsafe({
          ok: true,
          job: CatHorizonStudioCatalog.getInstallJob(),
        }),
      ),
    )

    yield* router.add(
      "POST",
      "/_larpcode/studio/catalog/cancel",
      Effect.sync(() => HttpServerResponse.jsonUnsafe(CatHorizonStudioCatalog.cancelInstallJob())),
    )

    yield* router.add(
      "POST",
      "/_larpcode/studio/catalog/test-mcp",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        if (!input) return jsonError(400, "invalid_body", "JSON object required")
        const result = yield* Effect.promise(() =>
          CatHorizonStudioCatalog.testMcpHandshake({
            id: typeof input.id === "string" ? input.id : undefined,
            name: typeof input.name === "string" ? input.name : undefined,
            command: Array.isArray(input.command)
              ? input.command.filter((x): x is string => typeof x === "string")
              : undefined,
            environment:
              input.environment && typeof input.environment === "object" && !Array.isArray(input.environment)
                ? (input.environment as Record<string, string>)
                : undefined,
            timeoutMs: typeof input.timeoutMs === "number" ? input.timeoutMs : undefined,
          }),
        )
        return HttpServerResponse.jsonUnsafe(result, { status: result.ok ? 200 : 400 })
      }),
    )
  }),
)
