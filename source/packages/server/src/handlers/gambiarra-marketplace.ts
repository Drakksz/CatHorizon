import { CathorizonBackup } from "@opencode/core/cathorizon-backup"
import { GambiarraCustomProviders } from "@opencode/core/gambiarra-custom-providers"
import { CathorizonProviderCredentials } from "@opencode/core/cathorizon-provider-credentials"
import { GambiarraExtensions } from "@opencode/core/gambiarra-extensions"
import { GambiarraImage } from "@opencode/core/gambiarra-image"
import { GambiarraStt } from "@opencode/core/gambiarra-stt"
import { GambiarraJbStore } from "@opencode/core/gambiarra-jb-store"
import { GambiarraJbCatalog } from "@opencode/core/gambiarra-jb-catalog"
import { LarpcodeAbliterated } from "@opencode/core/larpcode-abliterated"
import { findWarp } from "@opencode/util/larpcode-dependencies"
import * as LarpcodeSettings from "@opencode/util/larpcode-settings"
import { Effect } from "effect"
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http"
import { getGatewayStatus, listGatewayModels, syncGateway } from "../gambiarra-local-gateway"
import { runAgentExport, sanitizeConfiguredPlugins, scanExportSources, type ExportCategory } from "../larpcode-agent-export"
import {
  getDiscordRichPresenceStatus,
  setDiscordRichPresenceConfig,
  setDiscordRichPresenceDesktopManaged,
  setDiscordRichPresenceSession,
  startDiscordRichPresence,
} from "../larpcode-discord-rpc"
import { larpcodePreflight } from "./larpcode-reset"
import { registerRepositoryRoutes } from "./cathorizon-jb-repository"

const GAMBIARRA_API_BASE = "https://gambiarraapi.cloud/api/v1"

// Short in-memory cache for API detail metadata (logo, speed, model_count, benefit_headline)
const apiDetailCache = new Map<string, { at: number; data: Record<string, unknown> }>()
const API_DETAIL_TTL_MS = 15 * 60 * 1000

function keyPreview(key: string): string {
  if (!key) return ""
  if (key.length <= 10) return `${key.slice(0, 4)}…`
  return `${key.slice(0, 8)}…${key.slice(-4)}`
}

function faviconForWebsite(website: unknown): string | undefined {
  if (typeof website !== "string" || !website.trim()) return undefined
  try {
    const host = new URL(website).hostname
    if (!host) return undefined
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`
  } catch {
    return undefined
  }
}

function normalizeBenefit(benefit: unknown, headline?: unknown): { label: string; kind?: string; officialUrl?: string } {
  if (typeof benefit === "string" && benefit.trim()) {
    return { label: benefit.trim(), kind: benefit.trim() }
  }
  if (benefit && typeof benefit === "object" && !Array.isArray(benefit)) {
    const obj = benefit as Record<string, unknown>
    const desc = typeof obj.description === "string" && obj.description.trim() ? obj.description.trim() : undefined
    const plan = typeof obj.planName === "string" && obj.planName.trim() ? obj.planName.trim() : undefined
    const kind = typeof obj.kind === "string" && obj.kind.trim() ? obj.kind.trim().replace(/_/g, " ") : undefined
    const officialUrl =
      typeof obj.officialUrl === "string" && obj.officialUrl.trim() ? obj.officialUrl.trim() : undefined
    const h = typeof headline === "string" && headline.trim() ? headline.trim() : undefined
    return { label: desc || h || plan || kind || "Free tier", kind, officialUrl }
  }
  if (typeof headline === "string" && headline.trim()) return { label: headline.trim() }
  return { label: "" }
}

/** Keep the public catalog contract while serving aliases used by recovered clients. */
export function normalizeJbItem(raw: Record<string, unknown>, installedSlugs: ReadonlySet<string>) {
  const models = (Array.isArray(raw.models) ? raw.models : Array.isArray(raw.modelNames) ? raw.modelNames : [])
    .filter((value): value is string => typeof value === "string")
  const rating = typeof raw.rating === "number" ? raw.rating
    : typeof raw.ratingAverage === "number" ? raw.ratingAverage : null
  const ratingCount = typeof raw.ratingCount === "number" ? raw.ratingCount
    : typeof raw.rating_count === "number" ? raw.rating_count : 0
  const commentCount = typeof raw.commentCount === "number" ? raw.commentCount
    : typeof raw.comment_count === "number" ? raw.comment_count : 0
  const slug = typeof raw.slug === "string" ? raw.slug : ""
  return {
    ...raw, slug, models, modelNames: models, rating, ratingAverage: rating,
    ratingCount, commentCount, views: typeof raw.views === "number" ? raw.views : 0,
    installed: Boolean(slug) && installedSlugs.has(GambiarraJbStore.sanitizeSlug(slug)),
  }
}

async function fetchGambiarraApi(
  apiKey: string,
  endpoint: string,
  params?: Record<string, string | null | undefined>,
): Promise<{ status: number; ok: boolean; body: unknown; rateLimit?: Record<string, string> }> {
  const url = new URL(`${GAMBIARRA_API_BASE}${endpoint}`)
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== null && v !== undefined && v !== "") url.searchParams.set(k, v)
    }
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15_000)
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: {
        accept: "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
    })
    const body = await res.json().catch(() => null)
    const rateLimit: Record<string, string> = {}
    for (const h of ["x-ratelimit-limit", "x-ratelimit-remaining", "x-ratelimit-reset", "retry-after"]) {
      const val = res.headers.get(h)
      if (val) rateLimit[h] = val
    }
    return { status: res.status, ok: res.ok, body, rateLimit }
  } finally {
    clearTimeout(timer)
  }
}

async function fetchApiDetailCached(apiKey: string, slug: string): Promise<Record<string, unknown> | undefined> {
  const cached = apiDetailCache.get(slug)
  if (cached && Date.now() - cached.at < API_DETAIL_TTL_MS) return cached.data
  try {
    const res = await fetchGambiarraApi(apiKey, `/apis/${encodeURIComponent(slug)}`)
    const data = (res.body as { data?: Record<string, unknown> } | null)?.data
    if (res.ok && data && typeof data === "object") {
      apiDetailCache.set(slug, { at: Date.now(), data })
      return data
    }
  } catch {
    /* best effort */
  }
  return undefined
}

function readApiKey(): string {
  return LarpcodeSettings.resolved().marketplaceApiKey
}

/** Public catalog reads are independent of Marketplace credentials and never connect a provider. */
export async function publicCatalogRequest(kind: "apis" | "api" | "categories" | "models", url: URL, signal?: AbortSignal) {
  if (kind === "api") return GambiarraJbCatalog.publicApiDetail(decodeURIComponent(url.pathname.split("/").pop() ?? ""), signal)
  const result = await GambiarraJbCatalog.publicApis({ q: url.searchParams.get("q") ?? "",
    category: url.searchParams.get("category") ?? "", page: Number(url.searchParams.get("page") ?? 1),
    perPage: Number(url.searchParams.get("perPage") ?? 12), refresh: url.searchParams.get("refresh") === "1" }, signal)
  if (kind === "apis") return result
  const data = kind === "categories" ? result.categories : result.models
  return { ok: true, data, source: result.source, refresh: result.refresh, requiresMarketplaceKey: false,
    providerCredentialMayBeRequired: true, grantsInfinite: false, inferenceVerified: false }
}

function publicCatalogResponse(kind: Parameters<typeof publicCatalogRequest>[0]) {
  return Effect.gen(function* () {
    const request = yield* HttpServerRequest.HttpServerRequest
    const result = yield* Effect.result(Effect.tryPromise({
      try: (signal) => publicCatalogRequest(kind, new URL(request.url, "http://localhost"), signal), catch: (cause) => cause,
    }))
    return result._tag === "Failure" ? jsonError(502, "public_catalog_unavailable", result.failure instanceof Error
      ? result.failure.message : "Public catalog is unavailable")
      : HttpServerResponse.jsonUnsafe(result.success, { headers: { "cache-control": "no-store" } })
  })
}

function jsonError(status: number, code: string, message: string) {
  return HttpServerResponse.jsonUnsafe({ ok: false, error: { code, message } }, { status })
}

function publicCustomProvider(provider: GambiarraCustomProviders.CustomProviderRecord) {
  const { apiKey, apiKeys, headers, ...entry } = provider
  const url = URL.parse(entry.baseURL)
  return {
    ...entry,
    baseURL: url ? url.origin + url.pathname : entry.baseURL,
    apiKeyPresent: Boolean(apiKey || apiKeys?.length),
    apiKeysConfigured: Boolean(apiKeys?.length),
    headerNames: Object.keys(headers ?? {}),
  }
}

function parseJsonBody(request: HttpServerRequest.HttpServerRequest) {
  return Effect.gen(function* () {
    const parsed = yield* Effect.result(request.json)
    if (parsed._tag === "Failure") return undefined
    const val = parsed.success
    if (!val || typeof val !== "object" || Array.isArray(val)) return undefined
    return val as Record<string, unknown>
  })
}

export const GambiarraMarketplaceLayer = HttpRouter.use((router) =>
  Effect.gen(function* () {
    const routes = [
      "/_larpcode/marketplace/status",
      "/_larpcode/marketplace/key",
      "/_larpcode/marketplace/categories",
      "/_larpcode/marketplace/apis",
      "/_larpcode/marketplace/apis/:slug",
      "/_larpcode/marketplace/models",
      "/_larpcode/marketplace/jailbreaks",
      "/_larpcode/marketplace/jailbreaks/:slug",
      "/_larpcode/jb",
      "/_larpcode/jb/install",
      "/_larpcode/jb/remove",
      "/_larpcode/jb/:slug",
      "/_larpcode/custom-providers",
      "/_larpcode/custom-providers/remove",
      "/_larpcode/custom-providers/probe",
      "/_larpcode/gateway",
      "/_larpcode/images/config",
      "/_larpcode/images/providers",
      "/_larpcode/images/providers/remove",
      "/_larpcode/images/generate",
      "/_larpcode/images/chats",
      "/_larpcode/images/chats/:sessionID",
      "/_larpcode/images/chats/:sessionID/generate",
      "/_larpcode/stt/transcribe",
      "/_larpcode/stt/warmup",
      "/_larpcode/stt/status",
      "/_larpcode/extensions",
      "/_larpcode/extensions/mcp",
      "/_larpcode/extensions/mcp/remove",
      "/_larpcode/extensions/plugin",
      "/_larpcode/extensions/plugin/remove",
      "/_larpcode/extensions/skill",
      "/_larpcode/extensions/skill/remove",
      "/_larpcode/warp-status",
      "/_larpcode/rich-presence",
      "/_larpcode/export/sources",
      "/_larpcode/export/run",
    ] as const

    try {
      sanitizeConfiguredPlugins()
    } catch {
      /* ignore plugin sanitizer errors on startup */
    }
    startDiscordRichPresence()
    void GambiarraStt.warmup().catch(() => {
      /* background warmup is best-effort */
    })

    for (const route of routes) {
      yield* router.add("OPTIONS", route, larpcodePreflight)
    }

    yield* registerRepositoryRoutes(router)

    // --- Marketplace status & key management ---
    yield* router.add(
      "GET",
      "/_larpcode/marketplace/status",
      Effect.sync(() => {
        const key = readApiKey()
        const installed = GambiarraJbStore.list()
        return HttpServerResponse.jsonUnsafe({
          ok: true,
          configured: Boolean(key),
           publicJbsAvailable: true,
           publicApisAvailable: true,
           requiresMarketplaceKeyForBrowsing: false,
          keyPreview: keyPreview(key),
          jbDir: GambiarraJbStore.dir(),
          installedCount: installed.length,
        })
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/marketplace/key",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        if (!input) return jsonError(400, "invalid_body", "JSON object required")
        const rawKey = typeof input.apiKey === "string" ? input.apiKey.trim() : ""

        if (!rawKey) {
          LarpcodeSettings.set({ marketplaceApiKey: "" })
          return HttpServerResponse.jsonUnsafe({
            ok: true,
            configured: false,
            keyPreview: "",
            jbDir: GambiarraJbStore.dir(),
          })
        }

        const check = yield* Effect.result(
          Effect.tryPromise({
            try: () => fetchGambiarraApi(rawKey, "/categories"),
            catch: (cause) => cause,
          }),
        )
        if (check._tag === "Failure") {
          return jsonError(502, "upstream_unreachable", `Could not reach GambiarraAPI: ${String(check.failure)}`)
        }
        if (!check.success.ok) {
          const upstreamErr = (check.success.body as { error?: { code?: string; message?: string } } | null)?.error
          return jsonError(
            check.success.status,
            upstreamErr?.code ?? "invalid_api_key",
            upstreamErr?.message ?? `GambiarraAPI returned HTTP ${check.success.status}`,
          )
        }

        LarpcodeSettings.set({ marketplaceApiKey: rawKey })
        return HttpServerResponse.jsonUnsafe({
          ok: true,
          configured: true,
          keyPreview: keyPreview(rawKey),
          jbDir: GambiarraJbStore.dir(),
        })
      }),
    )

    // --- GambiarraAPI catalog proxy ---
    yield* router.add(
      "GET",
      "/_larpcode/marketplace/categories",
      Effect.gen(function* () {
        const key = readApiKey()
        if (!key) return yield* publicCatalogResponse("categories")
        const res = yield* Effect.result(
          Effect.tryPromise({
            try: () => fetchGambiarraApi(key, "/categories"),
            catch: (cause) => cause,
          }),
        )
        if (res._tag === "Failure") return jsonError(502, "upstream_error", String(res.failure))
        return HttpServerResponse.jsonUnsafe(res.success.body ?? { data: [] }, { status: res.success.status })
      }),
    )

    yield* router.add(
      "GET",
      "/_larpcode/marketplace/apis",
      Effect.gen(function* () {
        const key = readApiKey()
        if (!key) return yield* publicCatalogResponse("apis")
        const request = yield* HttpServerRequest.HttpServerRequest
        const url = new URL(request.url, "http://localhost")
        const res = yield* Effect.result(
          Effect.tryPromise({
            try: async () => {
              const listRes = await fetchGambiarraApi(key, "/apis", {
                q: url.searchParams.get("q"),
                category: url.searchParams.get("category"),
                page: url.searchParams.get("page"),
                perPage: url.searchParams.get("perPage"),
              })
              if (!listRes.ok || !listRes.body || typeof listRes.body !== "object") return listRes
              const payload = listRes.body as { data?: Array<Record<string, unknown>>; pagination?: unknown }
              const items = Array.isArray(payload.data) ? payload.data : []

              // Enrich API items in parallel with cached detail metadata (logo, speed, headline, contributor)
              const enriched = await Promise.all(
                items.map(async (item) => {
                  const slug = typeof item.slug === "string" ? item.slug : ""
                  const detail = slug ? await fetchApiDetailCached(key, slug) : undefined
                  const benefit = normalizeBenefit(detail?.benefit ?? item.benefit, detail?.benefit_headline)
                  const logo =
                    (typeof detail?.logo === "string" && detail.logo.trim()) ||
                    (typeof item.logo === "string" && item.logo.trim()) ||
                    faviconForWebsite(detail?.website ?? item.website)
                  const models = Array.isArray(item.models)
                    ? item.models.filter((m): m is string => typeof m === "string")
                    : []
                  return {
                    ...item,
                    logo,
                    favicon: faviconForWebsite(detail?.website ?? item.website),
                    benefitLabel: benefit.label,
                    benefitOfficialUrl: benefit.officialUrl,
                    speed: typeof detail?.speed === "string" ? detail.speed : undefined,
                    modelCount:
                      typeof detail?.model_count === "number" ? detail.model_count : models.length,
                    contributor: detail?.contributor,
                    models,
                  }
                }),
              )
              return { ...listRes, body: { ...payload, data: enriched } }
            },
            catch: (cause) => cause,
          }),
        )
        if (res._tag === "Failure") return jsonError(502, "upstream_error", String(res.failure))
        return HttpServerResponse.jsonUnsafe(res.success.body ?? { data: [] }, { status: res.success.status })
      }),
    )

    yield* router.add(
      "GET",
      "/_larpcode/marketplace/apis/:slug",
      Effect.gen(function* () {
        const key = readApiKey()
        if (!key) return yield* publicCatalogResponse("api")
        const request = yield* HttpServerRequest.HttpServerRequest
        const url = new URL(request.url, "http://localhost")
        const slug = decodeURIComponent(url.pathname.split("/").pop() ?? "").trim()
        if (!slug) return jsonError(400, "invalid_slug", "Missing API slug")
        const res = yield* Effect.result(
          Effect.tryPromise({
            try: () => fetchGambiarraApi(key, `/apis/${encodeURIComponent(slug)}`),
            catch: (cause) => cause,
          }),
        )
        if (res._tag === "Failure") return jsonError(502, "upstream_error", String(res.failure))
        if (res.success.ok && res.success.body && typeof res.success.body === "object") {
          const body = res.success.body as { data?: Record<string, unknown> }
          if (body.data) {
            apiDetailCache.set(slug, { at: Date.now(), data: body.data })
            const benefit = normalizeBenefit(body.data.benefit, body.data.benefit_headline)
            return HttpServerResponse.jsonUnsafe({
              ...body,
              data: {
                ...body.data,
                logo:
                  (typeof body.data.logo === "string" && body.data.logo.trim()) ||
                  faviconForWebsite(body.data.website),
                benefitLabel: benefit.label,
                benefitOfficialUrl: benefit.officialUrl,
              },
            })
          }
        }
        return HttpServerResponse.jsonUnsafe(res.success.body ?? {}, { status: res.success.status })
      }),
    )

    yield* router.add(
      "GET",
      "/_larpcode/marketplace/models",
      Effect.gen(function* () {
        const key = readApiKey()
        if (!key) return yield* publicCatalogResponse("models")
        const request = yield* HttpServerRequest.HttpServerRequest
        const url = new URL(request.url, "http://localhost")
        const res = yield* Effect.result(
          Effect.tryPromise({
            try: () =>
              fetchGambiarraApi(key, "/models", {
                q: url.searchParams.get("q"),
                developer: url.searchParams.get("developer"),
                page: url.searchParams.get("page"),
                perPage: url.searchParams.get("perPage"),
              }),
            catch: (cause) => cause,
          }),
        )
        if (res._tag === "Failure") return jsonError(502, "upstream_error", String(res.failure))
        return HttpServerResponse.jsonUnsafe(res.success.body ?? { data: [] }, { status: res.success.status })
      }),
    )

    // Public JB browsing does not require the credential used by the API catalog.
    yield* router.add(
      "GET",
      "/_larpcode/marketplace/jailbreaks",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const url = new URL(request.url, "http://localhost")
        const q = url.searchParams.get("q")?.trim() || ""
        const model = url.searchParams.get("model")?.trim() || ""
        const sort = url.searchParams.get("sort")?.trim() || "recent"
        const page = Math.max(1, Number(url.searchParams.get("page") || "1") || 1)
        const perPage = Math.min(48, Math.max(1, Number(url.searchParams.get("perPage") || "12") || 12))

        const res = yield* Effect.result(
          Effect.tryPromise({
            try: (signal) => GambiarraJbCatalog.search({ q, model, sort, page, perPage,
              public: url.searchParams.get("source") === "public", refresh: url.searchParams.get("refresh") === "1" }, signal),
            catch: (cause) => cause,
          }),
        )
        if (res._tag === "Failure") return jsonError(502, "upstream_error", String(res.failure))
        const installedSlugs = new Set(GambiarraJbStore.list().map((item) => item.slug))
        return HttpServerResponse.jsonUnsafe({
          ...res.success,
          data: res.success.data.map((item) => normalizeJbItem(item, installedSlugs)),
        })
      }),
    )

    yield* router.add(
      "GET",
      "/_larpcode/marketplace/jailbreaks/:slug",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const url = new URL(request.url, "http://localhost")
        const slug = decodeURIComponent(url.pathname.split("/").pop() ?? "").trim()
        if (!slug) return jsonError(400, "invalid_slug", "Missing JB slug")
        const res = yield* Effect.result(
          Effect.tryPromise({
            try: (signal) => GambiarraJbCatalog.detail(slug, signal),
            catch: (cause) => cause,
          }),
        )
        if (res._tag === "Failure") return jsonError(502, "upstream_error", String(res.failure))
        const installedSlugs = new Set(GambiarraJbStore.list().map((item) => item.slug))
        return HttpServerResponse.jsonUnsafe({ data: normalizeJbItem(res.success, installedSlugs) })
      }),
    )

    // --- Local /jb store ---
    yield* router.add(
      "GET",
      "/_larpcode/jb",
      Effect.sync(() =>
        HttpServerResponse.jsonUnsafe({
          ok: true,
          jbDir: GambiarraJbStore.dir(),
          smartAuto: LarpcodeAbliterated.smartAutoEnabled(),
          selection: LarpcodeAbliterated.selection(),
          items: GambiarraJbStore.list(),
        }),
      ),
    )

    yield* router.add(
      "GET",
      "/_larpcode/jb/:slug",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const url = new URL(request.url, "http://localhost")
        const slug = decodeURIComponent(url.pathname.split("/").pop() ?? "").trim()
        const result = yield* Effect.result(
          Effect.try({
            try: () => GambiarraJbStore.get(slug),
            catch: (cause) => cause,
          }),
        )
        if (result._tag === "Failure") return jsonError(400, "invalid_slug", String(result.failure))
        if (!result.success) return jsonError(404, "not_found", `JB not found: ${slug}`)
        return HttpServerResponse.jsonUnsafe({ ok: true, item: result.success })
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/jb/install",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        if (!input) return jsonError(400, "invalid_body", "JSON object required")

        const bodyProvided = typeof input.body === "string"
        if (!bodyProvided) {
          const slug = typeof input.slug === "string" ? input.slug.trim() : ""
          if (!slug) return jsonError(400, "invalid_slug", "Either slug (marketplace) or body (custom) is required.")
          const saved = yield* Effect.result(
            Effect.tryPromise({
              try: (signal) => GambiarraJbCatalog.install(slug, signal),
              catch: (cause) => cause,
            }),
          )
          if (saved._tag === "Failure") return jsonError(502, "install_failed", String(saved.failure))
          if (input.activate === true) {
            LarpcodeAbliterated.setProfile(`${LarpcodeAbliterated.InstalledPrefix}${saved.success.slug}`)
            LarpcodeAbliterated.setEnabled(true)
          }
          return HttpServerResponse.jsonUnsafe({
            ok: true,
            item: saved.success,
            jbDir: GambiarraJbStore.dir(),
          })
        }

        const title = typeof input.title === "string" ? input.title.trim() : ""
        const body = input.body as string
        const models = Array.isArray(input.models)
          ? input.models.filter((m): m is string => typeof m === "string")
          : typeof input.models === "string"
            ? input.models
                .split(",")
                .map((m) => m.trim())
                .filter(Boolean)
            : []
        const saved = yield* Effect.result(
          Effect.try({
            try: () =>
              GambiarraJbStore.install({
                slug: typeof input.slug === "string" ? input.slug : undefined,
                title: title || "Custom JB",
                body,
                author: typeof input.author === "string" ? input.author : "local",
                models,
                source: "custom",
              }),
            catch: (cause) => cause,
          }),
        )
        if (saved._tag === "Failure") return jsonError(400, "invalid_jb", String(saved.failure))
        if (input.activate === true) {
          LarpcodeAbliterated.setProfile(`${LarpcodeAbliterated.InstalledPrefix}${saved.success.slug}`)
          LarpcodeAbliterated.setEnabled(true)
        }
        return HttpServerResponse.jsonUnsafe({ ok: true, item: saved.success, jbDir: GambiarraJbStore.dir() })
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/jb/remove",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        const slug = typeof input?.slug === "string" ? input.slug.trim() : ""
        if (!slug) return jsonError(400, "invalid_slug", "JB slug is required.")
        const result = yield* Effect.result(
          Effect.try({
            try: () => GambiarraJbStore.remove(slug),
            catch: (cause) => cause,
          }),
        )
        if (result._tag === "Failure") return jsonError(400, "remove_failed", String(result.failure))
        if (LarpcodeAbliterated.selection() === `${LarpcodeAbliterated.InstalledPrefix}${slug}`) {
          LarpcodeAbliterated.setProfile(LarpcodeAbliterated.AutoProfile)
        }
        return HttpServerResponse.jsonUnsafe({ ok: true, removed: result.success })
      }),
    )

    // --- Custom Providers Config Manager ---
    yield* router.add(
      "GET",
      "/_larpcode/custom-providers",
      Effect.gen(function* () {
        const result = yield* Effect.result(Effect.try(() => GambiarraCustomProviders.list()))
        if (result._tag === "Failure") return jsonError(400, "invalid_provider", "A configuração existente foi preservada e precisa de revisão.")
        return HttpServerResponse.jsonUnsafe({ ok: true, providers: result.success.providers.map(publicCustomProvider) })
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/custom-providers",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        if (!input) return jsonError(400, "invalid_body", "JSON object required")
        const id = typeof input.id === "string" ? input.id.trim().toLowerCase() : ""
        if (!/^[a-z0-9][a-z0-9._-]{0,63}$/i.test(id) ||
            input.apiKey !== undefined && typeof input.apiKey !== "string" ||
            input.apiKeys !== undefined && typeof input.apiKeys !== "string" &&
              !(Array.isArray(input.apiKeys) && input.apiKeys.every((value) => typeof value === "string")) ||
            input.models !== undefined && !Array.isArray(input.models) ||
            input.headers !== undefined && (!input.headers || typeof input.headers !== "object" || Array.isArray(input.headers))) {
          return jsonError(400, "invalid_provider", "Revise o ID, os modelos, as chaves e os cabeçalhos do provedor.")
        }
        const current = yield* Effect.result(Effect.try(() => GambiarraCustomProviders.list()))
        if (current._tag === "Failure") return jsonError(400, "invalid_provider", "A configuração existente foi preservada e precisa de revisão.")
        const previous = current.success.providers.find((provider) => provider.id === id)
        const keys = input.apiKeys === undefined ? undefined
          : GambiarraCustomProviders.parseApiKeys(input.apiKeys as string | string[])
        const apiKey = typeof input.apiKey === "string" ? input.apiKey
          : keys !== undefined ? keys[0] ?? "" : previous?.apiKey ?? ""
        // Undefined means keep canonical accounts and their current selection.
        // An explicitly empty key or pool retains the existing clear/reset action.
        const credentialKey = keys?.length ? keys[0]
          : input.apiKey !== undefined || keys !== undefined ? apiKey : undefined
        const modelsRaw = input.models === undefined ? previous?.models ?? [] : input.models as unknown[]
        const models: GambiarraCustomProviders.CustomProviderModelInput[] = []
        for (const item of modelsRaw) {
          const m = typeof item === "string" ? { id: item }
            : item && typeof item === "object" && !Array.isArray(item) ? item as Record<string, unknown> : undefined
          if (!m || typeof m.id !== "string" || !m.id.trim()) {
            return jsonError(400, "invalid_provider", "Revise os IDs dos modelos do provedor.")
          }
          const modelID = m.id.trim()
          const original = previous?.models.find((model) => model.id === modelID)
          models.push({
            id: modelID,
            package: m.package === null ? null : typeof m.package === "string" ? m.package.trim() : original?.package,
            name: typeof m.name === "string" ? m.name.trim() : original?.name,
            context: typeof m.context === "number" ? m.context : original?.context,
            output: typeof m.output === "number" ? m.output : original?.output,
            tools: typeof m.tools === "boolean" ? m.tools : original?.tools ?? true,
            vision: typeof m.vision === "boolean" ? m.vision : original?.vision ?? false,
          })
        }
        const headers: Record<string, string> = {}
        if (input.headers && typeof input.headers === "object" && !Array.isArray(input.headers)) {
          for (const [k, v] of Object.entries(input.headers as Record<string, unknown>)) {
            if (typeof v === "string" && k.trim()) headers[k.trim()] = v
          }
        }
        try {
          CathorizonBackup.recordFileSnapshot({
            name: "opencode.jsonc (custom provider)",
            path: GambiarraCustomProviders.configFilePath(),
            kind: "opencode-config",
            reason: `Save custom provider ${id}`,
          })
        } catch {
          /* backup failure is strictly non-fatal */
        }
        const saved = yield* Effect.result(
          Effect.try({
            try: () =>
              GambiarraCustomProviders.upsert({
                id,
                name: typeof input.name === "string" ? input.name : previous?.name ?? "",
                // An unchanged public URL must not erase its stored private query/userinfo.
                baseURL: previous && input.baseURL === publicCustomProvider(previous).baseURL ? previous.baseURL
                  : typeof input.baseURL === "string" ? input.baseURL : previous?.baseURL ?? "",
                apiKey,
                apiKeys: keys ?? (input.apiKey === undefined ? previous?.apiKeys : undefined),
                package:
                  typeof input.package === "string" && input.package.trim()
                    ? input.package.trim()
                    : previous?.package ?? "@opencode/ai/providers/openai-compatible",
                headers: Object.keys(headers).length > 0 ? headers : undefined,
                models,
              }),
            catch: (cause) => cause,
          }),
        )
        if (saved._tag === "Failure") {
          return jsonError(400, "invalid_provider", "O provedor não foi salvo. Verifique configuração, URL, protocolo e modelos.")
        }
        const authorization = yield* Effect.result(
          CathorizonProviderCredentials.sync(
            saved.success.provider.id,
            credentialKey,
          ),
        )
        if (authorization._tag === "Failure")
          return jsonError(
            500,
            "credential_sync_failed",
            "A configuração local foi salva, mas a credencial não foi atualizada. Salve novamente para tentar concluir.",
          )
        const effective = yield* Effect.result(Effect.try(() =>
          GambiarraCustomProviders.list().providers.find((provider) => provider.id === saved.success.provider.id)))
        if (effective._tag === "Failure" || !effective.success) return jsonError(500, "provider_status_failed",
          "A configuração foi salva, mas não foi possível consultar seu estado. Atualize a lista para conferir.")
        return HttpServerResponse.jsonUnsafe({ ok: true, provider: publicCustomProvider(effective.success) })
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/custom-providers/remove",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        const id = typeof input?.id === "string" ? input.id.trim().toLowerCase() : ""
        if (!id) return jsonError(400, "invalid_id", "Provider ID is required.")
        try {
          CathorizonBackup.recordFileSnapshot({
            name: "opencode.jsonc (remove provider)",
            path: GambiarraCustomProviders.configFilePath(),
            kind: "opencode-config",
            reason: `Remove custom provider ${id}`,
          })
        } catch {
          /* backup failure is strictly non-fatal */
        }
        const result = yield* Effect.result(
          Effect.try({
            try: () => GambiarraCustomProviders.remove(id),
            catch: (cause) => cause,
          }),
        )
        if (result._tag === "Failure") return jsonError(400, "remove_failed", String(result.failure))
        const authorization = yield* Effect.result(CathorizonProviderCredentials.restore(id))
        if (authorization._tag === "Failure")
          return jsonError(
            500,
            "credential_restore_failed",
            "A configuração local foi removida, mas a credencial anterior não foi restaurada. Tente restaurar novamente.",
          )
        return HttpServerResponse.jsonUnsafe({ ok: true, ...result.success })
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/custom-providers/probe",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        const baseURL = typeof input?.baseURL === "string" ? input.baseURL.trim() : ""
        const apiKey = typeof input?.apiKey === "string" ? input.apiKey.trim() : undefined
        if (!baseURL) return jsonError(400, "invalid_url", "Base URL is required.")
        const result = yield* Effect.result(
          Effect.tryPromise({
            try: () => GambiarraCustomProviders.probeModels(baseURL, apiKey),
            catch: (cause) => cause,
          }),
        )
        if (result._tag === "Failure") {
          const msg = result.failure instanceof Error ? result.failure.message : String(result.failure)
          return jsonError(502, "probe_failed", msg)
        }
        return HttpServerResponse.jsonUnsafe({ ok: true, models: result.success })
      }),
    )

    // --- Local OpenAI-Compatible API Gateway ---
    yield* router.add(
      "GET",
      "/_larpcode/gateway",
      Effect.gen(function* () {
        const models = yield* Effect.promise(() => listGatewayModels())
        const status = getGatewayStatus()
        return HttpServerResponse.jsonUnsafe({
          ok: true,
          status,
          failover: status.failover,
          cooldownSec: status.cooldownSec,
          maxAttempts: status.maxAttempts,
          contextSanitize: status.contextSanitize,
          telemetry: status.telemetry,
          models,
        })
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/gateway",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        if (!input) return jsonError(400, "invalid_body", "JSON object required")
        const patch: LarpcodeSettings.Patch = {}
        if (typeof input.enabled === "boolean") patch.localGatewayEnabled = input.enabled
        if (typeof input.port === "number" && Number.isFinite(input.port)) patch.localGatewayPort = input.port
        if (typeof input.apiKey === "string") patch.localGatewayApiKey = input.apiKey
        if (typeof input.failover === "boolean") patch.localGatewayFailover = input.failover
        if (typeof input.cooldownSec === "number" && Number.isFinite(input.cooldownSec)) {
          patch.localGatewayCooldownSec = input.cooldownSec
        }
        if (typeof input.maxAttempts === "number" && Number.isFinite(input.maxAttempts)) {
          patch.localGatewayMaxAttempts = input.maxAttempts
        }
        if (typeof input.contextSanitize === "boolean") {
          patch.localGatewayContextSanitize = input.contextSanitize
        }
        if (typeof input.model === "string") {
          const model = input.model.trim()
          if (model && !(yield* Effect.promise(() => listGatewayModels())).some((item) => item.id === model))
            return jsonError(400, "invalid_gateway_model", "Escolha um modelo do catálogo do servidor CatHorizon.")
          patch.localGatewayModel = model
        }
        try {
          CathorizonBackup.recordFileSnapshot({
            name: "larpcode-settings.json (gateway)",
            path: LarpcodeSettings.filePath(),
            kind: "larpcode-settings",
            reason: "Update local gateway configuration",
          })
        } catch {
          /* backup failure is strictly non-fatal */
        }
        const saved = yield* Effect.result(
          Effect.try({
            try: () => LarpcodeSettings.set(patch),
            catch: (cause) => cause,
          }),
        )
        if (saved._tag === "Failure") return jsonError(400, "invalid_gateway", String(saved.failure))
        const status = yield* Effect.promise(() => syncGateway())
        const models = yield* Effect.promise(() => listGatewayModels())
        if (status.enabled && !status.running)
          return jsonError(409, "gateway_start_failed", status.error ?? "Não foi possível iniciar o servidor CatHorizon.")
        return HttpServerResponse.jsonUnsafe({
          ok: true,
          status,
          failover: status.failover,
          cooldownSec: status.cooldownSec,
          maxAttempts: status.maxAttempts,
          contextSanitize: status.contextSanitize,
          telemetry: status.telemetry,
          models,
        })
      }),
    )

    // --- GambiarraImage (isolated from text models & local gateway) ---
    yield* router.add(
      "GET",
      "/_larpcode/images/config",
      Effect.sync(() => HttpServerResponse.jsonUnsafe({ ok: true, ...GambiarraImage.getConfig() })),
    )

    yield* router.add(
      "POST",
      "/_larpcode/images/providers",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        if (!input) return jsonError(400, "invalid_body", "JSON object required")
        const models = Array.isArray(input.models)
          ? input.models.filter((m): m is string => typeof m === "string")
          : typeof input.models === "string"
            ? input.models
                .split(/[\n,]+/)
                .map((m) => m.trim())
                .filter(Boolean)
            : []
        const saved = yield* Effect.result(
          Effect.try({
            try: () =>
              GambiarraImage.upsertProvider({
                id: typeof input.id === "string" ? input.id : undefined,
                name: typeof input.name === "string" ? input.name : "",
                baseURL: typeof input.baseURL === "string" ? input.baseURL : "",
                apiKey: typeof input.apiKey === "string" ? input.apiKey : "",
                models,
              }),
            catch: (cause) => cause,
          }),
        )
        if (saved._tag === "Failure") {
          const msg = saved.failure instanceof Error ? saved.failure.message : String(saved.failure)
          return jsonError(400, "invalid_image_provider", msg)
        }
        return HttpServerResponse.jsonUnsafe({
          ok: true,
          provider: saved.success,
          config: GambiarraImage.getConfig(),
        })
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/images/providers/remove",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        const id = typeof input?.id === "string" ? input.id.trim() : ""
        if (!id) return jsonError(400, "invalid_id", "Provider ID is required")
        const removed = GambiarraImage.removeProvider(id)
        return HttpServerResponse.jsonUnsafe({ ok: true, removed, config: GambiarraImage.getConfig() })
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/images/generate",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        if (!input) return jsonError(400, "invalid_body", "JSON object required")
        const prompt = typeof input.prompt === "string" ? input.prompt.trim() : ""
        if (!prompt) return jsonError(400, "missing_prompt", "Prompt is required")
        const contextPrompts = Array.isArray(input.contextPrompts)
          ? input.contextPrompts.filter((p): p is string => typeof p === "string")
          : undefined
        const result = yield* Effect.result(
          Effect.tryPromise({
            try: () =>
              GambiarraImage.generate({
                prompt,
                providerId: typeof input.providerId === "string" ? input.providerId : undefined,
                model: typeof input.model === "string" ? input.model : undefined,
                width: typeof input.width === "number" ? input.width : undefined,
                height: typeof input.height === "number" ? input.height : undefined,
                seed: typeof input.seed === "number" ? input.seed : undefined,
                contextPrompts,
                referenceImageDataUrl:
                  typeof input.referenceImageDataUrl === "string" ? input.referenceImageDataUrl : undefined,
                referenceImages: Array.isArray(input.referenceImages)
                  ? input.referenceImages.filter((u): u is string => typeof u === "string")
                  : undefined,
              }),
            catch: (cause) => cause,
          }),
        )
        if (result._tag === "Failure") {
          const msg = result.failure instanceof Error ? result.failure.message : String(result.failure)
          return jsonError(502, "image_generation_failed", msg)
        }
        return HttpServerResponse.jsonUnsafe({ ok: true, image: result.success })
      }),
    )

    yield* router.add(
      "GET",
      "/_larpcode/images/chats",
      Effect.sync(() => HttpServerResponse.jsonUnsafe({ ok: true, chats: GambiarraImage.listImageChats() })),
    )

    yield* router.add(
      "GET",
      "/_larpcode/images/chats/:sessionID",
      Effect.gen(function* () {
        const params = yield* HttpRouter.params
        const sessionID = params.sessionID?.trim() ?? ""
        if (!sessionID) return jsonError(400, "invalid_session", "Session ID is required")
        return HttpServerResponse.jsonUnsafe({ ok: true, chat: GambiarraImage.getImageChat(sessionID) })
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/images/chats/:sessionID/generate",
      Effect.gen(function* () {
        const params = yield* HttpRouter.params
        const sessionID = params.sessionID?.trim() ?? ""
        if (!sessionID) return jsonError(400, "invalid_session", "Session ID is required")
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        if (!input) return jsonError(400, "invalid_body", "JSON object required")
        const prompt = typeof input.prompt === "string" ? input.prompt.trim() : ""
        if (!prompt) return jsonError(400, "missing_prompt", "Prompt is required")
        const entryId =
          typeof input.entryId === "string" && input.entryId.trim()
            ? input.entryId.trim()
            : `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
        const chat = GambiarraImage.startImageChatGeneration({
          sessionID,
          entryId,
          title: typeof input.title === "string" ? input.title : undefined,
          prompt,
          providerId: typeof input.providerId === "string" ? input.providerId : undefined,
          model: typeof input.model === "string" ? input.model : undefined,
          width: typeof input.width === "number" ? input.width : undefined,
          height: typeof input.height === "number" ? input.height : undefined,
          seed: typeof input.seed === "number" ? input.seed : undefined,
          contextPrompts: Array.isArray(input.contextPrompts)
            ? input.contextPrompts.filter((p): p is string => typeof p === "string")
            : undefined,
          referenceImageDataUrl:
            typeof input.referenceImageDataUrl === "string" ? input.referenceImageDataUrl : undefined,
          referenceImages: Array.isArray(input.referenceImages)
            ? input.referenceImages.filter((u): u is string => typeof u === "string")
            : undefined,
        })
        return HttpServerResponse.jsonUnsafe({ ok: true, entryId, chat })
      }),
    )

    // --- Local Offline Speech-to-Text (whisper.cpp) ---
    yield* router.add(
      "GET",
      "/_larpcode/stt/status",
      Effect.sync(() => HttpServerResponse.jsonUnsafe({ ok: true, ...GambiarraStt.getStatus() })),
    )

    yield* router.add(
      "POST",
      "/_larpcode/stt/warmup",
      Effect.gen(function* () {
        const result = yield* Effect.result(
          Effect.tryPromise({
            try: () => GambiarraStt.warmup(),
            catch: (cause) => cause,
          }),
        )
        const warm = result._tag === "Success" ? result.success : false
        return HttpServerResponse.jsonUnsafe({ ok: true, ...GambiarraStt.getStatus(), warm })
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/stt/transcribe",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        const wavBase64 = typeof input?.wavBase64 === "string" ? input.wavBase64 : ""
        if (!wavBase64) return jsonError(400, "missing_audio", "wavBase64 is required")
        const language = typeof input?.language === "string" ? input.language : "pt"
        const context = typeof input?.context === "string" ? input.context : ""
        const result = yield* Effect.result(
          Effect.tryPromise({
            try: () => GambiarraStt.transcribeWavBase64(wavBase64, language, context),
            catch: (cause) => cause,
          }),
        )
        if (result._tag === "Failure") {
          const msg = result.failure instanceof Error ? result.failure.message : String(result.failure)
          return jsonError(502, "stt_failed", msg)
        }
        return HttpServerResponse.jsonUnsafe({ ok: true, text: result.success })
      }),
    )

    // --- Easy Extensions Manager (MCPs, Plugins, Skills) ---
    yield* router.add(
      "GET",
      "/_larpcode/extensions",
      Effect.sync(() => HttpServerResponse.jsonUnsafe({ ok: true, ...GambiarraExtensions.getAll() })),
    )

    yield* router.add(
      "POST",
      "/_larpcode/extensions/mcp",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        if (!input) return jsonError(400, "invalid_body", "JSON object required")
        const type = input.type === "remote" ? "remote" : "local"
        const command = Array.isArray(input.command)
          ? input.command.filter((c): c is string => typeof c === "string")
          : typeof input.command === "string"
            ? input.command
                .trim()
                .split(/\s+/)
                .filter(Boolean)
            : []
        try {
          CathorizonBackup.recordFileSnapshot({
            name: "opencode.jsonc (save MCP)",
            path: GambiarraCustomProviders.configFilePath(),
            kind: "opencode-config",
            reason: `Save MCP ${typeof input.name === "string" ? input.name.trim() : ""}`.trim(),
          })
        } catch {
          /* backup failure is strictly non-fatal */
        }
        const saved = yield* Effect.result(
          Effect.try({
            try: () =>
              GambiarraExtensions.saveMcp({
                name: typeof input.name === "string" ? input.name : "",
                type,
                command,
                cwd: typeof input.cwd === "string" ? input.cwd : undefined,
                environment:
                  input.environment && typeof input.environment === "object" && !Array.isArray(input.environment)
                    ? (input.environment as Record<string, string>)
                    : undefined,
                url: typeof input.url === "string" ? input.url : undefined,
                headers:
                  input.headers && typeof input.headers === "object" && !Array.isArray(input.headers)
                    ? (input.headers as Record<string, string>)
                    : undefined,
                disabled: input.disabled === true,
              }),
            catch: (cause) => cause,
          }),
        )
        if (saved._tag === "Failure") {
          return jsonError(400, "invalid_mcp", saved.failure instanceof Error ? saved.failure.message : String(saved.failure))
        }
        return HttpServerResponse.jsonUnsafe({ ok: true, mcp: saved.success, ...GambiarraExtensions.getAll() })
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/extensions/mcp/remove",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        const name = typeof input?.name === "string" ? input.name.trim() : ""
        if (!name) return jsonError(400, "invalid_name", "MCP name is required")
        try {
          CathorizonBackup.recordFileSnapshot({
            name: "opencode.jsonc (remove MCP)",
            path: GambiarraCustomProviders.configFilePath(),
            kind: "opencode-config",
            reason: `Remove MCP ${name}`,
          })
        } catch {
          /* backup failure is strictly non-fatal */
        }
        const removed = GambiarraExtensions.removeMcp(name)
        return HttpServerResponse.jsonUnsafe({ ok: true, removed, ...GambiarraExtensions.getAll() })
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/extensions/plugin",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        if (!input) return jsonError(400, "invalid_body", "JSON object required")
        try {
          CathorizonBackup.recordFileSnapshot({
            name: "opencode.jsonc (save plugin)",
            path: GambiarraCustomProviders.configFilePath(),
            kind: "opencode-config",
            reason: `Save plugin ${typeof input.package === "string" ? input.package.trim() : ""}`.trim(),
          })
        } catch {
          /* backup failure is strictly non-fatal */
        }
        const saved = yield* Effect.result(
          Effect.try({
            try: () =>
              GambiarraExtensions.savePlugin({
                package: typeof input.package === "string" ? input.package : "",
                options:
                  input.options && typeof input.options === "object" && !Array.isArray(input.options)
                    ? (input.options as Record<string, unknown>)
                    : undefined,
              }),
            catch: (cause) => cause,
          }),
        )
        if (saved._tag === "Failure") {
          return jsonError(
            400,
            "invalid_plugin",
            saved.failure instanceof Error ? saved.failure.message : String(saved.failure),
          )
        }
        return HttpServerResponse.jsonUnsafe({ ok: true, ...GambiarraExtensions.getAll() })
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/extensions/plugin/remove",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        const pkg = typeof input?.package === "string" ? input.package.trim() : ""
        if (!pkg) return jsonError(400, "invalid_package", "Plugin package is required")
        try {
          CathorizonBackup.recordFileSnapshot({
            name: "opencode.jsonc (remove plugin)",
            path: GambiarraCustomProviders.configFilePath(),
            kind: "opencode-config",
            reason: `Remove plugin ${pkg}`,
          })
        } catch {
          /* backup failure is strictly non-fatal */
        }
        const removed = GambiarraExtensions.removePlugin(pkg)
        return HttpServerResponse.jsonUnsafe({ ok: true, removed, ...GambiarraExtensions.getAll() })
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/extensions/skill",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        if (!input) return jsonError(400, "invalid_body", "JSON object required")
        const saved = yield* Effect.result(
          Effect.try({
            try: () =>
              GambiarraExtensions.saveSkill({
                slug: typeof input.slug === "string" ? input.slug : undefined,
                name: typeof input.name === "string" ? input.name : "",
                description: typeof input.description === "string" ? input.description : "",
                content: typeof input.content === "string" ? input.content : "",
              }),
            catch: (cause) => cause,
          }),
        )
        if (saved._tag === "Failure") {
          return jsonError(
            400,
            "invalid_skill",
            saved.failure instanceof Error ? saved.failure.message : String(saved.failure),
          )
        }
        return HttpServerResponse.jsonUnsafe({ ok: true, skill: saved.success, ...GambiarraExtensions.getAll() })
      }),
    )

    yield* router.add(
      "POST",
      "/_larpcode/extensions/skill/remove",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        const slug = typeof input?.slug === "string" ? input.slug.trim() : ""
        const id = typeof input?.id === "string" ? input.id.trim() : ""
        const name = typeof input?.name === "string" ? input.name.trim() : ""
        const filePath = typeof input?.filePath === "string" ? input.filePath.trim() : ""
        if (!slug && !id && !name && !filePath) return jsonError(400, "invalid_slug", "Skill slug or name is required")
        const removed = GambiarraExtensions.removeSkill({
          slug: slug || id || name,
          id: id || slug || name,
          name: name || slug || id,
          filePath: filePath || undefined,
        })
        return HttpServerResponse.jsonUnsafe({ ok: true, removed, ...GambiarraExtensions.getAll() })
      }),
    )

    // --- Cloudflare WARP installation status ---
    yield* router.add(
      "GET",
      "/_larpcode/warp-status",
      Effect.sync(() => {
        const binary = findWarp()
        return HttpServerResponse.jsonUnsafe({
          ok: true,
          installed: Boolean(binary),
          downloadUrl: "https://downloads.cloudflareclient.com/v1/download/windows/version/2026.8.2115.0",
        })
      }),
    )

    // --- Discord Rich Presence ---
    yield* router.add(
      "GET",
      "/_larpcode/rich-presence",
      Effect.sync(() => HttpServerResponse.jsonUnsafe({ ok: true, ...getDiscordRichPresenceStatus() })),
    )

    yield* router.add(
      "POST",
      "/_larpcode/rich-presence",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        if (!input) return jsonError(400, "invalid_body", "JSON object required")
        if (input.handoverToDesktop === true) {
          setDiscordRichPresenceDesktopManaged(true)
        }
        if (typeof input.sessionTitle === "string") {
          setDiscordRichPresenceSession(input.sessionTitle)
        }
        if (
          typeof input.enabled === "boolean" ||
          typeof input.clientId === "string" ||
          typeof input.mode === "string" ||
          typeof input.activityType === "number" ||
          typeof input.activityType === "string"
        ) {
          setDiscordRichPresenceConfig({
            ...(typeof input.enabled === "boolean" ? { enabled: input.enabled } : {}),
            ...(typeof input.clientId === "string" ? { clientId: input.clientId } : {}),
            ...(typeof input.mode === "string" ? { mode: input.mode } : {}),
            ...(typeof input.activityType === "number" || typeof input.activityType === "string"
              ? { activityType: Number(input.activityType) }
              : {}),
          })
        }
        return HttpServerResponse.jsonUnsafe({ ok: true, ...getDiscordRichPresenceStatus() })
      }),
    )

    // --- Multi-agent Export / Import ---
    yield* router.add(
      "GET",
      "/_larpcode/export/sources",
      Effect.sync(() => HttpServerResponse.jsonUnsafe({ ok: true, sources: scanExportSources() })),
    )

    yield* router.add(
      "POST",
      "/_larpcode/export/run",
      Effect.gen(function* () {
        const request = yield* HttpServerRequest.HttpServerRequest
        const input = yield* parseJsonBody(request)
        if (!input || !Array.isArray(input.agents) || !Array.isArray(input.categories)) {
          return jsonError(400, "invalid_body", "agents and categories arrays required")
        }
        const result = runAgentExport({
          agents: input.agents.map(String),
          categories: input.categories.map(String) as ExportCategory[],
          directory: typeof input.directory === "string" ? input.directory : undefined,
        })
        return HttpServerResponse.jsonUnsafe(result)
      }),
    )
  }),
)
