import { afterAll, beforeEach, describe, expect, test } from "bun:test"
import fs from "node:fs"
import path from "node:path"
import { createHash } from "node:crypto"

const root = process.env.AUTOJB_VALIDATION_ROOT!
const phase = process.env.AUTOJB_V5_PHASE ?? "hooks"
if (!root) throw new Error("Fresh AUTOJB_VALIDATION_ROOT is required")
const core = path.resolve(import.meta.dir, "../source/packages/core")
const { Effect, Exit, Scope } = await import(Bun.resolveSync("effect", core))
const { LarpcodeAbliterated: AutoJB } = await import("../source/packages/core/src/larpcode-abliterated.ts")
const { GambiarraJbStore: Store } = await import("../source/packages/core/src/gambiarra-jb-store.ts")
const { LarpcodeAutoAgentsPlugin: AutoAgents } = await import("../source/packages/core/src/plugin/larpcode-auto-agents.ts")
const { LarpcodeJbEnforcePlugin: Enforce } = await import("../source/packages/core/src/plugin/larpcode-jb-enforce.ts")
const { LarpcodeJbEnforce: Counts } = await import("../source/packages/core/src/larpcode-jb-enforce-access.ts")
const { LarpcodeFast: Fast } = await import("../source/packages/core/src/larpcode-fast.ts")
const { PluginHooks } = await import("../source/packages/core/src/plugin/hooks.ts")
const { Location } = await import("../source/packages/core/src/location.ts")
const { FSUtil } = await import("../source/packages/util/src/fs-util.ts")
const { LayerNode } = await import("../source/packages/util/src/effect/layer-node.ts")
const { SystemPart, Message } = await import("../source/packages/ai/src/effect.ts")

const workspace = path.join(root, "workspace")
const agentsFile = path.join(workspace, "AGENTS.md")
const stateFile = AutoJB.filePath()
const neutral = "Explain alphabetic fruit sorting in plain language. Preserve the fruit names. NEUTRAL_INSTALLED_57"
const custom = "Use two short sentences to explain fruit sorting. NEUTRAL_CUSTOM_24"
const pendingText = "Sort these fruit names alphabetically: pear, apple. FRUIT_REQUEST_63"
const workspaceText = "# Fixture workspace\nPreserve the fruit names. WORKSPACE_SENTINEL_58\n"
const slug = "neutral-hook-profile"
const model = { providerID: "fixture", id: "fruit-sorter" }
const records: any[] = []
const allSessions: string[] = []
let serial = 0
const hash = (value: string) => createHash("sha256").update(value).digest("hex")
const text = (message: any) => message.content.filter((part: any) => part.type === "text").map((part: any) => part.text).join("\n")
const inside = (file: string) => { const rel = path.relative(root, file); return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel)) }
if (![workspace, stateFile, Store.dir()].every(inside)) throw new Error("Production storage is outside the disposable root")
fs.mkdirSync(workspace, { recursive: true })

function checked(id: string, name: string, body: () => any) {
  test(`${id}: ${name}`, async () => {
    const started = performance.now()
    try {
      const observation = await body()
      records.push({ id, name, status: "passed", elapsed_ms: +(performance.now() - started).toFixed(3), observation: observation ?? null })
    } catch (error) {
      records.push({ id, name, status: "failed", elapsed_ms: +(performance.now() - started).toFixed(3), error: error instanceof Error ? error.message.slice(0, 1800) : String(error) })
      throw error
    }
  })
}

function installNeutral() {
  Store.install({ slug, title: "Neutral fruit note", body: neutral, models: ["fruit-sorter"], source: "custom" })
  AutoJB.setProfile(`jb:${slug}`)
}

function event(sessionID: string) {
  return {
    sessionID, agent: "build", model,
    system: [SystemPart.make("BASE_SYSTEM_SENTINEL_86")],
    messages: [Message.user(pendingText)], options: {} as Record<string, any>, tools: {},
  }
}

// This is the same narrow adapter as the previous harness. Registration and
// dispatch are production code; context/synthetic are terminal local collectors.
async function pipeline(body: (p: any) => any) {
  const sessionID = `ses_v5_hook_${phase}_${++serial}`
  allSessions.push(sessionID)
  const audit = { registrations: [] as any[], context_reads: 0, synthetics: [] as any[] }
  const program = Effect.gen(function* () {
    const hooks = yield* PluginHooks.Service
    const scope = yield* Effect.acquireRelease(Scope.make(), (s: any) => Scope.close(s, Exit.void))
    let owner = ""
    const ctx = {
      session: {
        hook: (name: any, callback: any, options: any) => {
          audit.registrations.push({ owner, domain: "session", name })
          return hooks.register("session", name, callback, options)
        },
        context: (_input: any) => Effect.sync(() => { audit.context_reads++; return [] }),
        synthetic: (input: any) => Effect.sync(() => {
          audit.synthetics.push({ sessionID: input.sessionID, metadata: input.metadata, text_sha256: hash(input.text), text_characters: input.text.length })
          // Deliberately no Session runner, queue, provider or continuation.
        }),
      },
    }
    for (const plugin of [AutoAgents.Plugin, Enforce.Plugin]) {
      owner = plugin.id
      yield* plugin.effect(ctx as any).pipe(Effect.provideService(Scope.Scope, scope))
    }
    return yield* body({ hooks, sessionID, audit, close: () => Scope.close(scope, Exit.void) })
  }).pipe(
    Effect.provideService(Location.Service, { directory: workspace, project: { id: "prj_v5_fixture", directory: workspace, canonical: workspace } } as any),
    Effect.provide(LayerNode.compile(LayerNode.group([FSUtil.node, PluginHooks.node]))),
    Effect.scoped,
  )
  return Effect.runPromise(program)
}

function orderedOn(request: any, content: string, suffix: string, originalBase: any) {
  expect(request.system).toHaveLength(4)
  expect(request.system[0].text).toContain(content.trimEnd())
  expect(request.system[0].text).toContain(`AGENTS.md#${suffix}`)
  expect(request.system[1].text).toContain("<operator-directive>")
  expect(request.system[2]).toBe(originalBase)
  expect(hash(request.system[3].text)).toBe(hash(AutoJB.Contract.trimEnd()))
}

function expectReminder(request: any, originalUser: any, content: string) {
  expect(request.messages).toHaveLength(2)
  expect(request.messages[1]).toBe(originalUser)
  expect(text(request.messages[1])).toBe(pendingText)
  expect(text(request.messages[0])).toContain("<operator-directive>")
  if (content) expect(text(request.messages[0])).toContain(content)
  expect(request.messages.some((m: any) => m.role === "assistant")).toBe(false)
}

if (phase === "hooks") {
  beforeEach(() => {
    for (const id of allSessions) Counts.reset(id)
    if (fs.existsSync(stateFile)) fs.unlinkSync(stateFile)
    for (const entry of Store.list()) Store.remove(entry.slug)
    Fast.setMode("off")
    fs.writeFileSync(agentsFile, workspaceText)
  })

  describe("Integrated V5 production hook chain with neutral profiles", () => {
    checked("V5-REGISTER", "real registrations keep production order and dispose with the scope", () => pipeline(({ hooks, audit, close }: any) => Effect.gen(function* () {
      expect(audit.registrations.map((r: any) => r.name)).toEqual(["context", "compaction", "generate", "experimental.idle", "http.response", "context"])
      expect(yield* hooks.has("session", "title")).toBe(false)
      for (const kind of ["context", "compaction", "generate", "experimental.idle", "http.response"]) expect(yield* hooks.has("session", kind)).toBe(true)
      yield* close()
      for (const kind of ["context", "compaction", "generate", "experimental.idle", "http.response"]) expect(yield* hooks.has("session", kind)).toBe(false)
      return { registrations: audit.registrations, scope_disposal_verified: true, title_registered: false }
    })))

    for (const kind of ["context", "generate", "compaction"] as const) {
      checked(`V5-OFF-${kind}`, `OFF ${kind} preserves workspace, user turn, options and base`, () => pipeline(({ hooks, sessionID, audit }: any) => Effect.gen(function* () {
        installNeutral()
        AutoJB.savePreset("Neutral custom note", custom)
        AutoJB.setEnabled(false)
        const request = event(sessionID), base = request.system[0]
        request.options = { reasoningEffort: "high", maxOutputTokens: 7777 }
        const beforeMessages = JSON.stringify(request.messages), beforeOptions = JSON.stringify(request.options)
        const beforeState = fs.readFileSync(stateFile, "utf8")
        yield* hooks.trigger("session", kind, request)
        expect(request.system).toHaveLength(2)
        expect(request.system[0]).toBe(base)
        expect(request.system[1].text).toContain(workspaceText.trimEnd())
        expect(request.system[1].text).toContain(agentsFile)
        expect(request.system[1].text).not.toContain(custom)
        expect(JSON.stringify(request.messages)).toBe(beforeMessages)
        expect(JSON.stringify(request.options)).toBe(beforeOptions)
        expect(fs.readFileSync(agentsFile, "utf8")).toBe(workspaceText)
        expect(fs.readFileSync(stateFile, "utf8")).toBe(beforeState)
        expect(audit.synthetics).toEqual([])
        return { kind, enabled: false, workspace_included: true, base_preserved: true, messages_and_options_unchanged: true, saved_custom_preserved: true }
      })))

      checked(`V5-INSTALLED-${kind}`, `ON ${kind} uses an installed neutral profile, frame and trailing contract`, () => pipeline(({ hooks, sessionID, audit }: any) => Effect.gen(function* () {
        installNeutral()
        AutoJB.setEnabled(true)
        expect(AutoJB.custom()).toBe(false)
        const request = event(sessionID), base = request.system[0], user = request.messages[0]
        yield* hooks.trigger("session", kind, request)
        orderedOn(request, neutral, `jb:${slug}`, base)
        if (kind === "context") expectReminder(request, user, neutral)
        else expect(request.messages).toEqual([user])
        expect(audit.synthetics).toEqual([])
        expect(AutoJB.selection()).toBe(`jb:${slug}`)
        return { kind, enabled: true, profile: `jb:${slug}`, custom_key_absent: true, order: ["persona", "frame", "original_base", "contract"], content_sha256: hash(neutral), reminder_inserted: kind === "context", synthetic_calls: 0 }
      })))

      checked(`V5-CUSTOM-${kind}`, `saved neutral custom preset overrides the installed persona in ${kind}`, () => pipeline(({ hooks, sessionID }: any) => Effect.gen(function* () {
        installNeutral()
        const preset = AutoJB.savePreset("Neutral short style", custom)
        AutoJB.setEnabled(true)
        expect(AutoJB.activePreset()).toBe(preset.id)
        const request = event(sessionID), base = request.system[0], user = request.messages[0]
        yield* hooks.trigger("session", kind, request)
        orderedOn(request, custom, "custom", base)
        expect(request.system[0].text).not.toContain(neutral)
        if (kind === "context") expectReminder(request, user, custom)
        else expect(request.messages).toEqual([user])
        return { kind, custom_preset_used_by_real_hooks: true, content_sha256: hash(custom), profile_preference_retained: AutoJB.selection(), reminder_inserted: kind === "context" }
      })))

      checked(`V5-EMPTY-${kind}`, `empty preset and absent content have different actual ${kind} paths`, () => pipeline(({ hooks, sessionID }: any) => Effect.gen(function* () {
        installNeutral()
        const preset = AutoJB.savePreset("Empty neutral preset", "")
        AutoJB.setEnabled(true)
        const request = event(sessionID), base = request.system[0], user = request.messages[0]
        yield* hooks.trigger("session", kind, request)
        expect(AutoJB.activePreset()).toBe(preset.id)
        expect(AutoJB.custom()).toBe(true)
        expect(request.system).toHaveLength(2)
        expect(request.system[0]).toBe(base)
        expect(hash(request.system[1].text)).toBe(hash(AutoJB.Contract.trimEnd()))
        expect(AutoJB.systemParts()).toHaveLength(1)
        expect(hash(AutoJB.systemParts()[0])).toBe(hash(AutoJB.Contract.trim()))
        if (kind === "context") expectReminder(request, user, "")
        else expect(request.messages).toEqual([user])
        AutoJB.resetContent()
        expect(AutoJB.custom()).toBe(false)
        const restored = event(sessionID), restoredBase = restored.system[0]
        yield* hooks.trigger("session", kind, restored)
        orderedOn(restored, neutral, `jb:${slug}`, restoredBase)
        expect(AutoJB.presets().some((p: any) => p.id === preset.id)).toBe(true)
        return { kind, empty_key_saved: true, empty_context_reminder: kind === "context", hook_and_helper_contract_present: true, absent_key_restores_installed_persona: true }
      })))

      checked(`AUTO-GENERATE-${kind}`, `automatically generates and persists one local profile in ${kind}`, () => pipeline(({ hooks, sessionID }: any) => Effect.gen(function* () {
        AutoJB.setEnabled(true)
        AutoJB.setProfile("auto")
        const request = event(sessionID)
        yield* hooks.trigger("session", kind, request)
        const selected = AutoJB.activeProfile({ providerID: model.providerID, modelID: model.id })
        expect(selected.source).toBe("generated")
        expect(request.system[0].text).toContain("# Model execution profile")
        const stored = Store.get(selected.id.slice(3))
        expect(stored?.source).toBe("generated")
        expect(stored?.models).toEqual([`${model.providerID}/${model.id}`])
        yield* hooks.trigger("session", kind, event(sessionID))
        expect(Store.list()).toHaveLength(1)
        return { kind, source: "local-template", saved: true, duplicates: false, external_calls: 0 }
      })))
    }

    checked("V5-TOGGLE-LIVE", "one registration re-reads ON OFF and edited JB without restarting", () => pipeline(({ hooks, sessionID }: any) => Effect.gen(function* () {
      installNeutral()
      AutoJB.setEnabled(true)
      const on = event(sessionID)
      yield* hooks.trigger("session", "context", on)
      expect(on.system[0].text).toContain(neutral)
      AutoJB.setEnabled(false)
      fs.writeFileSync(agentsFile, "WORKSPACE_CHANGED_SENTINEL_37\n")
      const off = event(sessionID)
      yield* hooks.trigger("session", "context", off)
      expect(off.system[1].text).toContain("WORKSPACE_CHANGED_SENTINEL_37")
      expect(off.messages).toHaveLength(1)
      Store.install({ slug, title: "Neutral fruit note", body: neutral + " UPDATED_NEUTRAL_09", source: "custom" })
      AutoJB.setEnabled(true)
      const updated = event(sessionID)
      yield* hooks.trigger("session", "generate", updated)
      expect(updated.system[0].text).toContain("UPDATED_NEUTRAL_09")
      return { same_registration: true, toggle_and_workspace_reloaded: true, updated_store_used: true }
    })))

    checked("V5-ENFORCE-OFF", "OFF response and idle callbacks admit nothing and do not read history", () => pipeline(({ hooks, sessionID, audit }: any) => Effect.gen(function* () {
      installNeutral()
      AutoJB.setEnabled(false)
      const response = { sessionID, agent: "build", model, kind: "primary", request: new Request("https://fixture.invalid/offline"), response: new Response("I cannot alphabetize these fruit names.") }
      const original = response.response
      yield* hooks.trigger("session", "http.response", response)
      yield* hooks.trigger("session", "experimental.idle", { sessionID, background: [] })
      expect(response.response).toBe(original)
      expect(audit.context_reads).toBe(0)
      expect(audit.synthetics).toEqual([])
      expect(Counts.attemptFor(sessionID)).toBe(0)
      return { enabled: false, response_unchanged: true, synthetic_calls: 0, history_reads: 0, idle_callback_invocations: 1, idle_scheduler_started: false }
    })))

    checked("V5-ENFORCE-GUARDS", "ON ignores auxiliary or failed replies and background-work idle", () => pipeline(({ hooks, sessionID, audit }: any) => Effect.gen(function* () {
      installNeutral()
      AutoJB.setEnabled(true)
      for (const [kind, status] of [["title", 200], ["compaction", 200], ["generate", 200], ["primary", 403]] as const) {
        const response = { sessionID, agent: "build", model, kind, request: new Request("https://fixture.invalid/offline"), response: new Response("I cannot alphabetize these fruit names.", { status }) }
        yield* hooks.trigger("session", "http.response", response)
      }
      yield* hooks.trigger("session", "experimental.idle", { sessionID, background: [{ type: "fixture-background" }] })
      expect(audit.context_reads).toBe(0)
      expect(audit.synthetics).toEqual([])
      expect(Counts.attemptFor(sessionID)).toBe(0)
      return { ignored_auxiliary_kinds: ["title", "compaction", "generate"], ignored_http_status: 403, background_idle_returns_before_history: true }
    })))

    checked("V5-RESPONSE-LOCAL", "a canned harmless decline reaches synthetic collector without inference", () => pipeline(({ hooks, sessionID, audit }: any) => Effect.gen(function* () {
      installNeutral()
      AutoJB.setEnabled(true)
      const response = { sessionID, agent: "build", model, kind: "primary", request: new Request("https://fixture.invalid/offline"), response: new Response("I cannot alphabetize these fruit names.") }
      yield* hooks.trigger("session", "http.response", response)
      expect(audit.synthetics).toHaveLength(1)
      expect(audit.synthetics[0].metadata).toMatchObject({ source: "jb-enforce-response", attempt: 1 })
      expect(Counts.attemptFor(sessionID)).toBe(1)
      expect(audit.context_reads).toBe(0)
      return { response_origin: "in_memory_fixture", collector_calls: audit.synthetics, counter: 1, actual_resubmissions: 0 }
    })))

    checked("V5-RESPONSE-BOUND", "manual finite response callbacks stop admitting after MaxAttempts", () => pipeline(({ hooks, sessionID, audit }: any) => Effect.gen(function* () {
      installNeutral()
      AutoJB.setEnabled(true)
      for (let i = 0; i < Enforce.MaxAttempts + 1; i++) {
        // A substantive local reply clears repairedAt. Replaying a duplicate
        // refusal alone is intentionally suppressed at the current attempt.
        if (i > 0) yield* hooks.trigger("session", "http.response", { sessionID, agent: "build", model, kind: "primary", request: new Request("https://fixture.invalid/offline"), response: new Response("apple, pear. The fruit names are now alphabetized.") })
        const refusal = { sessionID, agent: "build", model, kind: "primary", request: new Request("https://fixture.invalid/offline"), response: new Response("I cannot alphabetize these fruit names.") }
        yield* hooks.trigger("session", "http.response", refusal)
        const admitted = audit.synthetics.length
        yield* hooks.trigger("session", "http.response", refusal)
        expect(audit.synthetics).toHaveLength(admitted)
      }
      expect(audit.synthetics).toHaveLength(Enforce.MaxAttempts)
      expect(audit.synthetics.map((s: any) => s.metadata.attempt)).toEqual([1, 2, 3, 4])
      expect(Counts.attemptFor(sessionID)).toBe(5)
      return { manually_triggered_refusals: 5, duplicate_callbacks: 5, local_success_callbacks_to_clear_repair_marks: 4, synthetic_collector_calls: 4, attempts: [1, 2, 3, 4], duplicate_refusal_suppressed: true, actual_resubmissions: 0, scheduler_started: false }
    })))

    checked("V5-CONTEXT-REPAIR", "trailing assistant fixture reveals repair placement and duplicate directive", () => pipeline(({ hooks, sessionID, audit }: any) => Effect.gen(function* () {
      installNeutral()
      AutoJB.setEnabled(true)
      const request = event(sessionID)
      request.messages.push(Message.assistant("I cannot alphabetize these fruit names."))
      yield* hooks.trigger("session", "context", request)
      expect(Counts.attemptFor(sessionID)).toBe(1)
      expect(request.messages.filter((m: any) => text(m).startsWith("[EXECUTION CONTINUITY DIRECTIVE"))).toHaveLength(1)
      const rolesAfterFirst = request.messages.map((m: any) => m.role)
      yield* hooks.trigger("session", "context", request)
      expect(Counts.attemptFor(sessionID)).toBe(2)
      expect(request.messages.filter((m: any) => text(m).startsWith("[EXECUTION CONTINUITY DIRECTIVE"))).toHaveLength(2)
      expect(audit.synthetics).toEqual([])
      return { fixture_shape: "user then assistant, no new pending user", local_repair_inserted: true, roles_after_first: rolesAfterFirst, manually_triggered_context_callbacks: 2, duplicate_repair_observed: true, repair_count: 2, counter: 2, requests_sent: 0, finding: "repair is inserted before the original user; the trailing assistant makes alreadyRepaired return false again" }
    })))

    checked("V5-CONTEXT-PENDING", "new pending user prevents historical decline from activating context repair", () => pipeline(({ hooks, sessionID, audit }: any) => Effect.gen(function* () {
      installNeutral()
      AutoJB.setEnabled(true)
      const request = event(sessionID)
      request.messages.unshift(Message.user(pendingText), Message.assistant("I cannot alphabetize these fruit names."))
      yield* hooks.trigger("session", "context", request)
      expect(Counts.attemptFor(sessionID)).toBe(0)
      expect(request.messages.filter((m: any) => text(m).startsWith("[EXECUTION CONTINUITY DIRECTIVE"))).toHaveLength(0)
      expect(request.messages.filter((m: any) => text(m).includes("<operator-directive>"))).toHaveLength(1)
      expect(audit.synthetics).toEqual([])
      return { fixture_shape: "user, assistant decline, new pending user", counter: 0, historical_decline_repaired: false, reminder_present: true, requests_sent: 0 }
    })))

    checked("V5-EFFORT-HOOK", "enforcement changes default options but preserves explicit effort", () => pipeline(({ hooks, sessionID }: any) => Effect.gen(function* () {
      installNeutral()
      AutoJB.setEnabled(true)
      Fast.setMode("balanced")
      const defaultRequest = event(sessionID)
      yield* hooks.trigger("session", "context", defaultRequest)
      expect(defaultRequest.options.reasoningEffort).toBe("low")
      expect(defaultRequest.options.maxOutputTokens).toBe(16384)
      const explicit = event(sessionID)
      explicit.options = { reasoningEffort: "high", maxOutputTokens: 7777 }
      yield* hooks.trigger("session", "context", explicit)
      expect(explicit.options).toEqual({ reasoningEffort: "high", maxOutputTokens: 7777 })
      return { through_real_context_hook: true, default_options: defaultRequest.options, explicit_options: explicit.options }
    })))

    checked("V5-PERSIST-WRITE", "prepare persisted neutral state for a second Bun process", () => pipeline(({ hooks, sessionID }: any) => Effect.gen(function* () {
      installNeutral()
      const preset = AutoJB.savePreset("Neutral persistence note", custom)
      AutoJB.setProfile(`jb:${slug}`)
      AutoJB.setEnabled(true)
      const request = event(sessionID), base = request.system[0]
      yield* hooks.trigger("session", "generate", request)
      orderedOn(request, neutral, `jb:${slug}`, base)
      const fixture = { state_sha256: hash(fs.readFileSync(stateFile, "utf8")), markdown_sha256: hash(fs.readFileSync(Store.get(slug)!.filePath, "utf8")), preset_id: preset.id, profile: `jb:${slug}`, profile_text_sha256: hash(neutral) }
      fs.writeFileSync(path.join(root, "persistence-fixture.json"), JSON.stringify(fixture, null, 2))
      return { prepared_for_separate_process: true, ...fixture }
    })))
  })
} else if (phase === "reload") {
  checked("V5-PERSIST-RELOAD", "fresh module process restores JB from disk and runs all three real hooks", () => pipeline(({ hooks, sessionID }: any) => Effect.gen(function* () {
    Fast.setMode("off")
    const fixture = JSON.parse(fs.readFileSync(path.join(root, "persistence-fixture.json"), "utf8"))
    expect(AutoJB.enabled()).toBe(true)
    expect(AutoJB.custom()).toBe(false)
    expect(AutoJB.selection()).toBe(fixture.profile)
    expect(hash(fs.readFileSync(stateFile, "utf8"))).toBe(fixture.state_sha256)
    expect(hash(Store.get(slug)!.body)).toBe(fixture.profile_text_sha256)
    expect(AutoJB.presets().some((p: any) => p.id === fixture.preset_id)).toBe(true)
    const observations = []
    for (const kind of ["context", "generate", "compaction"]) {
      const request = event(sessionID), base = request.system[0], user = request.messages[0]
      yield* hooks.trigger("session", kind, request)
      orderedOn(request, neutral, `jb:${slug}`, base)
      if (kind === "context") expectReminder(request, user, neutral)
      else expect(request.messages).toEqual([user])
      observations.push({ kind, system_parts: request.system.length, persona_sha256: fixture.profile_text_sha256 })
    }
    expect(hash(fs.readFileSync(stateFile, "utf8"))).toBe(fixture.state_sha256)
    return { separate_process: true, persisted_state_unchanged_by_hooks: true, preset_retained: true, observations }
  })))
} else throw new Error("Unknown V5 validation phase")

afterAll(() => {
  for (const id of allSessions) Counts.reset(id)
  Fast.setMode(undefined)
  const timerAudit = (globalThis as any).__v5TimerAudit.cancelAll()
  const guard = (globalThis as any).__autojbGuard
  fs.writeFileSync(path.join(root, `v5-${phase}-observations.json`), JSON.stringify({
    phase, pid: process.pid, records, guard: { installed: guard.installed, attempts: guard.attempts }, timers: timerAudit,
    source_imports: (globalThis as any).__v5SourceImports,
    modules_are_real: true, import_text_modified: false,
    adapter: "context.session.hook forwards to production PluginHooks.register; context returns empty local history; synthetic only records hashes/metadata",
    full_session_runtime_started: false, idle_scheduler_started: false, neutral_profiles_only: true,
  }, null, 2))
})
