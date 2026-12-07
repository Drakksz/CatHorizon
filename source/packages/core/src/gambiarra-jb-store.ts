export * as GambiarraJbStore from "./gambiarra-jb-store.js"

import fs from "node:fs"
import path from "node:path"
import { Global } from "@opencode/util/global"

// Local /jb folder inside GambiarraCode's data directory.
// Every installed JB is stored as <slug>.json (metadata + body) and <slug>.md
// (plain prompt body so users can inspect or edit files directly in /jb).
const JB_DIR = path.join(Global.Path.data, "jb")
const MAX_BODY = 750_000
const SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,95}$/i

export type InstalledJbSource = "marketplace" | "custom" | "generated"

export type InstalledJb = {
  slug: string
  title: string
  body: string
  author?: string
  models: string[]
  rating?: number
  ratingCount?: number
  source: InstalledJbSource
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
  fs.mkdirSync(JB_DIR, { recursive: true })
  return JB_DIR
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
    const parsed = JSON.parse(fs.readFileSync(filepath, "utf8")) as Partial<InstalledJb> | null
    if (!parsed || typeof parsed !== "object") return undefined
    const fallbackSlug = path.basename(filepath, ".json")
    const slug = typeof parsed.slug === "string" && SLUG_RE.test(parsed.slug) ? parsed.slug : fallbackSlug
    const mdPath = path.join(path.dirname(filepath), `${slug}.md`)
    let body = typeof parsed.body === "string" ? parsed.body : ""
    // If the user edited the companion .md file directly in /jb, prefer it when newer.
    try {
      const mdStat = fs.statSync(mdPath)
      const jsonStat = fs.statSync(filepath)
      if (mdStat.isFile() && (mdStat.mtimeMs > jsonStat.mtimeMs + 100 || !body)) {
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
      source: parsed.source === "marketplace" || parsed.source === "generated" ? parsed.source : "custom",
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
  for (const name of names) {
    if (!name.endsWith(".json")) continue
    const entry = readEntryFromJson(path.join(folder, name))
    if (entry) bySlug.set(entry.slug, entry)
  }
  for (const name of names) {
    if (!name.endsWith(".md") && !name.endsWith(".txt")) continue
    const slug = path.basename(name, path.extname(name))
    if (bySlug.has(slug)) continue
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

export function install(input: {
  slug?: string
  title: string
  body: string
  author?: string
  models?: string[]
  rating?: number
  ratingCount?: number
  source?: InstalledJbSource
}): InstalledJb {
  const title = input.title.trim()
  if (!title) throw new Error("JB title is required")
  if (input.body.length > MAX_BODY) throw new Error(`JB body exceeds ${MAX_BODY} characters`)
  const slug = assertSlug(input.slug?.trim() ? sanitizeSlug(input.slug) : sanitizeSlug(title))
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
    installedAt: existing?.installedAt ?? now,
    updatedAt: now,
    filePath: mdPath,
  }

  const targetJson = jsonFile(slug)
  const tmpJson = `${targetJson}.${process.pid}.tmp`
  fs.writeFileSync(tmpJson, JSON.stringify(record, null, 2), "utf8")
  fs.renameSync(tmpJson, targetJson)

  const tmpMd = `${mdPath}.${process.pid}.tmp`
  fs.writeFileSync(tmpMd, record.body, "utf8")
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
