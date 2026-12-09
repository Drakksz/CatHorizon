import { afterEach, expect } from "bun:test"
import { Layer } from "effect"
import { HttpRouter, HttpServer } from "effect/http"
import { GambiarraPromptEnhancerLayer } from "../../server/src/handlers/gambiarra-prompt-enhancer"
import { GambiarraPrereleaseLayer } from "../../server/src/handlers/gambiarra-prerelease"
import { contract } from "../../../../tools/test_current_integration_support"

const guardedFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = guardedFetch })
const server = (marketplace = Layer.empty) => HttpRouter.toWebHandler(Layer.mergeAll(
  GambiarraPromptEnhancerLayer, GambiarraPrereleaseLayer, marketplace,
).pipe(Layer.provide(HttpServer.layerServices)))
const jsonRequest = (route: string, body: unknown) => new Request(`http://127.0.0.1${route}`, {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
})

contract("HTTP01", "real HTTP settings round-trip all modes and retain the saved disabled choice", async () => {
  const local = server()
  try {
    for (const mode of ["auto", "architect", "surgical", "ultra"]) {
      const response = await local.handler(jsonRequest("/_larpcode/prompt-enhancer", { enabled: false, mode, customInstructions: "HTTP_FIXTURE_13" }))
      expect(response.status).toBe(200)
      const current = await local.handler(new Request("http://127.0.0.1/_larpcode/prompt-enhancer"))
      expect(await current.json()).toMatchObject({ ok: true, enabled: false, mode, customInstructions: "HTTP_FIXTURE_13" })
    }
    const enabled = await local.handler(jsonRequest("/_larpcode/prompt-enhancer?enabled=true", { enabled: false }))
    expect(await enabled.json()).toMatchObject({ enabled: true, mode: "ultra" })
  } finally { await local.dispose() }
})

contract("HTTP02", "HTTP enhance rejects malformed requests, accepts mark-only, and dispatches a rewrite through fixture fetch", async () => {
  const local = server()
  try {
    for (const body of ["null", "{invalid", JSON.stringify({ text: "  " })]) {
      expect((await local.handler(new Request("http://127.0.0.1/_larpcode/prompt-enhancer/enhance", {
        method: "POST", headers: { "content-type": "application/json" }, body,
      }))).status).toBe(400)
    }
    expect(await (await local.handler(jsonRequest("/_larpcode/prompt-enhancer/enhance", { text: "Mark this fixture", markOnly: true }))).json()).toMatchObject({ ok: true, marked: true })
    let calls = 0
    const rewritten = "Implemente somente o parser solicitado, preservando parse(42), a porta 6065 e todos os contratos existentes."
    globalThis.fetch = (async () => {
      calls++
      return new Response(JSON.stringify({ choices: [{ message: { content: rewritten } }] }))
    }) as typeof fetch
    const response = await local.handler(jsonRequest("/_larpcode/prompt-enhancer/enhance", { text: "Implemente parse(42), porta 6065.", mode: "auto" }))
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ ok: true, original: "Implemente parse(42), porta 6065.", enhanced: rewritten, skipped: false })
    expect(calls).toBe(2)
  } finally { await local.dispose() }
})

contract("HTTP03", "Discord OAuth login routes return 404 while public JB and local compatibility routes remain available", async () => {
  const { GambiarraMarketplaceLayer } = await import("../../server/src/handlers/gambiarra-marketplace")
  const local = server(GambiarraMarketplaceLayer)
  try {
    for (const name of ["me", "start", "poll", "sync", "logout"]) {
      const route = `http://127.0.0.1/_larpcode/auth/${name}`
      for (const method of ["GET", "POST"]) expect((await local.handler(new Request(route, { method }))).status).toBe(404)
    }
    const marketplace = await local.handler(new Request("http://127.0.0.1/_larpcode/marketplace/status"))
    expect(marketplace.status).toBe(200)
    expect((await marketplace.json()).ok).toBe(true)
    const jb = await local.handler(new Request("http://127.0.0.1/_larpcode/jb"))
    expect(jb.status).toBe(200)
    const status = await local.handler(new Request("http://127.0.0.1/_larpcode/prerelease/status"))
    expect(await status.json()).toMatchObject({ ok: true, enforced: false, state: "disabled", code: "local_execution" })
    const exit = await local.handler(jsonRequest("/_larpcode/prerelease/exit", {}))
    expect(exit.status).toBe(409)
    expect(await exit.json()).toMatchObject({ ok: false, exiting: false })
  } finally { await local.dispose() }
})
