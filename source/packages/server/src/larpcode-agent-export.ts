import { createHash } from "node:crypto"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"
import { GambiarraExtensions } from "@opencode/core/gambiarra-extensions"
import { Global } from "@opencode/util/global"

export type ExportCategory = "skills" | "plugins" | "mcps" | "conversations" | "apiKeys"

export type AgentSourceInfo = {
  id: string
  name: string
  detected: boolean
  paths: string[]
  counts: Record<ExportCategory, number>
}

export type ExportRequest = {
  agents: string[]
  categories: ExportCategory[]
  directory?: string
}

export type ExportResult = {
  ok: true
  imported: Record<ExportCategory, number>
  details: Array<{ agent: string; name: string; imported: Record<ExportCategory, number> }>
  errors: string[]
}

type AgentDef = {
  id: string
  name: string
  roots: (home: string, appData: string) => string[]
  mcpFiles: (home: string, appData: string) => string[]
  skillDirs: (home: string, appData: string) => string[]
  pluginFiles: (home: string, appData: string) => string[]
  keyFiles: (home: string, appData: string) => string[]
}

const AGENTS: readonly AgentDef[] = [
  {
    id: "opencode",
    name: "OpenCode",
    roots: (home, appData) => [
      path.join(home, ".local", "share", "opencode"),
      path.join(home, ".config", "opencode"),
      path.join(appData, "ai.opencode.desktop", "xdg", "data", "opencode"),
    ],
    mcpFiles: (home) => [path.join(home, ".config", "opencode", "opencode.jsonc"), path.join(home, ".config", "opencode", "opencode.json")],
    skillDirs: (home) => [
      path.join(home, ".config", "opencode", "skills"),
      path.join(home, ".local", "share", "opencode", "skills"),
    ],
    pluginFiles: (home) => [path.join(home, ".config", "opencode", "opencode.jsonc"), path.join(home, ".config", "opencode", "opencode.json")],
    keyFiles: (home, appData) => [
      path.join(home, ".local", "share", "opencode", "auth.json"),
      path.join(appData, "ai.opencode.desktop", "xdg", "data", "opencode", "auth.json"),
    ],
  },
  {
    id: "antigravity",
    name: "Antigravity",
    roots: (home) => [path.join(home, ".gemini", "antigravity")],
    mcpFiles: (home) => [path.join(home, ".gemini", "antigravity", "mcp_config.json")],
    skillDirs: (home) => [
      path.join(home, ".gemini", "antigravity", "skills"),
      path.join(home, ".gemini", "antigravity", "builtin", "skills"),
    ],
    pluginFiles: (home) => [path.join(home, ".gemini", "antigravity", "plugins.json")],
    keyFiles: (home) => [path.join(home, ".gemini", "antigravity", ".env")],
  },
  {
    id: "claude-code",
    name: "Claude Code",
    roots: (home) => [path.join(home, ".claude"), path.join(home, ".claude.json")],
    mcpFiles: (home) => [path.join(home, ".claude.json"), path.join(home, ".claude", "settings.json")],
    skillDirs: (home) => [path.join(home, ".claude", "skills"), path.join(home, ".claude", "commands")],
    pluginFiles: (home) => [path.join(home, ".claude", "settings.json")],
    keyFiles: (home) => [path.join(home, ".claude", "settings.json")],
  },
  {
    id: "cursor",
    name: "Cursor",
    roots: (home, appData) => [path.join(home, ".cursor"), path.join(appData, "Cursor", "User")],
    mcpFiles: (home) => [path.join(home, ".cursor", "mcp.json")],
    skillDirs: (home) => [path.join(home, ".cursor", "skills"), path.join(home, ".cursor", "rules")],
    pluginFiles: () => [],
    keyFiles: () => [],
  },
  {
    id: "codex",
    name: "Codex",
    roots: (home) => [path.join(home, ".codex")],
    mcpFiles: (home) => [path.join(home, ".codex", "mcp.json"), path.join(home, ".codex", "config.json")],
    skillDirs: (home) => [path.join(home, ".codex", "skills")],
    pluginFiles: () => [],
    keyFiles: (home) => [path.join(home, ".codex", "auth.json")],
  },
  {
    id: "gemini-cli",
    name: "Gemini CLI",
    roots: (home) => [path.join(home, ".gemini", "settings.json"), path.join(home, ".gemini", "tmp")],
    mcpFiles: (home) => [path.join(home, ".gemini", "settings.json")],
    skillDirs: (home) => [path.join(home, ".gemini", "skills")],
    pluginFiles: () => [],
    keyFiles: (home) => [path.join(home, ".gemini", ".env"), path.join(home, ".gemini", "settings.json")],
  },
  {
    id: "windsurf",
    name: "Windsurf",
    roots: (home) => [path.join(home, ".codeium", "windsurf")],
    mcpFiles: (home) => [path.join(home, ".codeium", "windsurf", "mcp_config.json")],
    skillDirs: (home) => [path.join(home, ".codeium", "windsurf", "skills"), path.join(home, ".codeium", "windsurf", "memories")],
    pluginFiles: () => [],
    keyFiles: () => [],
  },
  {
    id: "hermes",
    name: "Hermes",
    roots: (home) => [path.join(home, ".hermes")],
    mcpFiles: (home) => [path.join(home, ".hermes", "mcp.json"), path.join(home, ".hermes", "config.json")],
    skillDirs: (home) => [path.join(home, ".hermes", "skills")],
    pluginFiles: (home) => [path.join(home, ".hermes", "plugins.json")],
    keyFiles: (home) => [path.join(home, ".hermes", ".env"), path.join(home, ".hermes", "config.json")],
  },
  {
    id: "deepseek-harness",
    name: "DeepSeek Harness",
    roots: (home, appData) => [
      path.join(home, ".dsh"),
      path.join(appData, "@deepseek-ai"),
      path.join(home, ".deepseek"),
      path.join(home, ".deepseek-harness"),
    ],
    mcpFiles: (home) => [
      path.join(home, ".deepseek", "mcp.json"),
      path.join(home, ".deepseek-harness", "mcp.json"),
    ],
    skillDirs: (home) => [
      path.join(home, ".dsh", "skills"),
      path.join(home, ".deepseek", "skills"),
      path.join(home, ".deepseek-harness", "skills"),
    ],
    pluginFiles: (home) => [
      path.join(home, ".deepseek-harness", "plugins.json"),
    ],
    keyFiles: (home) => [
      path.join(home, ".dsh", ".credentials.yaml"),
      path.join(home, ".deepseek", "config.json"),
      path.join(home, ".deepseek-harness", ".env"),
    ],
  },
  {
    id: "cline",
    name: "Cline / Roo Code",
    roots: (_home, appData) => [
      path.join(appData, "Code", "User", "globalStorage", "saoudrizwan.claude-dev"),
      path.join(appData, "Code", "User", "globalStorage", "rooveterinaryinc.roo-cline"),
    ],
    mcpFiles: (_home, appData) => [
      path.join(appData, "Code", "User", "globalStorage", "saoudrizwan.claude-dev", "settings", "cline_mcp_settings.json"),
      path.join(appData, "Code", "User", "globalStorage", "rooveterinaryinc.roo-cline", "settings", "mcp_settings.json"),
    ],
    skillDirs: () => [],
    pluginFiles: () => [],
    keyFiles: () => [],
  },
]

function stripJsonc(text: string): string {
  return text
    .replace(/\\"|"(?:\\"|[^"])*"|(\/\/.*|\/\*[\s\S]*?\*\/)/g, (m, g) => (g ? "" : m))
    .replace(/,\s*([\]}])/g, "$1")
}

function safeReadJson(file: string): Record<string, unknown> | undefined {
  try {
    if (!fs.existsSync(file)) return undefined
    const text = fs.readFileSync(file, "utf8")
    const parsed = JSON.parse(stripJsonc(text)) as unknown
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
  } catch {
    /* ignore unreadable json */
  }
  return undefined
}

function listSkillFolders(dirs: string[]): Array<{ name: string; dir: string }> {
  const found: Array<{ name: string; dir: string }> = []
  for (const root of dirs) {
    if (!fs.existsSync(root)) continue
    try {
      for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue
        const full = path.join(root, entry.name)
        if (fs.existsSync(path.join(full, "SKILL.md"))) {
          found.push({ name: entry.name, dir: full })
        }
      }
    } catch {
      /* ignore */
    }
  }
  return found
}

function extractCompatibleMcps(files: string[]): Record<string, Record<string, unknown>> {
  const out: Record<string, Record<string, unknown>> = {}
  for (const file of files) {
    const obj = safeReadJson(file)
    if (!obj) continue
    const mcpMap =
      (obj.mcpServers && typeof obj.mcpServers === "object" && !Array.isArray(obj.mcpServers)
        ? (obj.mcpServers as Record<string, unknown>)
        : undefined) ??
      (obj.mcp && typeof obj.mcp === "object" && !Array.isArray(obj.mcp)
        ? (obj.mcp as Record<string, unknown>)
        : undefined)
    if (!mcpMap) continue
    for (const [name, rawCfg] of Object.entries(mcpMap)) {
      if (!rawCfg || typeof rawCfg !== "object" || Array.isArray(rawCfg)) continue
      const cfg = rawCfg as Record<string, unknown>
      if (typeof cfg.command === "string") {
        const args = Array.isArray(cfg.args) ? cfg.args.map(String) : []
        out[name] = {
          type: "local",
          command: [cfg.command, ...args],
          ...(cfg.env && typeof cfg.env === "object" ? { environment: cfg.env } : {}),
          enabled: cfg.disabled === true ? false : true,
        }
      } else if (Array.isArray(cfg.command)) {
        out[name] = {
          type: "local",
          command: cfg.command.map(String),
          ...(cfg.environment && typeof cfg.environment === "object" ? { environment: cfg.environment } : {}),
          enabled: cfg.enabled === false ? false : true,
        }
      } else if (typeof cfg.url === "string" || typeof cfg.serverUrl === "string") {
        out[name] = {
          type: "remote",
          url: String(cfg.url ?? cfg.serverUrl),
          ...(cfg.headers && typeof cfg.headers === "object" ? { headers: cfg.headers } : {}),
          enabled: cfg.disabled === true ? false : true,
        }
      }
    }
  }
  return out
}

function isCompatibleOpenCodePlugin(spec: string): boolean {
  const s = spec.trim()
  if (!s || /\s/.test(s)) return false
  if (/^(file:\/\/|\.|\/|[a-z]:\\)/i.test(s)) return true
  if (s.startsWith("@deepseek-ai/dsh-")) return false
  // Scoped npm package (@scope/name) or unscoped opencode plugin package — never 3-part model refs
  if (/^@[a-z0-9_.-]+\/[a-z0-9_.-]+(?:@[^\s/]+)?$/i.test(s)) {
    return /opencode|plugin/i.test(s)
  }
  if (/^[a-z0-9_.-]+(?:@[^\s/]+)?$/i.test(s)) {
    return /opencode|plugin/i.test(s)
  }
  return false
}

export function sanitizeConfiguredPlugins(): number {
  const cfgPath = targetConfigPath()
  const cfgObj = safeReadJson(cfgPath)
  if (!cfgObj || !Array.isArray(cfgObj.plugin)) return 0
  const cleaned = cfgObj.plugin.map(String).filter(isCompatibleOpenCodePlugin)
  const removed = cfgObj.plugin.length - cleaned.length
  if (removed > 0) {
    if (cleaned.length > 0) cfgObj.plugin = cleaned
    else delete cfgObj.plugin
    fs.mkdirSync(path.dirname(cfgPath), { recursive: true })
    const tmp = `${cfgPath}.${process.pid}.tmp`
    fs.writeFileSync(tmp, `${JSON.stringify(cfgObj, null, 2)}\n`, "utf8")
    fs.renameSync(tmp, cfgPath)
  }
  return removed
}

function extractPlugins(files: string[]): string[] {
  const out = new Set<string>()
  for (const file of files) {
    if (file.endsWith(".yml") || file.endsWith(".yaml")) continue
    const obj = safeReadJson(file)
    if (!obj) continue
    if (Array.isArray(obj.plugin)) {
      for (const item of obj.plugin) if (typeof item === "string" && isCompatibleOpenCodePlugin(item)) out.add(item.trim())
    }
    if (Array.isArray(obj.plugins)) {
      for (const item of obj.plugins) if (typeof item === "string" && isCompatibleOpenCodePlugin(item)) out.add(item.trim())
    }
  }
  return Array.from(out)
}

function extractApiKeys(files: string[]): Array<{ provider: string; key: string }> {
  const out: Array<{ provider: string; key: string }> = []
  const seen = new Set<string>()
  const push = (provider: string, key: string) => {
    const clean = key.trim()
    if (!clean || clean.length < 8 || seen.has(`${provider}:${clean}`)) return
    seen.add(`${provider}:${clean}`)
    out.push({ provider, key: clean })
  }

  for (const file of files) {
    if (!fs.existsSync(file)) continue
    if (file.endsWith(".env")) {
      try {
        const lines = fs.readFileSync(file, "utf8").split(/\r?\n/)
        for (const line of lines) {
          const m = line.match(/^\s*([A-Z0-9_]+_API_KEY)\s*=\s*["']?([^"'\s#]+)["']?/)
          if (!m) continue
          const prov = m[1]!.replace(/_API_KEY$/, "").toLowerCase()
          push(prov, m[2]!)
        }
      } catch {
        /* ignore */
      }
      continue
    }
    if (file.endsWith(".yaml") || file.endsWith(".yml")) {
      try {
        const lines = fs.readFileSync(file, "utf8").split(/\r?\n/)
        for (const line of lines) {
          const m = line.match(/^\s*([A-Z0-9_]+_(?:API_KEY|KEY|TOKEN))\s*:\s*["']?([^"'\s#]+)["']?/)
          if (!m) continue
          const prov = m[1]!.replace(/_(?:API_KEY|KEY|TOKEN)$/, "").toLowerCase()
          push(prov, m[2]!)
        }
      } catch {
        /* ignore */
      }
      continue
    }
    const obj = safeReadJson(file)
    if (!obj) continue
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === "string" && /key|token/i.test(k)) {
        const prov = k.replace(/(_?api_?key|_?token)$/i, "").toLowerCase() || "custom"
        push(prov, v)
      } else if (v && typeof v === "object" && !Array.isArray(v)) {
        const nested = v as Record<string, unknown>
        if (typeof nested.key === "string") push(k.toLowerCase(), nested.key)
        if (typeof nested.apiKey === "string") push(k.toLowerCase(), nested.apiKey)
      }
    }
  }
  return out
}

type ImportedConversation = {
  sourceId: string
  title: string
  timeCreated?: number
  timeUpdated?: number
  messages: Array<{ role: "user" | "assistant"; text: string }>
}

function extractAntigravityConversations(home: string): ImportedConversation[] {
  const brainDir = path.join(home, ".gemini", "antigravity", "brain")
  if (!fs.existsSync(brainDir)) return []
  const convs: ImportedConversation[] = []
  try {
    for (const entry of fs.readdirSync(brainDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue
      const transcript = path.join(brainDir, entry.name, ".system_generated", "logs", "transcript.jsonl")
      if (!fs.existsSync(transcript)) continue
      const st = fs.statSync(transcript)
      const msgs: Array<{ role: "user" | "assistant"; text: string }> = []
      let firstTs: number | undefined
      const lines = fs.readFileSync(transcript, "utf8").split(/\r?\n/).slice(0, 80)
      for (const line of lines) {
        if (!line.trim()) continue
        try {
          const obj = JSON.parse(line) as { type?: string; content?: string; created_at?: string }
          if (!firstTs && typeof obj.created_at === "string") {
            const parsed = Date.parse(obj.created_at)
            if (Number.isFinite(parsed)) firstTs = parsed
          }
          if (obj.type === "USER_INPUT" && typeof obj.content === "string" && obj.content.trim()) {
            msgs.push({ role: "user", text: obj.content.slice(0, 6000) })
          } else if (obj.type === "PLANNER_RESPONSE" && typeof obj.content === "string" && obj.content.trim()) {
            msgs.push({ role: "assistant", text: obj.content.slice(0, 6000) })
          }
        } catch {
          /* skip malformed line */
        }
      }
      if (msgs.length > 0) {
        convs.push({
          sourceId: entry.name,
          title: "Conversa",
          timeCreated: firstTs ?? st.birthtimeMs ?? st.mtimeMs,
          timeUpdated: st.mtimeMs,
          messages: msgs,
        })
      }
    }
  } catch {
    /* ignore */
  }
  convs.sort((a, b) => (b.timeUpdated ?? 0) - (a.timeUpdated ?? 0))
  return convs.slice(0, 15)
}

function extractTextFromContent(content: unknown, fallbackText?: unknown): string {
  if (typeof content === "string" && content.trim()) return content.trim()
  if (Array.isArray(content)) {
    const joined = content
      .map((part) => {
        if (!part || typeof part !== "object") return ""
        const p = part as { type?: string; text?: string }
        if ((p.type === "text" || p.type === "input_text" || p.type === "output_text") && typeof p.text === "string") {
          return p.text
        }
        return ""
      })
      .filter(Boolean)
      .join("\n")
      .trim()
    if (joined) return joined
  }
  if (typeof fallbackText === "string" && fallbackText.trim()) return fallbackText.trim()
  return ""
}

function extractOpenCodeConversations(home: string, appData: string): ImportedConversation[] {
  const candidates = [
    path.join(home, ".local", "share", "opencode", "opencode.db"),
    path.join(home, ".local", "share", "opencode", "opencode-local.db"),
    path.join(appData, "ai.opencode.desktop", "xdg", "data", "opencode", "opencode.db"),
  ]
  const convs: ImportedConversation[] = []
  const seenIds = new Set<string>()
  for (const dbPath of candidates) {
    if (!fs.existsSync(dbPath)) continue
    try {
      const db = new DatabaseSync(dbPath, { readOnly: true })
      const tables = new Set(
        (db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>).map(
          (t) => t.name,
        ),
      )

      if (tables.has("session_v2") && tables.has("session_message")) {
        const sessions = db
          .prepare(
            "SELECT id, title, time_created, time_updated FROM session_v2 WHERE time_archived IS NULL AND id NOT LIKE 'ses_exp_%' ORDER BY time_updated DESC LIMIT 50",
          )
          .all() as Array<{ id: string; title: string; time_created: number; time_updated: number }>
        for (const s of sessions) {
          if (seenIds.has(s.id)) continue
          const rows = db
            .prepare("SELECT type, data FROM session_message WHERE session_id = ? ORDER BY seq ASC LIMIT 40")
            .all(s.id) as Array<{ type: string; data: string }>
          const msgs: Array<{ role: "user" | "assistant"; text: string }> = []
          for (const r of rows) {
            if (r.type !== "user" && r.type !== "assistant") continue
            try {
              const parsed = JSON.parse(r.data) as {
                content?: unknown
                text?: unknown
                metadata?: { displayText?: unknown }
              }
              const text = extractTextFromContent(parsed.content ?? parsed.text, parsed.metadata?.displayText)
              if (text) msgs.push({ role: r.type, text: text.slice(0, 6000) })
            } catch {
              /* ignore */
            }
          }
          if (msgs.length > 0) {
            seenIds.add(s.id)
            convs.push({
              sourceId: s.id,
              title: s.title || "Conversa",
              timeCreated: s.time_created,
              timeUpdated: s.time_updated,
              messages: msgs,
            })
          }
        }
      } else if (tables.has("session") && tables.has("message") && tables.has("part")) {
        const sessions = db
          .prepare("SELECT id, title, time_created, time_updated FROM session ORDER BY time_updated DESC LIMIT 20")
          .all() as Array<{ id: string; title: string; time_created?: number; time_updated?: number }>
        for (const s of sessions) {
          if (seenIds.has(s.id)) continue
          const rows = db
            .prepare("SELECT id, data FROM message WHERE session_id = ? ORDER BY time_created ASC LIMIT 40")
            .all(s.id) as Array<{ id: string; data: string }>
          const msgs: Array<{ role: "user" | "assistant"; text: string }> = []
          for (const r of rows) {
            try {
              const m = JSON.parse(r.data) as { role?: string }
              if (m.role !== "user" && m.role !== "assistant") continue
              const parts = db
                .prepare("SELECT data FROM part WHERE message_id = ? ORDER BY time_created ASC")
                .all(r.id) as Array<{ data: string }>
              const text = parts
                .map((p) => {
                  try {
                    const pj = JSON.parse(p.data) as { type?: string; text?: string }
                    return pj.type === "text" && typeof pj.text === "string" ? pj.text : ""
                  } catch {
                    return ""
                  }
                })
                .filter(Boolean)
                .join("\n")
              if (text.trim()) msgs.push({ role: m.role, text: text.slice(0, 6000) })
            } catch {
              /* ignore */
            }
          }
          if (msgs.length > 0) {
            seenIds.add(s.id)
            convs.push({ sourceId: s.id, title: s.title || "Conversa", messages: msgs })
          }
        }
      }
      db.close()
    } catch {
      /* ignore locked/incompatible db */
    }
  }
  return convs.slice(0, 20)
}

function extractDshConversations(home: string): ImportedConversation[] {
  const sessRoot = path.join(home, ".dsh", "sessions")
  if (!fs.existsSync(sessRoot)) return []
  const candidates: Array<{ file: string; id: string; mtimeMs: number }> = []
  try {
    for (const ws of fs.readdirSync(sessRoot, { withFileTypes: true })) {
      if (!ws.isDirectory()) continue
      const wsDir = path.join(sessRoot, ws.name)
      for (const sdir of fs.readdirSync(wsDir, { withFileTypes: true })) {
        if (!sdir.isDirectory()) continue
        const zstd = path.join(wsDir, sdir.name, "session.v4.jsonl.zstd")
        if (fs.existsSync(zstd)) {
          try {
            const st = fs.statSync(zstd)
            candidates.push({ file: zstd, id: sdir.name, mtimeMs: st.mtimeMs })
          } catch {
            /* ignore */
          }
        }
      }
    }
  } catch {
    return []
  }
  candidates.sort((a, b) => b.mtimeMs - a.mtimeMs)
  const convs: ImportedConversation[] = []
  for (const item of candidates.slice(0, 15)) {
    try {
      const raw = Buffer.from(Bun.zstdDecompressSync(fs.readFileSync(item.file))).toString("utf8")
      const msgs: Array<{ role: "user" | "assistant"; text: string }> = []
      let title = "Conversa"
      let createdAt = item.mtimeMs
      for (const line of raw.split(/\r?\n/)) {
        if (!line.trim()) continue
        try {
          const obj = JSON.parse(line) as {
            type?: string
            createdAt?: number
            data?: {
              title?: string
              source?: { kind?: string }
              content?: unknown
              message?: { content?: unknown }
            }
          }
          if (obj.type === "session" && typeof obj.createdAt === "number") {
            createdAt = obj.createdAt
          } else if (obj.type === "session/title" && typeof obj.data?.title === "string" && obj.data.title.trim()) {
            title = obj.data.title.trim()
          } else if (obj.type === "user/message" && obj.data?.source?.kind !== "user-approval") {
            const text = extractTextFromContent(obj.data?.content)
            if (text) msgs.push({ role: "user", text: text.slice(0, 6000) })
          } else if (obj.type === "assistant/message") {
            const text = extractTextFromContent(obj.data?.message?.content)
            if (text) msgs.push({ role: "assistant", text: text.slice(0, 6000) })
          }
          if (msgs.length >= 40) break
        } catch {
          /* skip malformed line */
        }
      }
      if (msgs.length > 0) {
        convs.push({ sourceId: item.id, title, timeCreated: createdAt, timeUpdated: item.mtimeMs, messages: msgs })
      }
    } catch {
      /* ignore corrupt zstd */
    }
  }
  return convs
}

function extractCodexConversations(home: string): ImportedConversation[] {
  const sessRoot = path.join(home, ".codex", "sessions")
  if (!fs.existsSync(sessRoot)) return []
  const files: Array<{ file: string; name: string; mtimeMs: number }> = []
  const walk = (dir: string) => {
    try {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name)
        if (e.isDirectory()) walk(full)
        else if (e.isFile() && e.name.endsWith(".jsonl")) {
          try {
            files.push({ file: full, name: e.name, mtimeMs: fs.statSync(full).mtimeMs })
          } catch {
            /* ignore */
          }
        }
      }
    } catch {
      /* ignore */
    }
  }
  walk(sessRoot)
  files.sort((a, b) => b.mtimeMs - a.mtimeMs)
  const convs: ImportedConversation[] = []
  for (const item of files.slice(0, 15)) {
    try {
      const raw = fs.readFileSync(item.file, "utf8")
      const msgs: Array<{ role: "user" | "assistant"; text: string }> = []
      for (const line of raw.split(/\r?\n/)) {
        if (!line.trim()) continue
        try {
          const obj = JSON.parse(line) as {
            type?: string
            payload?: { type?: string; role?: string; content?: unknown }
          }
          if (
            obj.type === "response_item" &&
            obj.payload?.type === "message" &&
            (obj.payload.role === "user" || obj.payload.role === "assistant")
          ) {
            const text = extractTextFromContent(obj.payload.content)
            if (text) msgs.push({ role: obj.payload.role, text: text.slice(0, 6000) })
          }
          if (msgs.length >= 40) break
        } catch {
          /* ignore */
        }
      }
      if (msgs.length > 0) convs.push({ sourceId: item.name, title: "Conversa", messages: msgs })
    } catch {
      /* ignore */
    }
  }
  return convs
}

function extractGenericJsonlConversations(dirs: string[]): ImportedConversation[] {
  const convs: ImportedConversation[] = []
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue
    try {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name)
        if (entry.isFile() && (entry.name.endsWith(".jsonl") || entry.name.endsWith(".json"))) {
          const msgs: Array<{ role: "user" | "assistant"; text: string }> = []
          const raw = fs.readFileSync(full, "utf8")
          for (const line of raw.split(/\r?\n/).slice(0, 60)) {
            if (!line.trim()) continue
            try {
              const obj = JSON.parse(line) as { role?: string; type?: string; content?: unknown; message?: { role?: string; content?: unknown } }
              const role = obj.role ?? obj.message?.role ?? (obj.type === "user" ? "user" : obj.type === "assistant" ? "assistant" : undefined)
              const content = obj.content ?? obj.message?.content
              if ((role === "user" || role === "assistant") && typeof content === "string" && content.trim()) {
                msgs.push({ role, text: content.slice(0, 6000) })
              }
            } catch {
              /* ignore */
            }
          }
          if (msgs.length > 0) {
            convs.push({ sourceId: entry.name, title: "Conversa", messages: msgs })
          }
        }
        if (convs.length >= 10) return convs
      }
    } catch {
      /* ignore */
    }
  }
  return convs
}

function extractConversations(agentId: string, home: string, appData: string): ImportedConversation[] {
  if (agentId === "antigravity") return extractAntigravityConversations(home)
  if (agentId === "opencode") return extractOpenCodeConversations(home, appData)
  if (agentId === "claude-code") return extractGenericJsonlConversations([path.join(home, ".claude", "projects")])
  if (agentId === "codex") return extractCodexConversations(home)
  if (agentId === "hermes") return extractGenericJsonlConversations([path.join(home, ".hermes", "sessions")])
  if (agentId === "deepseek-harness") {
    const dsh = extractDshConversations(home)
    if (dsh.length > 0) return dsh
    return extractGenericJsonlConversations([
      path.join(home, ".deepseek", "sessions"),
      path.join(home, ".deepseek-harness", "sessions"),
    ])
  }
  return []
}

export function scanExportSources(): AgentSourceInfo[] {
  const home = os.homedir()
  const appData = process.env.APPDATA ?? path.join(home, "AppData", "Roaming")
  return AGENTS.map((agent) => {
    const existingRoots = agent.roots(home, appData).filter((p) => fs.existsSync(p))
    const skills = listSkillFolders(agent.skillDirs(home, appData))
    const mcps = Object.keys(extractCompatibleMcps(agent.mcpFiles(home, appData)))
    const plugins = extractPlugins(agent.pluginFiles(home, appData))
    const apiKeys = extractApiKeys(agent.keyFiles(home, appData))
    const convs = extractConversations(agent.id, home, appData)

    const total = skills.length + mcps.length + plugins.length + apiKeys.length + convs.length
    return {
      id: agent.id,
      name: agent.name,
      detected: existingRoots.length > 0 || total > 0,
      paths: existingRoots,
      counts: {
        skills: skills.length,
        plugins: plugins.length,
        mcps: mcps.length,
        conversations: convs.length,
        apiKeys: apiKeys.length,
      },
    }
  })
}

function copyDirRecursive(src: string, dest: string) {
  fs.mkdirSync(dest, { recursive: true })
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name)
    const d = path.join(dest, entry.name)
    if (entry.isDirectory()) copyDirRecursive(s, d)
    else fs.copyFileSync(s, d)
  }
}

function targetConfigPath(): string {
  const dir = Global.Path.config
  for (const name of ["opencode.jsonc", "opencode.json"]) {
    const p = path.join(dir, name)
    if (fs.existsSync(p)) return p
  }
  return path.join(dir, "opencode.jsonc")
}

function activeDbPaths(): string[] {
  const found: string[] = []
  for (const name of ["opencode-local.db", "opencode.db"]) {
    const p = path.join(Global.Path.data, name)
    if (fs.existsSync(p)) found.push(p)
  }
  return found
}

function normWorktree(p: string): string {
  return p.replaceAll("\\", "/").replace(/\/+$/, "").toLowerCase()
}

function resolveTargetProject(
  db: DatabaseSync,
  preferredDir: string | undefined,
  home: string,
): { id: string; worktree: string } | undefined {
  const rows = db.prepare("SELECT id, worktree FROM project").all() as Array<{ id: string; worktree: string }>
  if (rows.length === 0) return undefined
  if (preferredDir?.trim()) {
    const want = normWorktree(preferredDir)
    const exact = rows.find((r) => normWorktree(r.worktree) === want)
    if (exact) return exact
  }
  const tables = new Set(
    (db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>).map((t) => t.name),
  )
  const homeNorm = normWorktree(home)
  if (tables.has("session_v2")) {
    const recent = db
      .prepare(
        "SELECT project_id FROM session_v2 WHERE id NOT LIKE 'ses_exp_%' AND time_archived IS NULL ORDER BY time_updated DESC LIMIT 10",
      )
      .all() as Array<{ project_id: string }>
    for (const s of recent) {
      const match = rows.find((r) => r.id === s.project_id)
      if (match && normWorktree(match.worktree) !== homeNorm && !normWorktree(match.worktree).includes("/xdg/config/opencode")) {
        return match
      }
    }
  }
  const defaultProj = rows.find((r) => normWorktree(r.worktree).endsWith("/default project"))
  if (defaultProj) return defaultProj
  const nonHome = rows.find(
    (r) => normWorktree(r.worktree) !== homeNorm && !normWorktree(r.worktree).includes("/xdg/config/opencode"),
  )
  return nonHome ?? rows[0]
}

export function runAgentExport(req: ExportRequest): ExportResult {
  const home = os.homedir()
  const appData = process.env.APPDATA ?? path.join(home, "AppData", "Roaming")
  const wantedCats = new Set<ExportCategory>(req.categories)
  const totals: Record<ExportCategory, number> = {
    skills: 0,
    plugins: 0,
    mcps: 0,
    conversations: 0,
    apiKeys: 0,
  }
  const details: ExportResult["details"] = []
  const errors: string[] = []

  sanitizeConfiguredPlugins()
  const cfgPath = targetConfigPath()
  const cfgObj = safeReadJson(cfgPath) ?? {}
  let cfgDirty = false

  for (const agentId of req.agents) {
    const agent = AGENTS.find((a) => a.id === agentId)
    if (!agent) continue
    const perAgent: Record<ExportCategory, number> = {
      skills: 0,
      plugins: 0,
      mcps: 0,
      conversations: 0,
      apiKeys: 0,
    }

    if (wantedCats.has("skills")) {
      const targetSkillsRoot = path.join(Global.Path.config, "skills")
      for (const s of listSkillFolders(agent.skillDirs(home, appData))) {
        const namespacedSlug = `${agent.id}--${s.name}`
        const dest = path.join(targetSkillsRoot, namespacedSlug)
        if (GambiarraExtensions.isSkillDeleted(namespacedSlug, s.name, dest)) continue
        if (!fs.existsSync(dest)) {
          try {
            copyDirRecursive(s.dir, dest)
            perAgent.skills += 1
          } catch (e) {
            errors.push(`${agent.name} skill ${s.name}: ${String(e)}`)
          }
        }
      }
    }

    if (wantedCats.has("mcps")) {
      const existingMcp =
        cfgObj.mcp && typeof cfgObj.mcp === "object" && !Array.isArray(cfgObj.mcp)
          ? (cfgObj.mcp as Record<string, unknown>)
          : {}
      cfgObj.mcp = existingMcp
      for (const [name, mcpCfg] of Object.entries(extractCompatibleMcps(agent.mcpFiles(home, appData)))) {
        const namespaced = `${agent.id}_${name}`
        if (GambiarraExtensions.isMcpDeleted(namespaced) || GambiarraExtensions.isMcpDeleted(name)) continue
        if (namespaced in existingMcp) continue
        existingMcp[namespaced] = mcpCfg
        cfgDirty = true
        perAgent.mcps += 1
      }
    }

    if (wantedCats.has("plugins")) {
      const existingPlugins = Array.isArray(cfgObj.plugin) ? cfgObj.plugin.map(String) : []
      const merged = new Set(existingPlugins)
      let added = 0
      for (const p of extractPlugins(agent.pluginFiles(home, appData))) {
        if (GambiarraExtensions.isPluginDeleted(p)) continue
        if (!merged.has(p)) {
          merged.add(p)
          added += 1
        }
      }
      if (added > 0) {
        cfgObj.plugin = Array.from(merged)
        cfgDirty = true
        perAgent.plugins += added
      }
    }

    if (wantedCats.has("apiKeys")) {
      const existingProviders =
        cfgObj.provider && typeof cfgObj.provider === "object" && !Array.isArray(cfgObj.provider)
          ? (cfgObj.provider as Record<string, unknown>)
          : {}
      cfgObj.provider = existingProviders
      for (const item of extractApiKeys(agent.keyFiles(home, appData))) {
        const cur = (existingProviders[item.provider] as Record<string, unknown> | undefined) ?? {}
        const curOpts = (cur.options as Record<string, unknown> | undefined) ?? {}
        if (typeof curOpts.apiKey === "string" && curOpts.apiKey.trim()) continue
        existingProviders[item.provider] = { ...cur, options: { ...curOpts, apiKey: item.key } }
        cfgDirty = true
        perAgent.apiKeys += 1
      }
    }

    if (wantedCats.has("conversations")) {
      const convs = extractConversations(agent.id, home, appData)
      const countedConvs = new Set<string>()
      for (const dbPath of activeDbPaths()) {
        try {
          const db = new DatabaseSync(dbPath)
          const proj = resolveTargetProject(db, req.directory, home)
          if (proj) {
            const tables = new Set(
              (db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>).map(
                (t) => t.name,
              ),
            )
            const hasV2 = tables.has("session_v2") && tables.has("session_message")
            for (const conv of convs) {
              const hash = createHash("sha1").update(`${agent.id}:${conv.sourceId}`).digest("hex").slice(0, 16)
              const sesId = `ses_exp_${hash}`
              const tCreated = Math.round(conv.timeCreated ?? Date.now())
              const tUpdated = Math.round(conv.timeUpdated ?? tCreated)
              const prefixedTitle = `${agent.name} - ${conv.title}`

              const buildMessageRow = (role: "user" | "assistant", text: string, msgTime: number) =>
                role === "user"
                  ? {
                      metadata: { displayText: text, comments: [], attachments: [] },
                      time: { created: msgTime },
                      text,
                      files: [],
                      agents: [],
                    }
                  : {
                      time: { created: msgTime, completed: msgTime },
                      agent: "build",
                      model: { id: "deepseek-v4.1-flash-free", providerID: "opencode", variant: "default" },
                      content: [{ type: "text", text }],
                      finish: "stop",
                      rawFinish: "stop",
                      cost: 0,
                      tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
                    }

              if (hasV2) {
                const existing = db.prepare("SELECT id, project_id, directory, agent, model FROM session_v2 WHERE id = ?").get(sesId) as
                  | { id: string; project_id: string; directory: string; agent: string | null; model: string | null }
                  | undefined
                if (existing) {
                  let repaired = false
                  const needsProjectFix =
                    existing.project_id !== proj.id ||
                    normWorktree(existing.directory) !== normWorktree(proj.worktree || home) ||
                    !existing.agent ||
                    !existing.model
                  if (needsProjectFix) {
                    db.prepare(
                      "UPDATE session_v2 SET project_id = ?, directory = ?, title = ?, agent = COALESCE(agent, 'build'), model = COALESCE(model, '{\"id\":\"deepseek-v4.1-flash-free\",\"providerID\":\"opencode\"}'), time_created = ?, time_updated = ? WHERE id = ?",
                    ).run(proj.id, proj.worktree || home, prefixedTitle, tCreated, tUpdated, sesId)
                    repaired = true
                  }
                  const brokenRow = db
                    .prepare(
                      "SELECT 1 as broken FROM session_message WHERE session_id = ? AND (json_extract(data, '$.role') IS NOT NULL OR (type = 'user' AND json_extract(data, '$.text') IS NULL)) LIMIT 1",
                    )
                    .get(sesId) as { broken: number } | undefined
                  const existingCount = (
                    db.prepare("SELECT COUNT(*) as c FROM session_message WHERE session_id = ?").get(sesId) as { c: number }
                  ).c
                  if (brokenRow || existingCount === 0) {
                    db.prepare("DELETE FROM session_part WHERE session_id = ? AND message_id LIKE 'msg_exp_%'").run(sesId)
                    db.prepare("DELETE FROM session_message WHERE session_id = ? AND id LIKE 'msg_exp_%'").run(sesId)
                    for (let i = 0; i < conv.messages.length; i++) {
                      const m = conv.messages[i]!
                      const msgId = `msg_exp_${hash}_${i}`
                      const msgTime = tCreated + i
                      db.prepare(
                        "INSERT INTO session_message (id, session_id, type, seq, time_created, time_updated, data) VALUES (?, ?, ?, ?, ?, ?, ?)",
                      ).run(msgId, sesId, m.role, i + 1, msgTime, msgTime, JSON.stringify(buildMessageRow(m.role, m.text, msgTime)))
                    }
                    repaired = true
                  }
                  if (repaired && !countedConvs.has(sesId)) {
                    countedConvs.add(sesId)
                    perAgent.conversations += 1
                  }
                  continue
                }
                db.prepare(
                  "INSERT INTO session_v2 (id, project_id, workspace_id, parent_id, fork_session_id, fork_boundary, slug, directory, path, title, version, agent, model, cost, tokens_input, tokens_output, tokens_reasoning, tokens_cache_read, tokens_cache_write, time_created, time_updated, resume_attempts) VALUES (?, ?, NULL, NULL, NULL, NULL, ?, ?, '', ?, '4.3.0', 'build', '{\"id\":\"deepseek-v4.1-flash-free\",\"providerID\":\"opencode\"}', 0, 0, 0, 0, 0, 0, ?, ?, 0)",
                ).run(sesId, proj.id, `exp-${hash}`, proj.worktree || home, prefixedTitle, tCreated, tUpdated)

                for (let i = 0; i < conv.messages.length; i++) {
                  const m = conv.messages[i]!
                  const msgId = `msg_exp_${hash}_${i}`
                  const msgTime = tCreated + i
                  db.prepare(
                    "INSERT INTO session_message (id, session_id, type, seq, time_created, time_updated, data) VALUES (?, ?, ?, ?, ?, ?, ?)",
                  ).run(msgId, sesId, m.role, i + 1, msgTime, msgTime, JSON.stringify(buildMessageRow(m.role, m.text, msgTime)))
                }
                if (!countedConvs.has(sesId)) {
                  countedConvs.add(sesId)
                  perAgent.conversations += 1
                }
              } else if (tables.has("session") && tables.has("message") && tables.has("part")) {
                const exists = db.prepare("SELECT id FROM session WHERE id = ?").get(sesId)
                if (exists) continue
                db.prepare(
                  "INSERT INTO session (id, project_id, slug, directory, title, version, time_created, time_updated) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                ).run(sesId, proj.id, `exp-${hash}`, proj.worktree || home, prefixedTitle, "4.3.0", tCreated, tUpdated)

                for (let i = 0; i < conv.messages.length; i++) {
                  const m = conv.messages[i]!
                  const msgId = `msg_exp_${hash}_${i}`
                  const partId = `prt_exp_${hash}_${i}`
                  const msgTime = tCreated + i
                  db.prepare("INSERT INTO message (id, session_id, time_created, time_updated, data) VALUES (?, ?, ?, ?, ?)").run(
                    msgId,
                    sesId,
                    msgTime,
                    msgTime,
                    JSON.stringify({ role: m.role, time: { created: msgTime } }),
                  )
                  db.prepare(
                    "INSERT INTO part (id, message_id, session_id, time_created, time_updated, data) VALUES (?, ?, ?, ?, ?, ?)",
                  ).run(partId, msgId, sesId, msgTime, msgTime, JSON.stringify({ type: "text", text: m.text }))
                }
                if (!countedConvs.has(sesId)) {
                  countedConvs.add(sesId)
                  perAgent.conversations += 1
                }
              }
            }
          }
          db.close()
        } catch (e) {
          errors.push(`${agent.name} conversas: ${String(e)}`)
        }
      }
    }

    for (const k of Object.keys(totals) as ExportCategory[]) totals[k] += perAgent[k]
    details.push({ agent: agent.id, name: agent.name, imported: perAgent })
  }

  if (cfgDirty) {
    fs.mkdirSync(path.dirname(cfgPath), { recursive: true })
    const tmp = `${cfgPath}.${process.pid}.tmp`
    fs.writeFileSync(tmp, `${JSON.stringify(cfgObj, null, 2)}\n`, "utf8")
    fs.renameSync(tmp, cfgPath)
  }

  return { ok: true, imported: totals, details, errors }
}
