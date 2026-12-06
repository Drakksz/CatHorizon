export * as GambiarraCustomProviders from "./gambiarra-custom-providers.js"

import fs from "node:fs"
import path from "node:path"
import { applyEdits, modify, parse, type ParseError } from "jsonc-parser"
import { Global } from "@opencode/util/global"

const CONFIG_NAMES = ["opencode.json", "opencode.jsonc"] as const
const PROVIDER_ID_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/i

export type CustomProviderModelInput = {
  id: string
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
  package: string
  headers?: Record<string, string>
  models: CustomProviderModelInput[]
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
    const limit =
      m.limit && typeof m.limit === "object" && !Array.isArray(m.limit) ? (m.limit as Record<string, unknown>) : {}
    const caps =
      m.capabilities && typeof m.capabilities === "object" && !Array.isArray(m.capabilities)
        ? (m.capabilities as Record<string, unknown>)
        : {}
    const inputCaps = Array.isArray(caps.input) ? caps.input : []
    models.push({
      id: modelKey,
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
  const filepath = configFilePath()
  const { data } = readRawConfig(filepath)
  const out = new Map<string, CustomProviderRecord>()

  for (const key of ["provider", "providers"] as const) {
    const map = data[key]
    if (!map || typeof map !== "object" || Array.isArray(map)) continue
    for (const [id, raw] of Object.entries(map as Record<string, unknown>)) {
      const parsed = parseProviderEntry(id, raw)
      if (parsed) out.set(id, parsed)
    }
  }

  return { configPath: filepath, providers: Array.from(out.values()) }
}

export function upsert(input: CustomProviderRecord): { configPath: string; provider: CustomProviderRecord } {
  const id = input.id.trim().toLowerCase()
  if (!PROVIDER_ID_RE.test(id)) {
    throw new Error("Provider ID must use letters, numbers, dashes, dots, or underscores.")
  }
  const name = input.name.trim() || id
  const baseURL = input.baseURL.trim().replace(/\/+$/, "")
  if (!baseURL || !URL.canParse(baseURL)) {
    throw new Error("A valid http(s) Base URL is required.")
  }
  const parsedUrl = new URL(baseURL)
  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    throw new Error("Base URL must start with http:// or https://.")
  }

  const pkg = input.package.trim() || "@opencode/ai/providers/openai-compatible"
  const modelsRecord: Record<string, Record<string, unknown>> = {}
  const cleanedModels: CustomProviderModelInput[] = []
  for (const rawModel of input.models ?? []) {
    const modelId = rawModel.id.trim()
    if (!modelId) continue
    const entry: Record<string, unknown> = {
      name: rawModel.name?.trim() || modelId,
      capabilities: {
        tools: rawModel.tools !== false,
        input: rawModel.vision ? ["text", "image"] : ["text"],
        output: ["text"],
      },
    }
    const limit: Record<string, number> = {}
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
      name: rawModel.name?.trim() || modelId,
      context: limit.context,
      output: limit.output,
      tools: rawModel.tools !== false,
      vision: Boolean(rawModel.vision),
    })
  }

  const settings: Record<string, unknown> = {
    baseURL,
    apiKey: input.apiKey ?? "",
  }

  const configEntry: Record<string, unknown> = {
    name,
    package: pkg,
    settings,
    models: modelsRecord,
  }
  if (input.headers && Object.keys(input.headers).length > 0) {
    configEntry.headers = input.headers
  }

  const filepath = configFilePath()
  const { text } = readRawConfig(filepath)
  const edits = modify(text, ["providers", id], configEntry, {
    formattingOptions: { tabSize: 2, insertSpaces: true },
  })
  const updated = applyEdits(text, edits)
  writeRawConfig(filepath, updated)

  return {
    configPath: filepath,
    provider: {
      id,
      name,
      baseURL,
      apiKey: input.apiKey ?? "",
      package: pkg,
      headers: input.headers,
      models: cleanedModels,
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
  return { configPath: filepath, removed }
}

export async function probeModels(
  baseURL: string,
  apiKey?: string,
): Promise<Array<{ id: string; name?: string; context?: number }>> {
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
        const context =
          typeof item.context_length === "number"
            ? item.context_length
            : typeof item.max_model_len === "number"
              ? item.max_model_len
              : undefined
        return [{ id, name, context }]
      })
      .sort((a, b) => a.id.localeCompare(b.id))
  } finally {
    clearTimeout(timer)
  }
}
