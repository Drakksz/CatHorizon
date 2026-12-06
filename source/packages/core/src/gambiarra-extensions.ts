export * as GambiarraExtensions from "./gambiarra-extensions.js"

import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { applyEdits, modify, parse, type ParseError } from "jsonc-parser"
import { Global } from "@opencode/util/global"

const CONFIG_NAMES = ["opencode.json", "opencode.jsonc"] as const
const NAME_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/i

export type ManagedMcpRecord =
  | {
      name: string
      type: "local"
      command: string[]
      cwd?: string
      environment?: Record<string, string>
      disabled?: boolean
    }
  | {
      name: string
      type: "remote"
      url: string
      headers?: Record<string, string>
      disabled?: boolean
    }

export type ManagedPluginRecord = {
  package: string
  options?: Record<string, unknown>
}

export type ManagedSkillRecord = {
  slug: string
  name: string
  description: string
  content: string
  filePath: string
}

type DeletedRegistry = {
  mcps: string[]
  plugins: string[]
  skills: string[]
}

let cachedRegistry: { mtimeMs: number; mcps: Set<string>; plugins: Set<string>; skills: Set<string> } | undefined

export function deletedRegistryPath(): string {
  return path.join(Global.Path.config, "larpcode-deleted-extensions.json")
}

function normKey(value: string | undefined): string {
  return (value ?? "").trim().toLowerCase()
}

function normPathKey(value: string | undefined): string {
  const raw = (value ?? "").trim()
  if (!raw) return ""
  return raw.replaceAll("\\", "/").replace(/\/+$/, "").toLowerCase()
}

function pluginCanonicalKeys(raw: string | undefined): string[] {
  const clean = (raw ?? "").trim()
  if (!clean) return []
  const keys = new Set<string>()
  const lower = clean.toLowerCase()
  keys.add(lower)
  keys.add(normPathKey(clean))
  if (lower.startsWith("file://")) {
    keys.add(normPathKey(clean.slice("file://".length).replace(/^\/+([a-z]:)/i, "$1")))
  }
  // Strip trailing version specifier for npm packages (e.g. @scope/pkg@1.2.3 -> @scope/pkg)
  const atIdx = lower.lastIndexOf("@")
  if (atIdx > 0 && !lower.slice(atIdx).includes("/") && !lower.slice(atIdx).includes("\\")) {
    keys.add(lower.slice(0, atIdx))
  }
  const base = path.basename(clean.replaceAll("\\", "/")).replace(/\.(?:[cm]?[jt]sx?)$/i, "").toLowerCase()
  if (base && base !== "index") keys.add(base)
  return Array.from(keys).filter(Boolean)
}

function skillCanonicalKeys(input: {
  slug?: string
  id?: string
  name?: string
  filePath?: string
}): string[] {
  const keys = new Set<string>()
  for (const raw of [input.slug, input.id, input.name]) {
    const k = normKey(raw)
    if (!k) continue
    keys.add(k)
    const slugged = slugifySkill(raw!)
    if (slugged) keys.add(slugged)
    const afterDash = k.includes("--") ? k.slice(k.indexOf("--") + 2) : ""
    if (afterDash) {
      keys.add(afterDash)
      const sluggedAfter = slugifySkill(afterDash)
      if (sluggedAfter) keys.add(sluggedAfter)
    }
  }
  if (input.filePath) {
    const p = normPathKey(input.filePath)
    if (p) {
      keys.add(`path:${p}`)
      const base = path.basename(p)
      if (base.toLowerCase() === "skill.md") {
        const parentDir = normPathKey(path.dirname(input.filePath))
        if (parentDir) {
          keys.add(`path:${parentDir}`)
          const folderName = path.basename(parentDir).toLowerCase()
          if (folderName && folderName !== "skills" && folderName !== "skill") {
            keys.add(folderName)
            const sluggedFolder = slugifySkill(folderName)
            if (sluggedFolder) keys.add(sluggedFolder)
          }
        }
      } else if (base.endsWith(".md")) {
        const stem = base.replace(/\.md$/i, "").toLowerCase()
        if (stem) {
          keys.add(stem)
          const sluggedStem = slugifySkill(stem)
          if (sluggedStem) keys.add(sluggedStem)
        }
      }
    }
  }
  return Array.from(keys).filter(Boolean)
}

function loadDeletedRegistry(): { mcps: Set<string>; plugins: Set<string>; skills: Set<string> } {
  const filepath = deletedRegistryPath()
  try {
    if (!fs.existsSync(filepath)) {
      cachedRegistry = { mtimeMs: 0, mcps: new Set(), plugins: new Set(), skills: new Set() }
      return cachedRegistry
    }
    const stat = fs.statSync(filepath)
    if (cachedRegistry && cachedRegistry.mtimeMs === stat.mtimeMs) {
      return cachedRegistry
    }
    const raw = JSON.parse(fs.readFileSync(filepath, "utf8")) as Partial<DeletedRegistry> | null
    const mcps = new Set<string>(Array.isArray(raw?.mcps) ? raw!.mcps.map((s) => normKey(String(s))).filter(Boolean) : [])
    const plugins = new Set<string>(
      Array.isArray(raw?.plugins) ? raw!.plugins.map((s) => normKey(String(s))).filter(Boolean) : [],
    )
    const skills = new Set<string>(
      Array.isArray(raw?.skills) ? raw!.skills.map((s) => normKey(String(s))).filter(Boolean) : [],
    )
    cachedRegistry = { mtimeMs: stat.mtimeMs, mcps, plugins, skills }
    return cachedRegistry
  } catch {
    return { mcps: new Set(), plugins: new Set(), skills: new Set() }
  }
}

function saveDeletedRegistry(reg: { mcps: Set<string>; plugins: Set<string>; skills: Set<string> }) {
  const filepath = deletedRegistryPath()
  fs.mkdirSync(path.dirname(filepath), { recursive: true })
  const payload: DeletedRegistry = {
    mcps: Array.from(reg.mcps).sort(),
    plugins: Array.from(reg.plugins).sort(),
    skills: Array.from(reg.skills).sort(),
  }
  const tmp = `${filepath}.${process.pid}.tmp`
  fs.writeFileSync(tmp, `${JSON.stringify(payload, null, 2)}\n`, "utf8")
  fs.renameSync(tmp, filepath)
  try {
    const stat = fs.statSync(filepath)
    cachedRegistry = {
      mtimeMs: stat.mtimeMs,
      mcps: new Set(payload.mcps),
      plugins: new Set(payload.plugins),
      skills: new Set(payload.skills),
    }
  } catch {
    cachedRegistry = undefined
  }
}

function touchPrimaryConfig() {
  try {
    const filepath = configFilePath()
    if (fs.existsSync(filepath)) {
      const now = new Date()
      fs.utimesSync(filepath, now, now)
    } else {
      writeRawConfig(filepath, "{}\n")
    }
  } catch {
    /* ignore */
  }
}

export function isMcpDeleted(name: string): boolean {
  const key = normKey(name)
  if (!key) return false
  return loadDeletedRegistry().mcps.has(key)
}

export function markMcpDeleted(name: string): void {
  const key = normKey(name)
  if (!key) return
  const reg = loadDeletedRegistry()
  reg.mcps.add(key)
  saveDeletedRegistry(reg)
}

export function unmarkMcpDeleted(name: string): void {
  const key = normKey(name)
  if (!key) return
  const reg = loadDeletedRegistry()
  if (reg.mcps.delete(key)) {
    saveDeletedRegistry(reg)
  }
}

export function isPluginDeleted(pkgOrTarget: string): boolean {
  const keys = pluginCanonicalKeys(pkgOrTarget)
  if (keys.length === 0) return false
  const reg = loadDeletedRegistry()
  return keys.some((k) => reg.plugins.has(k))
}

export function markPluginDeleted(pkgOrTarget: string): void {
  const keys = pluginCanonicalKeys(pkgOrTarget)
  if (keys.length === 0) return
  const reg = loadDeletedRegistry()
  for (const k of keys) reg.plugins.add(k)
  saveDeletedRegistry(reg)
}

export function unmarkPluginDeleted(pkgOrTarget: string): void {
  const keys = pluginCanonicalKeys(pkgOrTarget)
  if (keys.length === 0) return
  const reg = loadDeletedRegistry()
  let changed = false
  for (const k of keys) {
    if (reg.plugins.delete(k)) changed = true
  }
  if (changed) saveDeletedRegistry(reg)
}

export function isSkillDeleted(idOrSlug?: string, name?: string, filePath?: string): boolean {
  const keys = skillCanonicalKeys({ slug: idOrSlug, id: idOrSlug, name, filePath })
  if (keys.length === 0) return false
  const reg = loadDeletedRegistry()
  return keys.some((k) => reg.skills.has(k))
}

export function markSkillDeleted(input: { slug?: string; id?: string; name?: string; filePath?: string }): void {
  const keys = skillCanonicalKeys(input)
  if (keys.length === 0) return
  const reg = loadDeletedRegistry()
  for (const k of keys) reg.skills.add(k)
  saveDeletedRegistry(reg)
}

export function unmarkSkillDeleted(input: { slug?: string; id?: string; name?: string; filePath?: string }): void {
  const keys = skillCanonicalKeys(input)
  if (keys.length === 0) return
  const reg = loadDeletedRegistry()
  let changed = false
  for (const k of keys) {
    if (reg.skills.delete(k)) changed = true
  }
  if (changed) saveDeletedRegistry(reg)
}

export function configFilePath(): string {
  const dir = Global.Path.config
  for (let i = CONFIG_NAMES.length - 1; i >= 0; i--) {
    const candidate = path.join(dir, CONFIG_NAMES[i]!)
    if (fs.existsSync(candidate)) return candidate
  }
  return path.join(dir, "opencode.jsonc")
}

function allConfigDirs(): string[] {
  const dirs = new Set<string>([Global.Path.config])
  try {
    const homeCfg = path.join(os.homedir(), ".config", "opencode")
    if (fs.existsSync(homeCfg)) dirs.add(homeCfg)
  } catch {
    /* ignore */
  }
  return Array.from(dirs)
}

function allExistingConfigFiles(): string[] {
  const files: string[] = []
  const seen = new Set<string>()
  for (const dir of allConfigDirs()) {
    for (const name of CONFIG_NAMES) {
      const candidate = path.join(dir, name)
      const key = normPathKey(candidate)
      if (!seen.has(key) && fs.existsSync(candidate)) {
        seen.add(key)
        files.push(candidate)
      }
    }
  }
  return files
}

export function skillsDirPath(): string {
  return path.join(Global.Path.config, "skills")
}

function allSkillDirs(): string[] {
  const dirs = new Set<string>([
    path.join(Global.Path.config, "skills"),
    path.join(Global.Path.config, "skill"),
  ])
  try {
    const home = os.homedir()
    for (const candidate of [
      path.join(home, ".config", "opencode", "skills"),
      path.join(home, ".config", "opencode", "skill"),
      path.join(home, ".local", "share", "opencode", "skills"),
      path.join(Global.Path.cache, "skills"),
    ]) {
      if (fs.existsSync(candidate)) dirs.add(candidate)
    }
  } catch {
    /* ignore */
  }
  return Array.from(dirs)
}

function readRawConfig(filepath: string): { text: string; data: Record<string, unknown> } {
  let text = "{}\n"
  try {
    if (fs.existsSync(filepath)) text = fs.readFileSync(filepath, "utf8")
  } catch {
    /* start fresh */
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

function cleanStringRecord(raw: unknown): Record<string, string> | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const key = k.trim()
    if (!key || typeof v !== "string") continue
    out[key] = v
  }
  return Object.keys(out).length > 0 ? out : undefined
}

function parseRawMcpEntry(name: string, raw: unknown): ManagedMcpRecord | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined
  const obj = raw as Record<string, unknown>
  const disabled = obj.disabled === true || obj.enabled === false ? true : undefined
  if ((obj.type === "remote" || (!obj.type && typeof obj.url === "string")) && typeof obj.url === "string") {
    return {
      name,
      type: "remote",
      url: obj.url,
      headers: cleanStringRecord(obj.headers),
      disabled,
    }
  }
  if ((obj.type === "local" || (!obj.type && Array.isArray(obj.command))) && Array.isArray(obj.command)) {
    const command = obj.command.filter((c): c is string => typeof c === "string" && c.trim().length > 0)
    if (command.length > 0) {
      return {
        name,
        type: "local",
        command,
        cwd: typeof obj.cwd === "string" && obj.cwd.trim() ? obj.cwd.trim() : undefined,
        environment: cleanStringRecord(obj.environment ?? obj.env),
        disabled,
      }
    }
  }
  return undefined
}

export function listMcps(): ManagedMcpRecord[] {
  const byName = new Map<string, ManagedMcpRecord>()
  const files = allExistingConfigFiles()
  if (files.length === 0) files.push(configFilePath())

  for (const filepath of files) {
    const { data } = readRawConfig(filepath)
    const mcp = data.mcp
    if (!mcp || typeof mcp !== "object" || Array.isArray(mcp)) continue
    const mcpObj = mcp as Record<string, unknown>

    // Both `mcp.<server>` (legacy/imported format) and `mcp.servers.<server>` (v2 format)
    for (const [key, val] of Object.entries(mcpObj)) {
      if (key === "servers" || key === "timeout") continue
      if (isMcpDeleted(key)) continue
      const parsed = parseRawMcpEntry(key, val)
      if (parsed) byName.set(key, parsed)
    }
    const servers = mcpObj.servers
    if (servers && typeof servers === "object" && !Array.isArray(servers)) {
      for (const [name, raw] of Object.entries(servers as Record<string, unknown>)) {
        if (isMcpDeleted(name)) continue
        const parsed = parseRawMcpEntry(name, raw)
        if (parsed) byName.set(name, parsed)
      }
    }
  }
  return Array.from(byName.values()).sort((a, b) => a.name.localeCompare(b.name))
}

export function saveMcp(input: {
  name: string
  type: "local" | "remote"
  command?: string[]
  cwd?: string
  environment?: Record<string, string>
  url?: string
  headers?: Record<string, string>
  disabled?: boolean
}): ManagedMcpRecord {
  const name = input.name.trim()
  if (!NAME_RE.test(name)) {
    throw new Error("Invalid MCP name. Use letters, numbers, dots, underscores, or hyphens.")
  }

  let entry: Record<string, unknown>
  let saved: ManagedMcpRecord

  if (input.type === "remote") {
    const url = (input.url ?? "").trim()
    if (!url || !URL.canParse(url)) throw new Error("Valid remote MCP URL is required.")
    const headers = cleanStringRecord(input.headers)
    entry = {
      type: "remote",
      url,
      ...(headers ? { headers } : {}),
      ...(input.disabled ? { disabled: true } : {}),
    }
    saved = { name, type: "remote", url, headers, disabled: input.disabled ? true : undefined }
  } else {
    const command = (input.command ?? []).map((s) => s.trim()).filter(Boolean)
    if (command.length === 0)
      throw new Error("Local MCP command is required (e.g. npx -y @modelcontextprotocol/server-filesystem).")
    const cwd = input.cwd?.trim() || undefined
    const environment = cleanStringRecord(input.environment)
    entry = {
      type: "local",
      command,
      ...(cwd ? { cwd } : {}),
      ...(environment ? { environment } : {}),
      ...(input.disabled ? { disabled: true } : {}),
    }
    saved = { name, type: "local", command, cwd, environment, disabled: input.disabled ? true : undefined }
  }

  unmarkMcpDeleted(name)

  const filepath = configFilePath()
  let { text, data } = readRawConfig(filepath)
  const mcpObj = data.mcp && typeof data.mcp === "object" && !Array.isArray(data.mcp) ? (data.mcp as Record<string, unknown>) : undefined
  if (mcpObj && name in mcpObj && name !== "servers") {
    const cleanEdits = modify(text, ["mcp", name], undefined, {
      formattingOptions: { insertSpaces: true, tabSize: 2, eol: "\n" },
    })
    text = applyEdits(text, cleanEdits)
  }
  const edits = modify(text, ["mcp", "servers", name], entry, {
    formattingOptions: { insertSpaces: true, tabSize: 2, eol: "\n" },
  })
  writeRawConfig(filepath, applyEdits(text, edits))
  return saved
}

export function removeMcp(name: string): boolean {
  const trimmed = name.trim()
  if (!trimmed) return false
  markMcpDeleted(trimmed)

  let removedFromFile = false
  for (const filepath of allExistingConfigFiles()) {
    const { text, data } = readRawConfig(filepath)
    const mcpObj =
      data.mcp && typeof data.mcp === "object" && !Array.isArray(data.mcp)
        ? (data.mcp as Record<string, unknown>)
        : undefined
    if (!mcpObj) continue
    let currentText = text
    let modified = false

    const servers =
      mcpObj.servers && typeof mcpObj.servers === "object" && !Array.isArray(mcpObj.servers)
        ? (mcpObj.servers as Record<string, unknown>)
        : undefined
    if (servers) {
      for (const key of Object.keys(servers)) {
        if (key === trimmed || key.toLowerCase() === trimmed.toLowerCase()) {
          const edits = modify(currentText, ["mcp", "servers", key], undefined, {
            formattingOptions: { insertSpaces: true, tabSize: 2, eol: "\n" },
          })
          currentText = applyEdits(currentText, edits)
          modified = true
        }
      }
    }

    for (const key of Object.keys(mcpObj)) {
      if (key === "servers" || key === "timeout") continue
      if (key === trimmed || key.toLowerCase() === trimmed.toLowerCase()) {
        const edits = modify(currentText, ["mcp", key], undefined, {
          formattingOptions: { insertSpaces: true, tabSize: 2, eol: "\n" },
        })
        currentText = applyEdits(currentText, edits)
        modified = true
      }
    }

    if (modified) {
      writeRawConfig(filepath, currentText)
      removedFromFile = true
    }
  }

  if (!removedFromFile) {
    touchPrimaryConfig()
  }
  return true
}

export function listPlugins(): ManagedPluginRecord[] {
  const byPkg = new Map<string, ManagedPluginRecord>()
  for (const filepath of allExistingConfigFiles()) {
    const { data } = readRawConfig(filepath)
    for (const field of ["plugins", "plugin"] as const) {
      const arr = data[field]
      if (!Array.isArray(arr)) continue
      for (const item of arr) {
        if (typeof item === "string" && item.trim()) {
          const pkg = item.trim()
          if (pkg.startsWith("-") || isPluginDeleted(pkg)) continue
          byPkg.set(pkg, { package: pkg })
        } else if (item && typeof item === "object" && !Array.isArray(item)) {
          const obj = item as Record<string, unknown>
          if (typeof obj.package === "string" && obj.package.trim()) {
            const pkg = obj.package.trim()
            if (isPluginDeleted(pkg)) continue
            const options =
              obj.options && typeof obj.options === "object" && !Array.isArray(obj.options)
                ? (obj.options as Record<string, unknown>)
                : undefined
            byPkg.set(pkg, { package: pkg, options })
          }
        }
      }
    }
  }
  return Array.from(byPkg.values())
}

export function savePlugin(input: { package: string; options?: Record<string, unknown> }): ManagedPluginRecord[] {
  const pkg = input.package.trim()
  if (!pkg) throw new Error("Plugin package name or path is required.")
  unmarkPluginDeleted(pkg)

  const filepath = configFilePath()
  const { text, data } = readRawConfig(filepath)
  const existing = [
    ...(Array.isArray(data.plugins) ? data.plugins : []),
    ...(Array.isArray(data.plugin) ? data.plugin : []),
  ]
  const filtered = existing.filter((item) => {
    if (typeof item === "string") return item.trim() !== pkg && item.trim() !== `-${pkg}`
    if (item && typeof item === "object" && !Array.isArray(item)) {
      return (item as Record<string, unknown>).package !== pkg
    }
    return true
  })
  const entry =
    input.options && Object.keys(input.options).length > 0 ? { package: pkg, options: input.options } : pkg
  filtered.push(entry)
  let nextText = text
  if (Array.isArray(data.plugin)) {
    const cleanPlugin = modify(nextText, ["plugin"], undefined, {
      formattingOptions: { insertSpaces: true, tabSize: 2, eol: "\n" },
    })
    nextText = applyEdits(nextText, cleanPlugin)
  }
  const edits = modify(nextText, ["plugins"], filtered, {
    formattingOptions: { insertSpaces: true, tabSize: 2, eol: "\n" },
  })
  writeRawConfig(filepath, applyEdits(nextText, edits))
  return listPlugins()
}

export function removePlugin(pkg: string): boolean {
  const trimmed = pkg.trim()
  if (!trimmed) return false
  markPluginDeleted(trimmed)
  const targetKeys = new Set(pluginCanonicalKeys(trimmed))

  const matchesTarget = (spec: string) => {
    const clean = spec.trim().replace(/^-/, "")
    if (!clean) return false
    return pluginCanonicalKeys(clean).some((k) => targetKeys.has(k))
  }

  let removedAny = false
  for (const filepath of allExistingConfigFiles()) {
    const { text, data } = readRawConfig(filepath)
    let currentText = text
    let modified = false

    for (const field of ["plugins", "plugin"] as const) {
      const arr = data[field]
      if (!Array.isArray(arr)) continue
      const next = arr.filter((item) => {
        if (typeof item === "string") return !matchesTarget(item)
        if (item && typeof item === "object" && !Array.isArray(item)) {
          const itemPkg = (item as Record<string, unknown>).package
          if (typeof itemPkg === "string") return !matchesTarget(itemPkg)
        }
        return true
      })
      if (next.length !== arr.length) {
        const edits = modify(currentText, [field], next.length > 0 ? next : undefined, {
          formattingOptions: { insertSpaces: true, tabSize: 2, eol: "\n" },
        })
        currentText = applyEdits(currentText, edits)
        modified = true
      }
    }

    if (modified) {
      writeRawConfig(filepath, currentText)
      removedAny = true
    }
  }

  // Also check auto-discovered `{plugin,plugins}` directories under config roots
  for (const cfgDir of allConfigDirs()) {
    for (const sub of ["plugin", "plugins"]) {
      const pluginRoot = path.join(cfgDir, sub)
      if (!fs.existsSync(pluginRoot)) continue
      try {
        for (const entry of fs.readdirSync(pluginRoot, { withFileTypes: true })) {
          const full = path.join(pluginRoot, entry.name)
          if (matchesTarget(entry.name) || matchesTarget(full)) {
            fs.rmSync(full, { recursive: true, force: true })
            removedAny = true
          }
        }
      } catch {
        /* ignore */
      }
    }
  }

  if (!removedAny) {
    touchPrimaryConfig()
  }
  return true
}

function slugifySkill(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64)
}

function parseSkillMarkdown(raw: string, fallbackSlug: string): { name: string; description: string; content: string } {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/)
  if (!match) return { name: fallbackSlug, description: "", content: raw.trim() }
  const fm = match[1] ?? ""
  const body = (match[2] ?? "").trim()
  const nameMatch = fm.match(/^name:\s*(.+)$/m)
  const descMatch = fm.match(/^description:\s*(.+)$/m)
  const unquote = (s?: string) => (s ?? "").trim().replace(/^["']|["']$/g, "")
  return {
    name: unquote(nameMatch?.[1]) || fallbackSlug,
    description: unquote(descMatch?.[1]),
    content: body,
  }
}

export function listSkills(): ManagedSkillRecord[] {
  const bySlug = new Map<string, ManagedSkillRecord>()
  for (const root of allSkillDirs()) {
    if (!fs.existsSync(root)) continue
    try {
      for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
        if (entry.name.startsWith(".")) continue
        if (entry.isDirectory()) {
          const filePath = path.join(root, entry.name, "SKILL.md")
          if (!fs.existsSync(filePath)) continue
          const raw = fs.readFileSync(filePath, "utf8")
          const parsed = parseSkillMarkdown(raw, entry.name)
          if (isSkillDeleted(entry.name, parsed.name, filePath)) continue
          if (!bySlug.has(entry.name)) {
            bySlug.set(entry.name, { slug: entry.name, ...parsed, filePath })
          }
        } else if (entry.isFile() && entry.name.endsWith(".md")) {
          const slug = entry.name.replace(/\.md$/i, "")
          const filePath = path.join(root, entry.name)
          const raw = fs.readFileSync(filePath, "utf8")
          const parsed = parseSkillMarkdown(raw, slug)
          if (isSkillDeleted(slug, parsed.name, filePath)) continue
          if (!bySlug.has(slug)) {
            bySlug.set(slug, { slug, ...parsed, filePath })
          }
        }
      }
    } catch {
      /* ignore unreadable dir */
    }
  }
  return Array.from(bySlug.values()).sort((a, b) => a.name.localeCompare(b.name))
}

export function saveSkill(input: {
  slug?: string
  name: string
  description?: string
  content: string
}): ManagedSkillRecord {
  const name = input.name.trim()
  if (!name) throw new Error("Skill name is required.")
  const slug = slugifySkill(input.slug?.trim() || name)
  if (!slug || !NAME_RE.test(slug)) throw new Error("Invalid skill identifier.")
  const content = input.content.trim()
  if (!content) throw new Error("Skill instructions are required.")
  const derivedDesc =
    content
      .split(/\r?\n/)
      .map((line) => line.replace(/^#+\s*/, "").trim())
      .find((line) => line.length > 0)
      ?.slice(0, 160) || `Specialized instructions for ${name}`
  const description = (input.description ?? "").trim() || derivedDesc

  const skillDir = path.join(skillsDirPath(), slug)
  fs.mkdirSync(skillDir, { recursive: true })
  const filePath = path.join(skillDir, "SKILL.md")
  unmarkSkillDeleted({ slug, id: slug, name, filePath })

  const escapeYaml = (v: string) => JSON.stringify(v)
  const markdown = [
    "---",
    `name: ${escapeYaml(name)}`,
    `description: ${escapeYaml(description)}`,
    "---",
    "",
    content,
    "",
  ].join("\n")
  fs.writeFileSync(filePath, markdown, "utf8")
  touchPrimaryConfig()
  return { slug, name, description, content, filePath }
}

export function removeSkill(
  input: string | { slug?: string; id?: string; name?: string; filePath?: string },
): boolean {
  const spec = typeof input === "string" ? { slug: input, id: input, name: input } : input
  const rawSlug = (spec.slug ?? spec.id ?? spec.name ?? "").trim()
  if (!rawSlug && !spec.filePath) return false

  markSkillDeleted(spec)
  const targetKeys = new Set(skillCanonicalKeys(spec))

  let removed = false

  const tryRemoveSkillFileOrDir = (filePath: string, folderOrSlug: string, parsedName?: string) => {
    const candidateKeys = skillCanonicalKeys({ slug: folderOrSlug, name: parsedName, filePath })
    if (!candidateKeys.some((k) => targetKeys.has(k))) return false
    markSkillDeleted({ slug: folderOrSlug, id: parsedName, name: parsedName, filePath })
    try {
      if (path.basename(filePath).toLowerCase() === "skill.md") {
        const parentDir = path.dirname(filePath)
        fs.rmSync(parentDir, { recursive: true, force: true })
      } else {
        fs.rmSync(filePath, { force: true })
      }
      return true
    } catch {
      return false
    }
  }

  // 1. If an explicit filePath was passed and exists on disk, remove it directly
  if (spec.filePath && !spec.filePath.startsWith("skill://") && fs.existsSync(spec.filePath)) {
    try {
      const stat = fs.statSync(spec.filePath)
      if (stat.isDirectory()) {
        fs.rmSync(spec.filePath, { recursive: true, force: true })
        removed = true
      } else if (stat.isFile()) {
        if (path.basename(spec.filePath).toLowerCase() === "skill.md") {
          fs.rmSync(path.dirname(spec.filePath), { recursive: true, force: true })
        } else {
          fs.rmSync(spec.filePath, { force: true })
        }
        removed = true
      }
    } catch {
      /* ignore */
    }
  }

  // 2. Scan all skill roots (including compatibility/cache roots) and remove any matching folder or .md file
  const roots = new Set<string>(allSkillDirs())
  try {
    const home = os.homedir()
    for (const compat of [path.join(home, ".claude", "skills"), path.join(home, ".agents", "skills")]) {
      if (fs.existsSync(compat)) roots.add(compat)
    }
  } catch {
    /* ignore */
  }

  for (const root of roots) {
    if (!fs.existsSync(root)) continue
    try {
      for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
        if (entry.name.startsWith(".")) continue
        const full = path.join(root, entry.name)
        if (entry.isDirectory()) {
          const skillMd = path.join(full, "SKILL.md")
          if (fs.existsSync(skillMd)) {
            let parsedName: string | undefined
            try {
              parsedName = parseSkillMarkdown(fs.readFileSync(skillMd, "utf8"), entry.name).name
            } catch {
              /* ignore */
            }
            if (tryRemoveSkillFileOrDir(skillMd, entry.name, parsedName)) {
              removed = true
            }
          } else {
            // Check nested 1-level (e.g. URL skill cache <hash>/<skillName>/SKILL.md)
            try {
              for (const sub of fs.readdirSync(full, { withFileTypes: true })) {
                if (!sub.isDirectory()) continue
                const nestedMd = path.join(full, sub.name, "SKILL.md")
                if (!fs.existsSync(nestedMd)) continue
                let parsedName: string | undefined
                try {
                  parsedName = parseSkillMarkdown(fs.readFileSync(nestedMd, "utf8"), sub.name).name
                } catch {
                  /* ignore */
                }
                if (tryRemoveSkillFileOrDir(nestedMd, sub.name, parsedName)) {
                  removed = true
                }
              }
            } catch {
              /* ignore */
            }
          }
        } else if (entry.isFile() && entry.name.endsWith(".md")) {
          const stem = entry.name.replace(/\.md$/i, "")
          let parsedName: string | undefined
          try {
            parsedName = parseSkillMarkdown(fs.readFileSync(full, "utf8"), stem).name
          } catch {
            /* ignore */
          }
          if (tryRemoveSkillFileOrDir(full, stem, parsedName)) {
            removed = true
          }
        }
      }
    } catch {
      /* ignore */
    }
  }

  touchPrimaryConfig()
  return removed || true
}

export function getAll() {
  return {
    configPath: configFilePath(),
    skillsDir: skillsDirPath(),
    mcps: listMcps(),
    plugins: listPlugins(),
    skills: listSkills(),
  }
}
