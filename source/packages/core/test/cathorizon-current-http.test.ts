import { afterEach, expect, spyOn } from "bun:test"
import fs from "node:fs"
import path from "node:path"
import { Global } from "@opencode/util/global"
import { Layer } from "effect"
import { HttpRouter, HttpServer } from "effect/http"
import { LayerNode } from "@opencode/util/effect/layer-node"
import { Database } from "../src/database/database"
import { Credential } from "../src/credential"
import { GambiarraPromptEnhancerLayer } from "../../server/src/handlers/gambiarra-prompt-enhancer"
import { GambiarraPrereleaseLayer } from "../../server/src/handlers/gambiarra-prerelease"
import { GambiarraPromptEnhancer as Enhancer } from "../src/gambiarra-prompt-enhancer"
import { contract } from "../../../../tools/test_current_integration_support"

const guardedFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = guardedFetch })
const server = (marketplace: Layer.Layer<never, never, HttpRouter.HttpRouter> = Layer.empty) => HttpRouter.toWebHandler(Layer.mergeAll(
  GambiarraPromptEnhancerLayer, GambiarraPrereleaseLayer, marketplace,
).pipe(HttpRouter.provideRequest(LayerNode.compile(Database.node)), Layer.provide(HttpServer.layerServices)), { disableLogger: true })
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
    globalThis.fetch = Object.assign(async () => {
      calls++
      return new Response(JSON.stringify({ choices: [{ message: { content: rewritten } }] }))
    }, { preconnect: guardedFetch.preconnect })
    const response = await local.handler(jsonRequest("/_larpcode/prompt-enhancer/enhance", { text: "Implemente parse(42), porta 6065.", mode: "auto" }))
    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ ok: true, original: "Implemente parse(42), porta 6065.", enhanced: rewritten, skipped: false, turn: "initial" })
    expect(calls).toBe(2)
  } finally { await local.dispose() }
})

contract("HTTP04", "a reviewed follow-up is marked for its own session only", async () => {
  const local = server()
  const route = "/_larpcode/prompt-enhancer/enhance"
  const text = "Mostre somente as lojas do trimestre atual."
  try {
    for (const sessionID of [42, "invalid", {}]) {
      expect((await local.handler(jsonRequest(route, { sessionID, text, markOnly: true }))).status).toBe(400)
    }
    const sessionID = "ses_marked"
    const response = await local.handler(jsonRequest(route, { sessionID, text, markOnly: true }))
    expect(await response.json()).toMatchObject({ ok: true, marked: true })
    expect(Enhancer.shouldSkipEnhancement(text, { sessionID }).reason).toBe("already_enhanced")
    expect(Enhancer.shouldSkipEnhancement(text, { sessionID: "ses_other" }).skip).toBe(false)
    expect(Enhancer.shouldSkipEnhancement(text).skip).toBe(false)
    const repeated = await local.handler(jsonRequest(route, { text, sessionID, force: false }))
    expect(await repeated.json()).toMatchObject({ skipped: true, skipReason: "already_enhanced", turn: "initial" })
  } finally { await local.dispose() }
})

contract("HTTP05", "a failed settings replacement preserves all saved preferences and permits a retry", async () => {
  const local = server()
  const route = "/_larpcode/prompt-enhancer"
  const file = path.join(Global.Path.data, "gambiarra-prompt-enhancer.json")
  const previous: Enhancer.PromptEnhancerState = { enabled: false, mode: "architect", customInstructions: "previous" }
  const next: Enhancer.PromptEnhancerState = { enabled: true, mode: "surgical", customInstructions: "updated" }
  try {
    expect((await local.handler(jsonRequest(route, previous))).status).toBe(200)
    const bytes = fs.readFileSync(file)
    const rename = fs.renameSync
    const failing = spyOn(fs, "renameSync").mockImplementation((from, to) => {
      if (to === file) throw new Error("fixture-only filesystem failure")
      return rename(from, to)
    })
    try {
      const failed = await local.handler(jsonRequest(route, next))
      expect(failed.status).toBe(500)
      expect(await failed.json()).toEqual({ ok: false, error: "Não foi possível salvar as preferências do Enhancer." })
      expect(Enhancer.getState()).toEqual(previous)
      expect(fs.readFileSync(file)).toEqual(bytes)
      expect(fs.readdirSync(Global.Path.data).filter((name) => name.startsWith(path.basename(file) + "."))).toEqual([])
    } finally { failing.mockRestore() }
    const retried = await local.handler(jsonRequest(route, next))
    expect(await retried.json()).toMatchObject({ ok: true, ...next })
    expect(JSON.parse(fs.readFileSync(file, "utf8"))).toEqual(next)
  } finally { await local.dispose() }
})

contract("HTTP03", "Discord OAuth login routes return 404 while public JB and local compatibility routes remain available", async () => {
  const { GambiarraMarketplaceLayer } = await import("../../server/src/handlers/gambiarra-marketplace")
  const local = server(GambiarraMarketplaceLayer.pipe(HttpRouter.provideRequest(Layer.mock(Credential.Service, {}))))
  try {
    for (const name of ["me", "start", "poll", "sync", "logout"]) {
      const route = `http://127.0.0.1/_larpcode/auth/${name}`
      for (const method of ["GET", "POST"]) expect((await local.handler(new Request(route, { method }))).status).toBe(404)
    }
    const marketplace = await local.handler(new Request("http://127.0.0.1/_larpcode/marketplace/status"))
    expect(marketplace.status).toBe(200)
    expect(await marketplace.json()).toMatchObject({ ok: true })
    const jb = await local.handler(new Request("http://127.0.0.1/_larpcode/jb"))
    expect(jb.status).toBe(200)
    const status = await local.handler(new Request("http://127.0.0.1/_larpcode/prerelease/status"))
    expect(await status.json()).toMatchObject({ ok: true, enforced: false, state: "disabled", code: "local_execution" })
    const exit = await local.handler(jsonRequest("/_larpcode/prerelease/exit", {}))
    expect(exit.status).toBe(409)
    expect(await exit.json()).toMatchObject({ ok: false, exiting: false })
  } finally { await local.dispose() }
})
