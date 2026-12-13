export * as GambiarraCustomProviders from "./gambiarra-custom-providers.js"

import fs from "node:fs"
import path from "node:path"
import { applyEdits, modify, parse, type ParseError } from "jsonc-parser"
import { Global } from "@opencode/util/global"
import { isInheritedOpenCodeConfig } from "@opencode/util/cathorizon-config"
import { ConfigNormalize } from "./config/normalize.js"
import { CathorizonProviderProxy } from "./cathorizon-provider-proxy.js"

const CONFIG_NAMES = ["opencode.json", "opencode.jsonc"] as const
const PROVIDER_ID_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/i
const keyPoolListeners = new Set<(providerId: string) => void>()

export function onKeyPoolChanged(listener: (providerId: string) => void): () => void {
  keyPoolListeners.add(listener)
  return () => { keyPoolListeners.delete(listener) }
}

export function parseApiKeys(input?: string | readonly string[] | null): string[] {
  const values = typeof input === "string" ? input.split(/\r?\n/) : Array.isArray(input) ? input : []
  return [...new Set(values.filter((value): value is string => typeof value === "string")
    .map((value) => value.trim()).filter(Boolean))]
}

function readKeyPool(): Record<string, string[]> {
  try {
    const file = path.join(Global.Path.data, "custom-provider-keys.json")
    if (!fs.existsSync(file)) return Object.create(null)
    const parsed = JSON.parse(fs.readFileSync(file, "utf8"))
    const pool: Record<string, string[]> = Object.create(null)
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return pool
    for (const [id, keys] of Object.entries(parsed)) {
      if (PROVIDER_ID_RE.test(id) && Array.isArray(keys)) pool[id.toLowerCase()] = parseApiKeys(keys)
    }
    return pool
  } catch {
    return Object.create(null)
  }
}

function writeKeyPool(pool: Record<string, string[]>) {
  const file = path.join(Global.Path.data, "custom-provider-keys.json")
  writeRawConfig(file, JSON.stringify(pool, null, 2))
}

function notifyKeyPoolChanged(id: string) {
  for (const listener of keyPoolListeners) {
    try { listener(id) } catch { /* A listener cannot invalidate a completed settings write. */ }
  }
}

/** Only an explicitly saved pool participates in rotation; inherited keys and references retain canonical resolution. */
export function getApiKeys(providerId: string): string[] {
  return readKeyPool()[providerId.trim().toLowerCase()] ?? []
}

export type CustomProviderModelInput = {
  id: string
  package?: string | null
  name?: string
  context?: number
  output?: number
  tools?: boolean
  vision?: boolean
}

export type CustomProviderRecord = {
  id: string
  name: string
  baseURL: string
  apiKey: string
  apiKeys?: string[]
  package: string
  headers?: Record<string, string>
  models: CustomProviderModelInput[]
  imported?: boolean
  overridden?: boolean
  proxy?: boolean
}

export function configFilePath(): string {
  const dir = Global.Path.config
  for (let i = CONFIG_NAMES.length - 1; i >= 0; i--) {
    const candidate = path.join(dir, CONFIG_NAMES[i]!)
    if (fs.existsSync(candidate)) return candidate
  }
  return path.join(dir, "opencode.jsonc")
}

function readRawConfig(filepath: string): { text: string; data: Record<string, unknown> } {
  let text = "{}\n"
  try {
    if (fs.existsSync(filepath)) text = fs.readFileSync(filepath, "utf8")
  } catch {
    // Existing unreadable configuration must never be replaced by an empty document.
    throw new Error("Provider configuration could not be read; the file was preserved.")
  }
  const errors: ParseError[] = []
  const parsed = parse(text, errors, { allowTrailingComma: true }) as unknown
  const data =
    errors.length === 0 && parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {}
  return { text, data }
}

function writeRawConfig(filepath: string, text: string) {
  fs.mkdirSync(path.dirname(filepath), { recursive: true })
  const final = text.endsWith("\n") ? text : `${text}\n`
  const tmp = `${filepath}.${process.pid}.tmp`
  fs.writeFileSync(tmp, final, "utf8")
  fs.renameSync(tmp, filepath)
}

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

function merge(base: Record<string, unknown>, overlay: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = Object.assign(Object.create(null), base)
  for (const [key, value] of Object.entries(overlay)) {
    result[key] = value && typeof value === "object" && !Array.isArray(value)
      ? merge(object(result[key]), object(value)) : value
  }
  return result
}

function providerEntries(data: Record<string, unknown>) {
  const normalized = ConfigNormalize.normalize(data)
  if (normalized.type === "rejected") throw new Error("Provider configuration is invalid; the file was preserved.")
  return object(object(normalized.encoded).providers)
}

function configurations() {
  const filepath = configFilePath()
  const importedPath = process.env.OPENCODE_CONFIG
  const inherited = isInheritedOpenCodeConfig(importedPath) && path.resolve(importedPath!) !== path.resolve(filepath)
    ? providerEntries(readRawConfig(importedPath!).data) : {}
  const local = readRawConfig(filepath)
  const localProviders = providerEntries(local.data)
  return { filepath, local, localProviders, inherited, providers: merge(inherited, localProviders) }
}

function parseProviderEntry(id: string, raw: unknown): CustomProviderRecord | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined
  const obj = raw as Record<string, unknown>
  const settings =
    obj.settings && typeof obj.settings === "object" && !Array.isArray(obj.settings)
      ? (obj.settings as Record<string, unknown>)
      : {}
  const options =
    obj.options && typeof obj.options === "object" && !Array.isArray(obj.options)
      ? (obj.options as Record<string, unknown>)
      : {}
  const baseURL =
    typeof settings.baseURL === "string"
      ? settings.baseURL
      : typeof options.baseURL === "string"
        ? options.baseURL
        : ""
  const apiKey =
    typeof settings.apiKey === "string"
      ? settings.apiKey
      : typeof options.apiKey === "string"
        ? options.apiKey
        : ""
  const pkg =
    typeof obj.package === "string" && obj.package.trim()
      ? obj.package.trim()
      : "@opencode/ai/providers/openai-compatible"
  const headersRaw =
    obj.headers && typeof obj.headers === "object" && !Array.isArray(obj.headers)
      ? (obj.headers as Record<string, unknown>)
      : undefined
  const headers: Record<string, string> = {}
  if (headersRaw) {
    for (const [k, v] of Object.entries(headersRaw)) {
      if (typeof v === "string") headers[k] = v
    }
  }
  const modelsRaw =
    obj.models && typeof obj.models === "object" && !Array.isArray(obj.models)
      ? (obj.models as Record<string, unknown>)
      : {}
  const models: CustomProviderModelInput[] = []
  for (const [modelKey, modelVal] of Object.entries(modelsRaw)) {
    const m =
      modelVal && typeof modelVal === "object" && !Array.isArray(modelVal)
        ? (modelVal as Record<string, unknown>)
        : {}
    if (m.disabled === true) continue
    const limit =
      m.limit && typeof m.limit === "object" && !Array.isArray(m.limit) ? (m.limit as Record<string, unknown>) : {}
    const caps =
      m.capabilities && typeof m.capabilities === "object" && !Array.isArray(m.capabilities)
        ? (m.capabilities as Record<string, unknown>)
        : {}
    const inputCaps = Array.isArray(caps.input) ? caps.input : []
    models.push({
      id: modelKey,
      package: typeof m.package === "string" ? m.package : undefined,
      name: typeof m.name === "string" ? m.name : modelKey,
      context: typeof limit.context === "number" ? limit.context : undefined,
      output: typeof limit.output === "number" ? limit.output : undefined,
      tools: typeof caps.tools === "boolean" ? caps.tools : true,
      vision: inputCaps.includes("image"),
    })
  }
  return {
    id,
    name: typeof obj.name === "string" && obj.name.trim() ? obj.name.trim() : id,
    baseURL,
    apiKey,
    package: pkg,
    headers: Object.keys(headers).length > 0 ? headers : undefined,
    models,
  }
}

export function list(): { configPath: string; providers: CustomProviderRecord[] } {
  const { filepath, localProviders, inherited, providers } = configurations()
  const out = new Map<string, CustomProviderRecord>()
  const pools = readKeyPool()

  for (const [id, raw] of Object.entries(providers)) {
    const parsed = parseProviderEntry(id, raw)
    const binding = parsed && CathorizonProviderProxy.bindingFor(id, parsed.baseURL)
    const headers = { ...parsed?.headers }
    for (const name of Object.keys(headers)) {
      if (name.toLowerCase() === CathorizonProviderProxy.AUTH_HEADER) delete headers[name]
    }
    if (parsed) out.set(id, {
      ...parsed, ...(binding ? { baseURL: binding.baseURL, proxy: true } : {}),
      headers: Object.keys(headers).length ? headers : undefined,
      ...(pools[id.toLowerCase()]?.length ? { apiKeys: pools[id.toLowerCase()] } : {}),
      imported: Object.hasOwn(inherited, id), overridden: Object.hasOwn(localProviders, id),
    })
  }

  return { configPath: filepath, providers: Array.from(out.values()) }
}

/** Parse a user-supplied document in memory. No file path is accepted and no credentials are returned by the preview API. */
export function importCandidates(document: unknown): CustomProviderRecord[] {
  let data = document
  if (typeof document === "string") {
    if (Buffer.byteLength(document) > 1024 * 1024) throw new Error("A configuração excede 1 MiB.")
    const errors: ParseError[] = []
    data = parse(document, errors, { allowTrailingComma: true })
    if (errors.length) throw new Error("JSON/JSONC inválido.")
  }
  const providers = providerEntries(object(data))
  const candidates: CustomProviderRecord[] = []
  for (const [id, value] of Object.entries(providers)) {
    if (!PROVIDER_ID_RE.test(id)) throw new Error("ID do provedor inválido.")
    const record = parseProviderEntry(id, value)
    if (record) candidates.push(record)
  }
  if (!candidates.length) throw new Error("Nenhum provedor foi encontrado na configuração.")
  return candidates
}

/** Import one explicitly selected provider, preserving all native options. Relative file references stay in their original source. */
export function importProvider(document: unknown, selectedID: string, proxy = false) {
  if (selectedID !== selectedID.toLowerCase()) throw new Error("Use um ID de provedor em letras minúsculas.")
  const candidate = importCandidates(document).find((entry) => entry.id === selectedID)
  if (!candidate) throw new Error("Selecione um provedor presente na configuração.")
  const errors: ParseError[] = []
  const data = typeof document === "string" ? parse(document, errors, { allowTrailingComma: true }) : document
  const entry = object(providerEntries(object(data))[selectedID])
  if (/\{file:/i.test(JSON.stringify(entry))) {
    throw new Error("Referências de arquivo exigem a importação somente leitura do arquivo original, preservando seu diretório.")
  }
  // Validate the complete input before writing the selected entry. Unknown native options stay verbatim in this owned overlay.
  const url = URL.parse(candidate.baseURL)
  if (!url || !["http:", "https:"].includes(url.protocol) || url.username || url.password || url.hash || url.search) {
    throw new Error("Configure uma URL base HTTP(S) sem credenciais na URL.")
  }
  if (proxy) CathorizonProviderProxy.validateRoute({ id: selectedID.toLowerCase(), baseURL: candidate.baseURL,
    protocols: CathorizonProviderProxy.protocolsForPackages([candidate.package, ...candidate.models.flatMap((model) => model.package ? [model.package] : [])]) })
  const filepath = configFilePath()
  const original = readRawConfig(filepath)
  const localErrors: ParseError[] = []
  parse(original.text, localErrors, { allowTrailingComma: true })
  if (localErrors.length) throw new Error("O JSONC local é inválido; o arquivo foi preservado.")
  const updated = applyEdits(original.text, modify(original.text, ["providers", selectedID], entry,
    { formattingOptions: { tabSize: 2, insertSpaces: true } }))
  writeRawConfig(filepath, updated)
  try {
    const saved = upsert({ ...candidate, proxy })
    if (!proxy) CathorizonProviderProxy.removeBinding(selectedID)
    return saved
  } catch (error) {
    writeRawConfig(filepath, original.text)
    throw error
  }
}

export function upsert(input: CustomProviderRecord): { configPath: string; provider: CustomProviderRecord } {
  const keys = input.apiKeys === undefined ? undefined : parseApiKeys(input.apiKeys)
  if (keys?.some((key) => /\{(?:env|file):/.test(key))) {
    throw new Error("Multi-key pools accept literal keys only; keep environment and file references in the single-key field.")
  }
  if (keys?.length) input = { ...input, apiKey: keys[0]! }
  const id = input.id.trim().toLowerCase()
  if (!PROVIDER_ID_RE.test(id)) {
    throw new Error("Provider ID must use letters, numbers, dashes, dots, or underscores.")
  }
  const name = input.name.trim() || id
  let baseURL = input.baseURL.trim().replace(/\/+$/, "")
  const reference = /\{(?:env|file):[^{}\r\n]+\}/.test(baseURL) && !/[\r\n]/.test(baseURL)
  if (!baseURL || !reference && !URL.canParse(baseURL)) {
    throw new Error("A valid http(s) Base URL is required.")
  }
  if (!reference && !["http:", "https:"].includes(new URL(baseURL).protocol)) {
    throw new Error("Base URL must start with http:// or https://.")
  }

  const { filepath, local, localProviders, inherited, providers } = configurations()
  const previous = object(providers[id])
  const localEntry = object(localProviders[id])
  const previousRecord = parseProviderEntry(id, previous)
  const previousBinding = previousRecord && CathorizonProviderProxy.bindingFor(id, previousRecord.baseURL)
  if (previousBinding && baseURL === previousRecord?.baseURL) baseURL = previousBinding.baseURL
  const pkg = input.package.trim() || String(previous.package ?? "@opencode/ai/providers/openai-compatible")
  const proxyPackages = new Set([pkg])
  const modelsRecord: Record<string, Record<string, unknown>> = Object.create(null)
  const cleanedModels: CustomProviderModelInput[] = []
  for (const rawModel of input.models ?? []) {
    const modelId = rawModel.id.trim()
    if (!modelId) continue
    const previousModel = object(object(previous.models)[modelId])
    const previousCapabilities = object(previousModel.capabilities)
    const previousInput = Array.isArray(previousCapabilities.input) ? previousCapabilities.input : []
    const entry: Record<string, unknown> = {
      ...object(object(localEntry.models)[modelId]),
      name: rawModel.name?.trim() || modelId,
      disabled: false,
      capabilities: {
        ...object(object(object(localEntry.models)[modelId]).capabilities),
        tools: rawModel.tools !== false,
        input: ["text", ...previousInput.filter((type) => type !== "text" && type !== "image"), ...(rawModel.vision ? ["image"] : [])],
        ...(previousCapabilities.output === undefined ? { output: ["text"] } : {}),
      },
    }
    if (rawModel.package === null) {
      if (object(object(object(inherited[id]).models)[modelId]).package) entry.package = pkg
      else delete entry.package
    } else if (rawModel.package?.trim()) entry.package = rawModel.package.trim()
    else if (previousModel.package) entry.package = previousModel.package
    // Routing uses the effective package even when the overlay leaves its value in the inherited source.
    if (typeof entry.package === "string") proxyPackages.add(entry.package)
    if (Object.hasOwn(inherited, id)) {
      const localModel = object(object(localEntry.models)[modelId])
      if (rawModel.package !== null && entry.package === previousModel.package && !Object.hasOwn(localModel, "package"))
        delete entry.package
      if (entry.name === previousModel.name && !Object.hasOwn(localModel, "name")) delete entry.name
    }
    const limit: Record<string, unknown> = { ...object(object(object(localEntry.models)[modelId]).limit) }
    if (typeof rawModel.context === "number" && Number.isFinite(rawModel.context) && rawModel.context > 0) {
      limit.context = Math.floor(rawModel.context)
    }
    if (typeof rawModel.output === "number" && Number.isFinite(rawModel.output) && rawModel.output > 0) {
      limit.output = Math.floor(rawModel.output)
    }
    if (Object.keys(limit).length > 0) entry.limit = limit
    modelsRecord[modelId] = entry
    cleanedModels.push({
      id: modelId,
      package: typeof entry.package === "string" ? entry.package : undefined,
      name: rawModel.name?.trim() || modelId,
      context: typeof limit.context === "number" ? limit.context : undefined,
      output: typeof limit.output === "number" ? limit.output : undefined,
      tools: rawModel.tools !== false,
      vision: Boolean(rawModel.vision),
    })
  }

  for (const modelId of Object.keys(object(previous.models))) {
    if (!Object.hasOwn(modelsRecord, modelId)) modelsRecord[modelId] = {
      ...object(object(localEntry.models)[modelId]), disabled: true,
    }
  }

  const settings: Record<string, unknown> = {
    ...object(localEntry.settings),
    baseURL,
    apiKey: input.apiKey ?? "",
  }
  // Unchanged inherited references must keep resolving beside their original file.
  if (Object.hasOwn(inherited, id)) {
    if (previousRecord?.apiKey === input.apiKey && !("apiKey" in object(localEntry.settings))) delete settings.apiKey
    if (previousRecord?.baseURL.replace(/\/+$/, "") === baseURL && !("baseURL" in object(localEntry.settings))) delete settings.baseURL
  }

  const configEntry: Record<string, unknown> = {
    ...localEntry,
    name,
    package: pkg,
    settings,
    models: modelsRecord,
  }
  if (Object.hasOwn(inherited, id)) {
    if (pkg === previous.package && !Object.hasOwn(localEntry, "package")) delete configEntry.package
    if (name === previous.name && !Object.hasOwn(localEntry, "name")) delete configEntry.name
  }
  if (input.headers && Object.keys(input.headers).length > 0) {
    configEntry.headers = input.headers
  }

  const proxyEnabled = input.proxy ?? Boolean(previousBinding)
  if (proxyEnabled && cleanedModels.some((model) => {
    const endpoint = object(object(object(previous.models)[model.id]).settings).baseURL
    return endpoint !== undefined
  })) throw new Error("Modelos com URL base própria devem manter a conexão direta; nenhuma rota foi alterada.")
  const binding = proxyEnabled ? CathorizonProviderProxy.prepareBinding({ id, baseURL,
    protocols: CathorizonProviderProxy.protocolsForPackages([...proxyPackages]) }) : undefined
  const headers = { ...object(configEntry.headers) }
  for (const name of Object.keys(headers)) {
    if (name.toLowerCase() === CathorizonProviderProxy.AUTH_HEADER) delete headers[name]
  }
  if (binding) {
    settings.baseURL = binding.baseURL
    Object.assign(headers, binding.headers)
  }
  if (binding || previousBinding) configEntry.headers = headers

  const { text } = local
  const parseErrors: ParseError[] = []
  parse(text, parseErrors, { allowTrailingComma: true })
  if (parseErrors.length) throw new Error("The local JSONC is invalid; the file was preserved.")
  const edits = modify(text, ["providers", id], configEntry, {
    formattingOptions: { tabSize: 2, insertSpaces: true },
  })
  const updated = applyEdits(text, edits)
  // Register first so a completed config write never points at a missing route. Restore only our own preimage on failure.
  if (binding) CathorizonProviderProxy.writeConfiguration(binding.next)
  try {
    writeRawConfig(filepath, updated)
  } catch (error) {
    if (binding) {
      if (binding.previous.token) CathorizonProviderProxy.writeConfiguration(binding.previous)
      else fs.unlinkSync(CathorizonProviderProxy.configPath())
    }
    throw error
  }
  if (!binding && previousBinding) CathorizonProviderProxy.removeBinding(id)
  const pool = readKeyPool()
  if (keys !== undefined) {
    if (keys.length) pool[id] = keys
    else delete pool[id]
    writeKeyPool(pool)
  } else if (pool[id]?.length && pool[id][0] !== input.apiKey) {
    delete pool[id]
    writeKeyPool(pool)
  }
  notifyKeyPoolChanged(id)

  return {
    configPath: filepath,
    provider: {
      id,
      name,
      baseURL,
      apiKey: input.apiKey ?? "",
      ...(pool[id]?.length ? { apiKeys: pool[id] } : {}),
      package: pkg,
      headers: input.headers,
      models: cleanedModels,
      imported: Object.hasOwn(inherited, id),
      overridden: true,
      ...(binding ? { proxy: true } : input.proxy === false ? { proxy: false } : {}),
    },
  }
}

export function remove(id: string): { configPath: string; removed: boolean } {
  const safe = id.trim()
  if (!safe) throw new Error("Provider ID is required.")
  const canonical = safe.toLowerCase()
  const filepath = configFilePath()
  const { text, data } = readRawConfig(filepath)
  let nextText = text
  let removed = false

  for (const rootKey of ["providers", "provider"] as const) {
    const section = data[rootKey]
    if (section && typeof section === "object" && !Array.isArray(section)) {
      for (const existingKey of Object.keys(section as Record<string, unknown>)) {
        if (existingKey === safe || existingKey.toLowerCase() === canonical) {
          const edits = modify(nextText, [rootKey, existingKey], undefined, {
            formattingOptions: { tabSize: 2, insertSpaces: true },
          })
          nextText = applyEdits(nextText, edits)
          removed = true
        }
      }
    }
  }

  if (removed) writeRawConfig(filepath, nextText)
  if (removed) CathorizonProviderProxy.removeBinding(canonical)
  if (removed) {
    const pool = readKeyPool()
    if (Object.hasOwn(pool, canonical)) {
      delete pool[canonical]
      writeKeyPool(pool)
    }
    notifyKeyPoolChanged(canonical)
  }
  return { configPath: filepath, removed }
}

function tokenLimit(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : undefined
}

export async function probeModels(
  baseURL: string,
  apiKey?: string,
  options: { package?: string; headers?: Record<string, string> } = {},
): Promise<CustomProviderModelInput[]> {
  const cleaned = baseURL.trim().replace(/\/+$/, "")
  if (!cleaned || !URL.canParse(cleaned)) throw new Error("Invalid Base URL")
  const url = new URL(cleaned)
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error("Base URL must use http or https without credentials, query or fragment")
  }
  const protocols = CathorizonProviderProxy.protocolsForPackages([options.package ?? "@opencode/ai/providers/openai-compatible"])
  CathorizonProviderProxy.validateRoute({ id: "cathorizon-discovery", baseURL: cleaned, protocols })
  const gemini = protocols.includes("gemini")

  const headers = new Headers(options.headers)
  headers.set("accept", "application/json")
  for (const name of ["cookie", "host", "proxy-authorization", CathorizonProviderProxy.AUTH_HEADER]) headers.delete(name)
  if (apiKey?.trim()) headers.set(gemini ? "x-goog-api-key" : "authorization", gemini ? apiKey.trim() : `Bearer ${apiKey.trim()}`)
  for (const value of headers.values()) {
    if (/\{(?:env|file):/.test(value)) throw new Error("Resolve credential references in the canonical provider configuration before discovery")
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 12_000)
  try {
    const res = await fetch(`${cleaned}/models`, { headers, signal: controller.signal, redirect: "manual" })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const reader = res.body?.getReader()
    const chunks: Uint8Array[] = []
    let bytes = 0
    if (reader) while (true) {
      const chunk = await reader.read()
      if (chunk.done) break
      bytes += chunk.value.byteLength
      if (bytes > 2 * 1024 * 1024) { await reader.cancel(); throw new Error("Model catalog exceeds 2 MiB") }
      chunks.push(chunk.value)
    }
    const json = JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown
    const catalog = object(json)
    const items: unknown[] = Array.isArray(json) ? json : Array.isArray(catalog[gemini ? "models" : "data"])
      ? catalog[gemini ? "models" : "data"] as unknown[] : []
    return items
      .flatMap((item) => {
        if (!item || typeof item !== "object" || Array.isArray(item)) return []
        const row = object(item)
        const rawID = gemini ? row.name : row.id
        const id = typeof rawID === "string" ? gemini ? rawID.trim().replace(/^models\//, "") : rawID.trim() : ""
        if (!id) return []
        const rawName = gemini ? row.displayName : row.name
        const name = typeof rawName === "string" && rawName.trim() ? rawName.trim() : undefined
        const top = object(row.top_provider)
        const context = tokenLimit(row.context_length) ?? tokenLimit(top.context_length) ?? tokenLimit(row.max_model_len) ?? tokenLimit(row.inputTokenLimit)
        const output = tokenLimit(top.max_completion_tokens) ?? tokenLimit(row.outputTokenLimit)
        const inputs = object(row.architecture).input_modalities
        const vision = Array.isArray(inputs) ? inputs.includes("image") : undefined
        const tools = Array.isArray(row.supported_parameters) ? row.supported_parameters.includes("tools") : undefined
        return [{ id, name, context, output, tools, vision }]
      })
      .sort((a, b) => a.id.localeCompare(b.id))
  } finally {
    clearTimeout(timer)
  }
}
