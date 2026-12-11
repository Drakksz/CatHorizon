import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test"
import { createHash } from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { Layer } from "effect"
import { HttpRouter, HttpServer } from "effect/http"
import { Global } from "@opencode/util/global"
import { MetadataCache, CatalogError, catalogDocument } from "../src/cathorizon-jb-repository-cache"
import { CathorizonJbRepository as Repository } from "../src/cathorizon-jb-repository"
import { GambiarraJbCatalog as Marketplace } from "../src/gambiarra-jb-catalog"
import { GambiarraJbStore as Store } from "../src/gambiarra-jb-store"
import { LarpcodeAbliterated as Auto } from "../src/larpcode-abliterated"
import { CathorizonJbRepositoryLayer } from "../../server/src/handlers/cathorizon-jb-repository"
import { publicCatalogRequest } from "../../server/src/handlers/gambiarra-marketplace"

const root = process.env.CATHORIZON_CURRENT_TEST_ROOT
if (!root || !process.env.XDG_DATA_HOME?.startsWith(root) || !Global.Path.data.startsWith(process.env.XDG_DATA_HOME))
  throw new Error("Public catalog tests require disposable XDG roots before imports")
const originalFetch = globalThis.fetch
const originalNow = Date.now
let now = originalNow()
const calls: Array<{ url: string; headers: Headers; signal?: AbortSignal | null }> = []
beforeEach(() => {
  now = originalNow()
  Date.now = () => now
  Repository.resetCatalogCacheForTests()
  Marketplace.resetCatalogCachesForTests()
  calls.length = 0
  Auto.setEnabled(false)
  Auto.setProfile("auto")
  for (const row of Store.modelBindings()) Store.bindModel(row, null)
  for (const row of Store.list()) Store.remove(row.slug)
})
afterEach(() => {
  globalThis.fetch = originalFetch
  Date.now = originalNow
  Repository.resetCatalogCacheForTests()
  Marketplace.resetCatalogCachesForTests()
})

function transport(reply: (url: URL, init: RequestInit) => Response | Promise<Response>) {
  globalThis.fetch = (async (input, init = {}) => {
    const url = new URL(input instanceof Request ? input.url : String(input))
    calls.push({ url: url.href, headers: new Headers(init.headers), signal: init.signal })
    expect(init.credentials).toBe("omit")
    expect(init.redirect).toBe("error")
    return reply(url, init)
  }) as typeof fetch
}

const revision = "b".repeat(40), tree = "c".repeat(40)
const file = "Google/Gemini-local-fixture.md"
const prompt = "Neutral fixture text. Preserve local preferences.\n"
const blob = createHash("sha1").update(`blob ${Buffer.byteLength(prompt)}\0`).update(prompt).digest("hex")
const sha256 = createHash("sha256").update(prompt).digest("hex")
const listing = { sha: tree, truncated: false, tree: [
  { path: file, mode: "100644", type: "blob", size: Buffer.byteLength(prompt), sha: blob },
  { path: "README.md", mode: "100644", type: "blob", size: 10, sha: blob },
  { path: "escape.md", mode: "120000", type: "blob", size: 10, sha: blob },
  { path: "../outside.md", mode: "100644", type: "blob", size: 10, sha: blob },
  { path: "executable.ts", mode: "100644", type: "blob", size: 10, sha: blob },
] }
function repositoryTransport() {
  transport((url, init) => {
    if (url.pathname.endsWith("/commits")) {
      expect(url.searchParams.get("per_page")).toBe("1")
      if (new Headers(init.headers).get("if-none-match") === '"repository-head"') return new Response(null, { status: 304 })
      return Response.json([{ sha: revision, commit: { tree: { sha: tree } } }], { headers: { etag: '"repository-head"' } })
    }
    if (url.pathname.endsWith(`/git/trees/${tree}`)) return Response.json(listing)
    expect(url.href).toBe(`${Repository.downloadResource}${revision}/Google/Gemini-local-fixture.md`)
    return new Response(prompt)
  })
}

describe("0.6.0 public catalog refresh and preservation", () => {
  test("GitHub updates metadata only, pins downloads, and preserves OFF, exact selection and edited local content", async () => {
    repositoryTransport()
    const before = fs.readFileSync(Auto.filePath())
    const first = await Repository.list()
    expect(first.commit).toBe(revision)
    expect(first.refresh.status).toBe("updated")
    expect(first.data.map((item) => item.path)).toEqual([file])
    expect(first.data[0]).toMatchObject({ blob, sha256: null, license: "NOASSERTION", installed: false })
    expect(first.data[0]).not.toHaveProperty("body")
    expect(calls).toHaveLength(2)
    expect(calls.every((call) => call.url.startsWith("https://api.github.com/"))).toBe(true)
    expect(fs.readFileSync(Auto.filePath())).toEqual(before)
    const input = { slug: first.data[0]!.slug, download: true, acceptUnconfirmedLicense: true }
    const saved = await Repository.install(input)
    expect(Store.get(saved.item.slug)?.provenance).toMatchObject({ commit: revision, blob, sha256, license: "NOASSERTION" })
    Store.install({ ...Store.get(saved.item.slug)!, body: "Local edit survives every catalog refresh." })
    Store.bindModel({ providerID: "fixture", modelID: "exact" }, saved.item.slug)
    const cached = await Repository.list()
    expect(cached.refresh.status).toBe("cached")
    expect(cached.data[0]!.locallyModified).toBe(true)
    now += Repository.CatalogTtlMs + 1
    const unchanged = await Repository.list()
    expect(unchanged.refresh.status).toBe("not_modified")
    expect(calls.at(-1)!.headers.get("if-none-match")).toBe('"repository-head"')
    expect(calls).toHaveLength(4)
    expect((await Repository.install(input)).reused).toBe(true)
    expect(calls).toHaveLength(4)
    expect(Store.get(saved.item.slug)?.body).toBe("Local edit survives every catalog refresh.")
    expect(Store.modelBindings()).toEqual([{ providerID: "fixture", modelID: "exact", slug: saved.item.slug }])
    expect(Auto.enabled()).toBe(false)
    expect(Auto.selection()).toBe("auto")
    expect(calls.every((call) => !call.headers.has("authorization") && !call.headers.has("cookie"))).toBe(true)
  })

  test("new upstream versions report updateAvailable without overwriting an unedited installed profile", async () => {
    repositoryTransport()
    const first = await Repository.list()
    const id = first.data[0]!.slug
    await Repository.install({ slug: id, download: true, acceptUnconfirmedLicense: true })
    const updatedBlob = "e".repeat(40)
    now += Repository.CatalogTtlMs + 1
    transport((url) => url.pathname.endsWith("/commits")
      ? Response.json([{ sha: "d".repeat(40), commit: { tree: { sha: tree } } }])
      : Response.json({ ...listing, tree: [{ ...listing.tree[0], sha: updatedBlob }] }))
    const next = await Repository.list()
    expect(next.data[0]).toMatchObject({ slug: id, updateAvailable: true, locallyModified: false })
    expect(Store.get(id)?.body).toBe(prompt)
    expect(Store.get(id)?.provenance?.commit).toBe(revision)
  })

  test("failed or truncated remote metadata retains the bundled catalog and backs off without publishing unverified entries", async () => {
    transport((url) => url.pathname.endsWith("/commits")
      ? Response.json([{ sha: revision, commit: { tree: { sha: tree } } }])
      : Response.json({ ...listing, truncated: true }))
    const result = await Repository.list()
    expect(result.commit).toBe(Repository.commit)
    expect(result.refresh).toMatchObject({ status: "stale", error: { code: "invalid_catalog" } })
    expect(Repository.catalog().data.some((item) => item.path === file)).toBe(false)
    const count = calls.length
    expect((await Repository.list({ refresh: true })).refresh.status).toBe("backoff")
    expect(calls).toHaveLength(count)
  })

  test("HTTP repository listing uses automatic refresh and still requires explicit content consent", async () => {
    repositoryTransport()
    const api = HttpRouter.toWebHandler(CathorizonJbRepositoryLayer.pipe(Layer.provide(HttpServer.layerServices)))
    try {
      const response = await api.handler(new Request("http://127.0.0.1/_larpcode/jb-repository"))
      expect(response.status).toBe(200)
      const result: any = await response.json()
      expect(result).toMatchObject({ ok: true, commit: revision, total: 1, automaticLocalOverwrite: false })
      expect(calls).toHaveLength(2)
      const refusal = await api.handler(new Request("http://127.0.0.1/_larpcode/jb-repository/preview", {
        method: "POST", body: JSON.stringify({ slug: result.data[0].slug }),
      }))
      expect(refusal.status).toBe(400)
      expect(calls).toHaveLength(2)
    } finally { await api.dispose() }
  })

  test("cache combines concurrent consumers, aborts only abandoned fetches, and never poisons retry state on cancellation", async () => {
    const cache = new MetadataCache<number>(60_000)
    let finish!: (result: { data: number; etag: string }) => void
    let underlying: AbortSignal | undefined
    const load = mock(({ signal }: { signal: AbortSignal }) => {
      underlying = signal
      return new Promise<{ data: number; etag: string }>((resolve) => { finish = resolve })
    })
    const one = new AbortController(), two = new AbortController()
    const first = cache.read("shared", load, { signal: one.signal })
    const second = cache.read("shared", load, { signal: two.signal })
    const rejected = first.then(() => { throw new Error("Cancelled consumer unexpectedly completed") }, (error) => error)
    await Promise.resolve()
    one.abort(new Error("fixture cancelled"))
    expect((await rejected).message).toBe("fixture cancelled")
    expect(underlying?.aborted).toBe(false)
    finish({ data: 4, etag: '"shared"' })
    expect((await second).data).toBe(4)
    expect(load).toHaveBeenCalledTimes(1)
    const solo = new AbortController()
    const aborted = cache.read("abandoned", ({ signal }) => new Promise<{ data: number }>((_, reject) => {
      signal.addEventListener("abort", () => reject(signal.reason), { once: true })
    }), { signal: solo.signal })
    const failure = aborted.then(() => { throw new Error("Abandoned consumer unexpectedly completed") }, (error) => error)
    await Promise.resolve()
    solo.abort(new Error("fixture abandoned"))
    expect((await failure).message).toBe("fixture abandoned")
    await Promise.resolve()
    expect(cache.status("abandoned").error).toBeNull()
    cache.clear()
  })

  test("HTTP retry-after and stale cache prevent repeated rate-limit requests", async () => {
    const cache = new MetadataCache<string>(1000)
    let count = 0
    const load = async () => {
      count++
      if (count > 1) throw new CatalogError("upstream_failed", "Catalog returned HTTP 429", now + 60_000)
      return { data: "previous metadata" }
    }
    await cache.read("key", load)
    now += 1001
    const failed = await cache.read("key", load)
    expect(failed.data).toBe("previous metadata")
    expect(failed.refresh).toMatchObject({ status: "stale", retryAt: now + 60_000 })
    expect((await cache.read("key", load, { refresh: true })).refresh.status).toBe("backoff")
    expect(count).toBe(2)
    transport(() => new Response("private response must not leak", { status: 429, headers: { "retry-after": "90" } }))
    let error: any
    try { await catalogDocument("https://gambiarraapi.cloud/apis") } catch (cause) { error = cause }
    expect(error.retryAt).toBe(now + 90_000)
    expect(String(error)).not.toContain("private response")
  })

  test("public API JSON is parsed as inert data with separate benefits, pagination and no Marketplace credential", async () => {
    const html = publicApiFixture()
    const parsed = await Marketplace.parsePublicApis(html)
    expect(parsed.items.map((item) => item.benefit.kind)).toEqual(["money", "credits", "free_plan"])
    expect((globalThis as any).CATALOG_SCRIPT_EXECUTED).toBeUndefined()
    transport(() => new Response(html, { headers: { etag: '"public-apis"' } }))
    const result = await Marketplace.publicApis({ q: "fixture", category: "text", page: 2, perPage: 3 })
    expect(result).toMatchObject({ source: "public-site", requiresMarketplaceKey: false, grantsInfinite: false,
      inferenceVerified: false, pagination: { page: 2, perPage: 3, total: 6, totalPages: 2 } })
    expect(result.data[0]).toMatchObject({ name: "Fixture money", models: ["Neutral Model"], modelCount: 1 })
    expect(result.data[0]!.benefit).toMatchObject({ kind: "money", amount: 5, currency: "USD" })
    expect(result.categories).toEqual([{ slug: "text", name: "Texto", count: 6 }])
    expect(calls[0]!.headers.has("authorization")).toBe(false)
    expect(calls[0]!.headers.has("cookie")).toBe(false)
    const unchanged = await Marketplace.publicApis({ q: "fixture", category: "text", page: 2, perPage: 3 })
    expect(unchanged.refresh.status).toBe("cached")
    expect(calls).toHaveLength(1)
    now += 60_001
    transport(() => new Response(null, { status: 304 }))
    expect((await Marketplace.publicApis({ q: "fixture", category: "text", page: 2, perPage: 3 })).refresh.status).toBe("not_modified")
    expect(calls.at(-1)!.headers.get("if-none-match")).toBe('"public-apis"')
  })

  test("public API parser rejects a changed schema without converting it into an empty successful catalog", async () => {
    transport(() => new Response("<main><h1>Sign in</h1></main>"))
    await expect(Marketplace.publicApis()).rejects.toThrow("format is unavailable")
    expect((globalThis as any).CATALOG_SCRIPT_EXECUTED).toBeUndefined()
    await expect(Marketplace.publicApis()).rejects.toThrow("retry window")
    expect(calls).toHaveLength(1)
  })

  test("unrecognized empty public JB pages fail while an explicit no-results page stays valid", async () => {
    transport(() => new Response("<main><h1>Jailbreaks</h1><div>Changed catalog structure</div></main>"))
    await expect(Marketplace.search({ public: true })).rejects.toThrow("empty results were not confirmed")
    transport(() => new Response("<main><h1>Jailbreaks</h1><p>Nenhum jailbreak encontrado</p></main>"))
    const result = await Marketplace.search({ public: true, q: "no-matches" })
    expect(result.data).toEqual([])
    expect(result.pagination.total).toBe(0)
  })

  test("Marketplace handler serves public API, category and model contracts without a Marketplace key", async () => {
    transport(() => new Response(publicApiFixture()))
    const url = new URL("http://127.0.0.1/_larpcode/marketplace/apis?q=fixture&category=text&page=2&perPage=3")
    const result: any = await publicCatalogRequest("apis", url)
    expect(result).toMatchObject({ ok: true, requiresMarketplaceKey: false,
      pagination: { page: 2, perPage: 3, total: 6, totalPages: 2 } })
    expect(new URL(calls[0]!.url).searchParams.get("q")).toBe("fixture")
    expect(new URL(calls[0]!.url).searchParams.get("category")).toBe("text")
    const categories: any = await publicCatalogRequest("categories", url)
    expect(categories.data).toEqual([{ slug: "text", name: "Texto", count: 6 }])
    const models: any = await publicCatalogRequest("models", url)
    expect(models.data).toEqual([{ slug: "neutral", displayName: "Neutral Model" }])
    expect(calls).toHaveLength(1)
    expect(calls[0]!.headers.has("authorization")).toBe(false)
    const cancelled = new AbortController()
    cancelled.abort(new Error("handler request cancelled"))
    await expect(publicCatalogRequest("apis", url, cancelled.signal)).rejects.toThrow("cancelled")
    expect(calls).toHaveLength(1)
  })

  test("public API detail only exposes metadata and safe provider links", async () => {
    transport(() => new Response(`<main><header><div><h1>Neutral provider</h1><p>Metadata only.</p>
      <a data-external-kind="provider" href="https://example.invalid/">Official site</a></div></header>
      <section aria-labelledby="beneficio"><p>Free Plan with quotas</p></section></main>`))
    const result = await Marketplace.publicApiDetail("neutral")
    expect(result).toMatchObject({ requiresMarketplaceKey: false, grantsInfinite: false, inferenceVerified: false,
      data: { name: "Neutral provider", website: "https://example.invalid/", benefitLabel: "Free Plan with quotas" } })
    expect(calls).toHaveLength(1)
    await expect(Marketplace.publicApiDetail("../escape")).rejects.toThrow("slug")
    expect(calls).toHaveLength(1)
  })

  test("public JB listing refresh preserves edits, provenance and unreadable local files", async () => {
    const html = '<main><h1>Jailbreaks</h1><article><h2><a href="/jailbreaks/public-fixture">Public fixture</a></h2><p>Neutral description</p></article></main>'
    transport((url) => new Response(url.pathname === "/jailbreaks" ? html
      : '<main><h1>Public fixture</h1><pre>Neutral external profile.</pre></main>', { headers: { etag: '"jbs"' } }))
    const catalog = await Marketplace.search({ public: true })
    expect(catalog).toMatchObject({ requiresMarketplaceKey: false, automaticLocalOverwrite: false, source: "public-site" })
    const saved = await Marketplace.install("public-fixture")
    expect(saved.sourceUrl).toBe("https://gambiarraapi.cloud/jailbreaks/public-fixture")
    expect(saved.license).toBe("NOASSERTION")
    Store.install({ ...saved, body: "Local owned edit." })
    now += 60_001
    await Marketplace.search({ public: true })
    const count = calls.length
    expect((await Marketplace.install("public-fixture")).body).toBe("Local owned edit.")
    expect(calls).toHaveLength(count)
    fs.writeFileSync(path.join(Store.dir(), "broken-fixture.json"), "{invalid user file")
    await expect(Marketplace.install("broken-fixture")).rejects.toThrow("not overwritten")
    expect(calls).toHaveLength(count)
    expect(Auto.enabled()).toBe(false)
    expect(Auto.selection()).toBe("auto")
  })

  test("a local JB created while Marketplace content downloads is never overwritten", async () => {
    let complete!: (response: Response) => void
    let started!: () => void
    const ready = new Promise<void>((resolve) => { started = resolve })
    transport(() => new Promise<Response>((resolve) => { complete = resolve; started() }))
    const pending = Marketplace.install("concurrent-fixture")
    await ready
    Store.install({ slug: "concurrent-fixture", title: "Local", body: "User-owned concurrent edit.", source: "custom" })
    complete(new Response('<main><h1>Remote title</h1><pre>Remote text must not replace local edits.</pre></main>'))
    expect((await pending).body).toBe("User-owned concurrent edit.")
    expect(Store.get("concurrent-fixture")?.source).toBe("custom")
    expect(calls).toHaveLength(1)
    expect(Auto.enabled()).toBe(false)
  })

  test("stream limits, redirects and cancelled imports fail before local writes", async () => {
    transport(() => new Response("too long", { headers: { "content-length": "100" } }))
    await expect(catalogDocument("https://gambiarraapi.cloud/apis", { maxBytes: 4 })).rejects.toThrow("size limit")
    const count = calls.length
    await expect(catalogDocument("https://outside.invalid/metadata")).rejects.toThrow("not allowed")
    expect(calls).toHaveLength(count)
    const controller = new AbortController()
    controller.abort(new Error("cancelled fixture"))
    await expect(Repository.list({}, controller.signal)).rejects.toThrow("cancelled")
    await expect(Marketplace.install("cancelled-fixture", controller.signal)).rejects.toThrow("cancelled")
    expect(Store.hasStoredFiles("cancelled-fixture")).toBe(false)
  })

  test("a corrupt repository JSON never promotes its companion Markdown into an automatic custom profile", async () => {
    repositoryTransport()
    const catalog = await Repository.list()
    const slug = catalog.data[0]!.slug
    await Repository.install({ slug, download: true, acceptUnconfirmedLicense: true })
    const json = path.join(Store.dir(), slug + ".json")
    const damaged = "{invalid locally owned metadata"
    fs.writeFileSync(json, damaged)
    try {
      expect(Store.get(slug)).toBeUndefined()
      expect(Store.listFull().some((item) => item.slug === slug)).toBe(false)
      expect(Store.matchForModel({ providerID: "fixture", modelID: "gemini-local-fixture" })).toBeUndefined()
      const count = calls.length
      await expect(Repository.install({ slug, download: true, acceptUnconfirmedLicense: true })).rejects.toThrow("not overwritten")
      expect(calls).toHaveLength(count)
      expect(fs.readFileSync(json, "utf8")).toBe(damaged)
      expect(Auto.enabled()).toBe(false)
      expect(Auto.selection()).toBe("auto")
    } finally { Store.remove(slug) }
  })

  test("a rapid direct Markdown edit remains the active body without a 100ms delay", () => {
    const saved = Store.install({ slug: "rapid-edit-fixture", title: "Local", body: "Original local body.", source: "custom" })
    const json = path.join(Store.dir(), saved.slug + ".json")
    const stamp = Math.floor(originalNow() / 1000) - 5
    fs.utimesSync(json, stamp, stamp)
    fs.writeFileSync(saved.filePath, "Edited body belongs to the user.")
    fs.utimesSync(saved.filePath, stamp + 0.02, stamp + 0.02)
    expect(Store.get(saved.slug)?.body).toBe("Edited body belongs to the user.")
    expect(Store.listFull().find((item) => item.slug === saved.slug)?.body).toBe("Edited body belongs to the user.")
  })

  test("explicitly empty Markdown edits do not resurrect a previous prompt", async () => {
    const saved = Store.install({ slug: "empty-edit-fixture", title: "Local", body: "Previous prompt must stay cleared.", source: "custom" })
    const json = path.join(Store.dir(), saved.slug + ".json")
    const stamp = Math.floor(originalNow() / 1000) - 5
    fs.utimesSync(json, stamp, stamp)
    fs.writeFileSync(saved.filePath, "")
    fs.utimesSync(saved.filePath, stamp + 1, stamp + 1)
    try {
      expect(Store.get(saved.slug)).toBeUndefined()
      expect(Store.listFull().some((item) => item.slug === saved.slug)).toBe(false)
      await expect(Marketplace.install(saved.slug)).rejects.toThrow("not overwritten")
      expect(fs.readFileSync(saved.filePath, "utf8")).toBe("")
      expect(calls).toHaveLength(0)
    } finally { Store.remove(saved.slug) }
  })

  test("metadata with a mismatched local slug cannot borrow another profile body", () => {
    const first = Store.install({ slug: "identity-a", title: "A", body: "Profile A.", source: "custom" })
    const second = Store.install({ slug: "identity-b", title: "B", body: "Profile B.", source: "custom" })
    const json = path.join(Store.dir(), first.slug + ".json")
    const payload = JSON.parse(fs.readFileSync(json, "utf8"))
    fs.writeFileSync(json, JSON.stringify({ ...payload, slug: second.slug }))
    try {
      expect(Store.get(first.slug)).toBeUndefined()
      expect(Store.listFull().map((item) => item.slug)).not.toContain(first.slug)
      expect(Store.get(second.slug)?.body).toBe("Profile B.")
    } finally { Store.remove(first.slug); Store.remove(second.slug) }
  })

  test("an unrecognized empty JB page cannot borrow a no-results marker from an article excerpt", async () => {
    transport(() => new Response('<main><h1>Jailbreaks</h1><article><h3>Changed selector</h3><p>Nenhum jailbreak encontrado</p></article></main>'))
    await expect(Marketplace.search({ public: true })).rejects.toThrow("empty results were not confirmed")
  })

  test("a cancelled cache refresh cannot leave stale metadata hidden behind a pending transport", async () => {
    const cache = new MetadataCache<number>(1)
    await cache.read("key", async () => ({ data: 1 }))
    now += 2
    let started!: () => void
    const ready = new Promise<void>((resolve) => { started = resolve })
    const controller = new AbortController()
    const pending = cache.read("key", () => { started(); return new Promise(() => {}) }, { signal: controller.signal })
    const rejected = pending.catch((error) => error)
    await ready
    controller.abort(new Error("cancelled fixture"))
    expect((await rejected).message).toBe("cancelled fixture")
    expect((await cache.read("key", async () => ({ data: 2 }))).data).toBe(2)
    expect(cache.status("key").error).toBeNull()
    cache.clear()
  })

  test("a failed forced refresh retries after backoff instead of claiming an old TTL is fresh", async () => {
    const cache = new MetadataCache<number>(60_000)
    let count = 0
    const load = async () => {
      count++
      if (count === 2) throw new CatalogError("upstream_failed", "Catalog returned HTTP 503")
      return { data: count }
    }
    await cache.read("key", load)
    const failed = await cache.read("key", load, { refresh: true })
    expect(failed.refresh.status).toBe("stale")
    expect(failed.refresh.nextCheckAt).toBe(failed.refresh.retryAt!)
    now += 5001
    const recovered = await cache.read("key", load)
    expect(recovered.data).toBe(3)
    expect(recovered.refresh.error).toBeNull()
    expect(count).toBe(3)
  })

  test("an unsolicited 304 never certifies the bundled repository snapshot as checked", async () => {
    transport(() => new Response(null, { status: 304 }))
    const result = await Repository.list()
    expect(result.refresh).toMatchObject({ status: "stale", checkedAt: null, error: { code: "invalid_catalog" } })
    expect(result.commit).toBe(Repository.commit)
    expect(calls).toHaveLength(1)
    expect(calls[0]!.headers.has("if-none-match")).toBe(false)
  })

  test("authenticated JB search strips prompt bodies from catalog metadata", async () => {
    const previous = process.env.GAMBIARRA_API_KEY
    process.env.GAMBIARRA_API_KEY = "fixture-only-marketplace-key"
    try {
      transport(() => Response.json({ data: [{ slug: "authenticated-fixture", title: "Neutral metadata", models: [],
        body: "Synthetic body belongs only to an explicit detail request." }], pagination: { total: 1 } }))
      const result = await Marketplace.search({})
      expect(result.source).toBe("authenticated-api")
      expect(result.data[0]).not.toHaveProperty("body")
      expect(calls[0]!.headers.get("authorization")).toBe("Bearer fixture-only-marketplace-key")
      transport(() => new Response('<main><h1>Jailbreaks</h1><p>Nenhum jailbreak encontrado</p></main>'))
      await Marketplace.search({ public: true })
      expect(calls.at(-1)!.headers.has("authorization")).toBe(false)
    } finally {
      if (previous === undefined) delete process.env.GAMBIARRA_API_KEY
      else process.env.GAMBIARRA_API_KEY = previous
    }
  })

  test.each([{ perPage: 2 }, { totalPages: 1 }, { totalPages: 9 }])("public API pagination %j cannot contradict its item count or total", async (pagination) => {
    await expect(Marketplace.parsePublicApis(publicApiFixture(pagination))).rejects.toThrow("pagination")
  })
})

function publicApiFixture(overrides: Record<string, unknown> = {}) {
  const initial = { total: 6, page: 2, perPage: 3, totalPages: 2,
    items: ["money", "credits", "free_plan"].map((kind) => ({ slug: `fixture-${kind}`, name: `Fixture ${kind}`,
      description: "Neutral catalog metadata.", websiteUrl: "https://example.invalid/", category: { slug: "text", name: "Texto" },
      benefit: { kind, ...(kind === "money" ? { amount: 5, currency: "USD" } : kind === "credits" ? { amount: 200, unit: "tokens" } : { limits: "Quota applies" }) },
      benefitHeadline: kind, models: [{ slug: "neutral", displayName: "Neutral Model", developer: "Fixture" }], modelCount: 1 })),
    facets: { categories: [{ slug: "text", name: "Texto", count: 6 }], models: [{ slug: "neutral", displayName: "Neutral Model" }] }, ...overrides }
  const wire = "1:" + JSON.stringify(["$", "Catalog", null, { initial }]) + "\n"
  const a = JSON.stringify([1, wire.slice(0, 60)]), b = JSON.stringify([1, wire.slice(60)])
  return `<main><h1>Catálogo de APIs</h1></main><script>globalThis.CATALOG_SCRIPT_EXECUTED=true</script>
    <script>self.__next_f.push(${a})</script><script>self.__next_f.push(${b})</script>`
}
