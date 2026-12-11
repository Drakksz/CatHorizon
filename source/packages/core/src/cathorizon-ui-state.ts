export * as CatHorizonUiState from "./cathorizon-ui-state.js"

import fs from "node:fs"
import path from "node:path"
import { createHash, randomBytes } from "node:crypto"
import { Schema } from "effect"
import { Global } from "@opencode/util/global"
import { CatHorizonStudioState } from "./cathorizon-studio-state.js"

export const MAX_KEY_LENGTH = 180
export const MAX_VALUE_LENGTH = 262_144
export const MAX_STATE_LENGTH = 2_097_152
// The reference limits UTF-16 key/value lengths. JSON escapes and UTF-8 need
// their own transport/file bound; a byte cap of 2 MiB would reject valid state.
export const MAX_JSON_BYTES = 16 * 1024 * 1024
export const MAX_WALLPAPER_BYTES = 20 * 1024 * 1024

export type State = Record<string, string>
const Dictionary = Schema.Record(Schema.String, Schema.Unknown)
const sensitiveKey = /auth[-_]?token|session[-_]?token|password|secret|oauth|cookie|bearer|private[-_]?key|api[-_]?key|access[-_]?token|refresh[-_]?token|credential|authorization/i
const reservedKeys = new Set(["__proto__", "prototype", "constructor"])

export class UiStateError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message)
    this.name = "UiStateError"
  }
}

export const stateFilePath = () => path.join(Global.Path.data, "ui-state.json")
export const wallpaperFilePath = () => path.join(Global.Path.data, "custom-wallpaper.bin")

function acceptedKey(key: string): boolean {
  return key.length > 0 && key.length <= MAX_KEY_LENGTH && !sensitiveKey.test(key)
    && !reservedKeys.has(key.toLowerCase()) && !/[\x00-\x1f\x7f]/.test(key)
}

function stat(file: string): fs.Stats | undefined {
  try { return fs.lstatSync(file) } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined
    throw new UiStateError(409, "storage_unavailable", "UI storage is not accessible.")
  }
}

function checkedParents(file: string): void {
  for (let dir = path.dirname(file); ; dir = path.dirname(dir)) {
    const entry = stat(dir)
    if (entry && (entry.isSymbolicLink() || !entry.isDirectory()))
      throw new UiStateError(409, "unsafe_storage", "UI storage must use regular directories without links.")
    if (dir === path.dirname(dir)) break
  }
}

function checkedFile(file: string): fs.Stats | undefined {
  checkedParents(file)
  const entry = stat(file)
  if (entry && (!entry.isFile() || entry.isSymbolicLink() || entry.nlink !== 1))
    throw new UiStateError(409, "unsafe_storage", "UI storage must use regular files without links.")
  return entry
}

type Snapshot = { bytes: Buffer; hash: string }
const hash = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex")

function readFile(file: string, limit: number): Snapshot | undefined {
  const entry = checkedFile(file)
  if (!entry) return undefined
  if (entry.size > limit) throw new UiStateError(409, "invalid_storage", "UI storage exceeds its size limit; the file was preserved.")
  let fd: number | undefined
  try {
    fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0))
    const opened = fs.fstatSync(fd)
    if (!opened.isFile() || opened.nlink !== 1 || opened.ino !== entry.ino || opened.dev !== entry.dev || opened.size !== entry.size)
      throw new UiStateError(409, "storage_changed", "UI storage changed during access; retry the operation.")
    const buffer = Buffer.alloc(opened.size + 1)
    let length = 0
    while (length < buffer.length) {
      const count = fs.readSync(fd, buffer, length, buffer.length - length, null)
      if (!count) break
      length += count
    }
    const after = fs.fstatSync(fd)
    if (length !== opened.size || after.size !== opened.size || after.mtimeMs !== opened.mtimeMs || after.ctimeMs !== opened.ctimeMs)
      throw new UiStateError(409, "storage_changed", "UI storage changed during access; retry the operation.")
    const bytes = buffer.subarray(0, length)
    return { bytes, hash: hash(bytes) }
  } catch (error) {
    if (error instanceof UiStateError) throw error
    throw new UiStateError(409, "storage_unavailable", "UI storage could not be read; the file was preserved.")
  } finally { if (fd !== undefined) fs.closeSync(fd) }
}

function unchanged(file: string, expected: Snapshot | undefined, limit: number): void {
  if (readFile(file, limit)?.hash !== expected?.hash)
    throw new UiStateError(409, "storage_changed", "UI storage changed before saving; the current file was preserved.")
}

function ensureParent(file: string): void {
  checkedParents(file)
  const missing: string[] = []
  for (let dir = path.dirname(file); !stat(dir); dir = path.dirname(dir)) missing.push(dir)
  for (const dir of missing.reverse()) {
    checkedParents(path.join(dir, "owned-file"))
    try { fs.mkdirSync(dir, { mode: 0o700 }) } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error
    }
  }
  checkedParents(file)
}

function atomicWrite(file: string, bytes: Buffer, previous: Snapshot | undefined, limit: number,
  errorCode = "ui_state_write_failed"): void {
  let temporary: string | undefined
  let owned: fs.Stats | undefined
  try {
    ensureParent(file)
    unchanged(file, previous, limit)
    temporary = path.join(path.dirname(file), `.${path.basename(file)}.${process.pid}.${randomBytes(12).toString("hex")}.tmp`)
    const fd = fs.openSync(temporary, "wx", 0o600)
    try {
      owned = fs.fstatSync(fd)
      fs.writeFileSync(fd, bytes)
      fs.fsyncSync(fd)
    } finally { fs.closeSync(fd) }
    unchanged(file, previous, limit)
    const ready = checkedFile(temporary)
    if (!ready || ready.ino !== owned.ino || ready.dev !== owned.dev)
      throw new UiStateError(409, "storage_changed", "UI storage changed before saving; the current file was preserved.")
    fs.renameSync(temporary, file)
  } catch (error) {
    if (error instanceof UiStateError) throw error
    throw new UiStateError(500, errorCode, "UI data could not be saved; the previous file was preserved.")
  } finally {
    if (temporary && owned) {
      try {
        const entry = stat(temporary)
        if (entry?.isFile() && entry.ino === owned.ino && entry.dev === owned.dev) fs.unlinkSync(temporary)
      } catch { /* An unowned or inaccessible temporary must not be removed. */ }
    }
  }
}

function loadedState(strict: boolean): { state: State; snapshot?: Snapshot } {
  const snapshot = readFile(stateFilePath(), MAX_JSON_BYTES)
  const state: State = Object.create(null)
  if (!snapshot) return { state }
  try {
    const value: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(snapshot.bytes))
    if (!Schema.is(Dictionary)(value)) throw new Error("invalid dictionary")
    let total = 0
    for (const [key, item] of Object.entries(value)) {
      if (!acceptedKey(key) || typeof item !== "string" || item.length > MAX_VALUE_LENGTH) {
        if (strict) throw new Error("invalid stored entry")
        continue
      }
      total += key.length + item.length
      if (total > MAX_STATE_LENGTH) throw new Error("invalid stored size")
      state[key] = item
    }
    return { state, snapshot }
  } catch {
    if (strict) throw new UiStateError(409, "invalid_storage", "Stored UI state is invalid; the file was preserved.")
    return { state: Object.create(null), snapshot }
  }
}

/** Values are opaque localStorage strings: no theme, glass, OFF or Studio schema migration occurs here. */
export function getState(): State {
  return loadedState(false).state
}

export function updateState(patch: unknown): { count: number } {
  if (!Schema.is(Dictionary)(patch)) throw new UiStateError(400, "invalid_body", "state object required")
  const { state, snapshot } = loadedState(true)
  for (const [key, value] of Object.entries(patch)) {
    if (!acceptedKey(key)) continue
    if (value === null) delete state[key]
    else if (typeof value === "string" && value.length <= MAX_VALUE_LENGTH) state[key] = value
  }
  if (Object.entries(state).reduce((size, [key, value]) => size + key.length + value.length, 0) > MAX_STATE_LENGTH)
    throw new UiStateError(413, "state_too_large", "UI state exceeds the aggregate size limit; no changes were saved.")
  const bytes = Buffer.from(JSON.stringify(state, null, 2) + "\n")
  if (bytes.length > MAX_JSON_BYTES) throw new UiStateError(413, "state_too_large", "Serialized UI state exceeds its size limit.")
  atomicWrite(stateFilePath(), bytes, snapshot, MAX_JSON_BYTES)
  return { count: Object.keys(state).length }
}

export function readWallpaper(): { bytes: Buffer; mime: string } | undefined {
  const snapshot = readFile(wallpaperFilePath(), MAX_WALLPAPER_BYTES)
  if (!snapshot) return undefined
  const detected = CatHorizonStudioState.detectImageMagic(snapshot.bytes)
  return detected ? { bytes: snapshot.bytes, mime: detected.mime } : undefined
}

export function saveWallpaper(bytes: Uint8Array, contentType = "image/png"): { size: number } {
  if (!bytes.byteLength || bytes.byteLength > MAX_WALLPAPER_BYTES)
    throw new UiStateError(400, "invalid_size", "Wallpaper must be between 1 B and 20 MiB.")
  const declared = contentType.split(";", 1)[0].trim().toLowerCase()
  const detected = CatHorizonStudioState.detectImageMagic(bytes)
  if (!declared.startsWith("image/") || !detected || (declared !== detected.mime
    && !(declared === "image/jpg" && detected.mime === "image/jpeg")
    && !(declared === "image/x-ms-bmp" && detected.mime === "image/bmp")))
    throw new UiStateError(400, "invalid_image_type", "Wallpaper type must match a PNG, JPEG, GIF, WEBP or BMP signature.")
  const file = wallpaperFilePath()
  // MIME is derived from the binary, so image bytes need only one atomic commit.
  // A legacy custom-wallpaper.meta.json is not trusted, read or overwritten.
  atomicWrite(file, Buffer.from(bytes), readFile(file, MAX_WALLPAPER_BYTES), MAX_WALLPAPER_BYTES, "wallpaper_write_failed")
  return { size: bytes.byteLength }
}

export function clearWallpaper(): void {
  const file = wallpaperFilePath()
  const previous = readFile(file, MAX_WALLPAPER_BYTES)
  if (!previous) return
  unchanged(file, previous, MAX_WALLPAPER_BYTES)
  try { fs.unlinkSync(file) } catch {
    throw new UiStateError(500, "wallpaper_delete_failed", "Wallpaper could not be removed.")
  }
}
