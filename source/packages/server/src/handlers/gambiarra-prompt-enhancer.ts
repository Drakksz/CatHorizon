import { Effect, Schema } from "effect"
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"
import { CatHorizonStudioState } from "@opencode/core/cathorizon-studio-state"
import { GambiarraPromptEnhancer } from "@opencode/core/gambiarra-prompt-enhancer"
import { SessionPrompt } from "@opencode/core/session/prompt"
import { SessionID } from "@opencode/schema/session-id"
import { larpcodePreflight } from "./larpcode-reset"

export const GambiarraPromptEnhancerLayer = HttpRouter.use((router) =>
  Effect.gen(function* () {
    const routes = ["/_larpcode/prompt-enhancer", "/_larpcode/prompt-enhancer/enhance"] as const
    for (const route of routes) {
      yield* router.add("OPTIONS", route, larpcodePreflight)
    }

    yield* router.add(
      "GET",
      "/_larpcode/prompt-enhancer",
      Effect.sync(() => {
        const state = GambiarraPromptEnhancer.getState()
        return HttpServerResponse.jsonUnsafe({
          ok: true,
          enabled: state.enabled,
          mode: state.mode,
          customInstructions: state.customInstructions,
          modes: GambiarraPromptEnhancer.MODES,
        })
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/prompt-enhancer",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const url = new URL(request.url, "http://localhost")
        const enabledParam = url.searchParams.get("enabled")
        const parsed = yield* Effect.result(request.json)
        const body =
          parsed._tag === "Success" && parsed.success && typeof parsed.success === "object" && !Array.isArray(parsed.success)
            ? (parsed.success as Record<string, unknown>)
            : {}

        const patch: Partial<GambiarraPromptEnhancer.PromptEnhancerState> = {}
        if (enabledParam === "1" || enabledParam === "true") {
          patch.enabled = true
        } else if (enabledParam === "0" || enabledParam === "false") {
          patch.enabled = false
        } else if (typeof body.enabled === "boolean") {
          patch.enabled = body.enabled
        }
        if (GambiarraPromptEnhancer.isValidMode(body.mode)) patch.mode = body.mode
        if (typeof body.customInstructions === "string") patch.customInstructions = body.customInstructions
        let state: GambiarraPromptEnhancer.PromptEnhancerState
        try {
          state = Object.keys(patch).length ? GambiarraPromptEnhancer.updateState(patch) : GambiarraPromptEnhancer.getState()
          if (typeof patch.enabled === "boolean" || patch.mode) {
            try {
              CatHorizonStudioState.updateState({
                promptEnhancer: {
                  ...(typeof patch.enabled === "boolean" ? { enabled: state.enabled } : {}),
                  ...(patch.mode ? { mode: state.mode } : {}),
                },
              })
            } catch {
              /* Studio preference sync is best-effort; canonical Enhancer state already saved. */
            }
          }
        } catch {
          return HttpServerResponse.jsonUnsafe({ ok: false, error: "Não foi possível salvar as preferências do Enhancer." }, { status: 500 })
        }

        return HttpServerResponse.jsonUnsafe({
          ok: true,
          enabled: state.enabled,
          mode: state.mode,
          customInstructions: state.customInstructions,
          modes: GambiarraPromptEnhancer.MODES,
        })
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/prompt-enhancer/enhance",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const parsed = yield* Effect.result(request.json)
        if (parsed._tag === "Failure" || !parsed.success || typeof parsed.success !== "object") {
          return HttpServerResponse.jsonUnsafe({ ok: false, error: "JSON inválido" }, { status: 400 })
        }
        const body = parsed.success as Record<string, unknown>
        const text = typeof body.text === "string" ? body.text : ""
        if (!text.trim()) {
          return HttpServerResponse.jsonUnsafe({ ok: false, error: "Prompt vazio" }, { status: 400 })
        }
        const id = typeof body.sessionID === "string" ? body.sessionID.trim() : body.sessionID
        if (id != null && id !== "" && !Schema.is(SessionID)(id)) {
          return HttpServerResponse.jsonUnsafe({ ok: false, error: "Sessão inválida" }, { status: 400 })
        }
        const sessionID = id || undefined
        // Check automatic activation before loading 24 messages from SQLite.
        if (body.markOnly !== true && body.force === false && !GambiarraPromptEnhancer.enabled()) {
          return HttpServerResponse.jsonUnsafe({ ok: false, errorCode: "enhancer_disabled" })
        }
        const context = sessionID ? yield* SessionPrompt.loadEnhancerContext(sessionID, body.markOnly === true) : undefined
        if (body.markOnly === true) {
          GambiarraPromptEnhancer.markEnhanced(text, sessionID, context?.historyRevision)
          return HttpServerResponse.jsonUnsafe({ ok: true, marked: true })
        }
        const directory =
          typeof body.directory === "string" && body.directory.trim()
            ? body.directory.trim()
            : request.headers["x-opencode-directory"]
        const mode =
          body.mode === "auto" ||
          body.mode === "architect" ||
          body.mode === "surgical" ||
          body.mode === "ultra"
            ? body.mode
            : undefined
        const attachmentNames = Array.isArray(body.attachmentNames)
          ? body.attachmentNames.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
          : undefined
        // The toggle may have changed in another editor while this request loaded
        // its context. A manual preview is independent of automatic activation.
        if (body.force === false && !GambiarraPromptEnhancer.enabled()) {
          return HttpServerResponse.jsonUnsafe({ ok: false, errorCode: "enhancer_disabled" })
        }
        const enhanced = yield* Effect.result(
          Effect.tryPromise({
            try: (signal) =>
              GambiarraPromptEnhancer.enhance({
                signal,
                text,
                sessionID,
                historyRevision: context?.historyRevision,
                directory: context?.directory ?? directory,
                mode,
                recentHistory: context?.recentHistory,
                attachmentNames,
                force: body.force !== false,
              }),
            catch: (cause) => cause,
          }),
        )
        if (enhanced._tag === "Failure") {
          return HttpServerResponse.jsonUnsafe({ ok: false, error: "Não foi possível melhorar o prompt." }, { status: 500 })
        }
        return HttpServerResponse.jsonUnsafe({ ok: true, ...enhanced.success })
      }),
    )
  }),
)
