import { afterAll, afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { Global } from "@opencode/util/global"
import { GambiarraExtensions } from "../src/gambiarra-extensions"

// Every fixture, including attack targets, belongs to this disposable TEMP tree.
// The filesystem guards refuse any product write/removal outside that tree.
const tempBase = process.platform === "win32"
  ? path.join(process.env.LOCALAPPDATA!, "Temp", "opencode")
  : os.tmpdir()
const suiteRoot = fs.mkdtempSync(path.join(tempBase, "cathorizon-skill-removal-"))
const savedPaths = { config: Global.Path.config, cache: Global.Path.cache }
const native = {
  rmSync: fs.rmSync.bind(fs),
  mkdirSync: fs.mkdirSync.bind(fs),
  writeFileSync: fs.writeFileSync.bind(fs),
  renameSync: fs.renameSync.bind(fs),
  utimesSync: fs.utimesSync.bind(fs),
}
let fixture: string
let home: string
let rejectedWrites = 0
let networkCalls = 0
let failedRemoval: string | undefined

function assertFixturePath(value: fs.PathLike) {
  const relative = path.relative(suiteRoot, path.resolve(String(value)))
  if (relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    rejectedWrites++
    throw new Error("Filesystem operation outside the isolated skill fixture")
  }
}

const homeSpy = spyOn(os, "homedir").mockImplementation(() => home)
const rmSpy = spyOn(fs, "rmSync").mockImplementation((value, options) => {
  assertFixturePath(value)
  if (failedRemoval && path.resolve(String(value)) === failedRemoval) {
    throw Object.assign(new Error("Fixture removal denied"), { code: "EACCES" })
  }
  return native.rmSync(value, options)
})
const mkdirSpy = spyOn(fs, "mkdirSync").mockImplementation((value, options) => {
  assertFixturePath(value)
  return native.mkdirSync(value, options)
})
const writeSpy = spyOn(fs, "writeFileSync").mockImplementation((value, data, options) => {
  assertFixturePath(value)
  return native.writeFileSync(value, data, options)
})
const renameSpy = spyOn(fs, "renameSync").mockImplementation((source, destination) => {
  assertFixturePath(source)
  assertFixturePath(destination)
  return native.renameSync(source, destination)
})
const utimesSpy = spyOn(fs, "utimesSync").mockImplementation((value, atime, mtime) => {
  assertFixturePath(value)
  return native.utimesSync(value, atime, mtime)
})
const fetchSpy = spyOn(globalThis, "fetch").mockImplementation(() => {
  networkCalls++
  throw new Error("Network forbidden in skill-removal fixtures")
})

beforeEach(() => {
  fixture = fs.mkdtempSync(path.join(suiteRoot, "case-"))
  home = path.join(fixture, "home")
  Global.Path.config = path.join(fixture, "config")
  Global.Path.cache = path.join(fixture, "cache")
  for (const directory of [home, Global.Path.config, Global.Path.cache]) fs.mkdirSync(directory, { recursive: true })
  failedRemoval = undefined
})

afterEach(() => {
  failedRemoval = undefined
  Global.Path.config = savedPaths.config
  Global.Path.cache = savedPaths.cache
  expect(rejectedWrites).toBe(0)
  expect(networkCalls).toBe(0)
})

afterAll(() => {
  for (const spy of [homeSpy, rmSpy, mkdirSpy, writeSpy, renameSpy, utimesSpy, fetchSpy]) spy.mockRestore()
  // All junction targets are also fixtures, and rm does not follow directory junctions.
  native.rmSync(suiteRoot, { recursive: true, force: true })
})

function write(value: string, content = "Keep this unrelated fixture.") {
  fs.mkdirSync(path.dirname(value), { recursive: true })
  fs.writeFileSync(value, content)
  return value
}

function skill(root: string, slug: string, name = slug) {
  return write(path.join(root, slug, "SKILL.md"), `---\nname: ${name}\ndescription: Isolated fixture\n---\nFixture instructions.\n`)
}

function managed(slug: string, name = slug) {
  return skill(GambiarraExtensions.skillsDirPath(), slug, name)
}

function unchanged(file: string) {
  expect(fs.readFileSync(file, "utf8")).toContain("fixture")
}

function junction(target: string, link: string) {
  fs.mkdirSync(path.dirname(link), { recursive: true })
  fs.symlinkSync(target, link, process.platform === "win32" ? "junction" : "dir")
  expect(fs.lstatSync(link).isSymbolicLink()).toBe(true)
}

describe("Gambiarra skill removal: inventory, filesystem boundaries and real results", () => {
  test("removes one inventoried skill and its own files, then reports false on repetition", () => {
    const filePath = managed("normal", "Normal fixture")
    const ownFile = write(path.join(path.dirname(filePath), "references", "notes.txt"))
    const unrelated = write(path.join(fixture, "unrelated", "keep.txt"))
    const entry = GambiarraExtensions.listSkills().find((item) => item.slug === "normal")!
    expect(entry.filePath).toBe(filePath)
    expect(GambiarraExtensions.removeSkill(entry)).toBe(true)
    expect(fs.existsSync(filePath)).toBe(false)
    expect(fs.existsSync(ownFile)).toBe(false)
    expect(GambiarraExtensions.isSkillDeleted(entry.slug, entry.name, filePath)).toBe(true)
    expect(GambiarraExtensions.removeSkill(entry)).toBe(false)
    unchanged(unrelated)
  })

  test("a standalone Markdown skill removes only the file, never its root", () => {
    const root = GambiarraExtensions.skillsDirPath()
    const filePath = write(path.join(root, "standalone.md"))
    const sibling = write(path.join(root, "keep.txt"))
    expect(GambiarraExtensions.removeSkill({ slug: "standalone", filePath })).toBe(true)
    expect(fs.existsSync(root)).toBe(true)
    expect(fs.existsSync(filePath)).toBe(false)
    unchanged(sibling)
  })

  test("SKILL.md directly under an inventory root cannot cause deletion of the root", () => {
    const root = GambiarraExtensions.skillsDirPath()
    const filePath = write(path.join(root, "SKILL.md"))
    const sibling = write(path.join(root, "keep.txt"))
    expect(GambiarraExtensions.removeSkill({ filePath: root })).toBe(false)
    expect(GambiarraExtensions.removeSkill({ filePath })).toBe(true)
    expect(fs.existsSync(root)).toBe(true)
    unchanged(sibling)
  })

  test.each([".claude", ".agents"])("preserves inventory and deletion support for %s/skills", (compat) => {
    const filePath = skill(path.join(home, compat, "skills"), "external", "External fixture")
    const sibling = write(path.join(home, compat, "skills", "keep.txt"))
    expect(GambiarraExtensions.listSkills().some((item) => item.filePath === filePath)).toBe(true)
    expect(GambiarraExtensions.removeSkill({ name: "External fixture", filePath })).toBe(true)
    expect(fs.existsSync(filePath)).toBe(false)
    unchanged(sibling)
  })

  test("inventories a cached nested skill and removes its leaf directory only", () => {
    const root = path.join(Global.Path.cache, "skills", "cache-id")
    const filePath = skill(root, "cached")
    const parentFile = write(path.join(root, "keep.txt"))
    expect(GambiarraExtensions.listSkills().some((item) => item.filePath === filePath)).toBe(true)
    expect(GambiarraExtensions.removeSkill({ slug: "cached", filePath: path.dirname(filePath) })).toBe(true)
    expect(fs.existsSync(path.dirname(filePath))).toBe(false)
    unchanged(parentFile)
  })

  test("an EACCES failure returns false without a tombstone and leaves the skill listed", () => {
    const filePath = managed("denied")
    failedRemoval = path.dirname(filePath)
    expect(GambiarraExtensions.removeSkill({ slug: "denied", filePath })).toBe(false)
    expect(fs.existsSync(filePath)).toBe(true)
    expect(GambiarraExtensions.isSkillDeleted("denied", "denied", filePath)).toBe(false)
    expect(GambiarraExtensions.listSkills().map((item) => item.slug)).toContain("denied")
    failedRemoval = undefined
    expect(GambiarraExtensions.removeSkill("denied")).toBe(true)
  })

  test("rejects unknown identities without changing the registry or a real inventory entry", () => {
    const filePath = managed("known")
    expect(GambiarraExtensions.removeSkill("unknown")).toBe(false)
    expect(GambiarraExtensions.removeSkill({})).toBe(false)
    expect(fs.existsSync(GambiarraExtensions.deletedRegistryPath())).toBe(false)
    expect(fs.existsSync(filePath)).toBe(true)
  })

  test("refuses arbitrary directories, files, parent roots and a sibling prefix", () => {
    const filePath = managed("known")
    const outside = skill(path.join(fixture, "skills-alike"), "known")
    const loose = write(path.join(fixture, "loose.md"))
    const ownOtherFile = write(path.join(path.dirname(filePath), "notes.txt"))
    const targets = [fixture, Global.Path.config, GambiarraExtensions.skillsDirPath(),
      path.dirname(outside), outside, loose, ownOtherFile,
      path.join(GambiarraExtensions.skillsDirPath(), "..", "..", "loose.md")]
    for (const target of targets) {
      expect(GambiarraExtensions.removeSkill({ slug: "known", filePath: target })).toBe(false)
      expect(fs.existsSync(filePath)).toBe(true)
      expect(fs.existsSync(outside)).toBe(true)
      unchanged(loose)
      unchanged(ownOtherFile)
    }
    expect(fs.existsSync(GambiarraExtensions.deletedRegistryPath())).toBe(false)
  })

  test("a valid path cannot override a mismatched identity and ambiguous names are refused", () => {
    const first = managed("first", "Shared fixture")
    const second = managed("second", "Shared fixture")
    expect(GambiarraExtensions.removeSkill({ slug: "second", filePath: first })).toBe(false)
    expect(GambiarraExtensions.removeSkill({ name: "Shared fixture" })).toBe(false)
    expect(fs.existsSync(first)).toBe(true)
    expect(fs.existsSync(second)).toBe(true)
    expect(GambiarraExtensions.removeSkill({ slug: "first", filePath: first })).toBe(true)
    expect(fs.existsSync(second)).toBe(true)
  })

  test("a selected path does not remove another copy in a compatibility root", () => {
    const first = managed("duplicate")
    const second = skill(path.join(home, ".agents", "skills"), "duplicate")
    expect(GambiarraExtensions.removeSkill({ slug: "duplicate", filePath: first })).toBe(true)
    expect(fs.existsSync(second)).toBe(true)
  })

  test("refuses an inventoried-name directory junction to an external fixture", () => {
    const target = path.join(fixture, "junction-target")
    const outside = skill(target, "linked")
    const link = path.join(GambiarraExtensions.skillsDirPath(), "linked")
    junction(path.dirname(outside), link)
    expect(GambiarraExtensions.listSkills().some((item) => item.slug === "linked")).toBe(false)
    expect(GambiarraExtensions.removeSkill({ slug: "linked", filePath: path.join(link, "SKILL.md") })).toBe(false)
    expect(fs.existsSync(outside)).toBe(true)
    expect(fs.lstatSync(link).isSymbolicLink()).toBe(true)
  })

  test("refuses a compatibility root that is itself a junction", () => {
    const target = path.join(fixture, "external-root")
    const outside = skill(target, "root-linked")
    const root = path.join(home, ".agents", "skills")
    junction(target, root)
    expect(GambiarraExtensions.listSkills().some((item) => item.slug === "root-linked")).toBe(false)
    expect(GambiarraExtensions.removeSkill({ filePath: path.join(root, "root-linked", "SKILL.md") })).toBe(false)
    expect(fs.existsSync(outside)).toBe(true)
  })

  test("refuses a linked ancestor even when the final skill directory is regular", () => {
    const target = path.join(fixture, "ancestor-target")
    const outside = skill(path.join(target, "opencode", "skills"), "ancestor")
    const link = path.join(home, ".config")
    junction(target, link)
    expect(GambiarraExtensions.listSkills().some((item) => item.slug === "ancestor")).toBe(false)
    expect(GambiarraExtensions.removeSkill({ slug: "ancestor", filePath: path.join(link, "opencode", "skills", "ancestor", "SKILL.md") })).toBe(false)
    expect(fs.existsSync(outside)).toBe(true)
  })

  test("refuses a regular skill containing a descendant junction", () => {
    const filePath = managed("descendant")
    const target = path.join(fixture, "descendant-target")
    const outside = write(path.join(target, "keep.txt"))
    junction(target, path.join(path.dirname(filePath), "references"))
    expect(GambiarraExtensions.listSkills().some((item) => item.filePath === filePath)).toBe(true)
    expect(GambiarraExtensions.removeSkill({ slug: "descendant", filePath })).toBe(false)
    expect(fs.existsSync(filePath)).toBe(true)
    unchanged(outside)
    expect(GambiarraExtensions.isSkillDeleted("descendant", "descendant", filePath)).toBe(false)
  })

  test.if(process.platform === "win32")("matches Windows case and slash variants to the same inventoried path", () => {
    const filePath = managed("windows")
    expect(GambiarraExtensions.removeSkill({ slug: "windows", filePath: filePath.toUpperCase().replaceAll("\\", "/") })).toBe(true)
    expect(fs.existsSync(filePath)).toBe(false)
  })
})
