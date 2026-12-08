export * as CathorizonClaudeStatus from "./cathorizon-claude-status.js"

import { execFile } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

/**
 * Read-only Claude Code CLI detection, authentication/plan display status, and
 * incremental local JSONL transcript token usage aggregation.
 *
 * Never reads or returns OAuth/API tokens, never spawns interactive shells, and
 * performs zero I/O at module import time.
 */

const PROBE_TIMEOUT_MS = 8_000
const STATUS_CACHE_TTL_MS = 20_000
const USAGE_CACHE_TTL_MS = 15_000

export type ClaudeCliStatus = {
  ok: true
  installed: boolean
  loggedIn: boolean
  version: string
  authMethod: string
  plan: string
  authVerified: boolean
  defaultDirectory: string
  projectsDirectory: string
  message?: string
}

export type ClaudeLocalUsage = {
  ok: true
  total: number
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  projects: number
  chats: number
  projectsDirectory: string
  message?: string
}

type FileUsageCacheEntry = {
  mtimeMs: number
  size: number
  conversation: boolean
  entries: Map<string, [number, number, number, number]>
}

let cachedStatus: { at: number; data: ClaudeCliStatus } | undefined
let cachedProjectsRoot: string | undefined
let cachedUsage: { at: number; root: string; data: ClaudeLocalUsage } | undefined
const fileUsageCache = new Map<string, FileUsageCacheEntry>()

function defaultProjectsRoot(): string {
  const base = process.env.CLAUDE_CONFIG_DIR?.trim() || path.join(os.homedir(), ".claude")
  return path.join(base, "projects")
}

function whichBinary(name: string): string | undefined {
  try {
    const resolved = typeof Bun !== "undefined" && typeof Bun.which === "function" ? Bun.which(name) : null
    if (resolved && fs.existsSync(resolved)) return resolved
  } catch {
    /* fall through */
  }
  const pathEnv = process.env.PATH ?? ""
  const sep = process.platform === "win32" ? ";" : ":"
  for (const dir of pathEnv.split(sep)) {
    if (!dir) continue
    const candidate = path.join(dir, name)
    try {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate
    } catch {
      /* continue */
    }
  }
  return undefined
}

/** Discover Claude Code CLI executable vector (or empty array if not installed). */
export function findClaudeCommand(): string[] {
  const exeName = process.platform === "win32" ? "claude.exe" : "claude"
  const candidates = [whichBinary(exeName), path.join(os.homedir(), ".local", "bin", exeName)]
  for (const candidate of candidates) {
    if (candidate) {
      try {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return [path.resolve(candidate)]
        }
      } catch {
        /* continue */
      }
    }
  }

  const nodeBin = whichBinary(process.platform === "win32" ? "node.exe" : "node")
  const appData = process.env.APPDATA ?? ""
  const npmCli = appData ? path.join(appData, "npm", "node_modules", "@anthropic-ai", "claude-code", "cli.js") : ""
  if (nodeBin && npmCli) {
    try {
      if (fs.existsSync(npmCli) && fs.statSync(npmCli).isFile()) {
        return [nodeBin, npmCli]
      }
    } catch {
      /* ignore */
    }
  }
  return []
}

function runCommand(command: string[], args: string[]): Promise<{ code: number; stdout: string }> {
  return new Promise((resolve, reject) => {
    const [bin, ...prefix] = command
    if (!bin) {
      reject(new Error("Missing command binary"))
      return
    }
    execFile(
      bin,
      [...prefix, ...args],
      {
        timeout: PROBE_TIMEOUT_MS,
        windowsHide: true,
        maxBuffer: 256 * 1024,
        encoding: "utf8",
      },
      (err, stdout) => {
        if (err) {
          const exitCode = typeof (err as { code?: unknown }).code === "number" ? (err as { code: number }).code : -1
          if (stdout) {
            resolve({ code: exitCode, stdout })
            return
          }
          reject(err)
          return
        }
        resolve({ code: 0, stdout: stdout ?? "" })
      },
    )
  })
}

/** Probe Claude Code CLI installation, version, and login display status (20s cache). */
export async function getStatus(options: { refresh?: boolean } = {}): Promise<ClaudeCliStatus> {
  const now = Date.now()
  if (!options.refresh && cachedStatus && now - cachedStatus.at < STATUS_CACHE_TTL_MS) {
    return { ...cachedStatus.data }
  }

  const command = findClaudeCommand()
  const projectsDirectory = cachedProjectsRoot ?? defaultProjectsRoot()
  const result: ClaudeCliStatus = {
    ok: true,
    installed: command.length > 0,
    loggedIn: false,
    version: "",
    authMethod: "",
    plan: "",
    authVerified: true,
    defaultDirectory: os.homedir(),
    projectsDirectory,
  }

  if (command.length > 0) {
    try {
      const ver = await runCommand(command, ["--version"])
      result.version = ver.code === 0 ? ver.stdout.trim().slice(0, 100) : ""

      const auth = await runCommand(command, ["auth", "status"])
      const parsed = JSON.parse(auth.stdout) as unknown
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new Error("Invalid Claude auth status payload")
      }
      const data = parsed as Record<string, unknown>
      if (typeof data.loggedIn !== "boolean") {
        throw new Error("Missing loggedIn flag")
      }
      if (auth.code !== 0 && data.loggedIn) {
        throw new Error("Claude auth verification returned non-zero status")
      }
      if (typeof data.projectsDirectory === "string" && path.isAbsolute(data.projectsDirectory)) {
        cachedProjectsRoot = data.projectsDirectory
        result.projectsDirectory = data.projectsDirectory
      }
      const loggedIn = data.loggedIn && auth.code === 0
      result.loggedIn = loggedIn
      // Display fields only — tokens/credentials are never read or returned.
      result.authMethod = loggedIn && typeof data.authMethod === "string" ? data.authMethod : ""
      result.plan =
        loggedIn && typeof (data.subscriptionType ?? data.planTier) === "string"
          ? String(data.subscriptionType ?? data.planTier)
          : ""
    } catch {
      result.authVerified = false
      result.message = "Unable to verify Claude Code account status. Check login via `claude auth status`."
    }
  }

  cachedStatus = { at: Date.now(), data: result }
  return { ...result }
}

function collectJsonlFiles(projectsRoot: string): Array<{ file: string; project: string; topLevel: boolean }> {
  const out: Array<{ file: string; project: string; topLevel: boolean }> = []
  let projEntries: fs.Dirent[]
  try {
    projEntries = fs.readdirSync(projectsRoot, { withFileTypes: true })
  } catch {
    return out
  }

  for (const proj of projEntries) {
    if (!proj.isDirectory()) continue
    const projDir = path.join(projectsRoot, proj.name)
    let children: fs.Dirent[]
    try {
      children = fs.readdirSync(projDir, { withFileTypes: true })
    } catch {
      continue
    }
    for (const child of children) {
      if (child.isFile() && child.name.endsWith(".jsonl")) {
        out.push({ file: path.join(projDir, child.name), project: proj.name, topLevel: true })
      } else if (child.isDirectory()) {
        const subDir = path.join(projDir, child.name, "subagents")
        try {
          if (!fs.existsSync(subDir)) continue
          for (const sub of fs.readdirSync(subDir, { withFileTypes: true })) {
            if (sub.isFile() && sub.name.endsWith(".jsonl")) {
              out.push({ file: path.join(subDir, sub.name), project: proj.name, topLevel: false })
            }
          }
        } catch {
          /* skip unreadable subagent folder */
        }
      }
    }
  }
  return out
}

function toNonNegInt(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0
}

/** Incrementally aggregate local Claude Code JSONL transcripts deduplicated by message ID (15s cache). */
export function getUsage(options: { force?: boolean; projectsDirectory?: string } = {}): ClaudeLocalUsage {
  const root = options.projectsDirectory?.trim() || cachedProjectsRoot || defaultProjectsRoot()
  const now = Date.now()
  if (!options.force && cachedUsage && cachedUsage.root === root && now - cachedUsage.at < USAGE_CACHE_TTL_MS) {
    return { ...cachedUsage.data }
  }

  const files = collectJsonlFiles(root)
  const messages = new Map<string, [number, number, number, number]>()
  const seenFiles = new Set<string>()
  const projects = new Set<string>()
  let chats = 0
  let incomplete = false

  for (const item of files) {
    seenFiles.add(item.file)
    try {
      const stat = fs.statSync(item.file)
      const cached = fileUsageCache.get(item.file)
      let entries: Map<string, [number, number, number, number]>
      let conversation: boolean

      if (cached && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) {
        entries = cached.entries
        conversation = cached.conversation
      } else {
        entries = new Map()
        conversation = false
        const text = fs.readFileSync(item.file, "utf8")
        const lines = text.split(/\r?\n/)
        for (let idx = 0; idx < lines.length; idx++) {
          const line = lines[idx]
          if (!line || !line.trim()) continue
          let data: Record<string, unknown>
          try {
            const parsed = JSON.parse(line) as unknown
            if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) continue
            data = parsed as Record<string, unknown>
          } catch {
            continue
          }
          if (data.type === "user" || data.type === "assistant") {
            conversation = true
          }
          const msg = data.message && typeof data.message === "object" && !Array.isArray(data.message)
            ? (data.message as Record<string, unknown>)
            : undefined
          const usage = msg?.usage && typeof msg.usage === "object" && !Array.isArray(msg.usage)
            ? (msg.usage as Record<string, unknown>)
            : undefined
          if (data.type !== "assistant" || !usage) continue

          const key = String(msg?.id || data.requestId || `${item.file}:${idx}`)
          const vals: [number, number, number, number] = [
            toNonNegInt(usage.input_tokens),
            toNonNegInt(usage.output_tokens),
            toNonNegInt(usage.cache_read_input_tokens),
            toNonNegInt(usage.cache_creation_input_tokens),
          ]
          const prev = entries.get(key)
          if (prev) {
            entries.set(key, [
              Math.max(prev[0], vals[0]),
              Math.max(prev[1], vals[1]),
              Math.max(prev[2], vals[2]),
              Math.max(prev[3], vals[3]),
            ])
          } else {
            entries.set(key, vals)
          }
        }
        fileUsageCache.set(item.file, { mtimeMs: stat.mtimeMs, size: stat.size, conversation, entries })
      }

      if (item.topLevel && conversation) {
        chats += 1
        projects.add(item.project)
      }
      for (const [key, vals] of entries) {
        const prev = messages.get(key)
        if (prev) {
          messages.set(key, [
            Math.max(prev[0], vals[0]),
            Math.max(prev[1], vals[1]),
            Math.max(prev[2], vals[2]),
            Math.max(prev[3], vals[3]),
          ])
        } else {
          messages.set(key, vals)
        }
      }
    } catch {
      incomplete = true
    }
  }

  for (const cachedKey of Array.from(fileUsageCache.keys())) {
    if (!seenFiles.has(cachedKey)) fileUsageCache.delete(cachedKey)
  }

  let input = 0
  let output = 0
  let cacheRead = 0
  let cacheWrite = 0
  for (const [i, o, cr, cw] of messages.values()) {
    input += i
    output += o
    cacheRead += cr
    cacheWrite += cw
  }

  const data: ClaudeLocalUsage = {
    ok: true,
    total: input + output + cacheRead + cacheWrite,
    input,
    output,
    cacheRead,
    cacheWrite,
    projects: projects.size,
    chats,
    projectsDirectory: root,
    ...(incomplete ? { message: "Partial local history: some transcript files could not be read." } : {}),
  }

  cachedUsage = { at: Date.now(), root, data }
  return { ...data }
}

export function resetCaches(): void {
  cachedStatus = undefined
  cachedUsage = undefined
  cachedProjectsRoot = undefined
  fileUsageCache.clear()
}
