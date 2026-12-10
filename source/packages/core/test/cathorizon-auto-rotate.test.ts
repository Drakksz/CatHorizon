import { describe, expect, test } from "bun:test"
import { isAutoRotateEligible, Plugin } from "../src/plugin/larpcode-auto-rotate.js"
import { Effect, Layer } from "effect"
import { Model } from "../src/model.js"
import type { SessionHttpResponse } from "@opencode/plugin/effect/session"
import { resetEgressRotationStateForTests } from "@opencode/util/larpcode-egress"
import { registerSecondaryEgressRotator } from "@opencode/util/larpcode-account-renewal"
import fs from "node:fs"
import path from "node:path"

const free = { cost: [{ input: 0, output: 0, cache: { read: 0, write: 0 } }] }
const paid = { cost: [{ input: 1, output: 0, cache: { read: 0, write: 0 } }] }

describe("Infinite auto-rotate gate", () => {
  test("keeps auto-rotate limited to all nine predefined free lanes", () => {
    expect(isAutoRotateEligible("opencode", free)).toBe(true)
    expect(isAutoRotateEligible("opencode", { cost: [] })).toBe(true)
    expect(isAutoRotateEligible("opencode", paid)).toBe(false)
    expect(isAutoRotateEligible("xingchi", free)).toBe(false)
    expect(isAutoRotateEligible("custom-free", free)).toBe(false)
    for (const provider of ["pollinations", "beaverai", "ovhcloud", "kilo-free", "vireonix", "jarvisclaw", "apisfreellm", "miklium"]) {
      expect(isAutoRotateEligible(provider, free)).toBe(true)
      expect(isAutoRotateEligible(provider, { cost: [{ input: 0, output: 1, cache: { read: 0, write: 0 } }] })).toBe(false)
    }
  })
})

test("actual hooks preserve quota responses and gate all nine catalog models before rotating", async () => {
  const previous = { ...process.env }
  const hooks = new Map<string, (event: SessionHttpResponse) => Effect.Effect<void>>()
  const context = { session: { hook(name: string, hook: (event: SessionHttpResponse) => Effect.Effect<void>) {
    hooks.set(name, hook)
    return Effect.void
  } } } as unknown as Parameters<typeof Plugin.effect>[0]
  let ref = Model.Ref.parse("opencode/fixture-free")
  let current: Model.Info = Model.Info.default(ref.providerID, ref.id) as unknown as Model.Info
  let rotations = 0
  try {
    process.env.LARPCODE_EGRESS = "tor"
    process.env.LARPCODE_AUTO_ROTATE = "1"
    process.env.LARPCODE_MODE = "normal"
    registerSecondaryEgressRotator(async () => {
      rotations++
      return { status: "rotated", mode: "tor", ip_before: "203.0.113.1", ip_after: "203.0.113.2", steps: [] }
    })
    await Effect.runPromise(Plugin.effect(context).pipe(
      Effect.provide(Layer.mock(Model.Service)({ get: () => Effect.succeed(current) })), Effect.scoped,
    ))
    const exercise = async (body: string, status = 429) => {
      const event = { model: ref, sessionID: "ses_egress", agent: "fixture", kind: "primary",
        request: new Request("https://fixture.invalid/chat/completions"), response: new Response(body, { status }) } as SessionHttpResponse
      const originalResponse = event.response
      await Effect.runPromise(hooks.get("http.request")!(event))
      await Effect.runPromise(hooks.get("http.response")!(event))
      expect(event.response).toBe(originalResponse)
      expect(await event.response.text()).toBe(body)
    }
    for (const provider of ["opencode", "pollinations", "beaverai", "ovhcloud", "kilo-free", "vireonix", "jarvisclaw", "apisfreellm", "miklium"]) {
      resetEgressRotationStateForTests()
      ref = Model.Ref.parse(`${provider}/fixture-free`)
      current = Model.Info.default(ref.providerID, ref.id)
      const prior = rotations
      await exercise("FreeUsageLimitError")
      expect(rotations).toBe(prior + 1)
    }
    for (const provider of ["xingchi", "freegg", "agentrouter", "ollama", "llm7", "custom-free"]) {
      resetEgressRotationStateForTests()
      ref = Model.Ref.parse(`${provider}/fixture-free`)
      current = Model.Info.default(ref.providerID, ref.id)
      const prior = rotations
      await exercise("FreeUsageLimitError")
      expect(rotations).toBe(prior)
    }
    ref = Model.Ref.parse("opencode/fixture-paid")
    current = { ...Model.Info.default(ref.providerID, ref.id), cost: [{ input: 0, output: 1, cache: { read: 0, write: 0 } }] as unknown as Model.Info["cost"] } as Model.Info
    const prior = rotations
    resetEgressRotationStateForTests()
    await exercise("FreeUsageLimitError")
    current = Model.Info.default(ref.providerID, ref.id)
    await exercise("BudgetLimitError")
    await exercise("GoUsageLimitError")
    await exercise("FreeUsageLimitError", 402)
    process.env.LARPCODE_AUTO_ROTATE = "0"
    await exercise("FreeUsageLimitError")
    expect(rotations).toBe(prior)
  } finally {
    for (const key of ["LARPCODE_EGRESS", "LARPCODE_AUTO_ROTATE", "LARPCODE_MODE"]) {
      if (previous[key] === undefined) delete process.env[key]
      else process.env[key] = previous[key]
    }
    registerSecondaryEgressRotator(undefined)
    resetEgressRotationStateForTests()
  }
})

for (const scenario of ["keyless", "pollinations", "beaver-retry", "beaver-http-rescue", "beaver-sse-rescue", "beaver-mirror"]) {
  test(`production provider fallback respects OFF, policy and opt-in: ${scenario}`, async () => {
    const root = path.join(process.env.LOCALAPPDATA!, "Temp", "opencode")
    const temporary = fs.mkdtempSync(path.join(root, "cathorizon-provider-"))
    try {
      const child = Bun.spawn([process.execPath, path.join(import.meta.dir, "fixtures/cathorizon-provider-child.ts"), scenario], {
        env: { ...process.env, XDG_DATA_HOME: path.join(temporary, "data"), XDG_CONFIG_HOME: path.join(temporary, "config"),
          XDG_STATE_HOME: path.join(temporary, "state"), XDG_CACHE_HOME: path.join(temporary, "cache"),
          LARPCODE_EGRESS: "tor", LARPCODE_FORCE_TOR: "0", LARPCODE_AUTO_ROTATE: "0", LARPCODE_MODE: "normal" },
        stdout: "pipe", stderr: "pipe",
      })
      const [stdout, stderr, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited])
      expect({ code, stderr, stdout }).toMatchObject({ code: 0, stderr: "" })
      expect(JSON.parse(stdout).passed).toBe(true)
    } finally { fs.rmSync(temporary, { recursive: true, force: true }) }
  })
}
