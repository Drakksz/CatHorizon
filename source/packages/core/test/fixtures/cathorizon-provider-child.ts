import { mock } from "bun:test"
import assert from "node:assert/strict"
import { Effect, Layer, Stream } from "effect"
import { HttpClient, HttpClientResponse } from "effect/http"
import type { SessionHttpResponse } from "@opencode/plugin/effect/session"
import * as Settings from "@opencode/util/larpcode-settings"
import { Model } from "../../src/model.js"
import { Provider } from "../../src/provider.js"
import { Config } from "../../src/config.js"
import { Bus } from "../../src/bus.js"

// All requests, including Tor and Beaver model discovery, stay in memory.
const scenario = process.argv[2]!
const providerID = scenario === "keyless" ? "ovhcloud" : scenario === "pollinations" ? "pollinations" : "beaverai"
const host = providerID === "ovhcloud" ? "oai.endpoints.kepler.ai.cloud.ovh.net"
  : providerID === "pollinations" ? "text.pollinations.ai" : "net.beaverai.org"
const modelID = scenario === "keyless" || scenario === "beaver-mirror" ? "DeepSeek-V4.1-Flash-1017"
  : scenario === "pollinations" ? "openai-fast" : "fixture-fast"
const ref = Model.Ref.parse(`${providerID}/${modelID}`)
const requests: string[] = []
const responder = async (input: Parameters<typeof fetch>[0]) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url
  requests.push(url)
  if (new URL(url).hostname === host) return new Response("fixture slot busy", { status: 503 })
  if (!/apisfreellm|jarvisclaw|vireonix|api\.kilo\.ai|oai\.endpoints\.kepler\.ai\.cloud\.ovh\.net/.test(url)) {
    throw new Error("Unexpected fixture destination")
  }
  return Response.json({ choices: [{ message: { content: "fixture rescue" }, finish_reason: "stop" }] })
}
globalThis.fetch = responder as typeof fetch
mock.module("../../src/larpcode-socks-dispatcher.js", () => ({ torFetch: responder }))

const { KeylessProvidersPlugin } = await import("../../src/plugin/provider/larpcode-keyless.js")
const { PollinationsPlugin } = await import("../../src/plugin/provider/pollinations.js")
const { BeaverAIPlugin } = await import("../../src/plugin/provider/beaverai.js")
const plugin = scenario === "keyless" ? KeylessProvidersPlugin : scenario === "pollinations" ? PollinationsPlugin : BeaverAIPlugin
const hooks = new Map<string, (event: SessionHttpResponse) => Effect.Effect<void>>()
let discovered!: () => void
const discovery = new Promise<void>((resolve) => { discovered = resolve })
const context = {
  integration: { transform: () => Effect.void, reload: () => Effect.sync(discovered), connection: { active: () => Effect.succeed(undefined) } },
  provider: { transform: () => Effect.void, reload: () => Effect.void },
  session: { hook(name: string, hook: (event: SessionHttpResponse) => Effect.Effect<void>, options?: { providerID?: string }) {
    if (String(options?.providerID) === providerID) hooks.set(name, hook)
    return Effect.void
  } },
  event: { subscribe: () => Stream.empty },
} as unknown as Parameters<typeof plugin.effect>[0]
const anonymous = { allow_anonymous: true, anonymous: { max_tokens: 512 },
  capabilities: { tools: "verified", prompt_cache: "verified", prompt_speed: 2000, generation_speed: 80 } }
const services = [
  Layer.mock(Model.Service)({ get: (provider: Provider.ID, id: Model.ID) => Effect.succeed(Model.Info.default(provider, id)) }),
  Layer.mock(Config.Service)({ entries: () => Effect.succeed([]) }),
  Layer.mock(Bus.Service)({ subscribe: () => Stream.empty }),
  Layer.succeed(HttpClient.HttpClient, HttpClient.make((request) => Effect.succeed(HttpClientResponse.fromWeb(request,
    Response.json({ data: [{ id: modelID, ...anonymous }, { id: "fixture-sibling", ...anonymous }] }))))),
]
// InternalPlugin advertises every application service; this fixture supplies the concrete services used here.
await Effect.runPromise(plugin.effect(context).pipe(
  Effect.andThen(providerID === "beaverai" ? Effect.promise(() => discovery) : Effect.void),
  Effect.provide(Layer.mergeAll(services[0]!, services[1]!, services[2]!, services[3]!)), Effect.scoped,
) as Effect.Effect<void>)
assert.ok(hooks.has("http.response"))

const invoke = async () => {
  requests.length = 0
  const continuation = scenario === "beaver-retry"
  const sse = scenario === "beaver-sse-rescue"
  const original = continuation
    ? Response.json({ choices: [{ message: { content: "partial " }, finish_reason: "length" }] })
    : sse ? new Response('data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n',
      { headers: { "content-type": "text/event-stream" } })
    : new Response("fixture no slot", { status: scenario === "pollinations" ? 400 : 503 })
  const event = { model: ref, sessionID: "ses_provider_fixture", agent: "fixture", kind: "primary",
    request: new Request(`https://${host}${providerID === "pollinations" ? "/openai" : "/v1/chat/completions"}`, { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: modelID, messages: [{ role: "user", content: "fixture" }], stream: false }) }), response: original,
  } as SessionHttpResponse
  await Effect.runPromise(hooks.get("http.response")!(event))
  const text = await event.response.text()
  return { text, cross: requests.filter((url) => new URL(url).hostname !== host).length,
    same: requests.filter((url) => new URL(url).hostname === host).length }
}

process.env.LARPCODE_FREE_FALLBACK = "0"
const off = await invoke()
assert.equal(off.cross, 0)
assert.ok(!off.text.includes("fixture rescue"))
if (!scenario.includes("sse")) assert.ok(off.same > 0)

process.env.LARPCODE_FREE_FALLBACK = "1"
Settings.ModePolicies.normal.fallback = false
const policyOff = await invoke()
assert.equal(policyOff.cross, 0)
assert.ok(!policyOff.text.includes("fixture rescue"))

Settings.ModePolicies.normal.fallback = true
const enabled = await invoke()
assert.ok(enabled.cross > 0)
assert.ok(enabled.text.includes("fixture rescue"))
console.log(JSON.stringify({ scenario, passed: true, off_cross: off.cross, policy_off_cross: policyOff.cross, enabled_cross: enabled.cross }))
