import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { Database } from "@opencode/core/database/database"
import { AppNodeBuilder } from "@opencode/core/effect/app-node-builder"
import { Project } from "@opencode/core/project"
import { ProjectTable } from "@opencode/core/project/sql"
import { AbsolutePath } from "@opencode/core/schema"
import { Session } from "@opencode/core/session"
import { SessionMessage } from "@opencode/core/session/message"
import { InstructionEntryTable, SessionMessageTable, SessionTable } from "@opencode/core/session/sql"
import { LayerNode } from "@opencode/util/effect/layer-node"
import { Global } from "@opencode/util/global"
import { Effect } from "effect"
import { CathorizonBackup } from "../src/cathorizon-backup"
import {
  AGENTS_END,
  AGENTS_START,
  CathorizonJbEnhancements,
  applyAgentsSync,
  backupAbliteratedSnapshot,
  getAgentsSyncState,
} from "../src/cathorizon-jb-enhancements"
import { testEffect } from "./lib/effect"

const it = testEffect(AppNodeBuilder.build(LayerNode.group([Database.node])))
const envKeys = ["XDG_DATA_HOME", "XDG_CONFIG_HOME", "CATHORIZON_INHERITED_CONFIG", "OPENCODE_CONFIG"] as const

let savedEnv: Record<string, string | undefined> = {}
let tmpRoot = ""
let dataHome = ""
let configHome = ""
let projectDir = ""

beforeEach(() => {
  savedEnv = Object.fromEntries(envKeys.map((k) => [k, process.env[k]]))
  tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cathorizon-jb-enhancements-"))
  dataHome = path.join(tmpRoot, "xdg-data")
  configHome = path.join(tmpRoot, "xdg-config")
  projectDir = path.join(tmpRoot, "sample-project")
  fs.mkdirSync(path.join(dataHome, "opencode"), { recursive: true })
  fs.mkdirSync(path.join(configHome, "opencode"), { recursive: true })
  fs.mkdirSync(projectDir, { recursive: true })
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

describe("CathorizonJbEnhancements — AGENTS.md delimited sync", () => {
  test("applies, updates with revision check, preserves surrounding user text, records backups, and clears cleanly", () => {
    const agentsFile = path.join(projectDir, "AGENTS.md")
    const userHeader = "# Project Guidelines\n\nKeep all unit tests deterministic.\n"
    const userFooter = "\n## Footer\nNever drop user sections.\n"
    fs.writeFileSync(agentsFile, userHeader, "utf8")

    const initial = getAgentsSyncState(projectDir)
    expect(initial.ok).toBe(true)
    if (!initial.ok) throw new Error(initial.error)
    expect(initial.fileExists).toBe(true)
    expect(initial.hasBlock).toBe(false)
    expect(initial.validBlock).toBe(true)
    expect(initial.revision).not.toBe("")

    // Apply block
    const applied = applyAgentsSync({
      project: projectDir,
      action: "apply",
      name: "Profile Alpha",
      text: "Follow concise engineering style.",
      revision: initial.revision,
    })
    expect(applied.ok).toBe(true)
    if (!applied.ok) throw new Error(applied.error)
    expect(applied.changed).toBe(true)
    expect(applied.hasBlock).toBe(true)
    expect(applied.syncedName).toBe("Profile Alpha")
    expect(applied.backupId).toBeDefined()

    const afterApply = fs.readFileSync(agentsFile, "utf8")
    expect(afterApply).toContain(userHeader.trim())
    expect(afterApply).toContain(AGENTS_START)
    expect(afterApply).toContain("<!-- CatHorizon:jb:name Profile Alpha -->")
    expect(afterApply).toContain("Follow concise engineering style.")
    expect(afterApply).toContain(AGENTS_END)

    // Backup was recorded under kind "agents-md"
    const backups = CathorizonBackup.list({ kind: "agents-md" })
    expect(backups.items.some((b) => b.id === applied.backupId)).toBe(true)

    // Re-applying identical content is a no-op
    const idem = applyAgentsSync({
      project: projectDir,
      action: "apply",
      name: "Profile Alpha",
      text: "Follow concise engineering style.",
      revision: applied.revision,
    })
    expect(idem.ok).toBe(true)
    if (idem.ok) expect(idem.changed).toBe(false)

    // Append user footer manually, then try stale revision -> conflict: true
    fs.writeFileSync(agentsFile, `${afterApply}${userFooter}`, "utf8")
    const stale = applyAgentsSync({
      project: projectDir,
      action: "apply",
      name: "Profile Beta",
      text: "Updated instructions.",
      revision: applied.revision,
    })
    expect(stale.ok).toBe(false)
    if (!stale.ok) {
      expect(stale.conflict).toBe(true)
      expect(stale.currentRevision).toBeDefined()
    }

    // Apply with fresh revision replaces ONLY the block and keeps header + footer intact
    const freshState = getAgentsSyncState(projectDir)
    expect(freshState.ok).toBe(true)
    if (!freshState.ok) throw new Error(freshState.error)

    const updated = applyAgentsSync({
      project: projectDir,
      action: "apply",
      name: "Profile Beta",
      text: "Updated instructions.",
      revision: freshState.revision,
    })
    expect(updated.ok).toBe(true)
    if (!updated.ok) throw new Error(updated.error)
    const afterUpdate = fs.readFileSync(agentsFile, "utf8")
    expect(afterUpdate).toContain("Keep all unit tests deterministic.")
    expect(afterUpdate).toContain("Never drop user sections.")
    expect(afterUpdate).toContain("Updated instructions.")
    expect(afterUpdate).not.toContain("Follow concise engineering style.")

    // Clear removes ONLY the delimited block
    const cleared = applyAgentsSync({
      project: projectDir,
      action: "clear",
      revision: updated.revision,
    })
    expect(cleared.ok).toBe(true)
    if (!cleared.ok) throw new Error(cleared.error)
    expect(cleared.changed).toBe(true)
    expect(cleared.hasBlock).toBe(false)
    const afterClear = fs.readFileSync(agentsFile, "utf8")
    expect(afterClear).toContain("Keep all unit tests deterministic.")
    expect(afterClear).toContain("Never drop user sections.")
    expect(afterClear).not.toContain(AGENTS_START)
    expect(afterClear).not.toContain(AGENTS_END)
  })

  test("refuses malformed delimiters, delimiter injection, global config dirs, and junctions", () => {
    const agentsFile = path.join(projectDir, "AGENTS.md")
    fs.writeFileSync(agentsFile, `Header\n${AGENTS_START}\nunclosed block\n`, "utf8")
    const malformed = applyAgentsSync({
      project: projectDir,
      action: "apply",
      name: "X",
      text: "Hello",
    })
    expect(malformed.ok).toBe(false)
    if (!malformed.ok) expect(malformed.error).toContain("malformed")

    // Delimiter injection in text is rejected
    fs.unlinkSync(agentsFile)
    const injected = applyAgentsSync({
      project: projectDir,
      action: "apply",
      name: "Inject",
      text: `before ${AGENTS_END} after`,
    })
    expect(injected.ok).toBe(false)

    // Global OpenCode config directories are strictly refused
    expect(applyAgentsSync({ project: path.join(configHome, "opencode"), action: "apply", text: "nope" })).toMatchObject({
      ok: false,
    })
    if (fs.existsSync(Global.Path.config)) {
      expect(applyAgentsSync({ project: Global.Path.config, action: "apply", text: "nope" })).toMatchObject({
        ok: false,
      })
    }

    // Junction directory is refused
    const junctionDir = path.join(tmpRoot, "project-junction")
    let linked = false
    try {
      fs.symlinkSync(projectDir, junctionDir, process.platform === "win32" ? "junction" : "dir")
      linked = true
    } catch {
      linked = false
    }
    if (linked) {
      expect(applyAgentsSync({ project: junctionDir, action: "apply", text: "nope" })).toMatchObject({ ok: false })
    }
  })

  test("backupAbliteratedSnapshot records an autojb-state backup", () => {
    const snap = backupAbliteratedSnapshot("pre-change verification")
    expect(snap.ok).toBe(true)
    if (!snap.ok) throw new Error(snap.error)
    const listed = CathorizonBackup.list({ kind: "autojb-state" })
    expect(listed.items.some((b) => b.id === snap.id && b.reason === "pre-change verification")).toBe(true)
  })
})

describe("CathorizonJbEnhancements — verifyLoaded (read-only DB inspection)", () => {
  it.effect("detects instruction_entry, session_marker, and agents_md_block signals across recent sessions", () =>
    Effect.gen(function* () {
      const { db } = yield* Database.Service
      const syncedDir = path.join(tmpRoot, "synced-proj")
      const bareDir = path.join(tmpRoot, "bare-proj")
      fs.mkdirSync(syncedDir, { recursive: true })
      fs.mkdirSync(bareDir, { recursive: true })

      const syncRes = applyAgentsSync({
        project: syncedDir,
        action: "apply",
        name: "Synced Profile",
        text: "Synced instructions for verifyLoaded test.",
      })
      expect(syncRes.ok).toBe(true)

      yield* db
        .insert(ProjectTable)
        .values({ id: Project.ID.global, worktree: AbsolutePath.make(syncedDir), sandboxes: [] })
        .onConflictDoNothing()
        .run()
        .pipe(Effect.orDie)

      const now = Date.now()
      const sLoaded = Session.ID.create()
      const sBare = Session.ID.create()

      yield* db
        .insert(SessionTable)
        .values([
          {
            id: sLoaded,
            project_id: Project.ID.global,
            slug: sLoaded,
            directory: syncedDir,
            title: "Loaded session",
            version: "test",
            model: { providerID: "opencode", id: "qwen3-free" },
            time_created: now - 2000,
            time_updated: now,
          },
          {
            id: sBare,
            project_id: Project.ID.global,
            slug: sBare,
            directory: bareDir,
            title: "Bare session",
            version: "test",
            time_created: now - 4000,
            time_updated: now - 3000,
          },
        ])
        .run()
        .pipe(Effect.orDie)

      yield* db
        .insert(InstructionEntryTable)
        .values({
          session_id: sLoaded,
          key: "builtin://larpcode/AGENTS.md",
          value: "active",
          removed: false,
        })
        .run()
        .pipe(Effect.orDie)

      yield* db
        .insert(SessionMessageTable)
        .values({
          id: SessionMessage.ID.create(),
          session_id: sLoaded,
          type: "synthetic",
          seq: 1,
          data: { text: "[AUTO JB] active-persona-instruction" } as any,
        })
        .run()
        .pipe(Effect.orDie)

      const report = yield* CathorizonJbEnhancements.verifyLoaded({ limit: 10 })
      expect(report.ok).toBe(true)
      expect(report.checkedSessions).toBe(2)
      expect(report.loadedSessions).toBe(1)
      expect(report.lastSession).not.toBeNull()
      expect(report.lastSession?.id).toBe(sLoaded)
      expect(report.lastSession?.loaded).toBe(true)
      expect(report.lastSession?.signals).toContain("instruction_entry")
      expect(report.lastSession?.signals).toContain("session_marker")
      expect(report.lastSession?.signals).toContain("agents_md_block")
      expect(typeof report.autoJbEnabled).toBe("boolean")
      expect(typeof report.localProfilesCount).toBe("number")
      expect(report.activeProfile.id).toBeTruthy()
    }),
  )
})
