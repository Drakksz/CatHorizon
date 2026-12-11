import { Effect } from "effect"
import { define } from "@opencode/plugin/effect/plugin"
import { Model } from "../../model.js"
import { Provider } from "../../provider.js"
import type { PluginInternal } from "../internal.js"
import { ALL_WEB_MODELS } from "../../web-models/types.js"
import { acquireWebModelsScope } from "../../web-models/manager.js"

const PROVIDER_ID = "web-models"
const PROVIDER_NAME = "Web Models"

export const WebModelsProviderPlugin: PluginInternal.InternalPlugin = define({
  id: "larpcode.provider.web-models",
  effect: Effect.fn(function* (ctx) {
    const scope = yield* Effect.acquireRelease(
      Effect.promise(() => acquireWebModelsScope()),
      (owned) => Effect.promise(() => owned.release()),
    )
    const bridge = scope.bridge

    yield* ctx.integration.transform((integrations) => {
      integrations.remove(PROVIDER_ID)
    })

    // Always register ALL top scraper-supported models across ChatGPT, Claude, Gemini, and Grok
    // regardless of whether an account is currently connected or disconnected.
    yield* ctx.provider.transform((providers) => {
      for (const model of providers.get(PROVIDER_ID)?.models.values() ?? []) {
        providers.models.remove(PROVIDER_ID, model.id)
      }
      providers.update(PROVIDER_ID, (provider) => {
        provider.name = PROVIDER_NAME
        provider.activation = "enabled"
        provider.integrationID = undefined
        provider.package = "@opencode/ai/providers/openai-compatible"
        provider.settings = {
          baseURL: bridge.baseURL,
          provider: PROVIDER_ID,
          apiKey: bridge.token,
          timeout: 300_000,
          headerTimeout: 300_000,
          chunkTimeout: 240_000,
        }
      })

      for (const item of ALL_WEB_MODELS) {
        providers.models.update(PROVIDER_ID, item.id, (model) => {
          model.modelID = Model.ID.make(item.id)
          model.name = item.name
          model.capabilities = {
            tools: true,
            input: ["text", "image"],
            output: ["text"],
          }
          model.compatibility = {
            ...model.compatibility,
            requireFinishReason: false,
          }
          model.limit.context = item.context
          model.limit.output = item.output
        })
      }
    })

    const webRef = Provider.ID.make(PROVIDER_ID)

    // Forward the exact user-selected Effort Bar tier (`fast` / `low` / `default` / `high` / `ultra_max`)
    // to our local Web Models bridge so each provider switches its REAL native thinking mode!
    yield* ctx.session.hook(
      "http.request",
      (evt) =>
        Effect.sync(() => {
          const variant = (evt as { model?: { ref?: { variant?: string }; variant?: string } }).model?.ref?.variant ??
            (evt as { model?: { variant?: string } }).model?.variant
          if (typeof variant === "string" && variant.trim()) {
            const headers = new Headers(evt.request.headers)
            headers.set("x-gb-effort-tier", variant.trim().toLowerCase())
            evt.request = new Request(evt.request, { headers })
          }
        }),
      { providerID: webRef },
    )

    // Return a real Effect (never undefined!) and prevent retry loops on permanent Web Model errors
    // (unconfigured account, plan-locked model, expired session, manual verification required).
    yield* ctx.session.hook(
      "retry",
      (evt) =>
        Effect.sync(() => {
          const msg = JSON.stringify(evt.error ?? "").toLowerCase()
          const isPermanent =
            msg.includes("web_model_not_configured") ||
            msg.includes("web_model_plan_required") ||
            msg.includes("seu plano atual") ||
            msg.includes("ainda não está configurado") ||
            msg.includes("sessão") ||
            msg.includes("verificação humana") ||
            msg.includes("status\":400") ||
            msg.includes("status\":401") ||
            msg.includes("status\":403")
          if (isPermanent || evt.attempt >= 2) {
            evt.decision = { retry: false }
          }
        }),
      { providerID: webRef },
    )
  }),
})
