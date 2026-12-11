export * as CathorizonProviderProxy from "./cathorizon-provider-proxy.js"

import fs from "node:fs"
import path from "node:path"
import { randomBytes, timingSafeEqual } from "node:crypto"
import { Global } from "@opencode/util/global"
import { isPredefinedProvider } from "./cathorizon-infinite.js"

export const DEFAULT_PORT = 4198
export const AUTH_HEADER = "x-cathorizon-provider-proxy-key"
export const SERVICE = "cathorizon-provider-proxy"
const MAX_BODY_BYTES = 16 * 1024 * 1024
const ID = /^[a-z0-9][a-z0-9._-]{0,63}$/
export type Protocol = "responses" | "chat" | "gemini"
export type Route = { id: string; baseURL: string; protocols: Protocol[]; timeoutMs?: number }
export type Configuration = { schemaVersion: 1; enabled: boolean; port: number; token: string; providers: Route[] }

/** Protocol templates have no vendor endpoint or credential. The operator selects the real upstream explicitly. */
export const CONNECTION_PRESETS = [
  { id: "responses", name: "OpenAI Responses", package: "@opencode/ai/providers/openai/responses", baseURLHint: "https://seu-provedor.example/v1" },
  { id: "chat", name: "Chat Completions", package: "@opencode/ai/providers/openai-compatible", baseURLHint: "https://seu-provedor.example/v1" },
  { id: "gemini", name: "Gemini", package: "@opencode/ai/providers/google", baseURLHint: "https://seu-provedor.example/v1beta" },
] as const

export function requiresExternalProxy(value: string): boolean {
  const url = URL.parse(value)
  if (!url) return false
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "")
  return url.port === "8787" && (host === "localhost" || host === "::1" || /^127\./.test(host) ||
    /^::ffff:(?:127\.|7f[0-9a-f]{2}:)/.test(host))
}

export function configPath(): string {
  return path.join(Global.Path.data, "cathorizon-provider-proxy.json")
}

function validPort(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1024 && value <= 65535 && value !== 4199
}

export function validateRoute(input: Route, port = DEFAULT_PORT): Route {
  if (!input || typeof input !== "object" || typeof input.id !== "string" || typeof input.baseURL !== "string") {
    throw new Error("Rota de provedor inválida.")
  }
  if (!ID.test(input.id) || isPredefinedProvider(input.id)) {
    throw new Error("O proxy aceita IDs personalizados; os nove provedores Infinite mantêm sua rota própria.")
  }
  const url = URL.parse(input.baseURL)
  if (!url || !["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error("Informe uma URL base HTTP(S), sem credenciais, query ou fragmento.")
  }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "")
  const local = host === "localhost" || host === "::1" || host === "0.0.0.0" || /^127\./.test(host) ||
    /^::ffff:(?:127\.|7f[0-9a-f]{2}:)/.test(host)
  if (local && ([port, 4199].includes(Number(url.port || (url.protocol === "https:" ? 443 : 80))) ||
      /^\/providers\/[^/]+(?:\/|$)/.test(url.pathname))) {
    throw new Error("O destino não pode apontar para o próprio proxy ou gateway CatHorizon.")
  }
  if (!Array.isArray(input.protocols) || !input.protocols.length ||
      input.protocols.some((value) => !["responses", "chat", "gemini"].includes(value))) {
    throw new Error("Selecione Responses, Chat Completions ou Gemini para o provedor.")
  }
  if (input.timeoutMs !== undefined && (!Number.isSafeInteger(input.timeoutMs) || input.timeoutMs < 1000 || input.timeoutMs > 600_000)) {
    throw new Error("O timeout do proxy deve estar entre 1000 e 600000 ms.")
  }
  return { id: input.id, baseURL: url.href.replace(/\/+$/, ""), protocols: [...new Set(input.protocols)],
    ...(input.timeoutMs === undefined ? {} : { timeoutMs: input.timeoutMs }) }
}

export function protocolsForPackages(packages: readonly string[]): Protocol[] {
  const result = new Set<Protocol>()
  for (const entry of packages) {
    const name = entry.replace(/^@opencode\/ai\/providers\//, "")
    if (name === "openai") { result.add("responses"); result.add("chat") }
    else if (["openai/responses", "openai-compatible-responses"].includes(name)) result.add("responses")
    else if (["openai/chat", "openai-compatible"].includes(name)) result.add("chat")
    else if (name === "google" || name === "google/gemini") result.add("gemini")
    else throw new Error("Este protocolo ainda não é atendido pelo proxy próprio; preserve a conexão direta.")
  }
  return [...result]
}

export function readConfiguration(): Configuration {
  const file = configPath()
  if (!fs.existsSync(file)) return { schemaVersion: 1, enabled: false, port: DEFAULT_PORT, token: "", providers: [] }
  try {
    if (fs.lstatSync(file).isSymbolicLink() || fs.statSync(file).size > 1024 * 1024) throw new Error()
    const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as Configuration
    if (parsed.schemaVersion !== 1 || typeof parsed.enabled !== "boolean" || !validPort(parsed.port) ||
        typeof parsed.token !== "string" || !/^cathorizon-proxy-[a-f0-9]{64}$/.test(parsed.token) ||
        !Array.isArray(parsed.providers) || parsed.providers.length > 256) throw new Error()
    const providers = parsed.providers.map((route) => validateRoute(route, parsed.port))
    if (new Set(providers.map((route) => route.id)).size !== providers.length) throw new Error()
    return { schemaVersion: 1, enabled: parsed.enabled, port: parsed.port, token: parsed.token, providers }
  } catch {
    throw new Error("A configuração do proxy CatHorizon é inválida; o arquivo foi preservado.")
  }
}

export function writeConfiguration(value: Configuration): void {
  if (value.schemaVersion !== 1 || typeof value.enabled !== "boolean" || !validPort(value.port) ||
      !/^cathorizon-proxy-[a-f0-9]{64}$/.test(value.token) || value.providers.length > 256 ||
      new Set(value.providers.map((route) => route.id)).size !== value.providers.length) {
    throw new Error("Configuração do proxy inválida.")
  }
  for (const route of value.providers) validateRoute(route, value.port)
  const file = configPath()
  if (fs.existsSync(file) && fs.lstatSync(file).isSymbolicLink()) throw new Error("Link recusado na configuração do proxy.")
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const temporary = `${file}.${process.pid}.${randomBytes(8).toString("hex")}.tmp`
  try {
    fs.writeFileSync(temporary, JSON.stringify(value, null, 2) + "\n", { flag: "wx", mode: 0o600 })
    fs.renameSync(temporary, file)
  } finally {
    if (fs.existsSync(temporary)) fs.unlinkSync(temporary)
  }
}

export function proxyBaseURL(id: string, port = readConfiguration().port): string {
  if (!ID.test(id)) throw new Error("ID do provedor inválido.")
  return `http://127.0.0.1:${port}/providers/${id}`
}

/** Reserve this namespace on every loopback alias/port, including old profile ports. */
export function isProviderProxyURL(value: string): boolean {
  const url = URL.parse(value)
  if (!url) return false
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "")
  const loopback = host === "localhost" || host === "::1" || /^127\./.test(host) ||
    /^::ffff:(?:127\.|7f[0-9a-f]{2}:)/.test(host)
  return loopback && (Number(url.port || (url.protocol === "https:" ? 443 : 80)) === DEFAULT_PORT ||
    /^\/providers\/[^/]+(?:\/|$)/.test(url.pathname))
}

/** Preparing a binding is side-effect free; the editor persists it together with its local override. */
export function prepareBinding(route: Route) {
  const previous = readConfiguration()
  const selected = validateRoute(route, previous.port)
  const next: Configuration = { ...previous, enabled: previous.token ? previous.enabled : true,
    token: previous.token || `cathorizon-proxy-${randomBytes(32).toString("hex")}`,
    providers: [...previous.providers.filter((item) => item.id !== selected.id), selected] }
  return { previous, next, baseURL: proxyBaseURL(selected.id, next.port), headers: { [AUTH_HEADER]: next.token } }
}

export function removeBinding(id: string): void {
  const previous = readConfiguration()
  if (!previous.providers.some((route) => route.id === id)) return
  writeConfiguration({ ...previous, providers: previous.providers.filter((route) => route.id !== id) })
}

export function bindingFor(id: string, baseURL: string): Route | undefined {
  if (!ID.test(id) || !/^http:\/\/127\.0\.0\.1:\d+\/providers\//.test(baseURL)) return
  const config = readConfiguration()
  return baseURL.replace(/\/+$/, "") === proxyBaseURL(id, config.port)
    ? config.providers.find((route) => route.id === id) : undefined
}

function authorized(value: string | null, token: string): boolean {
  if (!value || !token) return false
  const actual = Buffer.from(value), expected = Buffer.from(token)
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

function errorResponse(status: number, code: string): Response {
  return Response.json({ error: { type: SERVICE, code } }, { status, headers: { "cache-control": "no-store" } })
}

function requestProtocol(method: string, suffix: string): Protocol | "models" | undefined {
  if (method === "GET" && (suffix === "/models" || /^\/models\/[^?#]+$/.test(suffix))) return "models"
  if (method === "POST" && suffix === "/chat/completions") return "chat"
  if ((method === "POST" && suffix === "/responses") ||
      (["GET", "DELETE"].includes(method) && /^\/responses\/[^/]+$/.test(suffix))) return "responses"
  if (method === "POST" && /^\/models\/[^?#]+:(?:generateContent|streamGenerateContent|countTokens)$/.test(suffix)) return "gemini"
  return undefined
}

const hopHeaders = ["host", "connection", "keep-alive", "transfer-encoding", "te", "trailer", "upgrade",
  "proxy-authorization", "proxy-authenticate", "content-length", AUTH_HEADER]

function transportHeaders(source: Headers, request: boolean): Headers {
  const headers = new Headers(source)
  const connection = headers.get("connection")?.split(",").map((name) => name.trim()).filter(Boolean) ?? []
  for (const name of [...hopHeaders, ...connection]) headers.delete(name)
  for (const name of [...headers.keys()]) if (name.startsWith("sec-fetch-")) headers.delete(name)
  // Canonical provider/model headers (including Referer, Cookie, custom auth and Retry-After) stay end-to-end.
  // The locally scoped proxy credential and hop-by-hop headers above are the only request secrets removed here.
  if (!request) { headers.delete("content-encoding"); headers.set("cache-control", "no-store") }
  return headers
}

export type ProxyOptions = {
  configuration?: () => Configuration
  fetch?: (input: URL, init: RequestInit) => Promise<Response>
}

/** A byte-preserving local relay. No model selection, protocol conversion, retries or egress rotation occurs here. */
export class ProviderProxy {
  private server?: ReturnType<typeof Bun.serve>
  private startupError?: "listener_unavailable"
  private readonly controllers = new Set<AbortController>()
  private readonly configuration: () => Configuration
  private readonly fetchUpstream: (input: URL, init: RequestInit) => Promise<Response>

  constructor(options: ProxyOptions = {}) {
    this.configuration = options.configuration ?? readConfiguration
    this.fetchUpstream = options.fetch ?? ((input, init) => fetch(input, init))
  }

  status() {
    let config: Configuration
    try { config = this.configuration() } catch {
      return { service: SERVICE, enabled: false, running: Boolean(this.server), configurationValid: false,
        host: "127.0.0.1", port: this.server?.port ?? DEFAULT_PORT,
        baseURL: `http://127.0.0.1:${this.server?.port ?? DEFAULT_PORT}`, providerCount: 0,
        providers: [], error: "invalid_configuration" }
    }
    return { service: SERVICE, enabled: config.enabled, running: Boolean(this.server),
      configurationValid: true, ...(this.startupError ? { error: this.startupError } : {}),
      host: "127.0.0.1", port: this.server?.port ?? config.port,
      baseURL: `http://127.0.0.1:${this.server?.port ?? config.port}`, providerCount: config.providers.length,
      providers: config.providers.map(({ id, baseURL, protocols, timeoutMs }) => ({ id, baseURL, protocols, timeoutMs,
        externalProxyRequired: requiresExternalProxy(baseURL) })) }
  }

  start(port?: number) {
    const status = this.status()
    if (this.server || !status.configurationValid || !status.enabled) return status
    try {
      this.server = Bun.serve({ hostname: "127.0.0.1", port: port ?? status.port, idleTimeout: 0,
        maxRequestBodySize: MAX_BODY_BYTES, fetch: (request) => this.handle(request) })
      this.startupError = undefined
    } catch {
      this.startupError = "listener_unavailable"
    }
    return this.status()
  }

  async stop(): Promise<void> {
    const current = this.server
    this.server = undefined
    this.startupError = undefined
    for (const controller of this.controllers) controller.abort()
    if (current) await current.stop(true)
  }

  async handle(request: Request): Promise<Response> {
    const url = new URL(request.url)
    if (request.method === "GET" && url.pathname === "/health") {
      const status = this.status()
      const healthy = status.configurationValid && status.enabled
      return Response.json({ service: SERVICE, schemaVersion: 1, healthy, ...(status.error ? { error: status.error } : {}) },
        { status: healthy ? 200 : 503, headers: { "cache-control": "no-store" } })
    }
    if (request.headers.has("origin")) return errorResponse(403, "browser_origin_refused")
    let config: Configuration
    try { config = this.configuration() } catch { return errorResponse(503, "invalid_configuration") }
    if (!authorized(request.headers.get(AUTH_HEADER), config.token)) return errorResponse(401, "proxy_authentication_required")
    if (!config.enabled) return errorResponse(503, "proxy_disabled")
    const match = /^\/providers\/([a-z0-9][a-z0-9._-]{0,63})(\/.*)$/.exec(url.pathname)
    if (!match) return errorResponse(404, "unknown_route")
    const route = config.providers.find((item) => item.id === match[1])
    if (!route) return errorResponse(404, "unknown_provider")
    let selected: Route
    try { selected = validateRoute(route, this.server?.port ?? config.port) } catch { return errorResponse(503, "invalid_provider_route") }
    const suffix = match[2]!
    if (/%(?:2e|2f|5c)|\\/i.test(suffix)) return errorResponse(400, "invalid_provider_path")
    const protocol = requestProtocol(request.method, suffix)
    if (!protocol || protocol !== "models" && !selected.protocols.includes(protocol)) return errorResponse(404, "unsupported_protocol_route")
    const target = new URL(selected.baseURL + suffix)
    target.search = url.search
    // Gemini may carry its API key in the original query. It stays in memory and is sent only to this configured origin.
    const controller = new AbortController()
    const abort = () => controller.abort()
    // The canonical provider client owns its header/chunk/request timeouts. An optional relay timeout is explicit only.
    const timeout = selected.timeoutMs
    let timer: ReturnType<typeof setTimeout> | undefined
    const resetTimer = () => { clearTimeout(timer); if (timeout !== undefined) timer = setTimeout(() => controller.abort(), timeout) }
    resetTimer()
    const cleanup = () => { clearTimeout(timer); request.signal.removeEventListener("abort", abort); this.controllers.delete(controller) }
    request.signal.addEventListener("abort", abort, { once: true })
    this.controllers.add(controller)
    if (request.signal.aborted) abort()
    let streamOwnsCleanup = false
    try {
      // Buffer only the bounded input. The body, model IDs, tool definitions and reasoning settings remain unchanged.
      const size = request.headers.get("content-length")
      if (size && (!/^\d+$/.test(size) || Number(size) > MAX_BODY_BYTES)) return errorResponse(413, "request_too_large")
      let body: Uint8Array<ArrayBuffer> | undefined
      if (!["GET", "HEAD"].includes(request.method)) {
        const reader = request.body?.getReader()
        const chunks: Uint8Array[] = []
        let bytes = 0
        if (reader) while (true) {
          const part = await reader.read()
          if (part.done) break
          bytes += part.value.byteLength
          if (bytes > MAX_BODY_BYTES) { await reader.cancel(); cleanup(); return errorResponse(413, "request_too_large") }
          chunks.push(part.value)
        }
        body = new Uint8Array(Buffer.concat(chunks))
      }
      const upstream = await this.fetchUpstream(target, { method: request.method,
        headers: transportHeaders(request.headers, true), body, signal: controller.signal, redirect: "manual" })
      if (upstream.status >= 300 && upstream.status < 400) {
        await upstream.body?.cancel()
        cleanup()
        return errorResponse(502, "upstream_redirect_refused")
      }
      if (!upstream.body) { cleanup(); return new Response(null, { status: upstream.status, headers: transportHeaders(upstream.headers, false) }) }
      const reader = upstream.body.getReader()
      resetTimer()
      const stream = new ReadableStream<Uint8Array>({
        pull: async (sink) => {
          try {
            const part = await reader.read()
            if (part.done) { cleanup(); sink.close(); return }
            resetTimer()
            sink.enqueue(part.value)
          } catch { controller.abort(); cleanup(); sink.error(new Error("O fluxo do provedor foi interrompido.")) }
        },
        cancel: async () => { controller.abort(); cleanup(); await reader.cancel().catch(() => {}) },
      })
      streamOwnsCleanup = true
      return new Response(stream, { status: upstream.status, headers: transportHeaders(upstream.headers, false) })
    } catch {
      cleanup()
      return errorResponse(controller.signal.aborted ? 504 : 502, controller.signal.aborted ? "provider_timeout_or_cancelled" : "provider_transport_failed")
    } finally {
      // A successful stream owns cleanup until EOF/cancel. Early request rejection owns it here.
      if (!streamOwnsCleanup || controller.signal.aborted) cleanup()
    }
  }
}

const proxy = new ProviderProxy()
export function getProviderProxyStatus() { return proxy.status() }

/** CLI/server lifecycle calls this after selecting its isolated CatHorizon profile. Importing starts nothing. */
export function startProviderProxy() {
  if (process.env.CATHORIZON_PROVIDER_PROXY_AUTOSTART === "0") return getProviderProxyStatus()
  return proxy.start()
}

export function stopProviderProxy() { return transitionLifecycle(() => proxy.stop()) }

let lifecycleScopes = 0
let lifecycleTransition: Promise<void> = Promise.resolve()

function transitionLifecycle<T>(operation: () => T | Promise<T>): Promise<T> {
  const result = lifecycleTransition.then(operation)
  lifecycleTransition = result.then(() => {}, () => {})
  return result
}

/** API graphs in the same process share the listener; releasing one graph cannot cancel another graph's streams. */
export function acquireProviderProxy() {
  return transitionLifecycle(() => {
    const status = startProviderProxy()
    lifecycleScopes++
    let release: Promise<void> | undefined
    return { status, release: () => release ??= transitionLifecycle(async () => {
      lifecycleScopes--
      if (!lifecycleScopes) await proxy.stop()
    }) }
  })
}

export function configureProviderProxy(patch: { enabled?: boolean; port?: number }) {
  return transitionLifecycle(async () => {
    const previous = readConfiguration()
    if ((patch.enabled !== undefined && typeof patch.enabled !== "boolean") || (patch.port !== undefined && !validPort(patch.port))) {
      throw new Error("Configuração do proxy inválida.")
    }
    if (patch.port !== undefined && patch.port !== previous.port && previous.providers.length) {
      throw new Error("Remova as rotas do proxy antes de trocar a porta.")
    }
    const next: Configuration = { ...previous, ...patch, token: previous.token || `cathorizon-proxy-${randomBytes(32).toString("hex")}` }
    writeConfiguration(next)
    if (!next.enabled || next.port !== previous.port) await proxy.stop()
    return next.enabled ? startProviderProxy() : getProviderProxyStatus()
  })
}
