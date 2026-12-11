import { afterAll, describe, expect, test } from "bun:test"
import fs from "node:fs"
import path from "node:path"
import { Global } from "@opencode/util/global"
import { GambiarraJbStore } from "../src/gambiarra-jb-store"
import { LarpcodeAbliterated } from "../src/larpcode-abliterated"
import { GambiarraCustomProviders } from "../src/gambiarra-custom-providers"
import { GambiarraImage } from "../src/gambiarra-image"
import { GambiarraStt } from "../src/gambiarra-stt"

// These contracts write only to a caller-provided disposable XDG tree.
if (!process.env.XDG_DATA_HOME || !process.env.XDG_CONFIG_HOME ||
    !Global.Path.data.startsWith(process.env.XDG_DATA_HOME + path.sep) ||
    !Global.Path.config.startsWith(process.env.XDG_CONFIG_HOME + path.sep)) {
  throw new Error("V5 local-feature tests require isolated XDG_DATA_HOME and XDG_CONFIG_HOME")
}
const realFetch = globalThis.fetch
globalThis.fetch = (() => { throw new Error("External fetch is forbidden in V5 local-feature tests") }) as typeof fetch
afterAll(() => { globalThis.fetch = realFetch })

describe("V5 local profile persistence", () => {
  test("retains an installed profile and preset across selection changes", () => {
    const body = "Use concise explanations and keep code identifiers unchanged."
    const entry = GambiarraJbStore.install({ slug: "local-profile", title: "Local profile", body, models: ["deepseek", "deepseek"], source: "custom" })
    try {
      expect(GambiarraJbStore.get(entry.slug)?.body).toBe(body)
      expect(GambiarraJbStore.list().find((item) => item.slug === entry.slug)?.models).toEqual(["deepseek"])
      LarpcodeAbliterated.setEnabled(true)
      LarpcodeAbliterated.setProfile(`jb:${entry.slug}`)
      expect(LarpcodeAbliterated.resolveProfile().scope).toBe("installed")
      expect(LarpcodeAbliterated.content()).toBe(body)
      expect(LarpcodeAbliterated.systemParts()[0]).toBe(body)
      expect(LarpcodeAbliterated.systemParts()).toHaveLength(2)
      const preset = LarpcodeAbliterated.savePreset("Local preset", "Explain the result briefly.")
      expect(LarpcodeAbliterated.activePreset()).toBe(preset.id)
      LarpcodeAbliterated.setProfile(`jb:${entry.slug}`)
      expect(LarpcodeAbliterated.content()).toBe(body)
      expect(LarpcodeAbliterated.presets().some((item) => item.id === preset.id)).toBe(true)
      expect(LarpcodeAbliterated.deletePreset(preset.id)).toBe(true)
    } finally {
      LarpcodeAbliterated.setProfile("auto")
      LarpcodeAbliterated.setEnabled(false)
      GambiarraJbStore.remove(entry.slug)
    }
  })

  test.each(["../outside", "folder/profile", "folder\\profile"])("rejects profile lookup outside /jb: %s", (slug) => {
    expect(() => GambiarraJbStore.get(slug)).toThrow("Invalid JB slug")
  })

  test("automatic generation persists per exact model and retains local edits", () => {
    const first = { providerID: "test-provider", modelID: "test-model-one" }
    const second = { providerID: "test-provider", modelID: "test-model-two" }
    LarpcodeAbliterated.setProfile("auto")
    LarpcodeAbliterated.setAutoGeneration(true)
    LarpcodeAbliterated.setEnabled(false)
    LarpcodeAbliterated.prepare(first)
    expect(GambiarraJbStore.list()).toHaveLength(0)
    LarpcodeAbliterated.setEnabled(true)
    LarpcodeAbliterated.prepare(first)
    const generated = GambiarraJbStore.matchForModel(first)!
    expect(generated.source).toBe("generated")
    expect(GambiarraJbStore.matchForModel(second)).toBeUndefined()
    GambiarraJbStore.install({ ...generated, body: "Retain this local instruction edit." })
    LarpcodeAbliterated.prepare(first)
    expect(LarpcodeAbliterated.content(first)).toBe("Retain this local instruction edit.")
    LarpcodeAbliterated.prepare(second)
    expect(GambiarraJbStore.list()).toHaveLength(2)
    LarpcodeAbliterated.setContent("Explicit custom instructions.")
    LarpcodeAbliterated.prepare({ ...second, modelID: "test-model-three" })
    expect(GambiarraJbStore.list()).toHaveLength(2)
    expect(LarpcodeAbliterated.content(first)).toBe("Explicit custom instructions.")
    LarpcodeAbliterated.resetContent()
    for (const entry of GambiarraJbStore.list()) GambiarraJbStore.remove(entry.slug)
    LarpcodeAbliterated.setAutoGeneration(false)
    LarpcodeAbliterated.prepare(first)
    expect(GambiarraJbStore.list()).toHaveLength(0)
    expect(LarpcodeAbliterated.activeProfile(first).id).toBe("universal")
    LarpcodeAbliterated.setEnabled(false)
  })

  test("local matching has no Marketplace key requirement and user profiles outrank generated ones", () => {
    const model = { providerID: "test-provider", modelID: "test-model" }
    const generated = LarpcodeAbliterated.generate(model)
    const custom = GambiarraJbStore.install({ title: "User profile", body: "User-selected local rules.", models: ["test-model"], source: "custom" })
    expect(LarpcodeAbliterated.smartAutoEnabled()).toBe(true)
    expect(LarpcodeAbliterated.resolveProfile("auto", model).id).toBe(`jb:${custom.slug}`)
    expect(() => LarpcodeAbliterated.generate({ ...model, modelID: "bad\nmodel" })).toThrow("invalid provider/model")
    expect(() => LarpcodeAbliterated.generate({ modelID: "missing-provider" })).toThrow("provider and model")
    GambiarraJbStore.remove(custom.slug)
    GambiarraJbStore.remove(generated.id.slice(3))
  })
})

describe("V5 custom provider configuration", () => {
  test("round-trips JSONC models without discarding comments or unrelated settings", () => {
    const file = GambiarraCustomProviders.configFilePath()
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, '{\n// preserve this user comment\n"theme":"local-theme",\n"providers":{}\n}\n')
    const provider = { id: "local-config", name: "Local config", baseURL: "http://127.0.0.1:9/v1/", apiKey: "local-test-placeholder", package: "@opencode/ai/providers/openai-compatible", models: [{ id: "local-model", context: 32768, output: 4096, tools: true, vision: true }] }
    GambiarraCustomProviders.upsert(provider)
    const saved = GambiarraCustomProviders.list().providers.find((item) => item.id === provider.id)
    expect(saved?.baseURL).toBe("http://127.0.0.1:9/v1")
    expect(saved?.models[0]).toMatchObject({ id: "local-model", context: 32768, output: 4096, tools: true, vision: true })
    expect(fs.readFileSync(file, "utf8")).toContain("// preserve this user comment")
    expect(fs.readFileSync(file, "utf8")).toContain('"theme":"local-theme"')
    expect(GambiarraCustomProviders.remove(provider.id).removed).toBe(true)
    expect(GambiarraCustomProviders.list().providers).toEqual([])
  })

  test("keeps custom image providers separate from text provider configuration", () => {
    const provider = GambiarraImage.upsertProvider({ name: "Local image config", baseURL: "http://127.0.0.1:9/v1", models: ["local-image"] })
    try {
      expect(GambiarraImage.getConfig().providers.some((item) => item.id === provider.id && item.models[0] === "local-image")).toBe(true)
      expect(GambiarraCustomProviders.list().providers.some((item) => item.id === provider.id)).toBe(false)
    } finally {
      expect(GambiarraImage.removeProvider(provider.id)).toBe(true)
    }
  })
})

describe("V5 local speech postprocessing", () => {
  test.each([
    ["[00:00:00] fazum escript em paiton", "faz um script em Python"],
    ["Obrigado por assistir.", ""],
    ["legendas pela comunidade Amara.org", ""],
    ["teste Привет teste", "teste teste"],
    ["olá olá olá olá", "olá"],
    ["TITI pro exemplo", "cheat pro exemplo"],
    ["tite frio e sheet de exemplo", "cheat free e cheat de exemplo"],
    ["modo frio", "modo free"],
  ])("cleans the Whisper transcript without launching inference: %s", (input, expected) => {
    expect(GambiarraStt.cleanWhisperText(input)).toBe(expected)
  })
})
