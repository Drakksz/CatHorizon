import { afterEach, expect, test } from "bun:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { inheritOpenCodeConfig, isInheritedOpenCodeConfig } from "../src/cathorizon-config"

const directories: string[] = []
function fixture() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "cathorizon-import-"))
  directories.push(directory)
  const source = path.join(directory, "original.jsonc")
  const content = '// Original comments remain here.\n{"providers":{},}\n'
  fs.writeFileSync(source, content)
  const profile = path.join(directory, "CatHorizon")
  fs.mkdirSync(profile)
  fs.writeFileSync(path.join(profile, "integrations.json"), JSON.stringify({ opencodeConfigFile: source }))
  return { directory, source, profile, content }
}
afterEach(() => { for (const directory of directories.splice(0)) fs.rmSync(directory, { recursive: true }) })

test("imports the original JSONC as a source while preserving its bytes and local roots", () => {
  const f = fixture()
  const env: NodeJS.ProcessEnv = { XDG_DATA_HOME: path.join(f.profile, "data"),
    XDG_CONFIG_HOME: path.join(f.profile, "config"), OPENCODE_CONFIG_DIR: path.join(f.profile, "config/opencode") }
  const own = env.OPENCODE_CONFIG_DIR
  expect(inheritOpenCodeConfig(env)).toBe(f.source)
  expect(env.OPENCODE_CONFIG).toBe(f.source)
  expect(env.CATHORIZON_INHERITED_CONFIG).toBe(f.source)
  expect(isInheritedOpenCodeConfig(env.OPENCODE_CONFIG, env)).toBe(true)
  expect(env.OPENCODE_CONFIG_DIR).toBe(own)
  expect(fs.readFileSync(f.source, "utf8")).toBe(f.content)
})

test("explicit config, opt-out and unconfigured profiles retain their behavior", () => {
  const f = fixture()
  const explicit: NodeJS.ProcessEnv = { CATHORIZON_PROFILE_ROOT: f.profile, OPENCODE_CONFIG: f.source }
  expect(inheritOpenCodeConfig(explicit)).toBeUndefined()
  expect(explicit.OPENCODE_CONFIG).toBe(f.source)
  expect(explicit.CATHORIZON_INHERITED_CONFIG).toBeUndefined()
  expect(isInheritedOpenCodeConfig(explicit.OPENCODE_CONFIG, explicit)).toBe(false)
  const disabled: NodeJS.ProcessEnv = { CATHORIZON_PROFILE_ROOT: f.profile, CATHORIZON_IMPORT_OPENCODE: "0" }
  expect(inheritOpenCodeConfig(disabled)).toBeUndefined()
  expect(disabled.OPENCODE_CONFIG).toBeUndefined()
  expect(disabled.CATHORIZON_INHERITED_CONFIG).toBeUndefined()
  const unconfigured: NodeJS.ProcessEnv = { CATHORIZON_PROFILE_ROOT: f.directory }
  expect(inheritOpenCodeConfig(unconfigured)).toBeUndefined()
  expect(unconfigured.CATHORIZON_INHERITED_CONFIG).toBeUndefined()
})

test("marks an automatic environment-selected import without replacing its local write target", () => {
  const f = fixture()
  const selected = path.join(f.directory, "selected.jsonc")
  fs.writeFileSync(selected, f.content)
  const local = path.join(f.profile, "config/opencode")
  const env: NodeJS.ProcessEnv = {
    CATHORIZON_PROFILE_ROOT: f.profile,
    CATHORIZON_OPENCODE_CONFIG: selected,
    OPENCODE_CONFIG_DIR: local,
  }
  expect(inheritOpenCodeConfig(env)).toBe(selected)
  expect(env.OPENCODE_CONFIG).toBe(selected)
  expect(env.CATHORIZON_INHERITED_CONFIG).toBe(selected)
  expect(isInheritedOpenCodeConfig(selected, env)).toBe(true)
  expect(isInheritedOpenCodeConfig(f.source, env)).toBe(false)
  expect(env.OPENCODE_CONFIG_DIR).toBe(local)
  expect(fs.readFileSync(selected, "utf8")).toBe(f.content)
  expect(fs.readFileSync(f.source, "utf8")).toBe(f.content)
})

test("recognizes only the marked inherited path after resolving equivalent paths", () => {
  const f = fixture()
  const env: NodeJS.ProcessEnv = { CATHORIZON_INHERITED_CONFIG: f.source }
  const equivalent = `${f.directory}${path.sep}unused${path.sep}..${path.sep}original.jsonc`
  expect(isInheritedOpenCodeConfig(equivalent, env)).toBe(true)
  expect(isInheritedOpenCodeConfig(f.source, {})).toBe(false)
  expect(isInheritedOpenCodeConfig(undefined, env)).toBe(false)
  expect(isInheritedOpenCodeConfig("", env)).toBe(false)
  expect(isInheritedOpenCodeConfig(path.join(f.directory, "manual.jsonc"), env)).toBe(false)
})

test("retains the import marker on repeated initialization without marking a later explicit file", () => {
  const f = fixture()
  const env: NodeJS.ProcessEnv = { CATHORIZON_PROFILE_ROOT: f.profile }
  expect(inheritOpenCodeConfig(env)).toBe(f.source)
  expect(inheritOpenCodeConfig(env)).toBeUndefined()
  expect(isInheritedOpenCodeConfig(env.OPENCODE_CONFIG, env)).toBe(true)
  env.OPENCODE_CONFIG = path.join(f.directory, "manual.jsonc")
  expect(inheritOpenCodeConfig(env)).toBeUndefined()
  expect(env.CATHORIZON_INHERITED_CONFIG).toBe(f.source)
  expect(isInheritedOpenCodeConfig(env.OPENCODE_CONFIG, env)).toBe(false)
})

test("rejects relative imports and reports missing configured files", () => {
  expect(() => inheritOpenCodeConfig({ CATHORIZON_OPENCODE_CONFIG: "relative.jsonc" })).toThrow("absolute JSON/JSONC")
  const f = fixture()
  const invalid: NodeJS.ProcessEnv = { CATHORIZON_OPENCODE_CONFIG: path.join(f.directory, "missing.jsonc") }
  expect(() => inheritOpenCodeConfig(invalid)).toThrow()
  expect(invalid.OPENCODE_CONFIG).toBeUndefined()
  expect(invalid.CATHORIZON_INHERITED_CONFIG).toBeUndefined()
})
