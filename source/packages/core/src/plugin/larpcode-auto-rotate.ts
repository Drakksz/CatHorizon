export * as LarpcodeAutoRotatePlugin from "./larpcode-auto-rotate.js"

import { define } from "@opencode/plugin/effect/plugin"
import type { SessionHooks } from "@opencode/plugin/effect/session"
import * as LarpcodeSettings from "@opencode/util/larpcode-settings"
import { Effect } from "effect"
import { Model } from "../model.js"
import { isInfiniteEgressModel, isInfiniteProviderID, isIpWideEgressError, recordEgressModel, waitForEgressRotation } from "@opencode/util/larpcode-egress"
import { renewAllowance } from "@opencode/util/larpcode-account-renewal"

// LarpCode auto-rotate on opencode.ai quota refusal.
//
// On a 429 or 403 from opencode.ai whose body carries a known quota-error
// signature (FreeUsageLimit, BudgetLimit, GoUsageLimit, "usage limit",
// "limit reached"), this plugin rotates the configured egress so the next
// request leaves on a fresh address: a new WARP registration/tunnel, or a new
// Tor circuit when the user selected Tor.
//
// It deliberately does not touch session ids, project ids, client labels, or
// User-Agent values: opencode.ai's free gateway rejects non-official request
// shapes with a synthetic `FreeUsageLimitError`, so rotating those values
// causes the refusals instead of clearing them.
//
// The current request's error still bubbles to the user — the AI SDK's
// retry logic doesn't retry quota errors, and holding the response open past
// Cloudflare's edge timeout breaks worse than letting the one request fail
// cleanly. The rotation helper always leaves the selected tunnel connected, so
// the retry lands on the new identity.
//
// Toggles (persisted in larpcode-settings.json, environment wins):
//   autoRotate=false  disable (default ON — LarpCode keeps the free route
//     usable by rotating the selected egress when a quota refusal lands; the
//     Reset pill remains the manual trigger).
//   egress=warp|tor  choose Cloudflare WARP (system-wide) or Tor (only
//     opencode.ai traffic). Default is WARP.
//   LARPCODE_AUTO_ROTATE=0 / LARPCODE_AUTO_ROTATE_MAX_PER_HOUR=<n>
//     environment overrides. Hitting the hourly cap lets the 429 pass through.

export function isAutoRotateEligible(
  providerID: string,
  model: { cost?: unknown },
): boolean {
  return isInfiniteEgressModel(providerID, model)
}

async function readBody(response: Response): Promise<string> {
  try {
    const clone = response.clone()
    return await clone.text()
  } catch {
    return ""
  }
}

export const Plugin = define({
  id: "larpcode.auto-rotate",
  effect: Effect.fn("LarpcodeAutoRotatePlugin")(function* (ctx) {
    const models = yield* Model.Service
    yield* ctx.session.hook("http.request", (event) => Effect.gen(function* () {
      if (!isInfiniteProviderID(event.model.providerID)) return
      const model = yield* models.get(event.model.providerID, event.model.id)
      if (!model) return
      recordEgressModel(model, model.modelID)
      if (isAutoRotateEligible(event.model.providerID, model)) yield* Effect.promise(waitForEgressRotation)
    }))
    const hook = (event: SessionHooks["http.response"]) =>
      Effect.gen(function* () {
        if (!isInfiniteProviderID(event.model.providerID) || event.request.signal.aborted) return
        const model = yield* models.get(event.model.providerID, event.model.id)
        if (!model || !isAutoRotateEligible(event.model.providerID, model)) return
        const status = event.response.status
        if (status !== 429 && status !== 403) return

        const body = yield* Effect.promise(() => readBody(event.response))
        if (!isIpWideEgressError(status, body)) return

        const settings = LarpcodeSettings.resolved()
        if (!settings.autoRotate) return
        recordEgressModel(model, model.modelID)

        // Preserve the response; await the shared rotation before the next request.
        // The util coordinator owns cooldown/hourly cap, including provider retries.
        yield* Effect.promise(() => renewAllowance("ip-wide refusal", false, model))
      }).pipe(Effect.catch(() => Effect.void))

    yield* ctx.session.hook("http.response", hook)
  }),
})
