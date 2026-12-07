import { beforeEach, expect, test } from "bun:test"
import fs from "node:fs"
import path from "node:path"
import * as Settings from "../src/larpcode-settings"

const file = Settings.filePath()
const data = process.env.XDG_DATA_HOME
if (!data || path.resolve(file) !== path.resolve(data, "opencode", "larpcode-settings.json")) {
  throw new Error("Gateway settings tests require an isolated XDG_DATA_HOME")
}

const previous = {
  autoRotate: false,
  freeFallback: false,
  egress: "tor",
  forceTor: true,
  speed: "balanced",
  mode: "normal",
  richPresence: false,
  marketplaceApiKey: "marketplace-fixture-key",
  localGatewayEnabled: false,
  localGatewayPort: 4199,
  futureSetting: { retained: true },
}
const read = () => JSON.parse(fs.readFileSync(file, "utf8"))

beforeEach(() => {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(previous))
})

test("keeps the existing gateway port and defaults its private key and model to empty", () => {
  fs.unlinkSync(file)
  expect(Settings.resolved()).toMatchObject({
    localGatewayPort: 4199,
    localGatewayApiKey: "",
    localGatewayModel: "",
  })
  expect(fs.existsSync(file)).toBe(false)
})

test("persists gateway fields without changing existing settings, provider configs or provider environment keys", () => {
  const original = path.join(path.dirname(file), "original.jsonc")
  const local = path.join(path.dirname(file), "local-config.jsonc")
  const content = '// Keep original bytes and relative references.\n{"model":"xingchi/original", "providers":{"xingchi":{"settings":{"apiKey":"{file:keys.txt}"}},"freegg":{"settings":{"apiKey":"freegg-fixture"}},"agentrouter":{"settings":{"apiKey":"agentrouter-fixture"}}},}\n'
  const localContent = '// Local composer selection stays independent.\n{"model":"freegg/local",}\n'
  fs.writeFileSync(original, content)
  fs.writeFileSync(local, localContent)
  const variables = {
    OPENCODE_CONFIG: original,
    XINGCHI_API_KEY: "xingchi-env-fixture",
    FREEGG_API_KEY: "freegg-env-fixture",
    AGENTROUTER_API_KEY: "agentrouter-env-fixture",
    CATHORIZON_GATEWAY_API_KEY: "unused-environment-fixture",
  }
  const saved = Object.fromEntries(Object.keys(variables).map((key) => [key, process.env[key]]))
  try {
    for (const [key, value] of Object.entries(variables)) process.env[key] = value
    const patch = { localGatewayApiKey: "cathorizon-fixture-secret", localGatewayModel: "opencode/gateway-model" }
    expect(Settings.set(patch)).toMatchObject(patch)
    expect(read()).toEqual({ ...previous, ...patch })
    expect(Settings.resolved()).toMatchObject(patch)
    expect(fs.readFileSync(original, "utf8")).toBe(content)
    expect(fs.readFileSync(local, "utf8")).toBe(localContent)
    for (const [key, value] of Object.entries(variables)) expect(process.env[key]).toBe(value)
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
})

test("reloads gateway-only changes from disk and preserves them when an unrelated setting changes", () => {
  const patch = { localGatewayApiKey: "cathorizon-first-secret", localGatewayModel: "opencode/first" }
  Settings.set(patch)
  const changed = { localGatewayApiKey: "cathorizon-next-secret", localGatewayModel: "opencode/next" }
  fs.writeFileSync(file, JSON.stringify({ ...read(), ...changed }))
  expect(Settings.resolved()).toMatchObject(changed)
  expect(Settings.set({ localGatewayEnabled: true })).toMatchObject(changed)
  expect(read()).toEqual({ ...previous, ...changed, localGatewayEnabled: true })
})

test("rotates or clears only the gateway key and permits a blank automatic model", () => {
  Settings.set({ localGatewayApiKey: "cathorizon-first-secret", localGatewayModel: "opencode/selected" })
  Settings.set({ localGatewayApiKey: "cathorizon-rotated-secret" })
  expect(Settings.resolved()).toMatchObject({
    localGatewayApiKey: "cathorizon-rotated-secret",
    localGatewayModel: "opencode/selected",
  })
  expect(Settings.set({ localGatewayApiKey: "", localGatewayModel: "   " })).toMatchObject({
    localGatewayApiKey: "",
    localGatewayModel: "",
  })
  expect(read()).toEqual({ ...previous, localGatewayApiKey: "", localGatewayModel: "" })
})

test("accepts the key and model length boundaries", () => {
  for (const length of [16, 256]) {
    const patch = { localGatewayApiKey: "k".repeat(length), localGatewayModel: "m".repeat(256) }
    expect(Settings.set(patch)).toMatchObject(patch)
    expect(read()).toEqual({ ...previous, ...patch })
  }
})

test("rejects invalid gateway keys atomically without writing or exposing their values", () => {
  Settings.set({ localGatewayApiKey: "cathorizon-existing-secret", localGatewayModel: "opencode/existing" })
  const before = fs.readFileSync(file, "utf8")
  for (const value of ["k".repeat(15), "k".repeat(257), "fixture\rkey-secret", "fixture\nkey-secret", "fixture\0key-secret", 123, null, true, {}]) {
    expect(() => Settings.set({ localGatewayPort: 4299, localGatewayApiKey: value } as Settings.Patch))
      .toThrow("localGatewayApiKey must be empty or 16 to 256 characters without CR, LF or NUL")
    expect(fs.readFileSync(file, "utf8")).toBe(before)
  }
})

test("rejects invalid gateway models atomically including control characters before trimming", () => {
  Settings.set({ localGatewayApiKey: "cathorizon-existing-secret", localGatewayModel: "opencode/existing" })
  const before = fs.readFileSync(file, "utf8")
  for (const value of ["m".repeat(257), "model\n", "\tmodel", "model\0", "model\u007f", "model\u0085", 123, null, true, {}]) {
    expect(() => Settings.set({ localGatewayApiKey: "cathorizon-changed-secret", localGatewayModel: value } as Settings.Patch))
      .toThrow("localGatewayModel must be at most 256 characters without control characters")
    expect(fs.readFileSync(file, "utf8")).toBe(before)
  }
})

test("falls back from invalid persisted gateway fields without rewriting the stored file", () => {
  const content = JSON.stringify({ ...previous, localGatewayApiKey: "short", localGatewayModel: "bad\nmodel" })
  fs.writeFileSync(file, content)
  expect(Settings.resolved()).toMatchObject({
    localGatewayApiKey: "",
    localGatewayModel: "",
    localGatewayPort: previous.localGatewayPort,
    marketplaceApiKey: previous.marketplaceApiKey,
  })
  expect(fs.readFileSync(file, "utf8")).toBe(content)
})

test("normalizes gateway key whitespace on save and reload, rejects short trimmed keys and clears blank keys", () => {
  const key = "cathorizon-whitespace-fixture-key"
  const padded = ` \t${key}\t `
  expect(Settings.set({ localGatewayApiKey: padded }).localGatewayApiKey).toBe(key)
  expect(read()).toEqual({ ...previous, localGatewayApiKey: key })
  expect(Settings.resolved().localGatewayApiKey).toBe(key)

  // Existing padded values resolve consistently without rewriting the source.
  const stored = JSON.stringify({ ...previous, localGatewayApiKey: padded })
  fs.writeFileSync(file, stored)
  expect(Settings.resolved().localGatewayApiKey).toBe(key)
  expect(fs.readFileSync(file, "utf8")).toBe(stored)

  // Padding cannot make a short key pass the minimum length validation.
  expect(() => Settings.set({ localGatewayPort: 4299, localGatewayApiKey: ` ${"k".repeat(15)} ` }))
    .toThrow("localGatewayApiKey must be empty or 16 to 256 characters without CR, LF or NUL")
  expect(fs.readFileSync(file, "utf8")).toBe(stored)
  expect(Settings.resolved().localGatewayPort).toBe(previous.localGatewayPort)

  expect(Settings.set({ localGatewayApiKey: " \t " }).localGatewayApiKey).toBe("")
  expect(read()).toEqual({ ...previous, localGatewayApiKey: "" })
  expect(Settings.resolved().localGatewayApiKey).toBe("")
})
