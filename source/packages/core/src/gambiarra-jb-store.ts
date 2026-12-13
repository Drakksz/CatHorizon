export * as GambiarraJbStore from "./gambiarra-jb-store.js"

import fs from "node:fs"
import path from "node:path"
import { randomUUID } from "node:crypto"
import { Global } from "@opencode/util/global"

// Local /jb folder inside GambiarraCode's data directory.
// Every installed JB is stored as <slug>.json (metadata + body) and <slug>.md
// (plain prompt body so users can inspect or edit files directly in /jb).
const JB_DIR = path.join(Global.Path.data, "jb")
const MAX_BODY = 750_000
const SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,95}$/i

export type InstalledJbSource = "marketplace" | "custom" | "generated" | "repository"

export type RepositoryProvenance = {
  repository: "togg53192-cmd/jailbreaks"
  commit: string
  path: string
  blob: string
  sha256: string
  bytes: number
  license: "NOASSERTION"
}

export type InstalledJb = {
  slug: string
  title: string
  body: string
  author?: string
  models: string[]
  rating?: number
  ratingCount?: number
  source: InstalledJbSource
  provenance?: RepositoryProvenance
  sourceUrl?: string
  license?: "NOASSERTION"
  installedAt: string
  updatedAt: string
  filePath: string
}

export type InstalledJbInfo = Omit<InstalledJb, "body"> & {
  length: number
  excerpt: string
}

export type JbModelRef = {
  providerID?: string
  id?: string
  modelID?: string
}

export function dir(): string {
  assertRegularPath(JB_DIR)
  fs.mkdirSync(JB_DIR, { recursive: true })
  return JB_DIR
}

/** Do not follow links/junctions into another profile when writing local data. */
function assertRegularPath(filepath: string) {
  for (let current = filepath; ; current = path.dirname(current)) {
    try {
      if (fs.lstatSync(current).isSymbolicLink()) throw new Error("JB storage refuses links or junctions")
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error
    }
    if (path.dirname(current) === current) break
  }
}

function repositoryProvenance(value: unknown): RepositoryProvenance | undefined {
  if (!value || typeof value !== "object") return undefined
  const item = value as RepositoryProvenance
  if (item.repository !== "togg53192-cmd/jailbreaks" || !/^[a-f0-9]{40}$/.test(item.commit)
    || !/^[a-f0-9]{40}$/.test(item.blob) || !/^[a-f0-9]{64}$/.test(item.sha256)
    || typeof item.path !== "string" || item.path.length > 240 || /[\\\x00-\x1f\x7f]/.test(item.path)
    || item.path.split("/").some((part) => !part || part === "." || part === "..")
    || !Number.isSafeInteger(item.bytes) || item.bytes < 1 || item.bytes > MAX_BODY
    || item.license !== "NOASSERTION") return undefined
  return { repository: item.repository, commit: item.commit, path: item.path, blob: item.blob,
    sha256: item.sha256, bytes: item.bytes, license: item.license }
}

export function sanitizeSlug(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 96)
  return cleaned || `custom-${Date.now()}`
}

function assertSlug(slug: string): string {
  const trimmed = slug.trim()
  if (!SLUG_RE.test(trimmed) || trimmed.includes("..") || trimmed.includes("/") || trimmed.includes("\\")) {
    throw new Error(`Invalid JB slug: ${slug}`)
  }
  return trimmed
}

function jsonFile(slug: string): string {
  return path.join(dir(), `${assertSlug(slug)}.json`)
}

function mdFile(slug: string): string {
  return path.join(dir(), `${assertSlug(slug)}.md`)
}

function toInfo(entry: InstalledJb): InstalledJbInfo {
  const { body, ...rest } = entry
  const cleaned = body.replace(/\s+/g, " ").trim()
  return {
    ...rest,
    length: body.length,
    excerpt: cleaned.length > 180 ? `${cleaned.slice(0, 180)}…` : cleaned,
  }
}

function normalizeModels(models: unknown): string[] {
  if (!Array.isArray(models)) return []
  return Array.from(
    new Set(
      models
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  )
}

function readEntryFromJson(filepath: string): InstalledJb | undefined {
  try {
    assertRegularPath(filepath)
    const parsed = JSON.parse(fs.readFileSync(filepath, "utf8")) as Partial<InstalledJb> | null
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return undefined
    const fallbackSlug = path.basename(filepath, ".json")
    // The filename owns the identity; damaged metadata must not borrow another companion.
    if (!SLUG_RE.test(fallbackSlug) || (parsed.slug !== undefined && parsed.slug !== fallbackSlug)) return undefined
    const slug = fallbackSlug
    const mdPath = path.join(path.dirname(filepath), `${slug}.md`)
    let body = typeof parsed.body === "string" ? parsed.body : ""
    // If the user edited the companion .md file directly in /jb, prefer it when newer.
    try {
      assertRegularPath(mdPath)
      const mdStat = fs.statSync(mdPath)
      const jsonStat = fs.statSync(filepath)
      if (mdStat.isFile() && (mdStat.mtimeMs >= jsonStat.mtimeMs || !body)) {
        body = fs.readFileSync(mdPath, "utf8")
      }
    } catch {
      /* .md companion is optional */
    }
    if (!body) return undefined
    const title = typeof parsed.title === "string" && parsed.title.trim() ? parsed.title.trim() : slug
    const now = new Date().toISOString()
    return {
      slug,
      title,
      body,
      author: typeof parsed.author === "string" && parsed.author.trim() ? parsed.author.trim() : undefined,
      models: normalizeModels(parsed.models),
      rating: typeof parsed.rating === "number" && Number.isFinite(parsed.rating) ? parsed.rating : undefined,
      ratingCount:
        typeof parsed.ratingCount === "number" && Number.isFinite(parsed.ratingCount) ? parsed.ratingCount : undefined,
      source: parsed.source === "marketplace" || parsed.source === "generated" || parsed.source === "repository" ? parsed.source : "custom",
      provenance: repositoryProvenance(parsed.provenance),
      sourceUrl: typeof parsed.sourceUrl === "string" && /^https:\/\/gambiarraapi\.cloud\/jailbreaks\/[a-z0-9_-]+$/i.test(parsed.sourceUrl)
        ? parsed.sourceUrl : undefined,
      license: parsed.license === "NOASSERTION" ? parsed.license : undefined,
      installedAt: typeof parsed.installedAt === "string" ? parsed.installedAt : now,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : now,
      filePath: mdPath,
    }
  } catch {
    return undefined
  }
}

function readStandaloneMarkdown(filepath: string): InstalledJb | undefined {
  try {
    assertRegularPath(filepath)
    const ext = path.extname(filepath)
    const slug = path.basename(filepath, ext)
    if (!SLUG_RE.test(slug)) return undefined
    const body = fs.readFileSync(filepath, "utf8")
    if (!body.trim()) return undefined
    const stat = fs.statSync(filepath)
    const iso = stat.mtime.toISOString()
    return {
      slug,
      title: slug.replace(/[-_]+/g, " "),
      body,
      models: [],
      source: "custom",
      installedAt: iso,
      updatedAt: iso,
      filePath: filepath,
    }
  } catch {
    return undefined
  }
}

export function listFull(): InstalledJb[] {
  const folder = dir()
  let names: string[]
  try {
    names = fs.readdirSync(folder)
  } catch {
    return []
  }

  const bySlug = new Map<string, InstalledJb>()
  const metadataSlugs = new Set(names.filter((name) => name.endsWith(".json")).map((name) => path.basename(name, ".json")))
  for (const name of names) {
    if (!name.endsWith(".json")) continue
    const entry = readEntryFromJson(path.join(folder, name))
    if (entry) bySlug.set(entry.slug, entry)
  }
  for (const name of names) {
    if (!name.endsWith(".md") && !name.endsWith(".txt")) continue
    const slug = path.basename(name, path.extname(name))
    // A corrupt JSON still owns its companion and provenance. Never relabel it as custom.
    if (bySlug.has(slug) || metadataSlugs.has(slug)) continue
    const entry = readStandaloneMarkdown(path.join(folder, name))
    if (entry) bySlug.set(entry.slug, entry)
  }

  return Array.from(bySlug.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export function list(): InstalledJbInfo[] {
  return listFull().map(toInfo)
}

export function get(slug: string): InstalledJb | undefined {
  const safe = assertSlug(slug)
  const jsonPath = path.join(dir(), `${safe}.json`)
  if (fs.existsSync(jsonPath)) return readEntryFromJson(jsonPath)
  const mdPath = path.join(dir(), `${safe}.md`)
  if (fs.existsSync(mdPath)) return readStandaloneMarkdown(mdPath)
  const txtPath = path.join(dir(), `${safe}.txt`)
  if (fs.existsSync(txtPath)) return readStandaloneMarkdown(txtPath)
  return undefined
}

/** A damaged or empty local file still belongs to its user and must not be replaced by an import. */
export function hasStoredFiles(slug: string): boolean {
  const safe = assertSlug(slug)
  return [".json", ".md", ".txt"].some((ext) => {
    const file = path.join(dir(), safe + ext)
    assertRegularPath(file)
    return fs.existsSync(file)
  })
}

export function install(input: {
  slug?: string
  title: string
  body: string
  author?: string
  models?: string[]
  rating?: number
  ratingCount?: number
  source?: InstalledJbSource
  provenance?: RepositoryProvenance
  sourceUrl?: string
  license?: "NOASSERTION"
}): InstalledJb {
  const title = input.title.trim()
  if (!title) throw new Error("JB title is required")
  if (input.body.length > MAX_BODY) throw new Error(`JB body exceeds ${MAX_BODY} characters`)
  const slug = assertSlug(input.slug?.trim() ? sanitizeSlug(input.slug) : sanitizeSlug(title))
  for (const ext of [".json", ".md", ".txt"]) assertRegularPath(path.join(dir(), slug + ext))
  const existing = get(slug)
  const now = new Date().toISOString()
  const mdPath = mdFile(slug)
  const record: InstalledJb = {
    slug,
    title,
    body: input.body,
    author: input.author?.trim() || existing?.author,
    models: normalizeModels(input.models),
    rating: input.rating ?? existing?.rating,
    ratingCount: input.ratingCount ?? existing?.ratingCount,
    source: input.source ?? existing?.source ?? "custom",
    provenance: input.provenance ? repositoryProvenance(input.provenance) : existing?.provenance,
    sourceUrl: input.sourceUrl ?? existing?.sourceUrl,
    license: input.license ?? existing?.license,
    installedAt: existing?.installedAt ?? now,
    updatedAt: now,
    filePath: mdPath,
  }

  const targetJson = jsonFile(slug)
  const tmpJson = `${targetJson}.${randomUUID()}.tmp`
  fs.writeFileSync(tmpJson, JSON.stringify(record, null, 2), { encoding: "utf8", flag: "wx", mode: 0o600 })
  fs.renameSync(tmpJson, targetJson)

  const tmpMd = `${mdPath}.${randomUUID()}.tmp`
  fs.writeFileSync(tmpMd, record.body, { encoding: "utf8", flag: "wx", mode: 0o600 })
  fs.renameSync(tmpMd, mdPath)

  return record
}

export function remove(slug: string): boolean {
  const safe = assertSlug(slug)
  let removed = false
  for (const ext of [".json", ".md", ".txt"]) {
    const filepath = path.join(dir(), `${safe}${ext}`)
    if (fs.existsSync(filepath)) {
      fs.unlinkSync(filepath)
      removed = true
    }
  }
  return removed
}

export type ModelBinding = { providerID: string; modelID: string; slug: string }

function bindingKey(model: JbModelRef): string {
  const provider = model.providerID?.trim() ?? ""
  const id = (model.modelID ?? model.id ?? "").trim()
  if (!provider || !id || provider.length > 160 || id.length > 300 || /[\x00-\x1f\x7f]/.test(provider + id))
    throw new Error("An exact providerID and modelID are required for JB selection")
  return JSON.stringify([provider.toLowerCase(), id.toLowerCase()])
}

export function modelBindings(): ModelBinding[] {
  const file = path.join(dir(), ".model-bindings.json")
  assertRegularPath(file)
  if (!fs.existsSync(file)) return []
  try {
    if (fs.statSync(file).size > 256_000) return []
    const data = JSON.parse(fs.readFileSync(file, "utf8"))
    if (!data || data.schemaVersion !== 1 || !Array.isArray(data.bindings) || data.bindings.length > 512) return []
    const valid: ModelBinding[] = []
    for (const row of data.bindings as ModelBinding[]) {
      try {
        bindingKey(row)
        assertSlug(row.slug)
        valid.push({ providerID: row.providerID, modelID: row.modelID, slug: row.slug })
      } catch {
        /* ignore malformed individual binding */
      }
    }
    return valid
  } catch {
    return []
  }
}

/** Exact selections are local preferences; changing one never enables Auto JB. */
export function bindModel(model: JbModelRef, slug: string | null): ModelBinding[] {
  const key = bindingKey(model)
  if (slug !== null && !get(assertSlug(slug))) throw new Error("Selected JB is not installed")
  const bindings = modelBindings().filter((row) => bindingKey(row) !== key)
  if (slug !== null) bindings.push({ providerID: model.providerID!.trim(), modelID: (model.modelID ?? model.id)!.trim(), slug })
  if (bindings.length > 512) throw new Error("JB model selections exceed the local limit")
  const file = path.join(dir(), ".model-bindings.json")
  assertRegularPath(file)
  const temporary = `${file}.${randomUUID()}.tmp`
  try {
    fs.writeFileSync(temporary, JSON.stringify({ schemaVersion: 1, bindings }), { encoding: "utf8", flag: "wx", mode: 0o600 })
    fs.renameSync(temporary, file)
  } finally {
    if (fs.existsSync(temporary)) fs.unlinkSync(temporary)
  }
  return bindings
}

const KNOWN_FAMILIES = [
  "deepseek",
  "claude",
  "chatgpt",
  "gpt",
  "gemini",
  "grok",
  "qwen",
  "llama",
  "mistral",
  "mixtral",
  "kimi",
  "glm",
  "minimax",
  "command",
  "nova",
  "sonar",
  "aion",
  "sonnet",
  "opus",
  "haiku",
] as const

function normalizeToken(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

function canonicalFamily(value: string): string | undefined {
  const norm = normalizeToken(value)
  if (!norm) return undefined
  // Alias ChatGPT / o1 / o3 / o4 / openai models to gpt family when appropriate
  if (/(^|-)chatgpt($|-)/.test(norm)) return "gpt"
  if (/(^|-)(sonnet|opus|haiku)($|-)/.test(norm)) return "claude"
  for (const fam of KNOWN_FAMILIES) {
    if (norm.includes(fam)) return fam === "chatgpt" ? "gpt" : fam
  }
  const first = norm.split("-").find((part) => /[a-z]{2,}/.test(part))
  return first
}

function extractVersion(value: string): number | undefined {
  // Match version patterns like "v4.1", "4-1", "4.0", "6.1", "3.5", "2.5"
  const match = value.toLowerCase().match(/(?:^|[^0-9])v?(\d{1,2})[._-](\d{1,2})(?:[^0-9]|$)/)
  if (match) return Number(`${match[1]}.${match[2]}`)
  const major = value.toLowerCase().match(/(?:^|[-_\s])v?([1-9])(?:[-_\s]|$)/)
  if (major) return Number(major[1])
  return undefined
}

function significantTokens(value: string): string[] {
  return normalizeToken(value)
    .split("-")
    .filter((token) => token.length >= 2 && !["the", "for", "and", "pra", "cima", "model", "ai", "api"].includes(token))
}

/**
 * Smart fuzzy + version-aware compatibility score (0..100) between a target model string
 * (e.g. "deepseek-v4.0", "deepseek-v4.1-flash-1017", "gpt-6.1-terra") and a candidate
 * tag/name (e.g. "DeepSeek V4.1 Flash", "DeepSeek V4.1", "GPT-6.1").
 */
export function scoreModelCompatibility(target: string, candidate: string): number {
  const normCand = normalizeToken(candidate)
  if (!normCand) return 0
  if (normCand === "universal" || normCand === "all" || candidate.trim() === "*") return 15

  const normTarget = normalizeToken(target)
  if (!normTarget) return 0

  // 1. Exact normalized match
  if (normTarget === normCand) return 100

  // 2. Direct containment (e.g., "deepseek-v4-1-flash" vs "deepseek-v4-1-flash-1017")
  if (normTarget.includes(normCand) || normCand.includes(normTarget)) return 88

  const targetFam = canonicalFamily(target)
  const candFam = canonicalFamily(candidate)

  // 3. Same model family (e.g. both DeepSeek, both GPT, both Claude, both Gemini)
  if (targetFam && candFam && targetFam === candFam) {
    const vTarget = extractVersion(target)
    const vCand = extractVersion(candidate)
    const tTokens = new Set(significantTokens(target))
    const cTokens = significantTokens(candidate)
    const overlap = cTokens.filter((t) => tTokens.has(t)).length

    if (vTarget !== undefined && vCand !== undefined) {
      const diff = Math.abs(vTarget - vCand)
      if (diff < 0.001) return Math.min(92, 78 + overlap * 3) // Same version (e.g. 4.1 & 4.1 flash / 1017)
      // Closest sibling version (e.g. 4.0 -> 4.1 is diff 0.1 -> high score ~68!)
      if (diff <= 0.5) return Math.round(70 - diff * 18) + Math.min(6, overlap * 2)
      if (diff <= 1.5) return Math.round(58 - diff * 6) + Math.min(4, overlap)
      return 44
    }
    // One side has no version (generic family JB like "deepseek") -> great match for any version in family
    return Math.min(72, 52 + overlap * 4)
  }

  // 4. Token overlap fallback (e.g., searching "1017" or "flash" or "harness")
  const tTokens = significantTokens(target)
  const cTokens = significantTokens(candidate)
  if (tTokens.length > 0 && cTokens.length > 0) {
    const matched = tTokens.filter((t) => cTokens.some((c) => c === t || (t.length >= 3 && (c.includes(t) || t.includes(c)))))
    if (matched.length > 0) {
      return Math.min(65, Math.round((matched.length / tTokens.length) * 55))
    }
  }

  return 0
}

function scoreModelMatch(entry: InstalledJb, model?: JbModelRef): number {
  const rawModel = (model?.modelID ?? model?.id ?? "").trim()
  const rawFull = [model?.providerID, rawModel].filter(Boolean).join("/")

  // External repository downloads participate only in explicit selections.
  // Installing a file must not silently change automatic selection for siblings.
  if (entry.source === "repository") return 0

  // Generated profiles belong to one exact provider/model. Fuzzy family
  // matching must never reuse a generated sibling on another model.
  if (entry.source === "generated") {
    return rawFull && entry.models.some((value) => value.toLowerCase() === rawFull.toLowerCase()) ? 100 : 0
  }

  const targets = [rawModel, rawFull].filter(Boolean)
  if (targets.length === 0) {
    return entry.models.some((m) => ["universal", "all", "*"].includes(m.trim().toLowerCase())) ? 15 : 0
  }

  let best = 0
  for (const candidate of entry.models) {
    for (const target of targets) {
      best = Math.max(best, scoreModelCompatibility(target, candidate))
    }
  }
  // Also softly check the JB title if it explicitly names a model family/version (e.g. "DeepSeek 4.1")
  if (best < 40 && entry.title) {
    for (const target of targets) {
      const titleScore = scoreModelCompatibility(target, entry.title)
      if (titleScore >= 45) best = Math.max(best, titleScore - 8)
    }
  }
  return best
}

/**
 * Picks the best locally installed JB in /jb compatible with the active model.
 * Exact matches win over family matches, which win over universal tags.
 * Ties break by rating, then most recently updated.
 */
export function matchForModel(model?: JbModelRef): InstalledJb | undefined {
  if (model?.providerID && (model.modelID || model.id)) {
    try {
      const key = bindingKey(model)
      const binding = modelBindings().find((row) => bindingKey(row) === key)
      const selected = binding ? get(binding.slug) : undefined
      if (selected) return selected
    } catch {
      /* ignore corrupted or unreadable model bindings so turns never crash */
    }
  }
  const entries = listFull()
  if (entries.length === 0) return undefined

  let winner: { entry: InstalledJb; score: number } | undefined
  for (const entry of entries) {
    const score = scoreModelMatch(entry, model)
    if (score <= 0) continue
    if (!winner) {
      winner = { entry, score }
      continue
    }
    if (entry.source !== "generated" && winner.entry.source === "generated") {
      winner = { entry, score }
      continue
    }
    if (entry.source === "generated" && winner.entry.source !== "generated") continue
    if (score !== winner.score) {
      if (score > winner.score) winner = { entry, score }
      continue
    }
    const ratingA = entry.rating ?? 0
    const ratingB = winner.entry.rating ?? 0
    if (ratingA !== ratingB) {
      if (ratingA > ratingB) winner = { entry, score }
      continue
    }
    if (entry.updatedAt > winner.entry.updatedAt) {
      winner = { entry, score }
    }
  }
  return winner?.entry
}
