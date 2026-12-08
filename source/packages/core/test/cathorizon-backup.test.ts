import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { createHash } from "node:crypto"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import {
  BACKUP_ID_RE,
  MAX_PAYLOAD,
  isRestoreTargetAllowed,
  list,
  prune,
  record,
  recordFileSnapshot,
  remove,
  restore,
  storeDir,
} from "../src/cathorizon-backup"

const envKeys = ["XDG_DATA_HOME", "XDG_CONFIG_HOME", "CATHORIZON_INHERITED_CONFIG", "OPENCODE_CONFIG"] as const

let savedEnv: Record<string, string | undefined> = {}
let tmpRoot = ""
let dataHome = ""
let configHome = ""

beforeEach(() => {
  savedEnv = Object.fromEntries(envKeys.map((k) => [k, process.env[k]]))
  tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cathorizon-backup-test-"))
  dataHome = path.join(tmpRoot, "xdg-data")
  configHome = path.join(tmpRoot, "xdg-config")
  fs.mkdirSync(path.join(dataHome, "opencode"), { recursive: true })
  fs.mkdirSync(path.join(configHome, "opencode"), { recursive: true })
  process.env.XDG_DATA_HOME = dataHome
  process.env.XDG_CONFIG_HOME = configHome
  delete process.env.CATHORIZON_INHERITED_CONFIG
  delete process.env.OPENCODE_CONFIG
})

afterEach(() => {
  for (const k of envKeys) {
    if (savedEnv[k] === undefined) delete process.env[k]
    else process.env[k] = savedEnv[k]
  }
  try {
    fs.rmSync(tmpRoot, { recursive: true, force: true })
  } catch {
    /* ignore cleanup failure */
  }
})

describe("CathorizonBackup", () => {
  test("record stores manifest + payload.bin atomically with exact SHA-256 and list filters newest-first", () => {
    const targetA = path.join(configHome, "opencode", "opencode.jsonc")
    const targetB = path.join(dataHome, "opencode", "larpcode-settings.json")
    const beforeA = Buffer.from('{"a": 1}\n', "utf8")
    const afterA = Buffer.from('{"a": 2}\n', "utf8")

    const recA = record({
      name: "Config edit",
      path: targetA,
      before: beforeA,
      after: afterA,
      kind: "opencode-config",
      reason: "test edit",
      changes: ["changed a"],
    })
    expect(recA.ok).toBe(true)
    if (!recA.ok) throw new Error(recA.error)
    expect(BACKUP_ID_RE.test(recA.id)).toBe(true)
    expect(fs.existsSync(path.join(storeDir(), recA.id, "manifest.json"))).toBe(true)
    expect(fs.readFileSync(path.join(storeDir(), recA.id, "payload.bin"))).toEqual(beforeA)

    const recB = record({
      name: "Settings edit",
      path: targetB,
      before: Buffer.from('{"speed":"balanced"}\n', "utf8"),
      kind: "larpcode-settings",
    })
    expect(recB.ok).toBe(true)

    const all = list()
    expect(all.ok).toBe(true)
    expect(all.total).toBe(2)
    expect(all.items).toHaveLength(2)

    const onlyConfig = list({ kind: "opencode-config" })
    expect(onlyConfig.items).toHaveLength(1)
    expect(onlyConfig.items[0]!.id).toBe(recA.id)
    expect(onlyConfig.items[0]!.hasPayload).toBe(true)
    expect(onlyConfig.items[0]!.before.sha256).toBe(createHash("sha256").update(beforeA).digest("hex"))
    expect(onlyConfig.items[0]!.after.sha256).toBe(createHash("sha256").update(afterA).digest("hex"))

    const byPath = list({ path: targetB })
    expect(byPath.items).toHaveLength(1)
    expect(byPath.items[0]!.kind).toBe("larpcode-settings")
  })

  test("rejects empty path and payloads exceeding 8 MiB", () => {
    expect(record({ name: "Empty", path: "", before: "x" })).toMatchObject({ ok: false })
    const huge = Buffer.alloc(MAX_PAYLOAD + 1, 0x41)
    const target = path.join(dataHome, "opencode", "huge.bin")
    const res = record({ name: "Too large", path: target, before: huge })
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error).toContain(String(MAX_PAYLOAD))
  })

  test("restore snapshots current bytes first, restores payload, increments restoredCount, and handles deletion of originally absent file", () => {
    const target = path.join(configHome, "opencode", "opencode.jsonc")
    fs.writeFileSync(target, '{"version": 1}\n', "utf8")

    const snap = recordFileSnapshot({
      name: "Before v2",
      path: target,
      kind: "opencode-config",
      after: '{"version": 2}\n',
    })
    expect(snap.ok).toBe(true)
    if (!snap.ok) throw new Error(snap.error)

    // Mutate file to v2
    fs.writeFileSync(target, '{"version": 2}\n', "utf8")

    const restored = restore(snap.id)
    expect(restored.ok).toBe(true)
    if (!restored.ok) throw new Error(restored.error)
    expect(restored.safetyBackupId).toBeDefined()
    expect(fs.readFileSync(target, "utf8")).toBe('{"version": 1}\n')

    // Safety snapshot holds v2 bytes
    const safetyPayload = fs.readFileSync(path.join(storeDir(), restored.safetyBackupId!, "payload.bin"), "utf8")
    expect(safetyPayload).toBe('{"version": 2}\n')

    // Original manifest records restoredCount = 1
    const updated = list().items.find((i) => i.id === snap.id)
    expect(updated?.restoredCount).toBe(1)
    expect(updated?.restoredAt).toBeGreaterThan(0)

    // Restoring a backup where `before` was null deletes the newly created file
    const newTarget = path.join(dataHome, "opencode", "created-later.json")
    const absentSnap = record({ name: "Before creation", path: newTarget, before: null, after: '{"created":true}' })
    expect(absentSnap.ok).toBe(true)
    if (!absentSnap.ok) throw new Error(absentSnap.error)
    fs.writeFileSync(newTarget, '{"created":true}', "utf8")

    const delRestore = restore(absentSnap.id)
    expect(delRestore.ok).toBe(true)
    expect(fs.existsSync(newTarget)).toBe(false)
  })

  test("restore rejects invalid IDs and tampered payload SHA-256", () => {
    expect(restore("../evil")).toMatchObject({ ok: false })
    expect(restore("20260101-000000-deadbeef")).toMatchObject({ ok: false })

    const target = path.join(dataHome, "opencode", "tamper.json")
    const snap = record({ name: "Tamper test", path: target, before: "original-bytes" })
    expect(snap.ok).toBe(true)
    if (!snap.ok) throw new Error(snap.error)

    fs.writeFileSync(path.join(storeDir(), snap.id, "payload.bin"), "corrupted-bytes", "utf8")
    const res = restore(snap.id)
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error).toContain("SHA-256")
  })

  test("security containment blocks inherited configs, outside paths, and junctions while allowing project AGENTS.md", () => {
    const inherited = path.join(configHome, "opencode", "inherited.jsonc")
    const openCodeCfg = path.join(configHome, "opencode", "external.jsonc")
    process.env.CATHORIZON_INHERITED_CONFIG = inherited
    process.env.OPENCODE_CONFIG = openCodeCfg
    fs.writeFileSync(inherited, '{"readOnly": true}\n', "utf8")
    fs.writeFileSync(openCodeCfg, '{"readOnly": true}\n', "utf8")

    expect(isRestoreTargetAllowed(inherited, "opencode-config").allowed).toBe(false)
    expect(isRestoreTargetAllowed(openCodeCfg, "opencode-config").allowed).toBe(false)
    expect(isRestoreTargetAllowed("relative/path.json", "file").allowed).toBe(false)

    const outsideDir = path.join(tmpRoot, "outside-project")
    fs.mkdirSync(outsideDir, { recursive: true })
    const outsideFile = path.join(outsideDir, "secret.txt")
    const projectAgents = path.join(outsideDir, "AGENTS.md")

    expect(isRestoreTargetAllowed(outsideFile, "file").allowed).toBe(false)
    expect(isRestoreTargetAllowed(outsideFile, "agents-md").allowed).toBe(false)
    expect(isRestoreTargetAllowed(projectAgents, "file").allowed).toBe(false)
    expect(isRestoreTargetAllowed(projectAgents, "agents-md").allowed).toBe(true)

    // Attempting to restore a backup targeting CATHORIZON_INHERITED_CONFIG must fail without modifying it
    const badSnap = record({ name: "Inherited", path: inherited, before: '{"overwritten": true}\n' })
    expect(badSnap.ok).toBe(true)
    if (!badSnap.ok) throw new Error(badSnap.error)
    const badRestore = restore(badSnap.id)
    expect(badRestore.ok).toBe(false)
    expect(fs.readFileSync(inherited, "utf8")).toBe('{"readOnly": true}\n')

    // Directory junction inside data root must be rejected
    const realTargetDir = path.join(tmpRoot, "junction-target")
    fs.mkdirSync(realTargetDir, { recursive: true })
    const junctionDir = path.join(dataHome, "opencode", "linked-sub")
    let linked = false
    try {
      fs.symlinkSync(realTargetDir, junctionDir, process.platform === "win32" ? "junction" : "dir")
      linked = true
    } catch {
      linked = false
    }
    if (linked) {
      expect(isRestoreTargetAllowed(path.join(junctionDir, "file.json"), "file").allowed).toBe(false)
      expect(isRestoreTargetAllowed(path.join(junctionDir, "AGENTS.md"), "agents-md").allowed).toBe(false)
    }
  })

  test("remove deletes a backup by ID and prune enforces keepPerPath and maxTotal", () => {
    const targetA = path.join(dataHome, "opencode", "a.json")
    const targetB = path.join(dataHome, "opencode", "b.json")

    const idsA: string[] = []
    for (let i = 0; i < 4; i++) {
      const r = record({ name: `A${i}`, path: targetA, before: `v${i}` })
      expect(r.ok).toBe(true)
      if (r.ok) idsA.push(r.id)
    }
    const rB = record({ name: "B0", path: targetB, before: "b0" })
    expect(rB.ok).toBe(true)
    if (!rB.ok) throw new Error(rB.error)

    const prunedPerPath = prune({ keepPerPath: 2, maxTotal: 50 })
    expect(prunedPerPath.removed).toBe(2)
    expect(prunedPerPath.remaining).toBe(3)

    const prunedGlobal = prune({ keepPerPath: 10, maxTotal: 2 })
    expect(prunedGlobal.removed).toBe(1)
    expect(prunedGlobal.remaining).toBe(2)

    const remaining = list().items
    expect(remaining).toHaveLength(2)

    const del = remove(remaining[0]!.id)
    expect(del.ok).toBe(true)
    expect(list().total).toBe(1)
    expect(remove("../bad")).toMatchObject({ ok: false })
  })
})
