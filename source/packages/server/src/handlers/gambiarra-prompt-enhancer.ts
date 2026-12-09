import { Effect } from "effect"
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"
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

        let state = GambiarraPromptEnhancer.getState()
        if (enabledParam === "1" || enabledParam === "true") {
          state = GambiarraPromptEnhancer.setEnabled(true)
        } else if (enabledParam === "0" || enabledParam === "false") {
          state = GambiarraPromptEnhancer.setEnabled(false)
        } else if (typeof body.enabled === "boolean") {
          state = GambiarraPromptEnhancer.setEnabled(body.enabled)
        }

        if (
          body.mode === "auto" ||
          body.mode === "architect" ||
          body.mode === "surgical" ||
          body.mode === "ultra"
        ) {
          state = GambiarraPromptEnhancer.setMode(body.mode)
        }

        if (typeof body.customInstructions === "string") {
          state = GambiarraPromptEnhancer.setCustomInstructions(body.customInstructions)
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
        if (body.markOnly === true) {
          GambiarraPromptEnhancer.markEnhanced(text)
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
        const rawSessionID = typeof body.sessionID === "string" && body.sessionID.trim() ? body.sessionID.trim() : undefined
        const recentHistory = rawSessionID
          ? yield* SessionPrompt.loadRecentEnhancerHistory(SessionID.make(rawSessionID)).pipe(
              Effect.catch(() => Effect.succeed([] as GambiarraPromptEnhancer.RecentHistoryTurn[])),
            )
          : undefined
        const result = yield* Effect.promise(() =>
          GambiarraPromptEnhancer.enhance({
            text,
            directory: typeof directory === "string" ? directory : undefined,
            mode,
            recentHistory,
            attachmentNames,
            force: body.force !== false,
          }),
        )
        return HttpServerResponse.jsonUnsafe({ ok: true, ...result })
      }),
    )
  }),
)
