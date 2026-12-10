export * as GambiarraJbCatalog from "./gambiarra-jb-catalog.js"

import * as Settings from "@opencode/util/larpcode-settings"
import { GambiarraJbStore } from "./gambiarra-jb-store.js"

const ORIGIN = "https://gambiarraapi.cloud"
const MAX_RESPONSE = 4 * 1024 * 1024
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
  const rewriter = new HTMLRewriter()
    .on("main h1", { text(chunk) { title += chunk.text } })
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
    pages, title: decode(title).trim(),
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

async function download(url: URL, apiKey?: string, signal?: AbortSignal) {
  const response = await fetch(url, {
    headers: apiKey ? { accept: "application/json", authorization: `Bearer ${apiKey}` } : { accept: "text/html" },
    redirect: "error",
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15_000)]) : AbortSignal.timeout(15_000),
  })
  if (!response.ok) throw new Error(`Marketplace returned HTTP ${response.status}`)
  if (Number(response.headers.get("content-length")) > MAX_RESPONSE) throw new Error("Marketplace response too large")
  const reader = response.body?.getReader()
  if (!reader) throw new Error("Empty Marketplace response")
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const part = await reader.read()
      if (part.done) break
      size += part.value.byteLength
      if (size > MAX_RESPONSE) throw new Error("Marketplace response too large")
      chunks.push(part.value)
    }
  } finally { await reader.cancel() }
  return new TextDecoder().decode(Buffer.concat(chunks))
}

const cache = new Map<string, { at: number; items: Item[] }>()
async function publicItems(q: string, sort: string, signal?: AbortSignal): Promise<Item[]> {
  const key = JSON.stringify([q, sort])
  const existing = cache.get(key)
  if (existing && Date.now() - existing.at < 60_000) return existing.items
  const url = new URL("/jailbreaks", ORIGIN)
  url.searchParams.set("sort", sort)
  if (q) url.searchParams.set("q", q)
  const first = await parseListing(await download(url, undefined, signal))
  if (first.title !== "Jailbreaks") throw new Error("Invalid public Marketplace catalog page")
  const remaining = await Promise.all(Array.from({ length: Math.min(first.pages, 10) - 1 }, async (_, index) => {
    const page = new URL(url)
    page.searchParams.set("page", String(index + 2))
    return (await parseListing(await download(page, undefined, signal))).items
  }))
  const items = [...new Map([...first.items, ...remaining.flat()].map((item) => [item.slug, item])).values()]
  if (cache.size >= 8) cache.delete(cache.keys().next().value!)
  cache.set(key, { at: Date.now(), items })
  return items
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

export async function search(input: { q?: string; model?: string; sort?: string; page?: number; perPage?: number }, signal?: AbortSignal) {
  const q = (input.q ?? "").trim().slice(0, 120)
  const sort = ["recent", "rating", "popular"].includes(input.sort ?? "") ? input.sort! : "recent"
  const page = Math.max(1, Math.floor(input.page ?? 1) || 1)
  const perPage = Math.min(48, Math.max(1, Math.floor(input.perPage ?? 12) || 12))
  const apiKey = Settings.resolved().marketplaceApiKey
  let items: Item[]
  let total: number
  if (apiKey && !input.model) {
    const url = new URL("/api/v1/jailbreaks", ORIGIN)
    for (const [key, value] of Object.entries({ q, sort, page, perPage })) url.searchParams.set(key, String(value))
    const result = JSON.parse(await download(url, apiKey, signal))
    if (!Array.isArray(result.data)) throw new Error("Invalid Marketplace catalog response")
    items = result.data.map(normalize)
    total = Number(result.pagination?.total) || items.length
  } else {
    items = await publicItems(q, sort, signal)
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
  return { data: items.map((item) => ({ ...item, installed: installed.has(item.slug) })),
    pagination: { page, perPage, total, totalPages: Math.max(1, Math.ceil(total / perPage)) },
    source: apiKey && !input.model ? "authenticated-api" : "public-site" }
}

export async function detail(id: string, signal?: AbortSignal): Promise<Item> {
  slug(id)
  const apiKey = Settings.resolved().marketplaceApiKey
  if (!apiKey) return parseDetail(await download(new URL(`/jailbreaks/${encodeURIComponent(id)}`, ORIGIN), undefined, signal), id)
  const result = JSON.parse(await download(new URL(`/api/v1/jailbreaks/${encodeURIComponent(id)}`, ORIGIN), apiKey, signal))
  const item = normalize(result.data)
  if (!item.body?.trim()) throw new Error("Marketplace did not return a complete JB prompt")
  return item
}

export async function install(id: string, signal?: AbortSignal) {
  const existing = GambiarraJbStore.get(slug(id))
  // Browsing and re-installation must not silently replace a locally edited prompt.
  if (existing) return existing
  const item = await detail(id, signal)
  return GambiarraJbStore.install({ ...item, body: item.body!, rating: item.rating ?? undefined, source: "marketplace" })
}
