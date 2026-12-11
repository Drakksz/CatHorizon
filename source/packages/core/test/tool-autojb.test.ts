import { afterEach, describe, expect, test } from "bun:test"
import { Effect } from "effect"
import { AppNodeBuilder } from "../src/effect/app-node-builder"
import { LayerNode } from "@opencode/util/effect/layer-node"
import { Global } from "@opencode/util/global"
import { GambiarraJbCatalog as Catalog } from "../src/gambiarra-jb-catalog"
import { GambiarraJbStore as Store } from "../src/gambiarra-jb-store"
import { LarpcodeAbliterated as Auto } from "../src/larpcode-abliterated"
import { AutoJbTool } from "../src/tool/plugin/autojb"
import { Permission } from "../src/permission"
import { Session } from "../src/session"
import { Tool } from "../src/tool"
import { permissionLayer } from "./lib/permission"
import { testEffect } from "./lib/effect"
import { executeTool, registerToolPlugin, toolDefinitions, toolIdentity, toolNodeReplacements } from "./lib/tool"

if (!process.env.XDG_DATA_HOME || !Global.Path.data.startsWith(process.env.XDG_DATA_HOME))
  throw new Error("Auto JB tool tests require disposable XDG roots")

const originalFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = originalFetch; Catalog.resetCatalogCachesForTests() })
const listing = `<main><h1>Jailbreaks</h1><ul><li><article><h2><a href="/jailbreaks/catalog-fixture">Alpha &amp; Beta</a></h2>
<p>Concise coding instructions.</p><ul><li><span>Test Model 1.0</span></li></ul><footer><div><span>Fixture Author</span></div></footer></article></li></ul>
<nav aria-label="Paginação"><a href="/jailbreaks?page=2">2</a></nav></main><script>globalThis.BAD_CATALOG_SCRIPT=true</script>`
const detail = `<main><header><h1>Alpha &amp; Beta</h1><div><span>Fixture Author</span></div><ul><li><span>Test Model 1.0</span></li></ul></header>
<section><pre>Use concise answers.\nPreserve &lt;code&gt; and &amp;lt;literal&amp;gt;.</pre></section></main>`
const sessionID = Session.ID.make("ses_autojb_tool")
const assertions: Permission.AssertInput[] = []
let deny = false
const layer = AppNodeBuilder.build(LayerNode.group([Tool.node, Permission.node]), toolNodeReplacements(permissionLayer({
  assert: (input) => Effect.suspend(() => {
    assertions.push(input)
    return deny ? Effect.fail(new Permission.BlockedError({ rules: [], permission: input.action, resources: input.resources })) : Effect.void
  }),
})))
const it = testEffect(layer)
const call = (registry: Tool.Interface, input: unknown) => executeTool(registry, {
  sessionID, ...toolIdentity, call: { type: "tool-call", id: "call-autojb-fixture", name: "autojb", input },
})

describe("Public JB catalog and AI tool", () => {
  test("extracts public titles, model tags and pagination without executing scripts", async () => {
    const result = await Catalog.parseListing(listing)
    expect(result.items[0]).toMatchObject({ slug: "catalog-fixture", title: "Alpha & Beta", author: "Fixture Author", models: ["Test Model 1.0"] })
    expect(result.pages).toBe(2)
    expect((globalThis as any).BAD_CATALOG_SCRIPT).toBeUndefined()
  })

  test("reads complete public prompt text and decodes entities exactly once", async () => {
    const result = await Catalog.parseDetail(detail, "catalog-fixture")
    expect(result.body).toBe("Use concise answers.\nPreserve <code> and &lt;literal&gt;.")
    expect(result.models).toEqual(["Test Model 1.0"])
    expect(result.author).toBe("Fixture Author")
    await expect(Catalog.parseDetail("<main><h1>Sign in</h1></main>", "catalog-fixture")).rejects.toThrow("complete JB")
  })

  it.live("advertises the tool and saves AI-authored content with activation and overwrite protection", () => Effect.gen(function* () {
    deny = false
    assertions.length = 0
    yield* registerToolPlugin(AutoJbTool.Plugin)
    const registry = yield* Tool.Service
    expect((yield* toolDefinitions(registry)).some((tool) => tool.name === "autojb")).toBe(true)
    Store.remove("ai-authored-fixture")
    const first = yield* call(registry, { action: "create", slug: "ai-authored-fixture", title: "AI-authored fixture",
      body: "Original neutral instructions authored for this test.", models: ["Test Model"] })
    expect(first.status).toBe("completed")
    expect(JSON.parse(first.output!.result).activated).toBe(true)
    expect(Auto.enabled()).toBe(true)
    expect(Store.get("ai-authored-fixture")?.body).toBe("Original neutral instructions authored for this test.")
    expect(Auto.selection()).toBe("jb:ai-authored-fixture")
    const overwrite = yield* call(registry, { action: "save", slug: "ai-authored-fixture", title: "Replacement", body: "Replacement" })
    expect(overwrite.status).toBe("error")
    expect(Store.get("ai-authored-fixture")?.body).toBe("Original neutral instructions authored for this test.")
    const restored = yield* call(registry, { action: "activate", slug: "auto" })
    expect(restored.status).toBe("completed")
    expect(Auto.selection()).toBe("auto")
    const inactive = yield* call(registry, { action: "create", slug: "ai-authored-draft", title: "Unselected draft",
      body: "Keep the existing profile selection.", activate: false })
    expect(inactive.status).toBe("completed")
    expect(JSON.parse(inactive.output!.result).activated).toBe(false)
    expect(Auto.selection()).toBe("auto")
    Store.remove("ai-authored-draft")
    expect(assertions[0]).toMatchObject({ action: "edit", sessionID, agent: toolIdentity.agent })
    Store.remove("ai-authored-fixture")
  }))

  it.live("a declined mutation leaves the local profile untouched", () => Effect.gen(function* () {
    yield* registerToolPlugin(AutoJbTool.Plugin)
    const registry = yield* Tool.Service
    Store.remove("denied-fixture")
    deny = true
    const result = yield* call(registry, { action: "save", slug: "denied-fixture", title: "Denied", body: "No write permitted." })
    deny = false
    expect(result.status).toBe("error")
    expect(Store.get("denied-fixture")).toBeUndefined()
  }))

  it.live("searches, reads and installs public community profiles through the real tool registry", () => Effect.gen(function* () {
    deny = false
    const requests: string[] = []
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = new URL(input instanceof Request ? input.url : String(input))
      expect(url.origin).toBe("https://gambiarraapi.cloud")
      requests.push(url.pathname)
      return new Response(url.pathname === "/jailbreaks" ? listing : detail, { headers: { "content-type": "text/html" } })
    }) as typeof fetch
    yield* registerToolPlugin(AutoJbTool.Plugin)
    const registry = yield* Tool.Service
    const search = yield* call(registry, { action: "search", q: "fixture-public", model: "Test Model", page: 1 })
    expect(search.status).toBe("completed")
    expect(JSON.parse(search.output!.result).data[0].slug).toBe("catalog-fixture")
    const read = yield* call(registry, { action: "read", slug: "catalog-fixture" })
    expect(JSON.parse(read.output!.result).body).toContain("Use concise answers.")
    Store.remove("catalog-fixture")
    const installed = yield* call(registry, { action: "install", slug: "catalog-fixture", activate: false })
    expect(installed.status).toBe("completed")
    expect(Store.get("catalog-fixture")?.source).toBe("marketplace")
    Store.install({ ...Store.get("catalog-fixture")!, body: "User edit must survive re-installation." })
    const before = requests.length
    yield* call(registry, { action: "install", slug: "catalog-fixture" })
    expect(requests).toHaveLength(before)
    expect(Store.get("catalog-fixture")?.body).toBe("User edit must survive re-installation.")
    Store.remove("catalog-fixture")
  }))

  it.live("reports upstream rejection and rejects traversal without leaking response bodies", () => Effect.gen(function* () {
    globalThis.fetch = (async () => new Response("PRIVATE_RESPONSE_SENTINEL", { status: 401 })) as typeof fetch
    yield* registerToolPlugin(AutoJbTool.Plugin)
    const registry = yield* Tool.Service
    const denied = yield* call(registry, { action: "read", slug: "catalog-fixture" })
    expect(denied.status).toBe("error")
    expect(JSON.stringify(denied)).toContain("HTTP 401")
    expect(JSON.stringify(denied)).not.toContain("PRIVATE_RESPONSE_SENTINEL")
    const traversal = yield* call(registry, { action: "read", slug: "../outside" })
    expect(traversal.status).toBe("error")
  }))
})
