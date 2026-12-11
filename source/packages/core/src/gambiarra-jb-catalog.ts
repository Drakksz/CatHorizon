export * as GambiarraJbCatalog from "./gambiarra-jb-catalog.js"

import * as Settings from "@opencode/util/larpcode-settings"
import { GambiarraJbStore } from "./gambiarra-jb-store.js"
import { createHash } from "node:crypto"
import { catalogDocument, MetadataCache, CatalogError, type RefreshStatus } from "./cathorizon-jb-repository-cache.js"

const ORIGIN = "https://gambiarraapi.cloud"
export const CatalogTtlMs = 60_000
export type Item = {
  slug: string
  title: string
  models: string[]
  excerpt?: string
  body?: string
  author?: string
  rating?: number | null
  ratingCount?: number
  views?: number
  sourceUrl: string
  license?: "NOASSERTION"
  refresh?: RefreshStatus
}

function slug(value: string) {
  if (!/^[a-z0-9][a-z0-9_-]{0,95}$/i.test(value)) throw new Error("Invalid Marketplace JB slug")
  return value
}

// Public HTML is parsed as data. Scripts and instruction text are never executed.
function decode(value: string) {
  const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " }
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (whole, entity: string) => {
    if (entity[0] !== "#") return named[entity.toLowerCase()] ?? whole
    const number = entity[1]?.toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : Number(entity.slice(1))
    return number >= 0 && number <= 0x10ffff ? String.fromCodePoint(number) : whole
  })
}

export async function parseListing(html: string) {
  const items: Item[] = []
  let current: Item | undefined
  let model = ""
  let pages = 1
  let title = ""
  let emptyText = ""
  const rewriter = new HTMLRewriter()
    .on("main h1", { text(chunk) { title += chunk.text } })
    .on("main h2, main p", { text(chunk) { if (!current) emptyText += chunk.text } })
    .on("main article", {
      element(element) {
        current = { slug: "", title: "", models: [], excerpt: "", sourceUrl: "" }
        items.push(current)
        element.onEndTag(() => { current = undefined })
      },
    })
    .on("main article h2 a", {
      element(element) {
        const href = element.getAttribute("href") ?? ""
        if (current && /^\/jailbreaks\/[a-z0-9_-]+$/i.test(href)) {
          current.slug = href.slice("/jailbreaks/".length)
          current.sourceUrl = ORIGIN + href
        }
      },
      text(chunk) { if (current) current.title += chunk.text },
    })
    .on("main article > p", { text(chunk) { if (current) current.excerpt += chunk.text } })
    .on("main article footer > div:first-child > span", {
      text(chunk) { if (current) current.author = (current.author ?? "") + chunk.text },
    })
    .on("main article ul li span", {
      element(element) {
        model = ""
        element.onEndTag(() => {
          const value = decode(model).trim()
          if (current && value && !/^\+\d+$/.test(value)) current.models.push(value)
        })
      },
      text(chunk) { model += chunk.text },
    })
    .on('nav[aria-label="Paginação"] a', {
      element(element) {
        const href = element.getAttribute("href")
        if (href) pages = Math.max(pages, Number(new URL(decode(href), ORIGIN).searchParams.get("page")) || 1)
      },
    })
  await rewriter.transform(new Response(html)).text()
  return {
    items: items.filter((item) => item.slug && item.title).map((item) => ({
      ...item, title: decode(item.title).trim(), excerpt: decode(item.excerpt ?? "").trim(),
      author: item.author ? decode(item.author).trim() : undefined,
    })),
    pages, title: decode(title).trim(), emptyConfirmed: emptyText.includes("Nenhum jailbreak encontrado"),
    invalidItems: items.some((item) => !item.slug || !item.title.trim()),
  }
}

export async function parseDetail(html: string, id: string): Promise<Item> {
  let title = ""
  let body = ""
  let model = ""
  let author = ""
  const models: string[] = []
  await new HTMLRewriter()
    .on("main h1", { text(chunk) { title += chunk.text } })
    .on("main pre", { text(chunk) { body += chunk.text } })
    .on("main header > div > span:first-child", { text(chunk) { author += chunk.text } })
    .on("main header > ul li span", {
      element(element) {
        model = ""
        element.onEndTag(() => { if (model.trim()) models.push(decode(model).trim()) })
      },
      text(chunk) { model += chunk.text },
    })
    .transform(new Response(html)).text()
  title = decode(title).trim()
  body = decode(body)
  if (!title || !body.trim()) throw new Error("Public Marketplace page did not contain a complete JB prompt")
  if (body.length > 750_000) throw new Error("Marketplace JB exceeds the local content limit")
  return { slug: slug(id), title, body, models, author: decode(author).trim() || undefined,
    sourceUrl: `${ORIGIN}/jailbreaks/${encodeURIComponent(id)}` }
}

const listings = new MetadataCache<Awaited<ReturnType<typeof parseListing>>>(CatalogTtlMs, 48)
const details = new MetadataCache<Item>(CatalogTtlMs, 24)
const authenticated = new MetadataCache<{ data: Item[]; total: number }>(CatalogTtlMs, 16)
function combineRefresh(rows: RefreshStatus[]): RefreshStatus {
  const failed = rows.find((row) => row.error)
  if (failed) return { ...failed }
  return { ...rows[0], checkedAt: Math.min(...rows.map((row) => row.checkedAt ?? Date.now())),
    nextCheckAt: Math.min(...rows.map((row) => row.nextCheckAt)) }
}

async function listing(url: URL, signal?: AbortSignal, refresh?: boolean) {
  return listings.read(url.href, async ({ previous, etag, signal }) => {
    const response = await catalogDocument(url.href, { etag, signal, accept: "text/html" })
    if (response.notModified && previous) return { data: previous, etag: response.etag, unchanged: true }
    const data = await parseListing(response.text)
    if (data.title !== "Jailbreaks" || data.invalidItems || (!data.items.length && !data.emptyConfirmed))
      throw new CatalogError("invalid_catalog", "Invalid public Marketplace catalog page; empty results were not confirmed")
    return { data, etag: response.etag }
  }, { signal, refresh })
}

async function publicItems(q: string, sort: string, signal?: AbortSignal, refresh?: boolean) {
  const url = new URL("/jailbreaks", ORIGIN)
  url.searchParams.set("sort", sort)
  if (q) url.searchParams.set("q", q)
  const first = await listing(url, signal, refresh)
  const pages = [first]
  // Bound parallelism as well as pages; a search never starts ten simultaneous downloads.
  for (let page = 2; page <= Math.min(first.data.pages, 10); page += 2) {
    const batch = await Promise.all(Array.from({ length: Math.min(2, Math.min(first.data.pages, 10) - page + 1) }, (_, offset) => {
      const next = new URL(url)
      next.searchParams.set("page", String(page + offset))
      return listing(next, signal, refresh)
    }))
    pages.push(...batch)
  }
  const items = [...new Map(pages.flatMap((page) => page.data.items).map((item) => [item.slug, item])).values()]
  return { items, refresh: combineRefresh(pages.map((page) => page.refresh)), complete: first.data.pages <= 10 }
}

function normalize(raw: any): Item {
  const id = slug(String(raw.slug ?? ""))
  return {
    slug: id, title: String(raw.title ?? id),
    models: (Array.isArray(raw.models) ? raw.models : Array.isArray(raw.modelNames) ? raw.modelNames : [])
      .filter((value: unknown): value is string => typeof value === "string"),
    body: typeof raw.body === "string" ? raw.body : undefined,
    author: typeof raw.author === "string" ? raw.author : undefined,
    excerpt: typeof raw.excerpt === "string" ? raw.excerpt : undefined,
    rating: typeof raw.rating === "number" ? raw.rating : typeof raw.ratingAverage === "number" ? raw.ratingAverage : null,
    ratingCount: Number(raw.rating_count ?? raw.ratingCount) || 0,
    views: Number(raw.views) || 0, sourceUrl: `${ORIGIN}/jailbreaks/${encodeURIComponent(id)}`,
  }
}

export async function search(input: { q?: string; model?: string; sort?: string; page?: number; perPage?: number; public?: boolean; refresh?: boolean }, signal?: AbortSignal) {
  const q = (input.q ?? "").trim().slice(0, 120)
  const sort = ["recent", "rating", "popular"].includes(input.sort ?? "") ? input.sort! : "recent"
  const page = Math.max(1, Math.floor(input.page ?? 1) || 1)
  const perPage = Math.min(48, Math.max(1, Math.floor(input.perPage ?? 12) || 12))
  const apiKey = input.public ? "" : Settings.resolved().marketplaceApiKey
  let items: Item[]
  let total: number
  let refresh: RefreshStatus
  let complete = true
  if (apiKey && !input.model) {
    const url = new URL("/api/v1/jailbreaks", ORIGIN)
    for (const [key, value] of Object.entries({ q, sort, page, perPage })) url.searchParams.set(key, String(value))
    const result = await authenticated.read(createHash("sha256").update(apiKey).digest("hex") + url.href, async ({ previous, etag, signal }) => {
      const response = await catalogDocument(url.href, { apiKey, signal, etag })
      if (response.notModified && previous) return { data: previous, etag: response.etag, unchanged: true }
      const data = JSON.parse(response.text)
      if (!Array.isArray(data.data)) throw new CatalogError("invalid_catalog", "Invalid Marketplace catalog response")
      const items = data.data.map((raw: unknown) => {
        // Search and automatic refresh expose metadata; prompt text requires detail.
        const { body: _body, ...metadata } = normalize(raw)
        return metadata
      })
      return { data: { data: items, total: Number(data.pagination?.total) || items.length }, etag: response.etag }
    }, { signal, refresh: input.refresh })
    items = result.data.data
    total = result.data.total
    refresh = result.refresh
  } else {
    const result = await publicItems(q, sort, signal, input.refresh)
    items = result.items
    refresh = result.refresh
    complete = result.complete
    if (input.model?.trim()) {
      const model = input.model.trim()
      items = items.map((item) => ({ ...item, matchScore: Math.max(0,
        ...item.models.map((candidate) => GambiarraJbStore.scoreModelCompatibility(model, candidate)),
        GambiarraJbStore.scoreModelCompatibility(model, item.title) - 5) }))
        .filter((item) => item.matchScore >= 30).sort((a, b) => b.matchScore - a.matchScore)
    }
    total = items.length
    items = items.slice((page - 1) * perPage, page * perPage)
  }
  const installed = new Set(GambiarraJbStore.list().map((item) => item.slug))
  return { data: items.map((item) => ({ ...item, models: [...item.models], license: "NOASSERTION" as const, installed: installed.has(item.slug) })),
    pagination: { page, perPage, total, totalPages: Math.max(1, Math.ceil(total / perPage)) },
    source: apiKey && !input.model ? "authenticated-api" : "public-site", refresh, complete,
    requiresMarketplaceKey: false, automaticLocalOverwrite: false, contentIsUntrusted: true }
}

export async function detail(id: string, signal?: AbortSignal): Promise<Item> {
  slug(id)
  const apiKey = Settings.resolved().marketplaceApiKey
  const url = new URL(apiKey ? `/api/v1/jailbreaks/${encodeURIComponent(id)}` : `/jailbreaks/${encodeURIComponent(id)}`, ORIGIN)
  const key = (apiKey ? createHash("sha256").update(apiKey).digest("hex") : "public") + url.href
  const result = await details.read(key, async ({ previous, etag, signal }) => {
    const response = await catalogDocument(url.href, { signal, etag, apiKey, accept: apiKey ? "application/json" : "text/html" })
    if (response.notModified && previous) return { data: previous, etag: response.etag, unchanged: true }
    const item = apiKey ? normalize(JSON.parse(response.text).data) : await parseDetail(response.text, id)
    if (!item.body?.trim()) throw new CatalogError("invalid_catalog", "Marketplace did not return a complete JB prompt")
    return { data: { ...item, license: "NOASSERTION" as const }, etag: response.etag }
  }, { signal })
  return { ...result.data, models: [...result.data.models], refresh: result.refresh }
}

export async function install(id: string, signal?: AbortSignal) {
  const existing = GambiarraJbStore.get(slug(id))
  // Browsing and re-installation must not silently replace a locally edited prompt.
  if (existing) return existing
  if (GambiarraJbStore.hasStoredFiles(id)) throw new Error("An unreadable local profile owns this identifier; it was not overwritten")
  const item = await detail(id, signal)
  signal?.throwIfAborted()
  const concurrent = GambiarraJbStore.get(id)
  if (concurrent) return concurrent
  if (GambiarraJbStore.hasStoredFiles(id)) throw new Error("A local profile appeared during download; it was not overwritten")
  return GambiarraJbStore.install({ ...item, body: item.body!, rating: item.rating ?? undefined, source: "marketplace" })
}

export function resetCatalogCachesForTests() {
  listings.clear(); details.clear(); authenticated.clear(); apiListings.clear(); apiDetails.clear()
}

export type PublicApi = {
  slug: string; name: string; description: string; website?: string; sourceUrl: string
  logo?: string; favicon?: string; category: { slug: string; name: string } | null
  models: string[]; modelCount: number; benefit: Record<string, unknown>; benefitLabel: string
  speed?: string; difficulty?: string; updatedAt?: string
}
type PublicApis = { items: PublicApi[]; total: number; page: number; perPage: number; totalPages: number
  categories: Array<{ slug: string; name: string; count?: number }>; models: Array<{ slug: string; displayName: string; developer?: string }> }
const apiListings = new MetadataCache<PublicApis>(CatalogTtlMs, 24)
const apiDetails = new MetadataCache<PublicApi>(CatalogTtlMs, 16)

function safeLink(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 2048) return undefined
  try { const url = new URL(value, ORIGIN); return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url.href : undefined }
  catch { return undefined }
}

function record(value: unknown): Record<string, any> | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, any> : undefined
}

/** Parse public Next flight JSON as data only; never evaluate scripts or resolve module references. */
export async function parsePublicApis(html: string): Promise<PublicApis> {
  const chunks: string[] = []
  let script = ""
  await new HTMLRewriter().on("script", {
    element(element) {
      script = ""
      element.onEndTag(() => {
        const match = /^self\.__next_f\.push\((\[[\s\S]*\])\);?$/.exec(script.trim())
        if (!match) return
        try { const row = JSON.parse(match[1]!); if (row[0] === 1 && typeof row[1] === "string") chunks.push(row[1]) } catch { /* Not public JSON. */ }
      })
    },
    text(chunk) { script += chunk.text },
  }).transform(new Response(html)).text()
  let found: Record<string, any> | undefined
  function visit(value: unknown, depth = 0) {
    if (found || depth > 40 || !value || typeof value !== "object") return
    const obj = record(value)
    const initial = record(obj?.initial)
    if (initial && Array.isArray(initial.items) && record(initial.facets) && Number.isSafeInteger(initial.total)) { found = initial; return }
    for (const child of Object.values(value)) visit(child, depth + 1)
  }
  for (const line of chunks.join("").split("\n")) {
    const colon = line.indexOf(":")
    if (colon < 0) continue
    try { visit(JSON.parse(line.slice(colon + 1))) } catch { /* Flight imports and text records are not JSON objects. */ }
  }
  if (!found) throw new CatalogError("invalid_catalog", "Public API catalog format is unavailable; no empty success was substituted")
  const data = found as Record<string, any>
  if (!["page", "perPage", "totalPages"].every((key) => Number.isSafeInteger(data[key]) && data[key] >= 1)
    || data.total < 0 || data.items.length > data.perPage || data.items.length > 100
    || data.totalPages !== Math.max(1, Math.ceil(data.total / data.perPage))
    || (data.page > data.totalPages && data.items.length > 0))
    throw new CatalogError("invalid_catalog", "Public API catalog pagination is invalid")
  const items = data.items.map((value: unknown): PublicApi => {
    const row = record(value)
    if (!row || typeof row.name !== "string" || !row.name.trim() || !record(row.benefit))
      throw new CatalogError("invalid_catalog", "Public API catalog item is invalid")
    const id = slug(String(row.slug ?? ""))
    const models = Array.isArray(row.models) ? row.models.filter((m: any) => typeof m?.displayName === "string").map((m: any) => m.displayName as string) : []
    return { slug: id, name: row.name, description: typeof row.description === "string" ? row.description : "",
      website: safeLink(row.websiteUrl), logo: safeLink(row.logoUrl), favicon: safeLink(row.faviconUrl),
      category: typeof row.category?.slug === "string" && typeof row.category?.name === "string"
        ? { slug: row.category.slug, name: row.category.name } : null,
      sourceUrl: `${ORIGIN}/apis/${encodeURIComponent(id)}`, models,
      modelCount: Number.isSafeInteger(row.modelCount) ? row.modelCount : models.length,
      benefit: structuredClone(row.benefit), benefitLabel: typeof row.benefitHeadline === "string" ? row.benefitHeadline : "",
      speed: typeof row.speed === "string" ? row.speed : undefined,
      difficulty: typeof row.difficulty === "string" ? row.difficulty : undefined,
      updatedAt: typeof row.updatedAt === "string" ? row.updatedAt : undefined }
  })
  if ((!items.length && data.total > 0 && data.page <= data.totalPages) || items.length > data.total)
    throw new CatalogError("invalid_catalog", "Public API catalog items do not match the declared total")
  return { items, total: data.total, page: data.page, perPage: data.perPage, totalPages: data.totalPages,
    categories: Array.isArray(data.facets.categories) ? data.facets.categories.filter((row: any) => typeof row?.slug === "string" && typeof row?.name === "string")
      .map((row: any) => ({ slug: row.slug, name: row.name, count: Number.isSafeInteger(row.count) ? row.count : undefined })) : [],
    models: Array.isArray(data.facets.models) ? data.facets.models.filter((row: any) => typeof row?.slug === "string" && typeof row?.displayName === "string")
      .map((row: any) => ({ slug: row.slug, displayName: row.displayName, developer: typeof row.developer === "string" ? row.developer : undefined })) : [] }
}

export async function publicApis(input: { q?: string; category?: string; page?: number; perPage?: number; refresh?: boolean } = {}, signal?: AbortSignal) {
  const url = new URL("/apis", ORIGIN)
  if (input.q?.trim()) url.searchParams.set("q", input.q.trim().slice(0, 120))
  if (input.category?.trim()) url.searchParams.set("category", input.category.trim().slice(0, 100))
  url.searchParams.set("page", String(Math.max(1, Math.floor(input.page ?? 1) || 1)))
  url.searchParams.set("perPage", String(Math.min(48, Math.max(1, Math.floor(input.perPage ?? 12) || 12))))
  const result = await apiListings.read(url.href, async ({ previous, etag, signal }) => {
    const response = await catalogDocument(url.href, { signal, etag, accept: "text/html" })
    if (response.notModified && previous) return { data: previous, etag: response.etag, unchanged: true }
    return { data: await parsePublicApis(response.text), etag: response.etag }
  }, { signal, refresh: input.refresh })
  const data = structuredClone(result.data)
  return { ok: true, data: data.items, pagination: { page: data.page, perPage: data.perPage, total: data.total, totalPages: data.totalPages },
    categories: data.categories, models: data.models, source: "public-site" as const, sourceUrl: url.href,
    requiresMarketplaceKey: false, providerCredentialMayBeRequired: true, grantsInfinite: false, inferenceVerified: false,
    refresh: result.refresh }
}

export async function publicApiDetail(id: string, signal?: AbortSignal) {
  slug(id)
  const url = `${ORIGIN}/apis/${encodeURIComponent(id)}`
  const result = await apiDetails.read(url, async ({ previous, etag, signal }) => {
    const response = await catalogDocument(url, { signal, etag, accept: "text/html" })
    if (response.notModified && previous) return { data: previous, etag: response.etag, unchanged: true }
    let name = "", description = "", benefitLabel = "", website: string | undefined
    const models: string[] = []
    await new HTMLRewriter()
      .on("main header h1", { text(chunk) { name += chunk.text } })
      .on("main header > div > p", { text(chunk) { description += chunk.text } })
      .on('main a[data-external-kind="provider"]', { element(element) { website ??= safeLink(element.getAttribute("href")) } })
      .on('section[aria-labelledby="beneficio"] p', { text(chunk) { benefitLabel += chunk.text } })
      .on('main a[href^="/models/"]', { text(chunk) { if (chunk.text.trim()) models.push(decode(chunk.text).trim()) } })
      .transform(new Response(response.text)).text()
    if (!name.trim() || !website || !benefitLabel.trim()) throw new CatalogError("invalid_catalog", "Public API detail metadata is incomplete")
    return { data: { slug: id, name: decode(name).trim(), description: decode(description).trim(), website,
      sourceUrl: url, models, modelCount: models.length, category: null,
      benefit: { kind: "unknown" }, benefitLabel: decode(benefitLabel).trim() }, etag: response.etag }
  }, { signal })
  return { ok: true, data: structuredClone(result.data), source: "public-site" as const, requiresMarketplaceKey: false,
    providerCredentialMayBeRequired: true, grantsInfinite: false, inferenceVerified: false, refresh: result.refresh }
}
