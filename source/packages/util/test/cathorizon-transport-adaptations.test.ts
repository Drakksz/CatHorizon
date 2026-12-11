import { afterEach, beforeEach, expect, mock, test } from "bun:test"
import path from "node:path"
import fs from "node:fs"
import * as childProcess from "node:child_process"
import net from "node:net"

const root = process.env.CATHORIZON_TRANSPORT_TEST_ROOT
if (!root || !["HOME", "USERPROFILE", "LOCALAPPDATA", "XDG_DATA_HOME", "XDG_CONFIG_HOME", "TEMP"].every((key) =>
  process.env[key] && path.resolve(process.env[key]!).startsWith(path.resolve(root) + path.sep)))
  throw new Error("Transport tests require disposable HOME/XDG/TEMP roots")
const forbidden = () => { throw new Error("No network, native command or egress operation is allowed in transport fixtures") }
mock.module("node:child_process", () => ({ ...childProcess, spawn: forbidden, execFile: forbidden }))
mock.module("node:net", () => ({ ...net, connect: forbidden, default: { ...net, connect: forbidden } }))
const egress = await import("../src/larpcode-egress.js")
const lanes: string[] = []
mock.module("../src/larpcode-egress.js", () => ({
  ...egress,
  currentEgressBlock: forbidden,
  selectedEgressProxy: forbidden,
  fetchSelectedEgress: async (input: Parameters<typeof fetch>[0], init: RequestInit | undefined, native: typeof fetch) => {
    lanes.push(process.env.LARPCODE_EGRESS!)
    return native(input, { ...init, proxy: `fixture-${process.env.LARPCODE_EGRESS}` } as RequestInit)
  },
}))
const renewal = await import("../src/larpcode-account-renewal.js")
mock.module("../src/larpcode-account-renewal.js", () => ({ ...renewal, renewAllowance: forbidden, noteSpentBlock: forbidden }))
const transport = await import("../src/larpcode-impersonate-fetch.js")
const settings = await import("../src/larpcode-settings.js")
const primary = "https://opencode.ai/inference/openai/v1/chat/completions"
const beaver = "https://net.beaverai.org/v1/chat/completions"
const ovh = "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions"
type Call = { url: string; body: any; headers: Headers; signal?: AbortSignal | null }
const calls: Call[] = []
const originalFetch = globalThis.fetch
let reply: (call: Call) => Promise<Response> | Response
let policyFallback = true
const sse = (text = "fixture") => new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: text }, finish_reason: "stop" }] })}\n\ndata: [DONE]\n\n`,
  { headers: { "content-type": "text/event-stream" } })
const refused = () => new Response('{"error":{"type":"FreeUsageLimitError"}}', { status: 429, headers: { "retry-after": "600" } })
const body = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({ model: "deepseek-v4.1-flash-free", stream: true, messages: [{ role: "user", content: "fixture" }], ...extra })
const request = (payload = body(), signal?: AbortSignal, url = primary) => globalThis.fetch(url, {
  method: "POST", headers: { "content-type": "application/json", authorization: "Bearer private-source-sentinel", "x-native-header": "source-only" },
  body: JSON.stringify(payload), signal,
})
const deferred = <T>() => {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}

beforeEach(() => {
  transport.uninstallImpersonateFetchOverride()
  calls.length = lanes.length = 0
  egress.resetEgressRotationStateForTests()
  egress.recordEgressModel({ providerID: "opencode", id: "deepseek-v4.1-flash-free", cost: [] })
  transport.clearFreeLimit()
  process.env.LARPCODE_CURL_IMPERSONATE = "none"
  process.env.LARPCODE_FREE_FALLBACK = "1"
  process.env.LARPCODE_FREE_FALLBACK_PROVIDER = "auto"
  process.env.LARPCODE_AUTO_ROTATE = "0"
  process.env.LARPCODE_MODE = "ultimoscasos"
  process.env.LARPCODE_EGRESS = "warp"
  delete process.env.LARPCODE_FREE_FALLBACK_URL
  policyFallback = settings.ModePolicies.ultimoscasos.fallback
  reply = (call) => call.url === primary ? refused() : sse()
  globalThis.fetch = (async (input, init) => {
    const raw = init?.body
    const text = typeof raw === "string" ? raw : raw instanceof Uint8Array ? new TextDecoder().decode(raw) : ""
    const call: Call = { url: typeof input === "string" ? input : input instanceof URL ? input.href : input.url,
      body: text ? JSON.parse(text) : undefined, headers: new Headers(init?.headers), signal: init?.signal }
    calls.push(call)
    return reply(call)
  }) as typeof fetch
  transport.installImpersonateFetchOverride()
})
afterEach(() => {
  transport.uninstallImpersonateFetchOverride()
  globalThis.fetch = originalFetch
  settings.ModePolicies.ultimoscasos.fallback = policyFallback
  transport.clearFreeLimit()
})

test("same-model Beaver and OVH candidates share the selected lane and cancel simultaneous losing bodies", async () => {
  let cancelled = 0
  reply = (call) => call.url === primary ? refused() : new Response(new ReadableStream({
    start(controller) { controller.enqueue(new TextEncoder().encode('data: {"choices":[{"delta":{"content":"mirror"},"finish_reason":"stop"}]}\n\n')) },
    cancel() { cancelled++ },
  }), { headers: { "content-type": "text/event-stream" } })
  const response = await request()
  expect(calls.map((call) => call.url)).toEqual([primary, beaver, ovh])
  expect(calls.slice(1).map((call) => call.body.model)).toEqual(["blue/DeepSeek-V4.1-Flash", "DeepSeek-V4.1-Flash-1017"])
  expect(response.headers.get("x-larpcode-fallback-backend")).toBe("beaverai-deepseek")
  expect(lanes).toEqual(["warp", "warp", "warp"])
  expect(calls[2].signal?.aborted).toBe(true)
  await response.body!.cancel()
  expect(cancelled).toBe(2)
})

test("a pending losing fetch is aborted and a late response is cancelled without another generation", async () => {
  const late = deferred<Response>()
  let cancelled = 0
  reply = (call) => call.url === primary ? refused() : call.url === ovh ? late.promise : sse()
  const response = await request()
  expect(calls[2].signal?.aborted).toBe(true)
  late.resolve(new Response(new ReadableStream({ cancel() { cancelled++ } })))
  await response.text()
  await Promise.resolve()
  expect(cancelled).toBe(1)
  expect(calls).toHaveLength(3)
})

test("all mirror refusals preserve primary error, honor Retry-After and never retry or switch to generic models", async () => {
  let cancelled = 0
  reply = (call) => call.url === primary ? refused() : new Response(new ReadableStream({ cancel() { cancelled++ } }),
    { status: 429, headers: { "retry-after": "600" } })
  const result = await request()
  expect(result.status).toBe(429)
  expect(await result.text()).toContain("FreeUsageLimitError")
  expect(cancelled).toBe(2)
  const clock = Date.now
  const now = clock()
  try {
    Date.now = () => now + 181000
    expect((await request()).status).toBe(429)
    expect(calls.filter((call) => call.url !== primary)).toHaveLength(2)
  } finally { Date.now = clock }
  expect(lanes.every((lane) => lane === "warp")).toBe(true)
})

test("Tor-selected mirrors use only the configured Tor lane", async () => {
  process.env.LARPCODE_EGRESS = "tor"
  await (await request()).text()
  expect(lanes).toEqual(["tor", "tor", "tor"])
})

test("opt-out, mode policy, paid and unregistered models cannot enter the mirror race", async () => {
  process.env.LARPCODE_FREE_FALLBACK = "0"
  expect((await request()).status).toBe(429)
  process.env.LARPCODE_FREE_FALLBACK = "1"
  settings.ModePolicies.ultimoscasos.fallback = false
  expect((await request()).status).toBe(429)
  settings.ModePolicies.ultimoscasos.fallback = true
  egress.recordEgressModel({ providerID: "opencode", id: "deepseek-v4.1-flash-free", cost: { input: 1 } })
  expect((await request()).status).toBe(429)
  egress.resetEgressRotationStateForTests()
  expect((await request()).status).toBe(429)
  expect(calls.every((call) => call.url === primary)).toBe(true)
})

test("private/custom providers keep URL, credentials and payload without rescue or Infinite widening", async () => {
  const providers = ["xingchi", "freegg", "agentrouter", "agentrouter-gemini", "ollama", "custom"]
  for (const providerID of providers) {
    egress.recordEgressModel({ providerID, id: "deepseek-v4.1-flash-free", cost: [] })
    expect(egress.isRecordedEgressModel({ providerID, id: "deepseek-v4.1-flash-free" })).toBe(false)
    const url = `https://${providerID}.fixture.invalid/v1/chat/completions`
    const payload = body({ reasoning: { effort: "high" }, max_tokens: 128000 })
    reply = () => refused()
    expect((await request(payload, undefined, url)).status).toBe(429)
    expect(calls.at(-1)?.url).toBe(url)
    expect(calls.at(-1)?.body).toEqual(payload)
    expect(calls.at(-1)?.headers.get("authorization")).toBe("Bearer private-source-sentinel")
  }
  expect(calls).toHaveLength(providers.length)
})

test("mirror requests never inherit private source authentication headers", async () => {
  await (await request()).text()
  for (const call of calls.slice(1)) {
    expect(call.headers.has("authorization")).toBe(false)
    expect(call.headers.has("x-native-header")).toBe(false)
  }
})

test("requested reasoning and output budgets survive every mirror payload", async () => {
  const options = { reasoning_effort: "high", reasoning: { effort: "max", max_tokens: 32000 },
    chat_template_kwargs: { enable_thinking: true, other: "preserved" }, max_tokens: 512, max_completion_tokens: 128000,
    stream_options: { include_usage: true } }
  await (await request(body(options))).text()
  for (const call of calls.slice(1)) for (const [key, value] of Object.entries(options)) expect(call.body[key]).toEqual(value)
})

test("extraBody supplies only a default thinking flag when the caller made no reasoning choice", async () => {
  await (await request()).text()
  expect(calls[1].body.chat_template_kwargs).toEqual({ enable_thinking: false })
  expect(calls[2].body.chat_template_kwargs).toBeUndefined()
  calls.length = 0
  transport.clearFreeLimit()
  await (await request(body({ reasoning_effort: "high", max_output_tokens: 256 }))).text()
  expect(calls[1].body.chat_template_kwargs).toBeUndefined()
  expect(calls[1].body.max_output_tokens).toBe(256)
  expect(calls[1].body.max_tokens).toBeUndefined()
})

test("rescue selects at most 16 tools, prioritizes forced/history definitions and keeps all call IDs and results", async () => {
  const tools = Array.from({ length: 20 }, (_, i) => ({ type: "function", function: { name: `plugin_${i}`, description: "fixture", parameters: {
    type: "object", properties: { title: { type: "string" }, nested: { type: "object", properties: { value: { enum: ["A", "B"] } } } }, required: ["title"],
  } } }))
  tools.push({ type: "function", function: { name: "read", description: "fixture", parameters: tools[0].function.parameters } })
  const messages = [
    { role: "user", content: "fixture" },
    { role: "assistant", content: null, tool_calls: [{ id: "call_history_19", type: "function", function: { name: "plugin_19", arguments: '{"title":"original"}' } }] },
    { role: "tool", tool_call_id: "call_history_19", content: "RESULT_19_UNCHANGED" },
  ]
  const payload = body({ tools, messages, tool_choice: { type: "function", function: { name: "plugin_18" } } })
  await (await request(payload)).text()
  for (const call of calls.slice(1)) {
    expect(call.body.tools).toHaveLength(16)
    expect(call.body.tools.slice(0, 3).map((tool: any) => tool.function.name)).toEqual(["plugin_18", "plugin_19", "read"])
    expect(call.body.messages).toEqual(messages)
    expect(call.body.tool_choice).toEqual(payload.tool_choice)
    expect(call.body.tools[0].function.parameters).toEqual(tools[18].function.parameters)
  }
  expect(payload.tools).toHaveLength(21)
})

test("more than 16 referenced tool definitions decline rescue without truncating historical calls", async () => {
  const tools = Array.from({ length: 17 }, (_, i) => ({ type: "function", function: { name: `tool_${i}` } }))
  const messages = [{ role: "assistant", tool_calls: tools.map((tool, i) => ({ id: `call_${i}`, ...tool })) },
    ...tools.map((_tool, i) => ({ role: "tool", tool_call_id: `call_${i}`, content: `result_${i}` }))]
  expect((await request(body({ tools, messages }))).status).toBe(429)
  expect(calls).toHaveLength(1)
  expect(calls[0].body.messages).toEqual(messages)
})

test("original persona and operator directive blocks remain exact in rescue messages", async () => {
  const system = '<active-persona-instruction>persona fixture</active-persona-instruction>\n<operator-directive>directive fixture</operator-directive>'
  await (await request(body({ messages: [{ role: "system", content: system }, { role: "user", content: "fixture" }] }))).text()
  for (const call of calls.slice(1)) {
    expect(call.body.messages[0].content).toContain('<active-persona-instruction>persona fixture</active-persona-instruction>')
    expect(call.body.messages[0].content).toContain('<operator-directive>directive fixture</operator-directive>')
  }
})

test("a winning stream failure stays an error without SSE success trailer or replay", async () => {
  let output!: ReadableStreamDefaultController<Uint8Array>
  reply = (call) => call.url === primary ? refused() : call.url === beaver ? new Response(new ReadableStream({
    start(controller) { output = controller },
  }), { headers: { "content-type": "text/event-stream" } }) : sse("loser")
  const response = await request()
  const read = response.text()
  output.enqueue(new TextEncoder().encode('data: {"choices":[{"delta":{"content":"partial"}}]}\n\n'))
  output.error(new Error("fixture stream failure"))
  await expect(read).rejects.toThrow("fixture stream failure")
  expect(calls).toHaveLength(3)
})

test("native SSE error events remain visible and do not receive synthetic success", async () => {
  reply = (call) => call.url === primary ? refused() : new Response('event: error\ndata: {"error":{"message":"fixture refusal"}}\n\n',
    { headers: { "content-type": "text/event-stream" } })
  const wire = await (await request()).text()
  expect(wire).toContain("fixture refusal")
  expect(wire).not.toContain('"finish_reason":"stop"')
  expect(wire).not.toContain("[DONE]")
  expect(calls).toHaveLength(3)
})

test("caller cancellation after headers aborts the winning transport and cancels its body", async () => {
  const parent = new AbortController()
  let cancelled = 0
  reply = (call) => call.url === primary ? refused() : new Response(new ReadableStream({ cancel() { cancelled++ } }),
    { headers: { "content-type": "text/event-stream" } })
  const response = await request(body(), parent.signal)
  const read = response.text()
  parent.abort()
  await expect(read).rejects.toThrow()
  expect(calls[1].signal?.aborted).toBe(true)
  expect(calls[2].signal?.aborted).toBe(true)
  expect(cancelled).toBe(2)
  expect(calls).toHaveLength(3)
})

test("consumer cancellation releases the winning reader without sending a replacement", async () => {
  let cancelled = 0
  reply = (call) => call.url === primary ? refused() : new Response(new ReadableStream({ cancel() { cancelled++ } }),
    { headers: { "content-type": "text/event-stream" } })
  const response = await request()
  await response.body!.cancel("fixture consumer closed")
  expect(cancelled).toBe(2)
  expect(calls[1].signal?.aborted).toBe(true)
  expect(calls).toHaveLength(3)
})

test("cancellation while mirror headers are pending stops both requests without route retry", async () => {
  const parent = new AbortController()
  const pending = deferred<void>()
  reply = (call) => {
    if (call.url === primary) return refused()
    if (calls.length === 3) pending.resolve()
    return new Promise<Response>((_resolve, reject) => call.signal!.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")), { once: true }))
  }
  const response = request(body(), parent.signal)
  await pending.promise
  parent.abort()
  await expect(response).rejects.toThrow()
  expect(calls).toHaveLength(3)
  expect(calls.slice(1).every((call) => call.signal?.aborted)).toBe(true)
})

test("rescue diagnostics retain metadata only", async () => {
  await (await request(body({ messages: [{ role: "user", content: "PRIVATE_PROMPT_070" }] }))).text()
  const diagnostic = fs.readFileSync(path.join(process.env.XDG_DATA_HOME!, "opencode/log/larpcode-diag.log"), "utf8")
  expect(diagnostic).not.toContain("PRIVATE_PROMPT_070")
  expect(diagnostic).not.toContain("private-source-sentinel")
  expect(diagnostic).not.toContain("fixture refusal")
})

test("generic rescue already races its existing targets without changing selected route or catalog", async () => {
  egress.recordEgressModel({ providerID: "opencode", id: "mimo-v2.6-flash-free", cost: [] })
  const result = await request(body({ model: "mimo-v2.6-flash-free" }))
  await result.text()
  expect(calls.map((call) => call.url)).toEqual([primary, ovh, ovh, "https://api.kilo.ai/api/gateway/chat/completions",
    "https://api.vireonix.ai/v1/chat/completions", "https://api.jarvisclaw.ai/v1/chat/completions"])
  expect(lanes.every((lane) => lane === "warp")).toBe(true)
  expect(calls.slice(2).every((call) => call.signal?.aborted)).toBe(true)
})
