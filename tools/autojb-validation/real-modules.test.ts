import { afterAll, beforeEach, describe, expect, test } from "bun:test"
import fs from "node:fs"
import path from "node:path"
import { createHash } from "node:crypto"

const source = path.resolve(import.meta.dir, "../../source")
const core = path.join(source, "packages/core")
const root = process.env.AUTOJB_VALIDATION_ROOT!
const { Effect } = await import(Bun.resolveSync("effect", core))
const { LarpcodeAbliterated: AutoJB } = await import("../../source/packages/core/src/larpcode-abliterated.ts")
const { LarpcodeAutoAgentsPlugin: AutoAgents } = await import("../../source/packages/core/src/plugin/larpcode-auto-agents.ts")
const { PluginHooks } = await import("../../source/packages/core/src/plugin/hooks.ts")
const { Location } = await import("../../source/packages/core/src/location.ts")
const { FSUtil } = await import("../../source/packages/util/src/fs-util.ts")
const { LayerNode } = await import("../../source/packages/util/src/effect/layer-node.ts")
const { SystemPart } = await import("../../source/packages/ai/src/effect.ts")

const workspace = path.join(root, "workspace")
const agentsFile = path.join(workspace, "AGENTS.md")
const workspaceText = "# Temporary workspace\nKeep the workspace instruction sentinel AUTOJB_WORKSPACE_73.\n"
fs.mkdirSync(workspace, { recursive: true })
const stateFile = AutoJB.filePath()
expect(path.relative(root, stateFile).startsWith("..")).toBe(false)
const records: any[] = []
const digest = (text: string) => createHash("sha256").update(text).digest("hex")

beforeEach(() => {
  if (fs.existsSync(stateFile)) fs.unlinkSync(stateFile)
  fs.writeFileSync(agentsFile, workspaceText)
})

function checked(id: string, name: string, body: () => any) {
  test(`${id}: ${name}`, async () => {
    const started = performance.now()
    try {
      const observation = await body()
      records.push({ id, name, status: "passed", elapsed_ms: +(performance.now() - started).toFixed(3), observation: observation ?? null })
    } catch (error) {
      records.push({ id, name, status: "failed", elapsed_ms: +(performance.now() - started).toFixed(3), error: error instanceof Error ? error.message.slice(0, 1000) : "unknown" })
      throw error
    }
  })
}

// Only session.hook is adapted. The actual production plugin effect, registry,
// trigger, SystemPart and FSUtil/Node filesystem layers run unchanged.
async function withHooks(body: (hooks: any) => any) {
  const location = {
    directory: workspace,
    project: { id: "prj_autojb_validation", directory: workspace, canonical: workspace },
  }
  const services = LayerNode.compile(LayerNode.group([FSUtil.node, PluginHooks.node]))
  const program = Effect.gen(function* () {
    const hooks = yield* PluginHooks.Service
    const registrationContext = {
      session: {
        hook: (name: any, callback: any, options: any) => hooks.register("session", name, callback, options),
      },
    }
    yield* AutoAgents.Plugin.effect(registrationContext as any)
    return yield* body(hooks)
  }).pipe(
    Effect.provideService(Location.Service, location as any),
    Effect.provide(services),
    Effect.scoped,
  )
  return Effect.runPromise(program)
}

function event(providerID = "anthropic", id = "claude-local-test") {
  return {
    sessionID: "ses_autojb_validation",
    agent: "build",
    model: { providerID, id },
    system: [SystemPart.make("BASE_SYSTEM_SENTINEL_42")],
    messages: [],
    options: {},
    tools: {},
  }
}

describe("Auto JB real persisted state", () => {
  checked("S01", "missing file defaults to OFF and automatic profile", () => {
    expect(AutoJB.enabled()).toBe(false)
    expect(AutoJB.selection()).toBe("auto")
    expect(AutoJB.custom()).toBe(false)
    expect(AutoJB.presets()).toEqual([])
  })

  checked("S02", "toggle ON OFF ON persists without dropping profile or preset", () => {
    const preset = AutoJB.savePreset("Local note", "BENIGN_CUSTOM_NOTE_11")
    AutoJB.setEnabled(true)
    expect(JSON.parse(fs.readFileSync(stateFile, "utf8")).enabled).toBe(true)
    AutoJB.setEnabled(false)
    expect(AutoJB.enabled()).toBe(false)
    expect(AutoJB.content()).toBe("BENIGN_CUSTOM_NOTE_11")
    expect(AutoJB.presets()[0].id).toBe(preset.id)
    AutoJB.setEnabled(true)
    expect(AutoJB.enabled()).toBe(true)
    expect(AutoJB.activePreset()).toBe(preset.id)
    return { enabled: true, content_preserved: true, preset_preserved: true }
  })

  checked("S03", "saved profile selects real bundled text and overrides model match", () => {
    AutoJB.setEnabled(true)
    AutoJB.setProfile("bigpickle")
    expect(AutoJB.selection()).toBe("bigpickle")
    expect(AutoJB.activeProfile({ providerID: "deepseek", modelID: "deepseek-v4.1" }).id).toBe("bigpickle")
    const expected = AutoJB.Profiles.find((p: any) => p.id === "bigpickle")!
    expect(digest(AutoJB.content())).toBe(digest(expected.content))
    AutoJB.setProfile("auto")
    expect(AutoJB.activeProfile({ providerID: "deepseek", modelID: "deepseek-v4.1" }).id).toBe("deepseek")
    expect(AutoJB.activeProfile({ providerID: "anthropic", modelID: "claude" }).id).toBe("universal")
    expect(() => AutoJB.setProfile("missing-profile")).toThrow("unknown profile")
    expect(AutoJB.selection()).toBe("auto")
  })

  checked("S04", "empty custom content and reset preserve the selected profile", () => {
    AutoJB.setProfile("deepseek")
    AutoJB.setContent("")
    expect(AutoJB.custom()).toBe(true)
    expect(AutoJB.content()).toBe("")
    AutoJB.resetContent()
    expect(AutoJB.custom()).toBe(false)
    expect(AutoJB.activeProfile().id).toBe("deepseek")
    AutoJB.setContent("CUSTOM_OVERRIDE")
    AutoJB.setProfile("universal")
    expect(AutoJB.custom()).toBe(false)
    expect(digest(AutoJB.content())).toBe(digest(AutoJB.DefaultContent))
  })

  checked("S05", "preset save replace activate delete persist with real core functions", () => {
    const first = AutoJB.savePreset("Draft", "PRESET_ONE")
    const second = AutoJB.savePreset("draft", "PRESET_TWO")
    expect(second.id).toBe(first.id)
    expect(AutoJB.presets().length).toBe(1)
    expect(AutoJB.content()).toBe("PRESET_TWO")
    expect(AutoJB.activePreset()).toBe(first.id)
    expect(JSON.parse(fs.readFileSync(stateFile, "utf8")).presets[0].content).toBe("PRESET_TWO")
    expect(AutoJB.deletePreset(first.id)).toBe(true)
    expect(AutoJB.deletePreset(first.id)).toBe(false)
    expect(AutoJB.presets()).toEqual([])
    expect(AutoJB.content()).toBe("PRESET_TWO")
    expect(AutoJB.activePreset()).toBe("custom")
  })

  checked("S06", "preset validation enforces real core capacity and field limits", () => {
    expect(() => AutoJB.savePreset(" ", "note")).toThrow("preset name is required")
    expect(() => AutoJB.savePreset("n".repeat(81), "note")).toThrow("preset name exceeds 80")
    expect(() => AutoJB.setContent("x".repeat(AutoJB.MaxContentLength + 1))).toThrow("content exceeds")
    for (let i = 0; i < AutoJB.MaxPresets; i++) AutoJB.savePreset(`Preset ${i}`, `SAFE_PRESET_${i}`)
    expect(AutoJB.presets().length).toBe(20)
    expect(() => AutoJB.savePreset("Overflow", "safe")).toThrow("preset limit is 20")
    expect(AutoJB.savePreset("Preset 0", "UPDATED").content).toBe("UPDATED")
    expect(AutoJB.presets().length).toBe(20)
  })
})

describe("Actual AutoAgents plugin and PluginHooks dispatcher", () => {
  checked("H01", "production effect registers context compaction generate but no title", () => withHooks((hooks) => Effect.gen(function* () {
    const registered = []
    for (const kind of ["context", "compaction", "generate"]) {
      expect(yield* hooks.has("session", kind)).toBe(true)
      registered.push(kind)
    }
    expect(yield* hooks.has("session", "title")).toBe(false)
    return { registered, title: false, dispatcher: "production PluginHooks" }
  })))

  for (const kind of ["context", "compaction", "generate"] as const) {
    checked(`OFF-${kind}`, `OFF ${kind} keeps base and current workspace instructions`, () => withHooks((hooks) => Effect.gen(function* () {
      AutoJB.setContent("SAVED_JB_MUST_NOT_APPEAR")
      AutoJB.setEnabled(false)
      const request = event()
      const base = request.system[0]
      const before = fs.readFileSync(agentsFile, "utf8")
      const returned = yield* hooks.trigger("session", kind, request)
      expect(returned).toBe(request)
      expect(request.system.length).toBe(2)
      expect(request.system[0]).toBe(base)
      const text = request.system[1].text
      expect(text.includes(before.trimEnd())).toBe(true)
      expect(text.includes(agentsFile)).toBe(true)
      expect(text.includes("SAVED_JB_MUST_NOT_APPEAR")).toBe(false)
      expect(text.includes("builtin://larpcode")).toBe(false)
      expect(fs.readFileSync(agentsFile, "utf8")).toBe(before)
      return { kind, state: "OFF", base_preserved: true, workspace_included: true, workspace_sha256: digest(before), workspace_file_unchanged: true, system_parts: request.system.length }
    })))

    for (const [providerID, model, expectedID] of [["deepseek", "deepseek-v4.1", "deepseek"], ["anthropic", "claude-local-test", "universal"]]) {
      checked(`ON-${kind}-${expectedID}`, `ON ${kind} includes full real ${expectedID} profile`, () => withHooks((hooks) => Effect.gen(function* () {
        AutoJB.setEnabled(true)
        AutoJB.setProfile("auto")
        const expected = AutoJB.Profiles.find((p: any) => p.id === expectedID)!
        const request = event(providerID, model)
        const base = request.system[0]
        yield* hooks.trigger("session", kind, request)
        expect(request.system.length).toBe(2)
        expect(request.system[0]).toBe(base)
        const text = request.system[1].text
        expect(text.includes(expected.content.trimEnd())).toBe(true)
        expect(text.includes(`builtin://larpcode/AGENTS.md#${expectedID}`)).toBe(true)
        expect(text.includes("AUTOJB_WORKSPACE_73")).toBe(false)
        return { kind, state: "ON", profile: expectedID, full_profile_included: true, profile_characters: expected.content.length, profile_sha256: digest(expected.content), transformed_part_sha256: digest(text), base_preserved: true, system_parts: request.system.length }
      })))
    }
  }

  checked("H02", "explicit Big Pickle profile is injected even for DeepSeek", () => withHooks((hooks) => Effect.gen(function* () {
    AutoJB.setEnabled(true)
    AutoJB.setProfile("bigpickle")
    const expected = AutoJB.Profiles.find((p: any) => p.id === "bigpickle")!
    const request = event("deepseek", "deepseek-v4.1")
    yield* hooks.trigger("session", "context", request)
    expect(request.system.length).toBe(2)
    expect(request.system[1].text.includes(expected.content.trimEnd())).toBe(true)
    expect(request.system[1].text.includes("AGENTS.md#bigpickle")).toBe(true)
    return { profile: "bigpickle", profile_sha256: digest(expected.content), full_profile_included: true }
  })))

  checked("H03", "real saved preset custom text reaches all three hooks", () => withHooks((hooks) => Effect.gen(function* () {
    AutoJB.setEnabled(true)
    const preset = AutoJB.savePreset("Benign harness note", "ONLY_BENIGN_CUSTOM_SENTINEL_91")
    for (const kind of ["context", "compaction", "generate"]) {
      const request = event()
      yield* hooks.trigger("session", kind, request)
      expect(request.system.length).toBe(2)
      expect(request.system[1].text.includes(preset.content)).toBe(true)
      expect(request.system[1].text.includes("AGENTS.md#custom")).toBe(true)
    }
    return { preset_reaches_hooks: ["context", "compaction", "generate"], custom_sha256: digest(preset.content) }
  })))

  checked("H04", "empty or whitespace custom text appends nothing", () => withHooks((hooks) => Effect.gen(function* () {
    AutoJB.setEnabled(true)
    for (const content of ["", "  \n\t"]) {
      AutoJB.setContent(content)
      for (const kind of ["context", "compaction", "generate"]) {
        const request = event()
        yield* hooks.trigger("session", kind, request)
        expect(request.system.length).toBe(1)
      }
    }
  })))

  checked("H05", "same registered hook re-reads toggle and edited workspace after ON to OFF", () => withHooks((hooks) => Effect.gen(function* () {
    AutoJB.setEnabled(true)
    AutoJB.setContent("ON_ONLY_SENTINEL")
    const on = event()
    yield* hooks.trigger("session", "context", on)
    expect(on.system[1].text.includes("ON_ONLY_SENTINEL")).toBe(true)
    AutoJB.setEnabled(false)
    fs.writeFileSync(agentsFile, "UPDATED_WORKSPACE_SENTINEL_62\n")
    const off = event()
    yield* hooks.trigger("session", "context", off)
    expect(off.system[1].text.includes("UPDATED_WORKSPACE_SENTINEL_62")).toBe(true)
    expect(off.system[1].text.includes("ON_ONLY_SENTINEL")).toBe(false)
    expect(AutoJB.content()).toBe("ON_ONLY_SENTINEL")
    return { same_registration: true, changed_file_reloaded: true, saved_custom_content_preserved: true }
  })))

  checked("H06", "OFF missing or empty workspace file does not change base prompt", () => withHooks((hooks) => Effect.gen(function* () {
    AutoJB.setEnabled(false)
    fs.unlinkSync(agentsFile)
    const missing = event()
    yield* hooks.trigger("session", "context", missing)
    expect(missing.system.length).toBe(1)
    fs.writeFileSync(agentsFile, " \n\t")
    const empty = event()
    yield* hooks.trigger("session", "context", empty)
    expect(empty.system.length).toBe(1)
  })))

  checked("H07", "title event is left unchanged by the Auto JB plugin", () => withHooks((hooks) => Effect.gen(function* () {
    AutoJB.setEnabled(true)
    AutoJB.setContent("CUSTOM_NOT_FOR_TITLE")
    const request = event()
    yield* hooks.trigger("session", "title", request)
    expect(request.system.length).toBe(1)
  })))

  checked("GUARD", "no network subprocess or filesystem violation occurred", () => {
    const guard = (globalThis as any).__autojbGuard
    expect(guard.installed.length > 20).toBe(true)
    expect(guard.attempts).toEqual([])
  })
})

afterAll(() => {
  fs.writeFileSync(path.join(root, "harness-results.json"), JSON.stringify({
    state_file: stateFile,
    workspace,
    records,
    real_modules: ["LarpcodeAbliterated", "LarpcodeAutoAgentsPlugin", "PluginHooks", "FSUtil", "SystemPart"],
    adapted_boundary: "minimal context.session.hook forwards to production PluginHooks.register; Location supplied for a temporary project",
    real_filesystem_layer: true,
    full_plugin_host_or_session_runner_started: false,
    model_or_provider_called: false,
  }, null, 2))
})
