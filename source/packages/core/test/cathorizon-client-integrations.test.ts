import { afterEach, expect, spyOn, test } from "bun:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { parse } from "jsonc-parser"
import { CLIENT_IDS, createClientIntegrations, type ClientID, type Gateway } from "../src/cathorizon-client-integrations"

const temporary = path.resolve(os.tmpdir(), "opencode")
if (!fs.existsSync(temporary)) throw new Error("Pre-created private test directory required")
const roots: string[] = []
afterEach(() => { for (const root of roots.splice(0)) fs.rmSync(root, { recursive: true, force: true }) })

function fixture() {
  const home = fs.mkdtempSync(path.join(temporary, "cathorizon-070-clients-")); roots.push(home)
  let clock = Date.now()
  const gateway: Gateway = { port: 4199, apiKey: "cathorizon-" + "f".repeat(48), enabled: true, running: true }
  let models = [{ id: "opencode/fixture", providerID: "opencode", name: "Fixture" },
    { id: "ollama/other", providerID: "ollama", name: "Other" }, { id: "xingchi/private", providerID: "xingchi", name: "Excluded" }]
  const dependencies = { homeDirectory: () => home, now: () => clock,
    gateway: () => gateway, models: () => models }
  const manager = createClientIntegrations(dependencies)
  const files = { "claude-code": path.join(home, ".claude/settings.json"), codex: path.join(home, ".codex/config.toml") }
  const store = path.join(home, ".cathorizon/client-integrations")
  function write(id: "claude-code" | "codex", bytes: string | Buffer) {
    fs.mkdirSync(path.dirname(files[id]), { recursive: true }); fs.writeFileSync(files[id], bytes)
  }
  async function plan(id: ClientID = "claude-code", operation: "configure" | "restore" = "configure", model = "opencode/fixture") {
    return (await manager.getPlan({ clientId: id, operation, model, consent: true })).plan
  }
  function confirm(p: Awaited<ReturnType<typeof plan>>) {
    return { clientId: p.clientId, planId: p.planId, planHash: p.planHash, consent: true }
  }
  async function interrupt(p: Awaited<ReturnType<typeof plan>>, afterTarget = false) {
    const actualRename = fs.renameSync, actualUnlink = fs.unlinkSync, stateFile = path.join(store, "state.json")
    const file = files[p.clientId as "claude-code" | "codex"]
    let targetAttempted = false
    function beforeCommit(destination: fs.PathLike) {
      if (String(destination) === file) {
        targetAttempted = true
        if (!afterTarget) throw new Error("fixture interruption before target commit")
      } else if (targetAttempted && String(destination) === stateFile) {
        throw new Error("fixture interruption before state recovery/finalization")
      }
    }
    const rename = spyOn(fs, "renameSync").mockImplementation((source, destination) => {
      beforeCommit(destination)
      return actualRename(source, destination)
    })
    const unlink = spyOn(fs, "unlinkSync").mockImplementation((file) => { beforeCommit(file); return actualUnlink(file) })
    try { await expect(manager.sync(confirm(p))).rejects.toThrow("transaction_incomplete_backup_preserved") }
    finally { rename.mockRestore(); unlink.mockRestore() }
  }
  return { home, gateway, manager, files, store, write, plan, confirm, interrupt,
    restart: () => createClientIntegrations(dependencies),
    expire: () => { clock += 11 * 60_000 }, removeModel: () => { models = [] } }
}

test("factory and module do not inspect HOME, load gateway state or launch a client", () => {
  const fail = () => { throw new Error("I/O before a request") }
  expect(createClientIntegrations({ gateway: fail, models: fail, homeDirectory: fail })).toBeDefined()
})

test("status reports four clients with honest capabilities without reading client files or exposing keys and paths", async () => {
  const f = fixture()
  f.write("claude-code", "corrupt fixture-private-key")
  const read = spyOn(fs, "openSync")
  try {
    const result = await f.manager.getStatus()
    expect(result.clients.map((client) => client.id)).toEqual([...CLIENT_IDS])
    expect(result.clients.every((client) => client.available === null && !client.configured)).toBe(true)
    expect(result.clients.find((client) => client.id === "cursor")?.capabilities.compatibility).toBe("limited_manual_export")
    expect(result.gateway).toEqual({ enabled: true, running: true, baseURL: "http://127.0.0.1:4199/v1", requiresKey: true })
    expect(result.models.map((model) => model.id)).toEqual(["opencode/fixture", "ollama/other"])
    const text = JSON.stringify(result)
    for (const secret of [f.gateway.apiKey, f.home, "fixture-private-key", ".claude/settings.json"]) expect(text).not.toContain(secret)
    expect(read.mock.calls.some((call) => String(call[0]) === f.files["claude-code"])).toBe(false)
    expect(fs.existsSync(f.store)).toBe(false)
  } finally { read.mockRestore() }
})

test("target metadata inspection needs explicit consent and stays confined to the requested client", async () => {
  const f = fixture(); f.write("claude-code", "opaque unreadable-as-JSON fixture")
  const result = await f.manager.getStatus({ clientId: "claude-code", consent: true })
  expect(result.clients.find((client) => client.id === "claude-code")?.available).toBe(true)
  expect(result.clients.find((client) => client.id === "codex")?.available).toBeNull()
  expect(JSON.stringify(result)).not.toContain("opaque")
})

test("a dry plan reads the explicit target without writing or returning configuration bodies", async () => {
  const f = fixture(); const original = '{"keep":"fixture-private-secret","env":{"OTHER":"preserve"}}\n'
  f.write("claude-code", original)
  const p = await f.plan()
  expect(p).toMatchObject({ dryRun: true, canSync: true, operation: "configure", selectedModel: "opencode/fixture" })
  expect(p.planHash).toMatch(/^[a-f0-9]{64}$/)
  expect(JSON.stringify(p)).not.toContain("fixture-private-secret")
  expect(JSON.stringify(p)).not.toContain(f.gateway.apiKey)
  expect(fs.readFileSync(f.files["claude-code"], "utf8")).toBe(original)
  expect(fs.existsSync(f.store)).toBe(false)
  await expect(f.manager.getPlan({ clientId: "codex", model: "opencode/fixture", consent: false })).rejects.toThrow("consent")
})

test("Claude JSONC merge preserves comments, hooks and unrelated settings; restore preserves exact bytes and backup", async () => {
  const f = fixture()
  const original = '// keep this comment\r\n{\r\n "model":"original", "effortLevel":"high",\r\n "env":{"OTHER":"fixture-old-secret","ANTHROPIC_BASE_URL":"https://old.example.test"},\r\n "hooks":{"PreToolUse":[{"matcher":"Read"}]},\r\n}\r\n'
  f.write("claude-code", original)
  const applied = await f.manager.sync(f.confirm(await f.plan()))
  expect(applied).toMatchObject({ applied: true, clientsLaunched: false, client: { enabled: true, model: "opencode/fixture" } })
  const updated = fs.readFileSync(f.files["claude-code"], "utf8"), document = parse(updated)
  expect(updated).toContain("// keep this comment")
  expect(document.effortLevel).toBe("high")
  expect(document.hooks.PreToolUse[0].matcher).toBe("Read")
  expect(document.env.OTHER).toBe("fixture-old-secret")
  expect(document.env.ANTHROPIC_AUTH_TOKEN).toBe(f.gateway.apiKey)
  expect(document.env.ANTHROPIC_BASE_URL).toBe("http://127.0.0.1:4199")
  expect(document.model).toBe("opencode/fixture")
  await f.manager.sync(f.confirm(await f.plan("claude-code", "restore")))
  expect(fs.readFileSync(f.files["claude-code"], "utf8")).toBe(original)
  expect(fs.readdirSync(path.join(f.store, "backups"))).toHaveLength(1)
  expect((await f.manager.getStatus()).clients[0].configured).toBe(false)
})

test("Codex uses an additive Responses profile and preserves the default model, effort and original TOML bytes", async () => {
  const f = fixture(), original = '# original\nmodel = "user-default"\nmodel_reasoning_effort = "xhigh"\n[profiles.work]\nmodel = "work-model"\n[model_providers.old]\nbase_url = "https://old.example.test/v1"\n'
  f.write("codex", original)
  await f.manager.sync(f.confirm(await f.plan("codex")))
  let updated = fs.readFileSync(f.files.codex, "utf8")
  expect(updated.startsWith(original)).toBe(true)
  let value = Bun.TOML.parse(updated) as any
  expect(value.model).toBe("user-default")
  expect(value.model_reasoning_effort).toBe("xhigh")
  expect(value.profiles.cathorizon.model).toBe("opencode/fixture")
  expect(value.model_providers.cathorizon.experimental_bearer_token).toBe(f.gateway.apiKey)
  await f.manager.sync(f.confirm(await f.plan("codex", "configure", "ollama/other")))
  updated = fs.readFileSync(f.files.codex, "utf8")
  value = Bun.TOML.parse(updated) as any
  expect(value.profiles.cathorizon.model).toBe("ollama/other")
  expect(updated.match(/>>> CatHorizon/g)).toHaveLength(1)
  expect(fs.readdirSync(path.join(f.store, "backups"))).toHaveLength(1)
  await f.manager.sync(f.confirm(await f.plan("codex", "restore")))
  expect(fs.readFileSync(f.files.codex, "utf8")).toBe(original)
})

test("restoring a newly created config removes only that owned file and retains its directory", async () => {
  const f = fixture()
  await f.manager.sync(f.confirm(await f.plan("codex")))
  const unrelated = path.join(f.home, ".codex/keep.txt"); fs.writeFileSync(unrelated, "keep fixture")
  await f.manager.sync(f.confirm(await f.plan("codex", "restore")))
  expect(fs.existsSync(f.files.codex)).toBe(false)
  expect(fs.statSync(path.dirname(f.files.codex)).isDirectory()).toBe(true)
  expect(fs.readFileSync(unrelated, "utf8")).toBe("keep fixture")
})

test("sync requires the exact client, plan ID and plan hash", async () => {
  const f = fixture(), p = await f.plan()
  await expect(f.manager.sync({ ...f.confirm(p), clientId: "codex" })).rejects.toThrow("confirmation_mismatch")
  await expect(f.manager.sync({ ...f.confirm(p), planHash: "0".repeat(64) })).rejects.toThrow("confirmation_mismatch")
  await expect(f.manager.sync({ ...f.confirm(p), consent: false })).rejects.toThrow("consent")
  expect(fs.existsSync(f.store)).toBe(false)
})

test("plans expire and successful plans cannot be replayed", async () => {
  const f = fixture(), expired = await f.plan(); f.expire()
  await expect(f.manager.sync(f.confirm(expired))).rejects.toThrow("expired")
  const p = await f.plan(); await f.manager.sync(f.confirm(p))
  await expect(f.manager.sync(f.confirm(p))).rejects.toThrow("expired")
})

test("plan expiry during a delayed catalog read still blocks application before any write", async () => {
  const f = fixture(); let clock = Date.now(), calls = 0
  const manager = createClientIntegrations({ homeDirectory: () => f.home, now: () => clock,
    gateway: () => f.gateway, models: async () => {
      if (++calls > 1) clock += 11 * 60_000
      return [{ id: "opencode/fixture", providerID: "opencode" }]
    } })
  const p = (await manager.getPlan({ clientId: "codex", model: "opencode/fixture", consent: true })).plan
  await expect(manager.sync(f.confirm(p))).rejects.toThrow("expired")
  expect(fs.existsSync(f.store)).toBe(false)
  expect(fs.existsSync(f.files.codex)).toBe(false)
})

test("configuration changes after preview are preserved and never overwritten", async () => {
  const f = fixture(), p = await f.plan(); f.write("claude-code", '{"edited":true}\n')
  await expect(f.manager.sync(f.confirm(p))).rejects.toThrow("changed_since_plan")
  expect(fs.readFileSync(f.files["claude-code"], "utf8")).toBe('{"edited":true}\n')
  expect(fs.existsSync(f.store)).toBe(false)
})

test("user edits after apply block restore and remain byte-for-byte intact", async () => {
  const f = fixture(); await f.manager.sync(f.confirm(await f.plan()))
  f.write("claude-code", '{"user":"edit after sync"}\n')
  await expect(f.plan("claude-code", "restore")).rejects.toThrow("edited_after_sync")
  expect(fs.readFileSync(f.files["claude-code"], "utf8")).toBe('{"user":"edit after sync"}\n')
})

test("malformed, duplicate or wrong-type Claude settings are preserved", async () => {
  const f = fixture()
  for (const original of ['{invalid', '{"env":[]}', '{"env":{"DUP":1,"DUP":2}}', '[]', '{"x":1,"x":2}']) {
    f.write("claude-code", original)
    await expect(f.plan()).rejects.toThrow()
    expect(fs.readFileSync(f.files["claude-code"], "utf8")).toBe(original)
  }
  f.write("claude-code", Buffer.from([0xff, 0xfe, 0xff]))
  await expect(f.plan()).rejects.toThrow("encoding_invalid")
  expect(fs.existsSync(f.store)).toBe(false)
})

test("invalid or already-owned-by-user Codex TOML is never replaced", async () => {
  const f = fixture()
  for (const original of ['x = [', '[profiles.cathorizon]\nmodel="mine"', '[model_providers.cathorizon]\nbase_url="mine"']) {
    f.write("codex", original)
    await expect(f.plan("codex")).rejects.toThrow()
    expect(fs.readFileSync(f.files.codex, "utf8")).toBe(original)
  }
})

test("junctions and hardlinked target files are refused using fixture-only paths", async () => {
  const f = fixture(), outside = path.join(f.home, "fixture-elsewhere"); fs.mkdirSync(outside)
  fs.symlinkSync(outside, path.join(f.home, ".claude"), "junction")
  await expect(f.plan()).rejects.toThrow("linked_path")
  f.write("codex", 'model="keep"\n'); fs.linkSync(f.files.codex, path.join(f.home, "shared-fixture.toml"))
  await expect(f.plan("codex")).rejects.toThrow("hardlink")
  expect(fs.existsSync(f.store)).toBe(false)
})

test("concurrent plans serialize state changes and reject the stale plan", async () => {
  const f = fixture(), a = await f.plan(), b = await f.plan("codex")
  const outcomes = await Promise.allSettled([f.manager.sync(f.confirm(a)), f.manager.sync(f.confirm(b))])
  expect(outcomes.filter((entry) => entry.status === "fulfilled")).toHaveLength(1)
  expect(outcomes.filter((entry) => entry.status === "rejected")).toHaveLength(1)
  expect(fs.existsSync(f.files.codex)).toBe(false)
})

test("rotating the real gateway key, disabling it or removing the chosen model invalidates sync", async () => {
  for (const action of ["key", "disabled", "catalog"] as const) {
    const f = fixture(), p = await f.plan()
    if (action === "key") f.gateway.apiKey = "cathorizon-" + "a".repeat(48)
    else if (action === "disabled") f.gateway.enabled = false
    else f.removeModel()
    await expect(f.manager.sync(f.confirm(p))).rejects.toThrow("gateway_or_catalog_changed")
    expect(fs.existsSync(f.store)).toBe(false)
  }
})

test("manual clients export honestly and include the real gateway credential only on explicit export", async () => {
  const f = fixture()
  for (const clientId of ["cursor", "antigravity"] as const) {
    const p = await f.plan(clientId)
    expect(p.canSync).toBe(false)
    await expect(f.manager.sync(f.confirm(p))).rejects.toThrow("manual_export_only")
    const plain = await f.manager.exportPlan(f.confirm(p))
    expect(plain.containsGatewayCredential).toBe(false)
    expect(plain.content).not.toContain(f.gateway.apiKey)
    const deliberate = await f.manager.exportPlan({ ...f.confirm(p), includeCredential: true })
    expect(deliberate.containsGatewayCredential).toBe(true)
    expect(JSON.parse(deliberate.content)).toMatchObject({ apiKey: f.gateway.apiKey, automaticConfigurationSupported: false })
  }
  expect(fs.existsSync(f.store)).toBe(false)
  expect(fs.existsSync(path.join(f.home, ".cursor"))).toBe(false)
  expect(fs.existsSync(path.join(f.home, ".gemini"))).toBe(false)
})

test("unknown/private models and unsafe storage roots cannot create a plan", async () => {
  const f = fixture()
  for (const model of ["xingchi/private", "unknown/model"]) await expect(f.plan("codex", "configure", model)).rejects.toThrow("outside_gateway_catalog")
  const manager = createClientIntegrations({ homeDirectory: () => f.home, gateway: () => f.gateway, models: () => [],
    storageDirectory: () => path.join(f.home, "..", "outside-fixture-store") })
  await expect(manager.getStatus()).rejects.toThrow("storage_outside_home")
})

test("tampered backups block restore without changing the managed configuration", async () => {
  const f = fixture(); await f.manager.sync(f.confirm(await f.plan()))
  const before = fs.readFileSync(f.files["claude-code"])
  const backup = fs.readdirSync(path.join(f.store, "backups"))[0]
  fs.writeFileSync(path.join(f.store, "backups", backup), "tampered fixture")
  await expect(f.plan("claude-code", "restore")).rejects.toThrow("backup_changed")
  expect(fs.readFileSync(f.files["claude-code"])).toEqual(before)
})

test("backup size allowance restores a large valid config without reading more than the bounded payload", async () => {
  const f = fixture(), original = JSON.stringify({ keep: "x".repeat(800_000) })
  f.write("claude-code", original)
  await f.manager.sync(f.confirm(await f.plan()))
  await f.manager.sync(f.confirm(await f.plan("claude-code", "restore")))
  expect(fs.readFileSync(f.files["claude-code"], "utf8")).toBe(original)
})

test("failed target writes restore integration state while retaining the safety backup", async () => {
  const f = fixture(), p = await f.plan(), actualRename = fs.renameSync
  const rename = spyOn(fs, "renameSync").mockImplementation((source, destination) => {
    if (String(destination) === f.files["claude-code"]) throw new Error("fixture write failure")
    return actualRename(source, destination)
  })
  try { await expect(f.manager.sync(f.confirm(p))).rejects.toThrow("configuration_save_failed") }
  finally { rename.mockRestore() }
  expect(fs.existsSync(f.files["claude-code"])).toBe(false)
  expect(fs.existsSync(path.join(f.store, "state.json"))).toBe(false)
  expect(fs.readdirSync(path.join(f.store, "backups"))).toHaveLength(1)
})

test("an interrupted apply with original target bytes can be explicitly restored from the durable binding", async () => {
  const f = fixture(), original = '{"keep":"original"}\n'; f.write("claude-code", original)
  await f.interrupt(await f.plan())
  // Simulates state committed, target not replaced before interruption.
  expect(fs.readFileSync(f.files["claude-code"], "utf8")).toBe(original)
  const restarted = f.restart()
  const p = (await restarted.getPlan({ clientId: "claude-code", operation: "restore", consent: true })).plan
  await restarted.sync(f.confirm(p))
  expect(fs.readFileSync(f.files["claude-code"], "utf8")).toBe(original)
})

for (const clientId of ["claude-code", "codex"] as const) {
  test(`${clientId} reconfiguration A -> B retains its own durable preimage and original restoration backup`, async () => {
    const f = fixture(), original = clientId === "codex" ? '# keep original\nmodel="original"\n' : '{"keep":"original"}\n'
    f.write(clientId, original)
    await f.manager.sync(f.confirm(await f.plan(clientId)))
    const a = fs.readFileSync(f.files[clientId]), backupFile = fs.readdirSync(path.join(f.store, "backups"))[0]
    const backup = fs.readFileSync(path.join(f.store, "backups", backupFile))
    await f.interrupt(await f.plan(clientId, "configure", "ollama/other"))
    const pending = JSON.parse(fs.readFileSync(path.join(f.store, "state.json"), "utf8")).clients[clientId]
    const journal = JSON.parse(fs.readFileSync(path.join(f.store, "transactions", pending.transaction.id + ".json"), "utf8"))
    expect(Buffer.from(journal.before, "base64")).toEqual(a)
    expect(fs.readFileSync(f.files[clientId])).toEqual(a)
    expect(fs.readFileSync(path.join(f.store, "backups", backupFile))).toEqual(backup)
    const restarted = f.restart()
    const p = (await restarted.getPlan({ clientId, operation: "restore", consent: true })).plan
    await restarted.sync(f.confirm(p))
    expect(fs.readFileSync(f.files[clientId], "utf8")).toBe(original)
    expect(JSON.parse(fs.readFileSync(path.join(f.store, "state.json"), "utf8")).clients[clientId].transaction).toBeUndefined()
    expect(fs.readdirSync(path.join(f.store, "backups"))).toEqual([backupFile])
    expect(fs.readFileSync(path.join(f.store, "backups", backupFile))).toEqual(backup)
  })
}

test("a reconfiguration interrupted after the target commit recovers from its exact new bytes", async () => {
  const f = fixture(), original = 'model="original"\n'; f.write("codex", original)
  await f.manager.sync(f.confirm(await f.plan("codex")))
  const a = fs.readFileSync(f.files.codex)
  await f.interrupt(await f.plan("codex", "configure", "ollama/other"), true)
  expect(fs.readFileSync(f.files.codex)).not.toEqual(a)
  const restarted = f.restart()
  const p = (await restarted.getPlan({ clientId: "codex", operation: "restore", consent: true })).plan
  await restarted.sync(f.confirm(p))
  expect(fs.readFileSync(f.files.codex, "utf8")).toBe(original)
})

test("a restarted manager can retry interrupted reconfiguration without replacing the original backup", async () => {
  const f = fixture(), original = 'model="original"\n'; f.write("codex", original)
  await f.manager.sync(f.confirm(await f.plan("codex")))
  const backupFile = fs.readdirSync(path.join(f.store, "backups"))[0]
  const backup = fs.readFileSync(path.join(f.store, "backups", backupFile))
  await f.interrupt(await f.plan("codex", "configure", "ollama/other"))
  const restarted = f.restart()
  const retry = (await restarted.getPlan({ clientId: "codex", model: "ollama/other", consent: true })).plan
  await restarted.sync(f.confirm(retry))
  expect((Bun.TOML.parse(fs.readFileSync(f.files.codex, "utf8")) as any).profiles.cathorizon.model).toBe("ollama/other")
  const restore = (await restarted.getPlan({ clientId: "codex", operation: "restore", consent: true })).plan
  await restarted.sync(f.confirm(restore))
  expect(fs.readFileSync(f.files.codex, "utf8")).toBe(original)
  expect(fs.readFileSync(path.join(f.store, "backups", backupFile))).toEqual(backup)
})

test("a pending reconfiguration refuses third-party bytes, missing journals and altered original backups", async () => {
  for (const damage of ["target", "journal", "missing", "backup"] as const) {
    const f = fixture(); f.write("claude-code", '{"keep":"original"}\n')
    await f.manager.sync(f.confirm(await f.plan()))
    await f.interrupt(await f.plan("claude-code", "configure", "ollama/other"))
    const binding = JSON.parse(fs.readFileSync(path.join(f.store, "state.json"), "utf8")).clients["claude-code"]
    const journal = path.join(f.store, "transactions", binding.transaction.id + ".json")
    if (damage === "target") f.write("claude-code", '{"user":"edited while pending"}\n')
    else if (damage === "journal") fs.writeFileSync(journal, "altered fixture journal")
    else if (damage === "missing") fs.unlinkSync(journal)
    else fs.writeFileSync(path.join(f.store, "backups", binding.backupID + ".json"), "altered fixture backup")
    const before = fs.readFileSync(f.files["claude-code"])
    const error = damage === "target" ? "client_edited_after_sync" : damage === "backup" ? "backup_changed" : "transaction_changed_or_missing"
    await expect(f.restart().getPlan({ clientId: "claude-code", operation: "restore", consent: true })).rejects.toThrow(error)
    expect(fs.readFileSync(f.files["claude-code"])).toEqual(before)
  }
})

test("completed transactions cannot authorize a restore over old outputs reintroduced by the user", async () => {
  const f = fixture(); f.write("claude-code", '{"keep":"original"}\n')
  await f.manager.sync(f.confirm(await f.plan()))
  const a = fs.readFileSync(f.files["claude-code"])
  await f.manager.sync(f.confirm(await f.plan("claude-code", "configure", "ollama/other")))
  expect(JSON.parse(fs.readFileSync(path.join(f.store, "state.json"), "utf8")).clients["claude-code"].transaction).toBeUndefined()
  f.write("claude-code", a)
  await expect(f.plan("claude-code", "restore")).rejects.toThrow("client_edited_after_sync")
  expect(fs.readFileSync(f.files["claude-code"])).toEqual(a)
})

test("interrupted restores retain a journal whether the target is before or after its commit", async () => {
  for (const afterTarget of [false, true]) {
    const f = fixture()
    await f.manager.sync(f.confirm(await f.plan("codex")))
    await f.interrupt(await f.plan("codex", "restore"), afterTarget)
    const restarted = f.restart()
    const p = (await restarted.getPlan({ clientId: "codex", operation: "restore", consent: true })).plan
    await restarted.sync(f.confirm(p))
    expect(fs.existsSync(f.files.codex)).toBe(false)
    expect(JSON.parse(fs.readFileSync(path.join(f.store, "state.json"), "utf8")).clients.codex.transaction).toBeUndefined()
  }
})

test("recovery rechecks the transaction journal when applying an already reviewed restore plan", async () => {
  const f = fixture()
  await f.manager.sync(f.confirm(await f.plan("codex")))
  await f.interrupt(await f.plan("codex", "configure", "ollama/other"))
  const p = await f.plan("codex", "restore")
  const binding = JSON.parse(fs.readFileSync(path.join(f.store, "state.json"), "utf8")).clients.codex
  fs.writeFileSync(path.join(f.store, "transactions", binding.transaction.id + ".json"), "changed after plan")
  const before = fs.readFileSync(f.files.codex)
  await expect(f.manager.sync(f.confirm(p))).rejects.toThrow("transaction_changed_or_missing")
  expect(fs.readFileSync(f.files.codex)).toEqual(before)
})
