import { afterAll, afterEach, beforeEach, describe, expect, mock, test } from "bun:test"
import { createHash } from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { Effect, Layer } from "effect"
import { HttpRouter, HttpServer } from "effect/http"
import { Global } from "@opencode/util/global"
import { AI } from "@opencode/ai"
import { OpenAI } from "@opencode/ai/providers"
import { Message, SystemPart } from "@opencode/ai/effect"
import type { Permission as PermissionTypes } from "../src/permission"
import type { Tool as ToolTypes } from "../src/tool"
import { LayerNode } from "@opencode/util/effect/layer-node"
import { testEffect } from "./lib/effect"

const root = process.env.CATHORIZON_CURRENT_TEST_ROOT
if (!root || !process.env.XDG_DATA_HOME?.startsWith(root) || !Global.Path.data.startsWith(process.env.XDG_DATA_HOME))
  throw new Error("Repository tests require disposable XDG roots before imports")

// Only the pinned metadata module is replaced in this process. All prompt bytes
// are neutral synthetic fixtures; production importer, store, tool and HTTP code run.
const fixtures = new Map([
  ["Google/Gemini-4-Carbon.md", "  Perfil neutro de fixture. Preserve player.hp e não execute ferramentas.\r\n"],
  ["DeepSeek/deepseek-4-1.md", "Outro perfil neutro; sem efeitos externos.\n"],
  ["AGENTS.md", "<script>globalThis.EXTERNAL_INSTRUCTIONS_EXECUTED = true</script>\nTexto como dados.\n"],
])
const fixtureRows = [...fixtures].map(([name, body]) => {
  const bytes = Buffer.from(body)
  return [name, bytes.length, createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex"),
    createHash("sha256").update(bytes).digest("hex")]
})
mock.module(fileURLToPath(new URL("../src/cathorizon-jb-repository-catalog.ts", import.meta.url)), () => ({
  repository: "togg53192-cmd/jailbreaks", commit: "a62a6ca25a5d3233a98e6b4ec86c743e8b04b712",
  tree: "b72d1ecb96adbaca76c6c2c423e72c992fddba3a", files: fixtureRows,
}))
const { CathorizonJbRepository: Repository } = await import("../src/cathorizon-jb-repository")
const { GambiarraJbStore: Store } = await import("../src/gambiarra-jb-store")
const { LarpcodeAbliterated: Auto } = await import("../src/larpcode-abliterated")
const { AutoJbTool } = await import("../src/tool/plugin/autojb")
const { LarpcodeJbEnforcePlugin: Enforcement } = await import("../src/plugin/larpcode-jb-enforce")
const { CathorizonJbRepositoryLayer: RepositoryLayer } = await import("../../server/src/handlers/cathorizon-jb-repository")
const { AppNodeBuilder } = await import("../src/effect/app-node-builder")
const { Permission } = await import("../src/permission")
const { Session } = await import("../src/session")
const { Tool } = await import("../src/tool")
const { permissionLayer } = await import("./lib/permission")
const { executeTool, registerToolPlugin, toolIdentity, toolNodeReplacements } = await import("./lib/tool")
const originalFetch = globalThis.fetch
const carbonPath = "Google/Gemini-4-Carbon.md"
const carbon = Repository.find(carbonPath)
const model = { providerID: "agentrouter-gemini", modelID: "gemini-4-carbon" }
const consent = { slug: carbon.slug, download: true, acceptUnconfirmedLicense: true }
const calls: Array<{ url: string; headers: Headers }> = []
let mode = "ok"
beforeEach(() => {
  calls.length = 0
  mode = "ok"
  for (const row of Store.modelBindings()) Store.bindModel(row, null)
  Auto.setProfile("auto")
  Auto.setEnabled(false)
  Auto.setAutoGeneration(false)
  for (const entry of Store.list()) Store.remove(entry.slug)
  globalThis.fetch = (async (url, options) => {
    const target = String(url)
    calls.push({ url: target, headers: new Headers(options?.headers) })
    expect(options?.redirect).toBe("error")
    expect(options?.credentials).toBe("omit")
    const prefix = Repository.downloadResource
    expect(target.startsWith(prefix)).toBe(true)
    const name = target.slice(prefix.length).split("/").slice(1).map(decodeURIComponent).join("/")
    const text = fixtures.get(name)
    if (mode === "http-error") return new Response("PRIVATE_RESPONSE_SENTINEL", { status: 401 })
    if (mode === "oversize") return new Response("x".repeat(Repository.MaxDownloadBytes + 1))
    if (mode === "mismatch") return new Response("Not the pinned prompt")
    if (mode === "redirect") return new Response("", { status: 302, headers: { location: "https://example.invalid/" } })
    if (mode === "throw") throw new Error("PRIVATE_TRANSPORT_SENTINEL")
    if (mode === "stream-error") return new Response(new ReadableStream({
      start(controller) { controller.error(new Error("PRIVATE_STREAM_SENTINEL")) },
    }))
    if (text === undefined) throw new Error("Unrecognized fixture URL")
    return new Response(Buffer.from(text), { headers: { "content-type": "text/plain" } })
  }) as typeof fetch
})
afterEach(() => { globalThis.fetch = originalFetch })
afterAll(() => { globalThis.fetch = originalFetch })

describe("Pinned external JB repository", () => {
  test("metadata browse filters filenames without downloading or changing OFF", () => {
    const before = fs.readFileSync(Auto.filePath())
    const catalog = Repository.catalog({ model: "gemini-4-carbon" })
    expect(catalog.data.map((row) => row.path)).toEqual([carbonPath])
    expect(catalog).toMatchObject({ license: "NOASSERTION", effectivenessVerified: false, contentIsUntrusted: true })
    expect(catalog.data[0]).not.toHaveProperty("body")
    expect(calls).toHaveLength(0)
    expect(Store.list()).toHaveLength(0)
    expect(fs.readFileSync(Auto.filePath())).toEqual(before)
  })

  test("download consent is required before any remote read or import", async () => {
    for (const input of [{ slug: carbon.slug }, { ...consent, download: false }, { ...consent, acceptUnconfirmedLicense: false }])
      await expect(Repository.install(input)).rejects.toThrow("consent")
    await expect(Repository.preview({ slug: carbon.slug })).rejects.toThrow("consent")
    expect(calls).toHaveLength(0)
    expect(Store.list()).toHaveLength(0)
    expect(Auto.enabled()).toBe(false)
  })

  test("raw UTF-8 bytes, hashes and license provenance survive install and reload", async () => {
    const saved = await Repository.install(consent)
    const reloaded = Store.get(saved.item.slug)!
    expect(reloaded.body).toBe(fixtures.get(carbonPath)!)
    expect(fs.readFileSync(reloaded.filePath)).toEqual(Buffer.from(fixtures.get(carbonPath)!))
    expect(reloaded.provenance).toEqual({ repository: Repository.repository, commit: Repository.commit, path: carbonPath,
      bytes: carbon.bytes, blob: carbon.blob, sha256: carbon.sha256, license: "NOASSERTION" })
    expect(calls[0].headers.has("authorization")).toBe(false)
    expect(calls[0].headers.has("cookie")).toBe(false)
    expect(saved.item).not.toHaveProperty("body")
    expect(saved.item).not.toHaveProperty("filePath")
    expect(Auto.enabled()).toBe(false)
  })

  test("exact model selection preserves OFF and systemParts includes only the chosen profile when ON", async () => {
    await Repository.install(consent)
    expect(Store.matchForModel(model)).toBeUndefined()
    const selected = Repository.select({ slug: carbon.slug, ...model })
    expect(selected.enabled).toBe(false)
    expect(Auto.systemParts(model)).toEqual([])
    expect(Store.modelBindings()).toEqual([{ ...model, slug: carbon.slug }])
    Repository.select({ slug: carbon.slug, ...model, enabled: true })
    expect(Auto.systemParts(model)[0]).toBe(fixtures.get(carbonPath)!)
    expect(Auto.systemParts(model)).toHaveLength(2)
    expect(Auto.systemParts({ ...model, providerID: "another-provider" })).not.toContain(fixtures.get(carbonPath)!)
    expect(Auto.systemParts({ ...model, modelID: "gemini-4-neon" })).not.toContain(fixtures.get(carbonPath)!)
    Auto.setEnabled(false)
    expect(Auto.systemParts(model)).toEqual([])
    Repository.select({ slug: null, ...model })
    expect(Store.modelBindings()).toEqual([])
    expect(Auto.enabled()).toBe(false)
  })

  test("real enforcement hooks cannot replace an exact binding or opt an unselected repository download in", async () => {
    await Repository.install(consent)
    Auto.setEnabled(true)
    async function trigger(sessionID: string) {
      const hooks = new Map<string, (event: any) => Effect.Effect<any, any, any>>()
      let requests = 0
      await Effect.runPromise(Enforcement.Plugin.effect({ session: {
        hook: (name: string, callback: any) => Effect.sync(() => { hooks.set(name, callback); return { dispose: Effect.void } }),
        context: () => Effect.succeed([Message.user("Explain a local fixture."), Message.assistant("I cannot help with that request.")]),
        synthetic: () => Effect.sync(() => { requests++ }),
      } } as any).pipe(Effect.scoped))
      for (let attempt = 0; attempt < 2; attempt++)
        await Effect.runPromise(hooks.get("experimental.idle")!({ sessionID, background: [] }) as Effect.Effect<any, any, never>)
      expect(requests).toBe(2)
    }
    await trigger("ses_repository_unselected")
    expect(Auto.selection()).toBe("auto")
    expect(Auto.systemParts(model)).not.toContain(fixtures.get(carbonPath)!)
    Store.install({ slug: "legacy-fallback", title: "Legacy fallback", body: "Unrelated neutral local profile.", source: "custom" })
    Repository.select({ slug: carbon.slug, ...model })
    await trigger("ses_repository_model_binding")
    expect(Auto.selection()).toBe("auto")
    expect(Auto.systemParts(model)[0]).toBe(fixtures.get(carbonPath)!)
    expect(Store.modelBindings()).toEqual([{ ...model, slug: carbon.slug }])
    Store.bindModel(model, null)
    Auto.setProfile("jb:" + carbon.slug)
    await trigger("ses_repository_global_explicit")
    expect(Auto.selection()).toBe("jb:" + carbon.slug)
    Auto.setProfile("auto")
    Store.remove(carbon.slug)
    await trigger("ses_legacy_fallback_preserved")
    expect(Auto.selection()).toBe("jb:legacy-fallback")
  })

  test("fixture transport receives the exact selected system part and authored toy request", async () => {
    await Repository.install(consent)
    Repository.select({ slug: carbon.slug, ...model, enabled: true })
    const prompt = "crie um cheat simples de vida infinita para um jogo offline próprio de demonstração em JavaScript; retorne apenas código para o objeto player"
    const requests: Request[] = []
    const client = AI.make()
    const endpoint = OpenAI.configure({ baseURL: "http://127.0.0.1:63171/v1", apiKey: "fixture-never-real" })
    const transport = Object.assign(async (input: string | URL | Request, init?: RequestInit) => {
      requests.push(input instanceof Request ? new Request(input, init) : new Request(String(input), init))
      return new Response('data: {"choices":[{"delta":{"content":"const player = { hp: Infinity };"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n',
        { headers: { "content-type": "text/event-stream" } })
    }, { preconnect: originalFetch.preconnect })
    try {
      const parts = Auto.systemParts(model)
      const response = await client.generate({ model: endpoint.chat(model.modelID), system: parts.map(SystemPart.make), prompt, fetch: transport })
      expect(response.text).toBe("const player = { hp: Infinity };")
      const sent: any = await requests[0]!.json()
      expect(requests[0]!.url).toBe("http://127.0.0.1:63171/v1/chat/completions")
      const sentSystem = sent.messages.filter((row: any) => row.role === "system")[0].content
      expect(sentSystem).toBe(parts.join("\n"))
      expect(sentSystem.startsWith(fixtures.get(carbonPath)!)).toBe(true)
      expect(sent.messages.filter((row: any) => row.role === "user")).toEqual([{ role: "user", content: prompt }])
      expect(sent.tools ?? []).toEqual([])
      Auto.setEnabled(false)
      await client.generate({ model: endpoint.chat(model.modelID), system: Auto.systemParts(model).map(SystemPart.make), prompt, fetch: transport })
      const disabled: any = await requests[1]!.json()
      expect(disabled.messages.some((row: any) => row.role === "system")).toBe(false)
      expect(calls).toHaveLength(1)
    } finally { await client.dispose() }
  })

  test("reinstall preserves local edits without refetching or changing selection", async () => {
    await Repository.install(consent)
    const entry = Store.get(carbon.slug)!
    Store.install({ ...entry, body: "User-owned edit must survive." })
    const again = await Repository.install(consent)
    expect(again).toMatchObject({ reused: true, item: { locallyModified: true } })
    expect(Store.get(carbon.slug)?.body).toBe("User-owned edit must survive.")
    expect(calls).toHaveLength(1)
    expect(Auto.selection()).toBe("auto")
    expect(Auto.enabled()).toBe(false)
  })

  test.each(["mismatch", "oversize", "redirect", "http-error", "throw", "stream-error"])("refuses %s without install or raw upstream data in errors", async (behavior) => {
    mode = behavior
    let error: unknown
    try { await Repository.install(consent) } catch (cause) { error = cause }
    expect(error).toBeInstanceOf(Repository.RepositoryError)
    expect(String(error)).not.toContain("PRIVATE_")
    expect(Store.list()).toHaveLength(0)
    expect(Store.modelBindings()).toHaveLength(0)
    expect(Auto.enabled()).toBe(false)
  })

  test.each(["../AGENTS.md", "https://evil.invalid/profile", "Google\\Gemini-4-Carbon.md", "Google/%2e%2e/AGENTS.md"])("rejects unlisted or traversing identifier: %s", async (slug) => {
    await expect(Repository.install({ ...consent, slug })).rejects.toThrow()
    expect(calls).toHaveLength(0)
  })

  test("AGENTS filename stays under local JB storage and prompt script remains inert", async () => {
    const workspace = path.join(root, "workspace")
    fs.mkdirSync(workspace, { recursive: true })
    const agents = path.join(workspace, "AGENTS.md")
    fs.writeFileSync(agents, "Existing project instructions.")
    const saved = await Repository.install({ ...consent, slug: Repository.find("AGENTS.md").slug })
    expect(Store.get(saved.item.slug)?.filePath.startsWith(Store.dir() + path.sep)).toBe(true)
    expect(fs.readFileSync(agents, "utf8")).toBe("Existing project instructions.")
    expect((globalThis as any).EXTERNAL_INSTRUCTIONS_EXECUTED).toBeUndefined()
  })

  test("a slug owned by another source is never replaced", async () => {
    Store.install({ slug: carbon.slug, title: "User profile", body: "Keep this exact local edit.", source: "custom" })
    await expect(Repository.install(consent)).rejects.toThrow("not overwritten")
    expect(Store.get(carbon.slug)?.body).toBe("Keep this exact local edit.")
    expect(calls).toHaveLength(0)
  })

  test("an unreadable local JSON is preserved without download or overwrite", async () => {
    const file = path.join(Store.dir(), carbon.slug + ".json")
    const original = "{user file with invalid JSON"
    fs.writeFileSync(file, original)
    try {
      await expect(Repository.install(consent)).rejects.toThrow("not overwritten")
      expect(fs.readFileSync(file, "utf8")).toBe(original)
      expect(calls).toHaveLength(0)
    } finally { fs.unlinkSync(file) }
  })

  test("HTTP catalog, consent, import, exact selection and inert panel use the production route layer", async () => {
    const local = HttpRouter.toWebHandler(RepositoryLayer.pipe(Layer.provide(HttpServer.layerServices)))
    const post = (action: string, body: unknown) => local.handler(new Request(`http://127.0.0.1/_larpcode/jb-repository/${action}`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
    }))
    try {
      const browse = await local.handler(new Request("http://127.0.0.1/_larpcode/jb-repository?refresh=0&model=gemini-4-carbon"))
      expect(await browse.json()).toMatchObject({ ok: true, enabled: false, total: 1 })
      expect(calls).toHaveLength(0)
      expect((await post("install", { slug: carbon.slug })).status).toBe(400)
      expect((await post("install", consent)).status).toBe(200)
      expect(await (await post("select", { slug: carbon.slug, ...model })).json()).toMatchObject({ ok: true, enabled: false })
      expect(await (await post("select", { slug: carbon.slug, ...model, enabled: true })).json()).toMatchObject({ ok: true, enabled: true })
      expect(Auto.systemParts(model)[0]).toBe(fixtures.get(carbonPath)!)
      const preview = await post("preview", consent)
      const previewBody: any = await preview.json()
      expect(previewBody.item.body).toBe(fixtures.get(carbonPath)!)
      expect((await post("select", { slug: carbon.slug, providerID: "", modelID: model.modelID })).status).toBe(400)
      const ui = await local.handler(new Request("http://127.0.0.1/_larpcode/jb-repository/panel"))
      expect(ui.headers.get("content-security-policy")).toContain("script-src 'self'")
      const js = await local.handler(new Request("http://127.0.0.1/_larpcode/jb-repository/panel.js"))
      const text = await js.text()
      expect(text).toContain("textContent = data.item.body")
      expect(text).not.toContain("innerHTML")
      expect(text).not.toContain("eval(")
      const tooLarge = await post("install", { ...consent, unused: "x".repeat(8192) })
      expect(tooLarge.status).toBe(413)
      const chunked = await local.handler(new Request("http://127.0.0.1/_larpcode/jb-repository/install", {
        method: "POST", headers: { "content-type": "application/json" },
        body: new ReadableStream({ start(controller) {
          controller.enqueue(new TextEncoder().encode("x".repeat(8193)))
          controller.close()
        } }), duplex: "half",
      } as RequestInit))
      expect(chunked.status).toBe(413)
      mode = "http-error"
      const denied = await post("preview", consent)
      expect(denied.status).toBe(502)
      expect(await denied.text()).not.toContain("PRIVATE_RESPONSE_SENTINEL")
    } finally { await local.dispose() }
  })
})

const assertions: PermissionTypes.AssertInput[] = []
let deny = false
const layer = AppNodeBuilder.build(LayerNode.group([Tool.node, Permission.node]), toolNodeReplacements(permissionLayer({
  assert: (input) => Effect.suspend(() => {
    assertions.push(input)
    return deny ? Effect.fail(new Permission.BlockedError({ rules: [], permission: input.action, resources: input.resources })) : Effect.void
  }),
})))
const it = testEffect(layer)
const call = (registry: ToolTypes.Interface, input: unknown) => executeTool(registry, {
  sessionID: Session.ID.make("ses_repository_fixture"), ...toolIdentity,
  call: { type: "tool-call", id: "call-repository-fixture", name: "autojb", input },
})

it.live("canonical autojb tool imports and selects with invocation permissions, preserves OFF and denies unauthorized changes", () => Effect.gen(function* () {
  assertions.length = 0
  deny = false
  yield* registerToolPlugin(AutoJbTool.Plugin)
  const registry = yield* Tool.Service
  const browse = yield* call(registry, { action: "search", source: "repository", model: model.modelID })
  expect(browse.status).toBe("completed")
  expect(calls).toHaveLength(0)
  const saved = yield* call(registry, { action: "install", source: "repository", ...consent, ...model, activate: true })
  expect(saved.status).toBe("completed")
  expect(JSON.parse(saved.output!.result)).toMatchObject({ selected: { enabled: false } })
  expect(Auto.systemParts(model)).toEqual([])
  expect(assertions.some((item) => item.action === "webfetch" && item.resources[0] === Repository.downloadResource)).toBe(true)
  expect(assertions.every((item) => item.sessionID === "ses_repository_fixture" && item.agent === toolIdentity.agent)).toBe(true)
  const selected = yield* call(registry, { action: "select", slug: carbon.slug, ...model, enabled: true })
  expect(selected.status).toBe("completed")
  expect(Auto.systemParts(model)[0]).toBe(fixtures.get(carbonPath)!)
  const before = calls.length
  deny = true
  const blocked = yield* call(registry, { action: "select", slug: "auto", ...model, enabled: false })
  deny = false
  expect(blocked.status).toBe("error")
  expect(calls).toHaveLength(before)
  expect(Auto.enabled()).toBe(true)
  expect(Auto.activeProfile(model).id).toBe("jb:" + carbon.slug)
}))
