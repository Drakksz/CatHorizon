import { CathorizonBackup } from "@opencode/core/cathorizon-backup"
import { LarpcodeAbliterated } from "@opencode/core/larpcode-abliterated"
import * as LarpcodeFast from "@opencode/core/larpcode-fast"
import { ensureEgress } from "@opencode/core/larpcode-egress"
import * as LarpcodeImpersonateFetch from "@opencode/util/larpcode-impersonate-fetch"
import { inspect } from "@opencode/util/larpcode-dependencies"
import * as LarpcodeSettings from "@opencode/util/larpcode-settings"
import { Effect } from "effect"
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"
import { larpcodePreflight } from "./larpcode-reset"

function payload(model?: LarpcodeAbliterated.ModelRef) {
  const report = inspect()
  const rawSettings = LarpcodeSettings.resolved()
  const accountSessionToken = (rawSettings as { accountSessionToken?: string }).accountSessionToken
  return {
    ok: true,
    settings: {
      ...rawSettings,
      accountSessionToken: "",
      marketplaceApiKey: "",
      localGatewayApiKey: "",
      hasAccountSession: Boolean(accountSessionToken),
      hasMarketplaceKey: Boolean(rawSettings.marketplaceApiKey),
      hasLocalGatewayApiKey: Boolean(rawSettings.localGatewayApiKey),
    },
    sources: LarpcodeSettings.sources(),
    settingsPath: LarpcodeSettings.filePath(),
    autoJb: {
      enabled: LarpcodeAbliterated.enabled(),
      custom: LarpcodeAbliterated.custom(),
      selection: LarpcodeAbliterated.selection(),
      profiles: LarpcodeAbliterated.profiles(),
      active: LarpcodeAbliterated.activeProfile(model),
      length: LarpcodeAbliterated.content(model).length,
      defaultLength: LarpcodeAbliterated.DefaultContent.length,
      max: LarpcodeAbliterated.MaxContentLength,
    },
    dependencies: report.dependencies,
    proxy: report.proxy,
    missing: report.missing,
    freeRoute: LarpcodeImpersonateFetch.freeRouteStatus(),
    // Which rung of the recovery ladder this install is allowed to climb, and
    // what each rung actually resolves to. Sent resolved rather than as just the
    // mode name so the settings UI can show the numbers without duplicating the
    // mapping.
    mode: {
      current: LarpcodeSettings.resolved().mode,
      source: LarpcodeSettings.sources().mode,
      available: LarpcodeSettings.Modes.map((name) => ({
        name,
        ...LarpcodeSettings.ModePolicies[name],
      })),
    },
    // Which model is actually generating fast, measured rather than assumed.
    // Generation speed differs by ~50x between models on this gateway, and no
    // amount of request shaping closes that gap, so this is the number worth
    // showing.
    speed: {
      mode: LarpcodeFast.mode(),
      fastest: LarpcodeFast.fastest() ?? null,
      samples: LarpcodeFast.samples().sort((a, b) => b.rate - a.rate),
    },
  }
}

function queryModel(url: URL) {
  return LarpcodeAbliterated.modelRef(url.searchParams.get("provider"), url.searchParams.get("model"))
}

export const LarpcodeSettingsLayer = HttpRouter.use((router) =>
  Effect.gen(function* () {
    yield* router.add("OPTIONS", "/_larpcode/settings", larpcodePreflight)
    yield* router.add(
      "GET",
      "/_larpcode/settings",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const url = new URL(request.url, "http://localhost")
        return HttpServerResponse.jsonUnsafe(payload(queryModel(url)))
      }),
    )
    yield* router.add(
      "POST",
      "/_larpcode/settings",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const parsed = yield* Effect.result(request.json)
        if (parsed._tag === "Failure")
          return HttpServerResponse.jsonUnsafe({ ok: false, error: "invalid JSON body" }, { status: 400 })

        const body = parsed.success
        if (body === null || typeof body !== "object" || Array.isArray(body))
          return HttpServerResponse.jsonUnsafe({ ok: false, error: "JSON object required" }, { status: 400 })

        const input = body as Record<string, unknown>
        const patch: LarpcodeSettings.Patch = {}
        for (const key of ["autoRotate", "freeFallback", "forceTor"] as const) {
          if (!(key in input)) continue
          if (typeof input[key] !== "boolean")
            return HttpServerResponse.jsonUnsafe({ ok: false, error: `${key} must be a boolean` }, { status: 400 })
          patch[key] = input[key]
        }
        if ("autoRotateMaxPerHour" in input) {
          if (typeof input.autoRotateMaxPerHour !== "number" || !Number.isFinite(input.autoRotateMaxPerHour))
            return HttpServerResponse.jsonUnsafe(
              { ok: false, error: "autoRotateMaxPerHour must be a number" },
              { status: 400 },
            )
          patch.autoRotateMaxPerHour = input.autoRotateMaxPerHour
        }
        if ("egress" in input) {
          if (input.egress !== "warp" && input.egress !== "tor")
            return HttpServerResponse.jsonUnsafe({ ok: false, error: "egress must be warp or tor" }, { status: 400 })
          patch.egress = input.egress
        }
        if ("speed" in input) {
          if (input.speed !== "off" && input.speed !== "balanced" && input.speed !== "max")
            return HttpServerResponse.jsonUnsafe(
              { ok: false, error: "speed must be off, balanced or max" },
              { status: 400 },
            )
          patch.speed = input.speed
        }
        if ("mode" in input) {
          if (typeof input.mode !== "string" || !LarpcodeSettings.Modes.includes(input.mode as never))
            return HttpServerResponse.jsonUnsafe(
              { ok: false, error: `mode must be one of ${LarpcodeSettings.Modes.join(", ")}` },
              { status: 400 },
            )
          patch.mode = input.mode as LarpcodeSettings.Mode
        }
        if (Object.keys(patch).length === 0)
          return HttpServerResponse.jsonUnsafe({ ok: false, error: "no settings supplied" }, { status: 400 })

        try {
          CathorizonBackup.recordFileSnapshot({
            name: "larpcode-settings.json",
            path: LarpcodeSettings.filePath(),
            kind: "larpcode-settings",
            reason: "Update settings via /_larpcode/settings",
            changes: Object.keys(patch).map((key) => `Updated ${key}`),
          })
        } catch {
          /* backup failure is strictly non-fatal */
        }

        const result = yield* Effect.result(
          Effect.try({
            try: () => LarpcodeSettings.set(patch),
            catch: (cause) => cause,
          }),
        )
        if (result._tag === "Failure")
          return HttpServerResponse.jsonUnsafe(
            { ok: false, error: `could not write settings: ${String(result.failure)}` },
            { status: 500 },
          )

        // Apply the new route without waiting for a restart. `ensureEgress`
        // removes the Tor fetch router immediately when WARP is selected and
        // starts Tor when Tor is selected; the response does not block on a
        // cold Tor start. Failures are already written to larpcode-diag.log.
        if (patch.egress !== undefined)
          void ensureEgress().catch((error: unknown) => {
            console.warn(`[larpcode-settings] egress apply failed: ${String(error)}`)
          })

        return HttpServerResponse.jsonUnsafe(payload())
      }),
    )
  }),
)
