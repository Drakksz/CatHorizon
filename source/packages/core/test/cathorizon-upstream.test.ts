import { describe, expect, test } from "bun:test"
import { AIError, ProviderInternalError, UnknownProviderError } from "@opencode/ai/effect"
import { ModelRetry } from "@opencode/core/model-retry"
import { SessionRunnerRetry } from "@opencode/core/session/runner/retry"
import { SessionSchema } from "@opencode/core/session/schema"
import { Agent } from "@opencode/schema/agent"
import { Model } from "@opencode/schema/model"
import { Provider } from "@opencode/core/provider"
import { Effect } from "effect"

const gateway = (status: number, retryAfterMs?: number, headers: Record<string, string> = {}) =>
  new AIError({ reason: new ProviderInternalError({ message: "Bad gateway", retryAfterMs,
    http: { status, headers, url: "https://provider.invalid/fixture" } }) })
const label = new AIError({ reason: new UnknownProviderError({ message: "upstream_error: Upstream request failed" }) })
const body = new AIError({ reason: new ProviderInternalError({ message: "Unavailable",
  body: '{"error":{"type":"upstream_error","message":"Unavailable"}}' }) })

const plan = (...failures: AIError[]) => Effect.runPromise(Effect.gen(function* () {
  const decide = yield* ModelRetry.policy
  const result = []
  for (const cause of failures) result.push((yield* decide({ cause, retry: cause.isRetryable }))?.retry === true)
  return result
}))

describe("upstream request budget", () => {
  test("a gateway cannot keep the turn busy with alternating error shapes", async () => {
    for (const cause of [label, body, gateway(502), gateway(503), gateway(504)]) {
      expect(await plan(cause, cause, body)).toEqual([true, false, false])
    }
    expect(await plan(gateway(503), gateway(500), label)).toEqual([true, false, false])
    expect(await plan(gateway(500), gateway(503))).toEqual([true, false])
    expect(await plan(gateway(500), gateway(500))).toEqual([true, true])
  })
  test("recognizes a secondary upstream type behind another code in a Responses failure", async () => {
    const wrapped = new AIError({reason: new UnknownProviderError({
      message: "Service temporarily unavailable",
      body: '{"response":{"error":{"code":"service_busy","type":"upstream_error"}}}',
    })})
    expect(await plan(wrapped, wrapped)).toEqual([true, false])
  })
  test("a long Retry-After stops auto-replay instead of sending ahead of the server", async () => {
    expect(await plan(gateway(502, 60_000))).toEqual([false])
    expect(await plan(gateway(502, undefined, { "x-should-retry": "false" }))).toEqual([false])
    const decision = await Effect.runPromise(Effect.gen(function* () {
      const decide = yield* ModelRetry.policy
      return yield* decide({ cause: gateway(502, 4000), retry: true })
    }))
    expect(decision?.delay).toBeGreaterThanOrEqual(4000)
  })
  test("independent turns receive independent budgets", async () => {
    expect(await Promise.all([plan(body, label), plan(label, body)])).toEqual([[true, false], [true, false]])
  })
  test("a hook cannot reinstate an exhausted gateway attempt", async () => {
    const decisions = await Effect.runPromise(Effect.gen(function* () {
      const decide = yield* SessionRunnerRetry.policy(SessionSchema.ID.make("ses_gateway"))
      const answers = []
      for (const cause of [body, label]) answers.push((yield* decide({
        cause, error: { type: "provider.internal", message: cause.message }, retry: true,
        agent: Agent.ID.make("build"), model: Model.Ref.make({ id: Model.ID.make("test"), providerID: Provider.ID.make("fixture") }),
        hook: event => Effect.sync(() => { event.decision = { retry: true, delay: 1 } }),
      })).retry)
      return answers
    }))
    expect(decisions).toEqual([true, false])
  })
  test("a hook may postpone a replay, but a long wait ends automatic replay", async () => {
    const result = await Effect.runPromise(Effect.gen(function* () {
      const decide = yield* SessionRunnerRetry.policy(SessionSchema.ID.make("ses_gateway_hook"))
      return yield* decide({
        cause: gateway(502), error: { type: "provider.internal", message: "Unavailable" }, retry: true,
        agent: Agent.ID.make("build"), model: Model.Ref.make({ id: Model.ID.make("test"), providerID: Provider.ID.make("fixture") }),
        hook: event => Effect.sync(() => { event.decision = { retry: true, delay: 60_000 } }),
      })
    }))
    expect(result.retry).toBe(false)
  })
})
