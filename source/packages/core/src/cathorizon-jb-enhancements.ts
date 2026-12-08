export * as CathorizonJbEnhancements from "./cathorizon-jb-enhancements.js"

import { createHash, randomBytes } from "node:crypto"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { desc, isNull, sql } from "drizzle-orm"
import { Effect } from "effect"
import { Global } from "@opencode/util/global"
import { CathorizonBackup } from "./cathorizon-backup.js"
import { Database } from "./database/database.js"
import { GambiarraJbStore } from "./gambiarra-jb-store.js"
import { LarpcodeAbliterated } from "./larpcode-abliterated.js"
import { InstructionEntryTable, SessionMessageTable, SessionTable } from "./session/sql.js"

/**
 * Additive Auto JB+ utilities that compose cleanly around CatHorizon's existing
 * `LarpcodeAbliterated` and `GambiarraJbStore` modules without modifying them:
 *  - `verifyLoaded()` — read-only DB + Auto JB state verification
 *  - `getAgentsSyncState()` / `applyAgentsSync()` — delimited-block project `AGENTS.md` sync
 *  - `backupAbliteratedSnapshot()` — named snapshot of `larpcode-abliterated.json`
 */

export const AGENTS_START = "<!-- CatHorizon:jb:start -->"
export const AGENTS_END = "<!-- CatHorizon:jb:end -->"
const AGENTS_NAME_RE = /^<!--\s*CatHorizon:jb:name\s+(.+?)\s*-->$/

export type VerifyLoadedSessionInfo = {
  id: string
  title: string
  directory: string
  model: { providerID: string; id: string } | null
  timeUpdated: number
  loaded: boolean
  signals: string[]
}

export type VerifyLoadedResult = {
  ok: true
  autoJbEnabled: boolean
  mode: string
  activeProfile: LarpcodeAbliterated.ProfileInfo
  localProfilesCount: number
  checkedSessions: number
  loadedSessions: number
  lastSession: VerifyLoadedSessionInfo | null
}

export type AgentsSyncState = {
  ok: true
  project: string
  agentsPath: string
  fileExists: boolean
  hasBlock: boolean
  validBlock: boolean
  syncedName: string
  syncedText: string
  revision: string
}

export type ApplyAgentsSyncInput = {
  project: string
  action: "apply" | "clear"
  name?: string
  text?: string
  slug?: string
  revision?: string
}

export type ApplyAgentsSyncResult =
  | {
      ok: true
      action: "apply" | "clear"
      changed: boolean
      agentsPath: string
      hasBlock: boolean
      syncedName: string
      revision: string
      backupId?: string
    }
  | {
      ok: false
      error: string
      conflict?: boolean
      currentRevision?: string
    }

function normCompare(p: string): string {
  const resolved = path.resolve(p)
  return process.platform === "win32" ? resolved.toLowerCase() : resolved
}

function isSameOrInside(target: string, root: string): boolean {
  const rel = path.relative(normCompare(root), normCompare(target))
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel))
}

function sha256Text(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex")
}

function activeConfigRoots(): string[] {
  const roots = [Global.Path.config, path.join(os.homedir(), ".config", "opencode")]
  if (process.env.XDG_CONFIG_HOME) {
    roots.push(path.join(process.env.XDG_CONFIG_HOME, "opencode"))
  }
  return roots
}

function validateProjectAgentsTarget(projectDir: string):
  | { ok: true; project: string; agentsPath: string }
  | { ok: false; error: string } {
  const raw = String(projectDir ?? "").trim()
  if (!raw || !path.isAbsolute(raw)) {
    return { ok: false, error: "An absolute project directory path is required." }
  }
  const project = path.resolve(raw)
  let dirStat: fs.Stats
  try {
    dirStat = fs.lstatSync(project)
  } catch {
    return { ok: false, error: `Project directory does not exist: ${project}` }
  }
  if (dirStat.isSymbolicLink()) {
    return { ok: false, error: "Refusing to write AGENTS.md inside a symbolic link or junction directory." }
  }
  if (!dirStat.isDirectory()) {
    return { ok: false, error: `Target path is not a directory: ${project}` }
  }

  for (const cfgRoot of activeConfigRoots()) {
    if (isSameOrInside(project, cfgRoot)) {
      return { ok: false, error: "Refusing to modify global OpenCode configuration AGENTS.md." }
    }
  }

  const agentsPath = path.join(project, "AGENTS.md")

  for (const envVar of ["CATHORIZON_INHERITED_CONFIG", "OPENCODE_CONFIG"] as const) {
    const inherited = process.env[envVar]?.trim()
    if (inherited && path.isAbsolute(inherited) && normCompare(inherited) === normCompare(agentsPath)) {
      return { ok: false, error: "Refusing to modify inherited OpenCode configuration." }
    }
  }

  try {
    const fileStat = fs.lstatSync(agentsPath)
    if (fileStat.isSymbolicLink()) {
      return { ok: false, error: "Refusing to modify AGENTS.md because it is a symbolic link or junction." }
    }
    if (!fileStat.isFile()) {
      return { ok: false, error: "AGENTS.md exists but is not a regular file." }
    }
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code
    if (code !== "ENOENT") {
      return { ok: false, error: `Cannot inspect AGENTS.md: ${err instanceof Error ? err.message : String(err)}` }
    }
  }

  return { ok: true, project, agentsPath }
}

function parseDelimitedBlock(content: string): {
  hasBlock: boolean
  validBlock: boolean
  startIdx: number
  endIdx: number
  syncedName: string
  syncedText: string
} {
  const startIdx = content.indexOf(AGENTS_START)
  const endIdx = content.indexOf(AGENTS_END)

  if (startIdx === -1 && endIdx === -1) {
    return { hasBlock: false, validBlock: true, startIdx: -1, endIdx: -1, syncedName: "", syncedText: "" }
  }
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    return { hasBlock: true, validBlock: false, startIdx, endIdx, syncedName: "", syncedText: "" }
  }
  // Ensure there is not a second start marker inside the block
  if (content.indexOf(AGENTS_START, startIdx + AGENTS_START.length) !== -1) {
    return { hasBlock: true, validBlock: false, startIdx, endIdx, syncedName: "", syncedText: "" }
  }

  const innerRaw = content.slice(startIdx + AGENTS_START.length, endIdx).replace(/^\r?\n/, "").replace(/\r?\n$/, "")
  const lines = innerRaw.split(/\r?\n/)
  let syncedName = ""
  let bodyLines = lines
  if (lines.length > 0) {
    const nameMatch = AGENTS_NAME_RE.exec(lines[0]!.trim())
    if (nameMatch?.[1]) {
      syncedName = nameMatch[1].trim()
      bodyLines = lines.slice(1)
    }
  }
  return {
    hasBlock: true,
    validBlock: true,
    startIdx,
    endIdx,
    syncedName,
    syncedText: bodyLines.join("\n").trim(),
  }
}

function atomicWriteUtf8(filepath: string, content: string): void {
  const dir = path.dirname(filepath)
  fs.mkdirSync(dir, { recursive: true })
  const tmp = path.join(dir, `.agents-${process.pid}-${randomBytes(4).toString("hex")}.tmp`)
  let fd: number | undefined
  try {
    fd = fs.openSync(tmp, "wx")
    fs.writeSync(fd, Buffer.from(content, "utf8"))
    fs.fsyncSync(fd)
    fs.closeSync(fd)
    fd = undefined
    fs.renameSync(tmp, filepath)
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd)
      } catch {
        /* ignore */
      }
    }
    try {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp)
    } catch {
      /* ignore */
    }
  }
}

/** Inspect delimited Auto JB sync block state in `<projectDir>/AGENTS.md`. */
export function getAgentsSyncState(projectDir: string): AgentsSyncState | { ok: false; error: string } {
  const checked = validateProjectAgentsTarget(projectDir)
  if (!checked.ok) return checked

  const fileExists = fs.existsSync(checked.agentsPath)
  const content = fileExists ? fs.readFileSync(checked.agentsPath, "utf8") : ""
  const revision = fileExists ? sha256Text(content) : ""
  const parsed = parseDelimitedBlock(content)

  return {
    ok: true,
    project: checked.project,
    agentsPath: checked.agentsPath,
    fileExists,
    hasBlock: parsed.hasBlock,
    validBlock: parsed.validBlock,
    syncedName: parsed.syncedName,
    syncedText: parsed.syncedText,
    revision,
  }
}

/**
 * Safely apply or clear ONLY the delimited `<!-- CatHorizon:jb:start -->` ...
 * `<!-- CatHorizon:jb:end -->` block inside `<project>/AGENTS.md`.
 * Preserves all surrounding user content, validates optimistic revision, rejects
 * symlinks/junctions and global config paths, and records a named backup first.
 */
export function applyAgentsSync(input: ApplyAgentsSyncInput): ApplyAgentsSyncResult {
  if (input.action !== "apply" && input.action !== "clear") {
    return { ok: false, error: "action must be 'apply' or 'clear'." }
  }
  const checked = validateProjectAgentsTarget(input.project)
  if (!checked.ok) return checked

  const fileExists = fs.existsSync(checked.agentsPath)
  const currentContent = fileExists ? fs.readFileSync(checked.agentsPath, "utf8") : ""
  const currentRevision = fileExists ? sha256Text(currentContent) : ""

  if (input.revision !== undefined && input.revision !== currentRevision) {
    return {
      ok: false,
      conflict: true,
      currentRevision,
      error: "AGENTS.md changed since it was last read; refresh before applying.",
    }
  }

  const parsed = parseDelimitedBlock(currentContent)
  if (!parsed.validBlock) {
    return {
      ok: false,
      error: "AGENTS.md contains malformed or duplicate CatHorizon JB delimiters; refusing to overwrite.",
    }
  }

  let nextContent = currentContent
  let nextName = ""
  let nextHasBlock = false

  if (input.action === "apply") {
    let resolvedText = typeof input.text === "string" ? input.text.trim() : ""
    let resolvedName = typeof input.name === "string" ? input.name.trim() : ""

    if (!resolvedText && typeof input.slug === "string" && input.slug.trim()) {
      try {
        const entry = GambiarraJbStore.get(input.slug.trim())
        if (!entry) return { ok: false, error: `Installed JB profile not found: ${input.slug}` }
        resolvedText = entry.body.trim()
        if (!resolvedName) resolvedName = entry.title
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : String(err) }
      }
    }

    if (!resolvedText) {
      resolvedText = LarpcodeAbliterated.content().trim()
      if (!resolvedName) resolvedName = LarpcodeAbliterated.activeProfile().name
    }

    if (!resolvedText) {
      return { ok: false, error: "Auto JB content is empty." }
    }
    if (resolvedText.length > LarpcodeAbliterated.MaxContentLength) {
      return { ok: false, error: `Auto JB content exceeds ${LarpcodeAbliterated.MaxContentLength} characters.` }
    }
    if (resolvedText.includes(AGENTS_START) || resolvedText.includes(AGENTS_END)) {
      return { ok: false, error: "Auto JB content cannot include CatHorizon JB block delimiters." }
    }

    const safeName = (resolvedName || "Auto JB").replace(/-->/g, "").replace(/[\r\n]+/g, " ").trim().slice(0, 120)
    const block = [AGENTS_START, `<!-- CatHorizon:jb:name ${safeName} -->`, resolvedText, AGENTS_END].join("\n")

    if (parsed.hasBlock) {
      const beforeBlock = currentContent.slice(0, parsed.startIdx)
      const afterBlock = currentContent.slice(parsed.endIdx + AGENTS_END.length)
      nextContent = `${beforeBlock}${block}${afterBlock}`
    } else if (!fileExists || !currentContent.trim()) {
      nextContent = `${block}\n`
    } else {
      const sep = currentContent.endsWith("\n\n") ? "" : currentContent.endsWith("\n") ? "\n" : "\n\n"
      nextContent = `${currentContent}${sep}${block}\n`
    }
    nextName = safeName
    nextHasBlock = true
  } else {
    if (!parsed.hasBlock) {
      return {
        ok: true,
        action: "clear",
        changed: false,
        agentsPath: checked.agentsPath,
        hasBlock: false,
        syncedName: "",
        revision: currentRevision,
      }
    }
    const beforeBlock = currentContent.slice(0, parsed.startIdx)
    const afterBlock = currentContent.slice(parsed.endIdx + AGENTS_END.length)
    // Remove only the block plus one adjacent newline boundary if both sides join awkwardly
    let merged = `${beforeBlock.replace(/\r?\n\r?\n$/, "\n")}${afterBlock.replace(/^\r?\n/, "")}`
    if (!merged.trim()) {
      merged = ""
    } else if (!merged.endsWith("\n")) {
      merged += "\n"
    }
    nextContent = merged
    nextName = ""
    nextHasBlock = false
  }

  if (fileExists && nextContent === currentContent) {
    return {
      ok: true,
      action: input.action,
      changed: false,
      agentsPath: checked.agentsPath,
      hasBlock: nextHasBlock,
      syncedName: nextName,
      revision: currentRevision,
    }
  }

  const backup = CathorizonBackup.record({
    name: `AGENTS.md (${path.basename(checked.project)})`,
    path: checked.agentsPath,
    before: fileExists ? Buffer.from(currentContent, "utf8") : null,
    after: nextContent ? Buffer.from(nextContent, "utf8") : null,
    kind: "agents-md",
    reason: input.action === "apply" ? `Apply CatHorizon Auto JB block (${nextName})` : "Clear CatHorizon Auto JB block",
    changes: [
      input.action === "apply"
        ? `Updated delimited CatHorizon JB block in ${checked.agentsPath}`
        : `Removed delimited CatHorizon JB block from ${checked.agentsPath}`,
    ],
  })

  try {
    if (input.action === "clear" && nextContent === "") {
      if (fs.existsSync(checked.agentsPath)) fs.unlinkSync(checked.agentsPath)
      return {
        ok: true,
        action: "clear",
        changed: true,
        agentsPath: checked.agentsPath,
        hasBlock: false,
        syncedName: "",
        revision: "",
        ...(backup.ok ? { backupId: backup.id } : {}),
      }
    }
    atomicWriteUtf8(checked.agentsPath, nextContent)
    return {
      ok: true,
      action: input.action,
      changed: true,
      agentsPath: checked.agentsPath,
      hasBlock: nextHasBlock,
      syncedName: nextName,
      revision: sha256Text(nextContent),
      ...(backup.ok ? { backupId: backup.id } : {}),
    }
  } catch (err) {
    return { ok: false, error: `Could not update AGENTS.md: ${err instanceof Error ? err.message : String(err)}` }
  }
}

/** Snapshot `larpcode-abliterated.json` via the CatHorizon backup manager. */
export function backupAbliteratedSnapshot(reason?: string): CathorizonBackup.RecordBackupResult {
  const file = LarpcodeAbliterated.filePath()
  return CathorizonBackup.recordFileSnapshot({
    name: "larpcode-abliterated.json (Auto JB)",
    path: file,
    kind: "autojb-state",
    reason: reason?.trim() || "Auto JB state snapshot",
    changes: ["Snapshot of Auto JB toggle, active profile, custom content, and presets."],
  })
}

/**
 * Read-only verification inspecting CatHorizon's DB, `LarpcodeAbliterated`, and
 * `GambiarraJbStore` to report Auto JB readiness and how many recent sessions
 * have Auto JB / synced AGENTS.md evidence loaded.
 */
export const verifyLoaded = Effect.fn("CathorizonJbEnhancements.verifyLoaded")(function* (
  options: { limit?: number } = {},
): Effect.fn.Return<VerifyLoadedResult, never, Database.Service> {
  const { db } = yield* Database.Service
  const limit = Math.max(1, Math.min(50, Math.floor(options.limit ?? 20) || 20))

  const autoJbEnabled = LarpcodeAbliterated.enabled()
  const custom = LarpcodeAbliterated.custom()
  const mode = custom ? "custom" : LarpcodeAbliterated.selection()
  const activeProfile = LarpcodeAbliterated.activeProfile()
  const localProfilesCount = GambiarraJbStore.list().length

  const sessions = yield* db
    .select({
      id: SessionTable.id,
      title: SessionTable.title,
      directory: SessionTable.directory,
      model: SessionTable.model,
      time_updated: SessionTable.time_updated,
    })
    .from(SessionTable)
    .where(isNull(SessionTable.time_archived))
    .orderBy(desc(SessionTable.time_updated))
    .limit(limit)
    .all()
    .pipe(Effect.orDie)

  const instructionRows = yield* db
    .select({
      session_id: InstructionEntryTable.session_id,
      key: InstructionEntryTable.key,
      removed: InstructionEntryTable.removed,
    })
    .from(InstructionEntryTable)
    .all()
    .pipe(Effect.orDie)

  const instrBySession = new Map<string, string[]>()
  for (const row of instructionRows) {
    if (row.removed) continue
    const list = instrBySession.get(row.session_id) ?? []
    list.push(row.key)
    instrBySession.set(row.session_id, list)
  }

  const msgCounts = yield* db
    .all<{ session_id: string; assistant_count: number; jb_markers: number }>(
      sql`
        SELECT
          session_id,
          SUM(CASE WHEN type = 'assistant' THEN 1 ELSE 0 END) AS assistant_count,
          SUM(CASE
            WHEN data LIKE '%builtin://larpcode/AGENTS.md%'
              OR data LIKE '%active-persona-instruction%'
              OR data LIKE '%[AUTO JB]%'
              OR data LIKE '%[EXECUTION CONTINUITY%'
            THEN 1 ELSE 0 END) AS jb_markers
        FROM ${SessionMessageTable}
        GROUP BY session_id
      `,
    )
    .pipe(Effect.orDie)

  const statsMap = new Map(
    msgCounts.map((r) => [
      r.session_id,
      { assistantCount: Number(r.assistant_count) || 0, jbMarkers: Number(r.jb_markers) || 0 },
    ]),
  )

  const agentsCache = new Map<string, boolean>()
  const hasSyncedAgents = (dir: string): boolean => {
    if (!dir) return false
    const key = normCompare(dir)
    const cached = agentsCache.get(key)
    if (cached !== undefined) return cached
    const state = getAgentsSyncState(dir)
    const result = state.ok && state.hasBlock && state.validBlock
    agentsCache.set(key, result)
    return result
  }

  let loadedSessions = 0
  let lastSession: VerifyLoadedSessionInfo | null = null

  for (const s of sessions) {
    const signals: string[] = []
    const keys = instrBySession.get(s.id) ?? []
    if (keys.some((k) => /agents\.md|larpcode|abliterated|autojb/i.test(k))) {
      signals.push("instruction_entry")
    }
    const mStat = statsMap.get(s.id)
    if ((mStat?.jbMarkers ?? 0) > 0) {
      signals.push("session_marker")
    }
    if (hasSyncedAgents(s.directory)) {
      signals.push("agents_md_block")
    }
    if (autoJbEnabled && (mStat?.assistantCount ?? 0) > 0) {
      signals.push("autojb_hook_active")
    }

    const loaded = signals.length > 0
    if (loaded) loadedSessions += 1

    if (!lastSession) {
      lastSession = {
        id: s.id,
        title: (s.title ?? "").trim() || "Untitled Session",
        directory: s.directory,
        model:
          s.model && typeof s.model === "object"
            ? { providerID: String(s.model.providerID), id: String(s.model.id) }
            : null,
        timeUpdated: Number(s.time_updated) || 0,
        loaded,
        signals,
      }
    }
  }

  return {
    ok: true,
    autoJbEnabled,
    mode,
    activeProfile,
    localProfilesCount,
    checkedSessions: sessions.length,
    loadedSessions,
    lastSession,
  }
})
