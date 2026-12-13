export * as CathorizonBackup from "./cathorizon-backup.js"

import { createHash, randomBytes } from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { Global } from "@opencode/util/global"

/**
 * Named atomic backup and restore manager for CatHorizon-owned configuration,
 * settings, Auto JB state, and delimited project `AGENTS.md` files.
 *
 * Stored under `<Global.Path.data>/cathorizon-backups/<YYYYMMDD-HHMMSS-8hex>/`
 * with `manifest.json` + optional `payload.bin`.
 */

export const MAX_TOTAL = 500
export const KEEP_PER_PATH = 40
export const MAX_PAYLOAD = 8 * 1024 * 1024
export const BACKUP_ID_RE = /^[0-9]{8}-[0-9]{6}-[a-f0-9]{8}$/

export type FileFingerprint = {
  exists: boolean
  size: number
  sha256: string
}

export type BackupManifest = {
  id: string
  name: string
  kind: string
  path: string
  created: number
  createdIso: string
  reason: string
  changes: string[]
  revert: string[]
  before: FileFingerprint
  after: FileFingerprint
  payload: string
  restoredAt: number
  restoredCount: number
}

export type BackupInfo = Omit<BackupManifest, "payload"> & {
  hasPayload: boolean
}

export type RecordBackupInput = {
  name: string
  path: string
  before: Buffer | Uint8Array | string | null | undefined
  after?: Buffer | Uint8Array | string | null
  kind?: string
  reason?: string
  changes?: string | readonly string[]
  revert?: string | readonly string[]
  excludeIds?: readonly string[]
}

export type RecordBackupResult =
  | { ok: true; id: string; folder: string; name: string; path: string }
  | { ok: false; error: string }

export type ListBackupsResult = {
  ok: true
  items: BackupInfo[]
  total: number
  store: string
}

export type RestoreBackupResult =
  | { ok: true; id: string; path: string; safetyBackupId?: string; message: string }
  | { ok: false; error: string }

export type DeleteBackupResult =
  | { ok: true; id: string; message: string }
  | { ok: false; error: string }

function activeDataRoot(): string {
  return process.env.XDG_DATA_HOME ? path.join(process.env.XDG_DATA_HOME, "opencode") : Global.Path.data
}

function activeConfigRoot(): string {
  return process.env.XDG_CONFIG_HOME ? path.join(process.env.XDG_CONFIG_HOME, "opencode") : Global.Path.config
}

export function storeDir(): string {
  return path.join(activeDataRoot(), "cathorizon-backups")
}

function sha256(data: Buffer | null | undefined): string {
  if (!data || data.length === 0) return ""
  return createHash("sha256").update(data).digest("hex")
}

function toBuffer(input: Buffer | Uint8Array | string | null | undefined): Buffer | null {
  if (input === null || input === undefined) return null
  if (Buffer.isBuffer(input)) return input
  if (input instanceof Uint8Array) return Buffer.from(input.buffer, input.byteOffset, input.byteLength)
  return Buffer.from(String(input), "utf8")
}

function cleanText(value: unknown, limit = 400): string {
  return String(value ?? "")
    .replace(/[\r\n]+/g, " ")
    .trim()
    .slice(0, limit)
}

function cleanList(values: unknown, limit = 20, itemLimit = 600): string[] {
  const arr = Array.isArray(values) ? values : values ? [values] : []
  const out: string[] = []
  for (const v of arr) {
    const text = String(v ?? "")
      .replace(/\r/g, "")
      .trim()
    if (text) out.push(text.slice(0, itemLimit))
    if (out.length >= limit) break
  }
  return out
}

function formatStamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0")
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-` +
    `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  )
}

function newBackupId(): string {
  return `${formatStamp(new Date())}-${randomBytes(4).toString("hex")}`
}

function normCompare(p: string): string {
  const resolved = path.resolve(p)
  return process.platform === "win32" ? resolved.toLowerCase() : resolved
}

function isInsideRoot(target: string, root: string): boolean {
  const rel = path.relative(normCompare(root), normCompare(target))
  return rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel)
}

function atomicWriteFile(filepath: string, data: Buffer | Uint8Array): void {
  const dir = path.dirname(filepath)
  fs.mkdirSync(dir, { recursive: true })
  const tmp = path.join(dir, `.backup-${process.pid}-${randomBytes(4).toString("hex")}.tmp`)
  let fd: number | undefined
  try {
    fd = fs.openSync(tmp, "wx")
    fs.writeSync(fd, data)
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

function backupFolder(backupId: string): string | undefined {
  if (typeof backupId !== "string" || !BACKUP_ID_RE.test(backupId)) return undefined
  return path.join(storeDir(), backupId)
}

function readManifest(folder: string): BackupManifest | undefined {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(folder, "manifest.json"), "utf8")) as unknown
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined
    const obj = raw as Record<string, unknown>
    if (typeof obj.id !== "string" || !BACKUP_ID_RE.test(obj.id)) return undefined
    return obj as unknown as BackupManifest
  } catch {
    return undefined
  }
}

function toPublicInfo(manifest: BackupManifest): BackupInfo {
  const { payload, ...rest } = manifest
  return {
    ...rest,
    hasPayload: Boolean(payload),
  }
}

function hasSymlinkComponent(targetPath: string, stopAt?: string): boolean {
  const resolved = path.resolve(targetPath)
  const stop = stopAt ? normCompare(stopAt) : undefined
  let cursor = resolved
  const visited = new Set<string>()
  while (!visited.has(normCompare(cursor))) {
    visited.add(normCompare(cursor))
    try {
      const stat = fs.lstatSync(cursor)
      if (stat.isSymbolicLink()) return true
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code
      if (code !== "ENOENT") return true
    }
    if (stop && normCompare(cursor) === stop) break
    const parent = path.dirname(cursor)
    if (parent === cursor) break
    cursor = parent
  }
  return false
}

/**
 * Verify whether restoring to `targetPath` is strictly permitted:
 * - Never writes to inherited/external OpenCode config (`CATHORIZON_INHERITED_CONFIG` or `OPENCODE_CONFIG`).
 * - Rejects symlinks/junctions.
 * - Allows paths strictly inside CatHorizon's own `config` or `data` roots.
 * - Allows project `AGENTS.md` ONLY when `kind === "agents-md"` and not inside global config root.
 */
export function isRestoreTargetAllowed(targetPath: string, kind: string): { allowed: boolean; reason?: string } {
  const raw = String(targetPath ?? "").trim()
  if (!raw || !path.isAbsolute(raw)) {
    return { allowed: false, reason: "Restore target must be an absolute path." }
  }
  const resolved = path.resolve(raw)
  const normTarget = normCompare(resolved)

  for (const envVar of ["CATHORIZON_INHERITED_CONFIG", "OPENCODE_CONFIG"] as const) {
    const inherited = process.env[envVar]?.trim()
    if (inherited && path.isAbsolute(inherited) && normCompare(inherited) === normTarget) {
      return { allowed: false, reason: "Refusing to overwrite read-only inherited OpenCode configuration." }
    }
  }

  const dataRoot = activeDataRoot()
  const configRoot = activeConfigRoot()

  if (isInsideRoot(resolved, dataRoot)) {
    if (hasSymlinkComponent(resolved, dataRoot)) {
      return { allowed: false, reason: "Restore target contains a symbolic link or junction." }
    }
    return { allowed: true }
  }

  if (isInsideRoot(resolved, configRoot)) {
    if (hasSymlinkComponent(resolved, configRoot)) {
      return { allowed: false, reason: "Restore target contains a symbolic link or junction." }
    }
    return { allowed: true }
  }

  if (kind === "agents-md" && path.basename(resolved).toLowerCase() === "agents.md") {
    const parent = path.dirname(resolved)
    try {
      if (!fs.existsSync(parent) || !fs.statSync(parent).isDirectory()) {
        return { allowed: false, reason: "Project directory for AGENTS.md no longer exists." }
      }
      if (hasSymlinkComponent(resolved, parent)) {
        return { allowed: false, reason: "AGENTS.md restore target is a symbolic link or junction." }
      }
      // Also confirm parent itself is not a symlink/junction.
      if (fs.lstatSync(parent).isSymbolicLink()) {
        return { allowed: false, reason: "Project directory for AGENTS.md is a symbolic link or junction." }
      }
      return { allowed: true }
    } catch {
      return { allowed: false, reason: "Unable to validate AGENTS.md restore directory." }
    }
  }

  return { allowed: false, reason: "Restore target is outside CatHorizon-owned config/data directories." }
}

/** Record a named atomic backup. Never throws on I/O error. */
export function record(input: RecordBackupInput): RecordBackupResult {
  const target = String(input.path ?? "").trim()
  if (!target) return { ok: false, error: "Backup target path is required." }

  const beforeBuf = toBuffer(input.before)
  const afterBuf = toBuffer(input.after)
  const payload = beforeBuf ?? Buffer.alloc(0)
  if (payload.length > MAX_PAYLOAD) {
    return { ok: false, error: `Backup exceeds ${MAX_PAYLOAD} bytes limit.` }
  }

  const id = newBackupId()
  const folder = path.join(storeDir(), id)
  const nowSec = Math.floor(Date.now() / 1000)
  const nowIso = new Date().toISOString()

  try {
    fs.mkdirSync(folder, { recursive: true })
    if (beforeBuf !== null && payload.length > 0) {
      atomicWriteFile(path.join(folder, "payload.bin"), payload)
    }
    const manifest: BackupManifest = {
      id,
      name: cleanText(input.name) || "Backup",
      kind: cleanText(input.kind, 40) || "file",
      path: path.resolve(target),
      created: nowSec,
      createdIso: nowIso,
      reason: cleanText(input.reason, 800),
      changes: cleanList(input.changes),
      revert: cleanList(input.revert, 12),
      before: {
        exists: beforeBuf !== null,
        size: payload.length,
        sha256: sha256(payload),
      },
      after: {
        exists: afterBuf !== null,
        size: afterBuf?.length ?? 0,
        sha256: sha256(afterBuf),
      },
      payload: beforeBuf !== null && payload.length > 0 ? "payload.bin" : "",
      restoredAt: 0,
      restoredCount: 0,
    }
    atomicWriteFile(path.join(folder, "manifest.json"), Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`, "utf8"))
    prune({ excludeIds: input.excludeIds })
    return { ok: true, id, folder, name: manifest.name, path: manifest.path }
  } catch (err) {
    try {
      fs.rmSync(folder, { recursive: true, force: true })
    } catch {
      /* ignore cleanup failure */
    }
    return { ok: false, error: `Failed to store backup: ${err instanceof Error ? err.message : String(err)}` }
  }
}

/** Convenience helper: capture current file bytes on disk before a write. Never throws. */
export function recordFileSnapshot(input: {
  name: string
  path: string
  kind?: string
  reason?: string
  changes?: string | readonly string[]
  after?: Buffer | Uint8Array | string | null
}): RecordBackupResult {
  try {
    const resolved = path.resolve(input.path)
    const before = fs.existsSync(resolved) && fs.statSync(resolved).isFile() ? fs.readFileSync(resolved) : null
    return record({
      name: input.name,
      path: resolved,
      before,
      after: input.after,
      kind: input.kind,
      reason: input.reason,
      changes: input.changes,
    })
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

/** List backups newest first with optional `limit`, `path`, and `kind` filters. */
export function list(options: { limit?: number; path?: string; kind?: string } = {}): ListBackupsResult {
  const store = storeDir()
  const limit = Math.max(1, Math.min(MAX_TOTAL, Math.floor(options.limit ?? 100) || 100))
  const wantedPath = options.path ? normCompare(options.path) : ""
  const wantedKind = options.kind?.trim() || ""

  let names: string[]
  try {
    names = fs
      .readdirSync(store, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && BACKUP_ID_RE.test(entry.name))
      .map((entry) => entry.name)
      .sort((a, b) => b.localeCompare(a))
  } catch {
    return { ok: true, items: [], total: 0, store }
  }

  const items: BackupInfo[] = []
  for (const name of names) {
    const manifest = readManifest(path.join(store, name))
    if (!manifest) continue
    if (wantedPath && normCompare(manifest.path) !== wantedPath) continue
    if (wantedKind && manifest.kind !== wantedKind) continue
    items.push(toPublicInfo(manifest))
    if (items.length >= limit) break
  }

  return { ok: true, items, total: names.length, store }
}

/** Restore a backup safely after snapshotting current state and enforcing target containment. */
export function restore(backupId: string): RestoreBackupResult {
  const folder = backupFolder(backupId)
  if (!folder) return { ok: false, error: "Invalid backup ID." }

  const manifest = readManifest(folder)
  if (!manifest) return { ok: false, error: "Backup manifest not found or corrupted." }

  const check = isRestoreTargetAllowed(manifest.path, manifest.kind)
  if (!check.allowed) {
    return { ok: false, error: check.reason ?? "Restore target not allowed." }
  }

  const target = path.resolve(manifest.path)
  const beforeExists = Boolean(manifest.before?.exists)
  let payload = Buffer.alloc(0)

  if (beforeExists && manifest.before.size > 0) {
    if (!manifest.payload) return { ok: false, error: "Backup manifest has no payload file." }
    try {
      payload = fs.readFileSync(path.join(folder, path.basename(manifest.payload)))
    } catch (err) {
      return { ok: false, error: `Backup payload unreadable: ${err instanceof Error ? err.message : String(err)}` }
    }
    if (manifest.before.sha256 && sha256(payload) !== manifest.before.sha256) {
      return { ok: false, error: "Backup payload SHA-256 verification failed." }
    }
  }

  try {
    const current = fs.existsSync(target) && fs.statSync(target).isFile() ? fs.readFileSync(target) : null
    const safety = record({
      name: `Before restore: ${manifest.name || backupId}`,
      path: target,
      before: current,
      after: beforeExists ? payload : null,
      kind: manifest.kind || "file",
      reason: `Safety snapshot before restoring backup ${backupId}`,
      changes: [`Saved current state of ${target} before restoring ${backupId}`],
      excludeIds: [backupId],
    })

    if (beforeExists) {
      atomicWriteFile(target, payload)
    } else if (fs.existsSync(target)) {
      fs.unlinkSync(target)
    }

    const updatedManifest: BackupManifest = {
      ...manifest,
      restoredAt: Math.floor(Date.now() / 1000),
      restoredCount: (Number(manifest.restoredCount) || 0) + 1,
    }
    atomicWriteFile(
      path.join(folder, "manifest.json"),
      Buffer.from(`${JSON.stringify(updatedManifest, null, 2)}\n`, "utf8"),
    )

    return {
      ok: true,
      id: backupId,
      path: target,
      ...(safety.ok ? { safetyBackupId: safety.id } : {}),
      message: `Restored backup: ${manifest.name || backupId}.`,
    }
  } catch (err) {
    return { ok: false, error: `Restore failed: ${err instanceof Error ? err.message : String(err)}` }
  }
}

/** Delete one backup directory by ID. */
export function remove(backupId: string): DeleteBackupResult {
  const folder = backupFolder(backupId)
  if (!folder) return { ok: false, error: "Invalid backup ID." }
  if (!fs.existsSync(folder)) return { ok: false, error: "Backup not found." }
  try {
    fs.rmSync(folder, { recursive: true, force: true })
    return { ok: true, id: backupId, message: "Backup deleted." }
  } catch (err) {
    return { ok: false, error: `Delete failed: ${err instanceof Error ? err.message : String(err)}` }
  }
}

/** Prune backup history enforcing `KEEP_PER_PATH` per target path and `MAX_TOTAL` globally. */
export function prune(
  options: { keepPerPath?: number; maxTotal?: number; excludeIds?: readonly string[] } = {},
): { removed: number; remaining: number } {
  const store = storeDir()
  const keepPerPath = Math.max(1, Math.floor(options.keepPerPath ?? KEEP_PER_PATH))
  const maxTotal = Math.max(1, Math.floor(options.maxTotal ?? MAX_TOTAL))
  const excluded = new Set(options.excludeIds ?? [])

  let names: string[]
  try {
    names = fs
      .readdirSync(store, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && BACKUP_ID_RE.test(entry.name))
      .map((entry) => entry.name)
      .sort((a, b) => b.localeCompare(a))
  } catch {
    return { removed: 0, remaining: 0 }
  }

  const seenPerPath = new Map<string, number>()
  let kept = 0
  let removed = 0

  for (const name of names) {
    const folder = path.join(store, name)
    const manifest = readManifest(folder)
    const key = manifest?.path ? normCompare(manifest.path) : name
    const count = (seenPerPath.get(key) ?? 0) + 1
    seenPerPath.set(key, count)

    if (excluded.has(name) || (count <= keepPerPath && kept < maxTotal)) {
      kept++
      continue
    }

    try {
      fs.rmSync(folder, { recursive: true, force: true })
      removed++
    } catch {
      /* ignore individual prune error */
    }
  }

  return { removed, remaining: kept }
}
