export * as GambiarraCustomProviders from "./gambiarra-custom-providers.js"

import fs from "node:fs"
import path from "node:path"
import { applyEdits, modify, parse, type ParseError } from "jsonc-parser"
import { Global } from "@opencode/util/global"
import { isInheritedOpenCodeConfig } from "@opencode/util/cathorizon-config"
import { ConfigNormalize } from "./config/normalize.js"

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
    /* create fresh config if unreadable */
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
    if (parsed) out.set(id, {
      ...parsed,
      ...(pools[id.toLowerCase()]?.length ? { apiKeys: pools[id.toLowerCase()] } : {}),
      imported: Object.hasOwn(inherited, id), overridden: Object.hasOwn(localProviders, id),
    })
  }

  return { configPath: filepath, providers: Array.from(out.values()) }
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
  const baseURL = input.baseURL.trim().replace(/\/+$/, "")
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
  const pkg = input.package.trim() || String(previous.package ?? "@opencode/ai/providers/openai-compatible")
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
  const previousRecord = parseProviderEntry(id, previous)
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

  const { text } = local
  const parseErrors: ParseError[] = []
  parse(text, parseErrors, { allowTrailingComma: true })
  if (parseErrors.length) throw new Error("The local JSONC is invalid; the file was preserved.")
  const edits = modify(text, ["providers", id], configEntry, {
    formattingOptions: { tabSize: 2, insertSpaces: true },
  })
  const updated = applyEdits(text, edits)
  writeRawConfig(filepath, updated)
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
    },
  }
}

export function remove(id: string): { configPath: string; removed: boolean } {
  const safe = id.trim()
  if (!safe) throw new Error("Provider ID is required.")
  const filepath = configFilePath()
  const { text, data } = readRawConfig(filepath)
  let nextText = text
  let removed = false

  for (const rootKey of ["providers", "provider"] as const) {
    const section = data[rootKey]
    if (section && typeof section === "object" && !Array.isArray(section) && safe in section) {
      const edits = modify(nextText, [rootKey, safe], undefined, {
        formattingOptions: { tabSize: 2, insertSpaces: true },
      })
      nextText = applyEdits(nextText, edits)
      removed = true
    }
  }

  if (removed) writeRawConfig(filepath, nextText)
  const pool = readKeyPool()
  if (Object.hasOwn(pool, safe.toLowerCase())) {
    delete pool[safe.toLowerCase()]
    writeKeyPool(pool)
  }
  notifyKeyPoolChanged(safe.toLowerCase())
  return { configPath: filepath, removed }
}

function tokenLimit(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : undefined
}

export async function probeModels(
  baseURL: string,
  apiKey?: string,
): Promise<CustomProviderModelInput[]> {
  const cleaned = baseURL.trim().replace(/\/+$/, "")
  if (!cleaned || !URL.canParse(cleaned)) throw new Error("Invalid Base URL")
  const url = new URL(cleaned)
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("Base URL must use http or https")

  const headers: Record<string, string> = { accept: "application/json" }
  if (apiKey && apiKey.trim()) headers.authorization = `Bearer ${apiKey.trim()}`

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 12_000)
  try {
    const res = await fetch(`${cleaned}/models`, { headers, signal: controller.signal })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const json = (await res.json()) as { data?: Array<Record<string, unknown>> } | Array<Record<string, unknown>>
    const items = Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : []
    return items
      .flatMap((item) => {
        if (!item || typeof item !== "object") return []
        const id = typeof item.id === "string" ? item.id.trim() : ""
        if (!id) return []
        const name = typeof item.name === "string" && item.name.trim() ? item.name.trim() : undefined
        const top = object(item.top_provider)
        const context = tokenLimit(item.context_length) ?? tokenLimit(top.context_length) ?? tokenLimit(item.max_model_len)
        const output = tokenLimit(top.max_completion_tokens)
        const inputs = object(item.architecture).input_modalities
        const vision = Array.isArray(inputs) ? inputs.includes("image") : undefined
        const tools = Array.isArray(item.supported_parameters) ? item.supported_parameters.includes("tools") : undefined
        return [{ id, name, context, output, tools, vision }]
      })
      .sort((a, b) => a.id.localeCompare(b.id))
  } finally {
    clearTimeout(timer)
  }
}
