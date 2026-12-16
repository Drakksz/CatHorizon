import { afterEach, expect, test } from "bun:test"
import fs from "node:fs"
import path from "node:path"
import { Global } from "@opencode/util/global"
import { Layer } from "effect"
import { HttpRouter, HttpServer } from "effect/http"
import { LayerNode } from "@opencode/util/effect/layer-node"
import { Database } from "../src/database/database"
import { GambiarraPromptEnhancerLayer } from "../../server/src/handlers/gambiarra-prompt-enhancer"
import { GambiarraPromptEnhancer as enhancer } from "../src/gambiarra-prompt-enhancer"

const root = process.env.CATHORIZON_CURRENT_TEST_ROOT
if (!root || !Global.Path.data.startsWith(root + path.sep) || !process.env.XDG_CONFIG_HOME?.startsWith(root + path.sep)) {
  throw new Error("Use the isolated 0101 Enhancer fixture")
}
const originalFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = originalFetch })
function offline(handler: (init: RequestInit) => Promise<Response>) {
  globalThis.fetch = Object.assign((_: unknown, init?: RequestInit) => handler(init!), { preconnect: originalFetch.preconnect })
}
function response(content: string) {
  return Response.json({ choices: [{ finish_reason: "stop", message: { content } }] })
}

test("a fast echo cannot cancel a useful sibling or suppress later retries", async () => {
  const text = "Explique por que o painel demora para abrir."
  const proposal = "Explique a causa da demora para abrir o painel."
  let calls = 0
  offline(async () => {
    if (++calls === 1) return response(text)
    await Bun.sleep(20)
    return response(proposal)
  })
  expect(await enhancer.enhance({ text })).toMatchObject({ enhanced: proposal, skipped: false, engine: "vireonix" })
  expect(calls).toBe(2)
  expect(enhancer.wasRecentlyEnhanced(text)).toBe(false)
  expect(enhancer.wasRecentlyEnhanced(proposal)).toBe(true)
})

test("an echo is not an enhancement: try local wording without widening the provider set", async () => {
  const text = "quero que vc faça um painel de vendas"
  let calls = 0
  offline(async () => { calls++; return response(text) })
  expect(await enhancer.enhance({ text })).toMatchObject({ original: text, enhanced: "Faça um painel de vendas.",
    engine: "local-compiler", fallbackReason: "unchanged", skipped: false })
  expect(calls).toBe(2)
  const clear = "Explique as diferenças entre os dois painéis."
  offline(async () => response(clear))
  expect(await enhancer.enhance({ text: clear })).toMatchObject({ enhanced: clear, skipped: true, skipReason: "unchanged" })
  expect(enhancer.wasRecentlyEnhanced(clear)).toBe(false)
})

test("unavailable providers yield a labeled local proposal from the authored brief only", async () => {
  const text = "faz um painel apenas no celular, sem mudar a API."
  const sessionID = "ses_fixture_private"
  const requests: string[] = []
  offline(async init => {
    requests.push(String(init.body))
    return new Response("private-upstream-error", { status: 503 })
  })
  const result = await enhancer.enhance({ text, sessionID, mode: "auto" })
  expect(result).toMatchObject({ original: text, engine: "local-compiler", fallbackReason: "unavailable", skipped: false,
    enhanced: "Objetivo: Faça um painel\n\nEscopo: apenas no celular\n\nRestrições: sem mudar a API." })
  expect(requests).toHaveLength(4)
  expect(requests.join("")).not.toContain(sessionID)
  expect(JSON.stringify(result)).not.toContain("private-upstream-error")
  expect(enhancer.wasRecentlyEnhanced(result.enhanced, sessionID)).toBe(true)
  expect(enhancer.wasRecentlyEnhanced(text, sessionID)).toBe(false)
})

test("short informal requests improve offline without changing unrelated prose or commands", async () => {
  offline(async () => { throw Error("offline") })
  for (const [text, expected] of [
    ["faz um site", "Faça um site."], ["arruma o botão de busca", "Arrume o botão de busca."],
    ["melhora o seletor de tema", "Melhore o seletor de tema."], ["fix the layout", "Fix the layout."],
    ["escreva um texto", "escreva um texto"], ["agora só no app", "agora só no app"],
    ["git status --short", "git status --short"], ["Responda só JSON.", "Responda só JSON."],
    ["não mude o layout", "não mude o layout"], ["faz um site?", "faz um site?"],
  ]) {
    expect((await enhancer.enhance({ text, mode: "auto" })).enhanced).toBe(expected)
  }
})

test("a cancelled attempt does not start another race, return a fallback or mark its result", async () => {
  const text = "quero que vc crie um relatório de vendas"
  const controller = new AbortController()
  const signals: AbortSignal[] = []
  offline(async init => {
    signals.push(init.signal!)
    await Bun.sleep(25)
    return response("Crie um relatório de vendas.")
  })
  const pending = enhancer.enhance({ text, signal: controller.signal })
  controller.abort()
  await expect(pending).rejects.toThrow()
  expect(signals).toHaveLength(2)
  expect(signals.every(signal => signal.aborted)).toBe(true)
  await Bun.sleep(40)
  expect(enhancer.wasRecentlyEnhanced("Crie um relatório de vendas.")).toBe(false)
  await expect(enhancer.enhance({ text, signal: controller.signal })).rejects.toThrow()
  expect(signals).toHaveLength(2)
})

test("the real deadlines bound transports even if fetch ignores cancellation", async () => {
  const signals: AbortSignal[] = []
  offline(init => {
    signals.push(init.signal!)
    return new Promise<Response>(() => {})
  })
  const text = "quero que vc crie um painel mensal"
  const result = await enhancer.enhance({ text })
  expect(result).toMatchObject({ enhanced: "Crie um painel mensal.", engine: "local-compiler", fallbackReason: "timeout", skipped: false })
  expect(result.durationMs).toBeLessThan(21000)
  expect(signals).toHaveLength(4)
  expect(signals.every(signal => signal.aborted)).toBe(true)
}, 22000)

test("saved activation survives independent mode and rules updates, including OFF", () => {
  const file = path.join(Global.Path.data, "gambiarra-prompt-enhancer.json")
  const read = () => JSON.parse(fs.readFileSync(file, "utf8"))
  expect(enhancer.enabled()).toBe(false)
  enhancer.updateState({ enabled: true, customInstructions: "Respeite nomes próprios." })
  enhancer.setMode("surgical")
  expect(read()).toEqual({ enabled: true, mode: "surgical", customInstructions: "Respeite nomes próprios." })
  enhancer.setEnabled(false)
  enhancer.setCustomInstructions("")
  expect(read()).toEqual({ enabled: false, mode: "surgical", customInstructions: "" })
  expect(read()).toEqual(enhancer.getState())
})

function localApi() {
  const local = HttpRouter.toWebHandler(GambiarraPromptEnhancerLayer.pipe(
    HttpRouter.provideRequest(LayerNode.compile(Database.node)), Layer.provide(HttpServer.layerServices),
  ), { disableLogger: true })
  const url = "http://127.0.0.1/_larpcode/prompt-enhancer"
  const post = (route: string, input: unknown, signal?: AbortSignal) => local.handler(new Request(url + route, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input), signal,
  }))
  return { post, dispose: local.dispose }
}

test("the HTTP handler enforces persisted OFF even if an old editor still requests an automatic review", async () => {
  const local = localApi()
  const text = "cria um painel para pedidos"
  let calls = 0
  offline(async () => { calls++; return new Response(null, { status: 503 }) })
  try {
    await local.post("", { enabled: false, mode: "auto" })
    const blocked = await local.post("/enhance", { text, force: false })
    expect(await blocked.json()).toEqual({ ok: false, errorCode: "enhancer_disabled" })
    expect(calls).toBe(0)
    const manual = await local.post("/enhance", { text, force: true })
    expect(await manual.json()).toMatchObject({ ok: true, engine: "local-compiler", fallbackReason: "unavailable",
      enhanced: "Crie um painel para pedidos.", skipped: false })
    expect(enhancer.enabled()).toBe(false)
    expect(calls).toBe(4)
    await local.post("", { enabled: true })
    const automatic = await local.post("/enhance", { text, force: false })
    expect(await automatic.json()).toMatchObject({ ok: true, enhanced: "Crie um painel para pedidos.", skipped: false })
    expect(calls).toBe(8)
  } finally {
    enhancer.setEnabled(false)
    await local.dispose()
  }
})

test("HTTP 502 upstream_error yields a usable local review without exposing the provider body", async () => {
  const local = localApi()
  const text = "faz um painel de vendas"
  const calls: AbortSignal[] = []
  offline(async init => {
    calls.push(init.signal!)
    return Response.json({ error: { code: "upstream_error", type: "upstream_error", message: "private_fixture_detail" } },
      { status: 502 })
  })
  try {
    await local.post("", { enabled: true, mode: "auto" })
    const preview = await local.post("/enhance", { text, force: false })
    const result = await preview.json()
    expect(preview.status).toBe(200)
    expect(result).toMatchObject({ ok: true, original: text, enhanced: "Faça um painel de vendas.", skipped: false,
      engine: "local-compiler", fallbackReason: "upstream_error", fallbackStatus: 502 })
    expect(JSON.stringify(result)).not.toContain("private_fixture_detail")
    expect(calls).toHaveLength(4)
    expect(calls.every(signal => signal.aborted)).toBe(true)
    expect(enhancer.wasRecentlyEnhanced(text)).toBe(false)
  } finally {
    enhancer.setEnabled(false)
    await local.dispose()
  }
})

test("HTTP 200 upstream_error payload is classified and converted to a private local fallback", async () => {
  const local = localApi()
  const text = "faz um painel de pedidos"
  offline(async () => Response.json({ error: { type: "server_error", code: "upstream_error", message: "PRIVATE_UPSTREAM_BODY" } }))
  try {
    await local.post("", { enabled: true })
    const preview = await local.post("/enhance", { text, force: false })
    const result = await preview.json()
    expect(result).toMatchObject({ ok: true, original: text, enhanced: "Faça um painel de pedidos.",
      engine: "local-compiler", fallbackReason: "upstream_error", skipped: false })
    expect(result).not.toHaveProperty("fallbackStatus")
    expect(JSON.stringify(result)).not.toContain("PRIVATE_UPSTREAM_BODY")
  } finally {
    enhancer.setEnabled(false)
    await local.dispose()
  }
})

test("upstream HTTP 504 and 408 are distinguished from the local request deadline", async () => {
  const local = localApi()
  const text = "faz um painel de pedidos"
  try {
    await local.post("", { enabled: true })
    for (const status of [504, 408]) {
      offline(async () => new Response("PRIVATE_GATEWAY_BODY", { status }))
      const preview = await local.post("/enhance", { text, force: false })
      const result = await preview.json()
      expect(result).toMatchObject({ ok: true, original: text, enhanced: "Faça um painel de pedidos.",
        engine: "local-compiler", fallbackReason: "upstream_timeout", fallbackStatus: status, skipped: false })
      expect(JSON.stringify(result)).not.toContain("PRIVATE_GATEWAY_BODY")
    }
  } finally {
    enhancer.setEnabled(false)
    await local.dispose()
  }
})

test("cancelling the HTTP request aborts the active transports and never starts the second pair", async () => {
  const local = localApi()
  const controller = new AbortController()
  const started = Promise.withResolvers<void>()
  const signals: AbortSignal[] = []
  offline(init => {
    signals.push(init.signal!)
    if (signals.length === 2) started.resolve()
    return new Promise<Response>(() => {})
  })
  try {
    const pending = local.post("/enhance", { text: "faz um painel para comparar dados", force: true }, controller.signal)
      .then(reply => reply.ok, () => false)
    await started.promise
    controller.abort()
    expect(await pending).toBe(false)
    expect(signals).toHaveLength(2)
    expect(signals.every(signal => signal.aborted)).toBe(true)
    expect(enhancer.wasRecentlyEnhanced("Faça um painel para comparar dados.")).toBe(false)
  } finally {
    controller.abort()
    await local.dispose()
  }
}, 5000)
