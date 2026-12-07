import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { createHash } from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { parse, type ParseError } from "jsonc-parser"
import { Global } from "@opencode/util/global"
import { ConfigNormalize } from "../src/config/normalize"
import { GambiarraCustomProviders } from "../src/gambiarra-custom-providers"

// Run from tools with its offline preload and disposable XDG environment.
// Global must resolve normally after those environment variables are set.
const root = process.env.AUTOJB_VALIDATION_ROOT
const inheritedFile = process.env.OPENCODE_CONFIG
const guard = (globalThis as typeof globalThis & {
  __autojbGuard?: { installed: string[]; attempts: { operation: string }[] }
}).__autojbGuard

function insideRoot(file: string) {
  const relative = path.relative(root!, path.resolve(file))
  return relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative)
}

if (!root || !inheritedFile || !guard?.installed.includes("fetch") ||
    !process.env.XDG_CONFIG_HOME || !process.env.XDG_DATA_HOME ||
    !insideRoot(inheritedFile) || !insideRoot(Global.Path.config) || !insideRoot(Global.Path.data) ||
    !Global.Path.config.startsWith(process.env.XDG_CONFIG_HOME + path.sep) ||
    !Global.Path.data.startsWith(process.env.XDG_DATA_HOME + path.sep) ||
    path.resolve(inheritedFile) !== path.resolve(process.env.CATHORIZON_INHERITED_CONFIG ?? "")) {
  throw new Error("Provider editing tests require the offline preload and an isolated inherited fixture/XDG tree")
}

const originalFile = inheritedFile!
const localFile = path.join(Global.Path.config, "opencode.jsonc")
if (path.resolve(originalFile) === path.resolve(localFile)) {
  throw new Error("The inherited fixture and editable local configuration must be different files")
}

const chatPackage = "@opencode/ai/providers/openai-compatible"
const responsesPackage = "@opencode/ai/providers/openai"
const messagesPackage = "@opencode/ai/providers/anthropic"
const alphaKey = "{env:CATHORIZON_PROVIDER_EDITING_ALPHA_KEY}"
const betaKey = "{file:keys/beta.txt}"
const gammaKey = "{file:keys/gamma.txt}"
const gammaURL = "{env:CATHORIZON_PROVIDER_EDITING_GAMMA_URL}"

const imported = {
  username: "inherited-fixture-user",
  providers: {
    "alpha-chat": {
      name: "Imported alpha",
      package: chatPackage,
      env: ["CATHORIZON_PROVIDER_EDITING_ALPHA_KEY"],
      settings: {
        apiKey: alphaKey,
        baseURL: "http://127.0.0.1:9/alpha/v1",
        transport: "http",
        timeout: 17000,
        importedOption: { keep: true },
      },
      headers: { "X-Inherited-Provider": "fixture-alpha" },
      body: { store: false },
      models: {
        reasoner: {
          name: "Inherited reasoner",
          package: responsesPackage,
          settings: { reasoningEffort: "high", reasoningSummary: "auto", transport: "websocket" },
          headers: { "X-Inherited-Model": "fixture-reasoner" },
          body: { service_tier: "fixture" },
          compatibility: { requireReasoning: true, supportsEffortUpdates: true },
          capabilities: { tools: true, input: ["text", "image"], output: ["text"] },
          limit: { context: 65536, output: 8192 },
        },
        chat: { name: "Inherited chat", settings: { transport: "http" }, limit: { context: 32768, output: 4096 } },
        spare: { name: "Inherited spare", limit: { context: 16384, output: 2048 } },
      },
    },
    "beta-messages": {
      name: "Imported beta",
      package: messagesPackage,
      settings: { apiKey: betaKey, baseURL: "http://127.0.0.1:9/beta", transport: "http" },
      headers: { "X-Inherited-Provider": "fixture-beta" },
      models: {
        messages: {
          name: "Inherited messages",
          settings: { reasoningEffort: "low" },
          capabilities: { input: ["text", "image", "audio", "pdf"], output: ["text", "audio"] },
        },
      },
    },
    "gamma-mixed": {
      name: "Imported gamma",
      package: chatPackage,
      settings: { apiKey: gammaKey, baseURL: gammaURL },
      models: { mixed: { name: "Inherited mixed", package: messagesPackage } },
    },
  },
}

const local = {
  username: "local-fixture-user",
  instructions: ["Keep this local instruction."],
  editorFixture: { retained: true },
  providers: {
    "alpha-chat": {
      name: "Local alpha label",
      env: ["CATHORIZON_PROVIDER_EDITING_ALPHA_KEY"],
      compatibility: { requireFinishReason: false },
      settings: { timeout: 9000, localOption: { keep: "provider" } },
      headers: { "X-Local-Provider": "fixture-local-alpha" },
      body: { localBody: { keep: true } },
      models: {
        reasoner: {
          settings: { reasoningEffort: "medium", localOption: { keep: "model" } },
          headers: { "X-Local-Model": "fixture-local-reasoner" },
          body: { localModelBody: true },
          compatibility: { maxTokensField: "max_completion_tokens" },
          capabilities: { reasoning: { supported: true, effort: ["low", "medium", "high"] } },
          variants: [{ id: "fixture-high", settings: { reasoningEffort: "high" } }],
          limit: { input: 48000 },
        },
      },
    },
  },
}

type StoredModel = {
  name?: string
  package?: string
  disabled?: boolean
  settings?: Record<string, unknown>
  headers?: Record<string, string>
  body?: Record<string, unknown>
  compatibility?: Record<string, unknown>
  capabilities?: Record<string, unknown>
  variants?: unknown[]
  limit?: Record<string, number>
}
type StoredProvider = StoredModel & {
  env?: string[]
  models: Record<string, StoredModel>
}

function readConfig(file: string): Record<string, unknown> & { providers: Record<string, StoredProvider> } {
  const errors: ParseError[] = []
  const data = parse(fs.readFileSync(file, "utf8"), errors, { allowTrailingComma: true })
  expect(errors).toEqual([])
  return data
}

function normalizedProviders(file: string) {
  const result = ConfigNormalize.normalize(readConfig(file))
  expect(result.type).toBe("normalized")
  if (result.type === "rejected") throw new Error("The provider fixture must normalize")
  expect(result.diagnostics.filter((diagnostic) => diagnostic.kind === "invalid")).toEqual([])
  return result.encoded.providers as Record<string, StoredProvider>
}

function provider(id: string) {
  const item = GambiarraCustomProviders.list().providers.find((entry) => entry.id === id)
  if (!item) throw new Error(`Missing fixture provider: ${id}`)
  return item
}

function fingerprint(file: string) {
  return createHash("sha256").update(fs.readFileSync(file)).digest("hex")
}

const fixtureKeys = [path.join(path.dirname(originalFile), "keys/beta.txt"), path.join(path.dirname(originalFile), "keys/gamma.txt")]
let originalFingerprints: Map<string, string>

beforeEach(() => {
  process.env.OPENCODE_CONFIG = originalFile
  process.env.CATHORIZON_INHERITED_CONFIG = originalFile
  process.env.CATHORIZON_PROVIDER_EDITING_ALPHA_KEY = "fixture-env-placeholder-never-a-real-key"
  process.env.CATHORIZON_PROVIDER_EDITING_GAMMA_URL = "http://127.0.0.1:9/gamma/v1"
  fs.mkdirSync(path.dirname(fixtureKeys[0]!), { recursive: true })
  fs.mkdirSync(Global.Path.config, { recursive: true })
  fs.writeFileSync(originalFile, `// Inherited fixture: preserve bytes, comments and relative references.\n${JSON.stringify(imported, null, 2)}\n`)
  for (const file of fixtureKeys) fs.writeFileSync(file, "fixture-file-placeholder-never-a-real-key\n")
  fs.writeFileSync(localFile, `// Local editing fixture: preserve this comment.\n${JSON.stringify(local, null, 2)}\n`)
  originalFingerprints = new Map([originalFile, ...fixtureKeys].map((file) => [file, fingerprint(file)]))
  expect(GambiarraCustomProviders.configFilePath()).toBe(localFile)
})

afterEach(() => {
  for (const [file, expected] of originalFingerprints) expect(fingerprint(file)).toBe(expected)
  expect(guard!.attempts).toEqual([])
})

describe("CatHorizon inherited provider editing", () => {
  test("lists all three imported providers, key references and local override flags", () => {
    const listed = GambiarraCustomProviders.list()
    expect(listed.configPath).toBe(localFile)
    expect(listed.providers.map((item) => item.id).sort()).toEqual(["alpha-chat", "beta-messages", "gamma-mixed"])
    expect(provider("alpha-chat")).toMatchObject({ imported: true, overridden: true, apiKey: alphaKey, name: "Local alpha label" })
    expect(provider("beta-messages")).toMatchObject({ imported: true, overridden: false, apiKey: betaKey })
    expect(provider("gamma-mixed")).toMatchObject({ imported: true, overridden: false, apiKey: gammaKey, baseURL: gammaURL })
    expect(provider("alpha-chat").models.find((model) => model.id === "reasoner")?.package).toBe(responsesPackage)
    expect(Object.keys(normalizedProviders(originalFile)).sort()).toEqual(["alpha-chat", "beta-messages", "gamma-mixed"])
  })

  test("only imports the configuration explicitly identified by the inherited marker", () => {
    process.env.CATHORIZON_INHERITED_CONFIG = path.join(root!, "different-fixture.jsonc")
    try {
      expect(GambiarraCustomProviders.list().providers.map((item) => item.id)).toEqual(["alpha-chat"])
      expect(provider("alpha-chat")).toMatchObject({ imported: false, overridden: true })
    } finally {
      process.env.CATHORIZON_INHERITED_CONFIG = originalFile
    }
  })

  test("writes a changed API key, model ID, name and protocol only to the local overlay", () => {
    const input = provider("alpha-chat")
    const otherProviders = [provider("beta-messages"), provider("gamma-mixed")]
    GambiarraCustomProviders.upsert({
      ...input,
      name: "Edited alpha",
      apiKey: "fixture-local-key-placeholder",
      models: input.models.map((model) => model.id === "reasoner"
        ? { ...model, id: "edited-reasoner", name: "Edited reasoner", package: messagesPackage }
        : model),
    })
    const stored = readConfig(localFile).providers["alpha-chat"]!
    expect(stored.settings?.apiKey).toBe("fixture-local-key-placeholder")
    expect(stored.models["edited-reasoner"]).toMatchObject({ name: "Edited reasoner", package: messagesPackage, disabled: false })
    expect(stored.models.reasoner?.disabled).toBe(true)
    expect(provider("alpha-chat").models.some((model) => model.id === "reasoner")).toBe(false)
    expect(provider("alpha-chat")).toMatchObject({ name: "Edited alpha", apiKey: "fixture-local-key-placeholder", imported: true, overridden: true })
    expect([provider("beta-messages"), provider("gamma-mixed")]).toEqual(otherProviders)
    expect(readConfig(originalFile).providers["alpha-chat"]!.settings?.apiKey).toBe(alphaKey)
  })

  test("retains local properties and inherited model settings, reasoning, headers and transport", () => {
    const input = provider("alpha-chat")
    GambiarraCustomProviders.upsert({
      ...input,
      models: input.models.map((model) => model.id === "reasoner" ? { ...model, name: "Renamed without resetting options" } : model),
    })
    const raw = readConfig(localFile)
    const stored = normalizedProviders(localFile)["alpha-chat"]!
    const inherited = normalizedProviders(originalFile)["alpha-chat"]!
    expect(raw).toMatchObject({ username: local.username, instructions: local.instructions, editorFixture: local.editorFixture })
    expect(fs.readFileSync(localFile, "utf8")).toContain("// Local editing fixture: preserve this comment.")
    expect(stored).toMatchObject({ env: local.providers["alpha-chat"].env, compatibility: local.providers["alpha-chat"].compatibility })
    expect(stored.settings).toMatchObject(local.providers["alpha-chat"].settings)
    expect(stored.body).toEqual(local.providers["alpha-chat"].body)
    expect(stored.models.reasoner).toMatchObject({
      name: "Renamed without resetting options",
      settings: local.providers["alpha-chat"].models.reasoner.settings,
      headers: local.providers["alpha-chat"].models.reasoner.headers,
      body: local.providers["alpha-chat"].models.reasoner.body,
      compatibility: local.providers["alpha-chat"].models.reasoner.compatibility,
      variants: local.providers["alpha-chat"].models.reasoner.variants,
      capabilities: local.providers["alpha-chat"].models.reasoner.capabilities,
      limit: { input: 48000, context: 65536, output: 8192 },
    })
    // Omitted local fields continue to come from the unchanged inherited layer.
    expect({ ...inherited.settings, ...stored.settings }).toMatchObject({ transport: "http", timeout: 9000, importedOption: { keep: true }, localOption: { keep: "provider" } })
    expect({ ...inherited.models.reasoner?.settings, ...stored.models.reasoner?.settings }).toEqual({
      reasoningEffort: "medium", reasoningSummary: "auto", transport: "websocket", localOption: { keep: "model" },
    })
    expect({ ...inherited.models.reasoner?.headers, ...stored.models.reasoner?.headers }).toEqual({
      "X-Inherited-Model": "fixture-reasoner", "X-Local-Model": "fixture-local-reasoner",
    })
    expect(stored.models.reasoner?.settings).not.toHaveProperty("transport")
    expect(stored.settings).not.toHaveProperty("apiKey")
    expect(provider("alpha-chat").models.find((model) => model.id === "reasoner")).toMatchObject({ name: "Renamed without resetting options", package: responsesPackage })
  })

  test("preserves a model protocol when its optional package is omitted", () => {
    const input = provider("alpha-chat")
    GambiarraCustomProviders.upsert({
      ...input,
      models: input.models.map((model) => {
        if (model.id !== "reasoner") return model
        const { package: _package, ...withoutPackage } = model
        return withoutPackage
      }),
    })
    expect(normalizedProviders(localFile)["alpha-chat"]!.models.reasoner?.package).toBe(responsesPackage)
    expect(provider("alpha-chat").package).toBe(chatPackage)
  })

  test("changes one model protocol independently of the provider and its other models", () => {
    const input = provider("alpha-chat")
    const chat = input.models.find((model) => model.id === "chat")!
    GambiarraCustomProviders.upsert({ ...input, models: input.models.map((model) => model.id === "reasoner" ? { ...model, package: messagesPackage } : model) })
    expect(provider("alpha-chat").package).toBe(chatPackage)
    expect(provider("alpha-chat").models.find((model) => model.id === "reasoner")?.package).toBe(messagesPackage)
    expect(provider("alpha-chat").models.find((model) => model.id === "chat")).toEqual(chat)
  })

  test("clears an inherited model protocol override using the provider default", () => {
    const input = provider("alpha-chat")
    GambiarraCustomProviders.upsert({ ...input, models: input.models.map((model) => model.id === "reasoner" ? { ...model, package: null } : model) })
    expect(provider("alpha-chat").models.find((model) => model.id === "reasoner")?.package).toBe(chatPackage)
    expect(readConfig(originalFile).providers["alpha-chat"]!.models.reasoner?.package).toBe(responsesPackage)
  })

  test("clears a local-only model protocol override by removing its package", () => {
    const input = provider("alpha-chat")
    GambiarraCustomProviders.upsert({
      ...input,
      models: [...input.models, { id: "local-only", name: "Local only", package: messagesPackage }],
    })
    expect(normalizedProviders(localFile)[input.id]!.models["local-only"]?.package).toBe(messagesPackage)
    const edited = provider(input.id)
    GambiarraCustomProviders.upsert({
      ...edited,
      models: edited.models.map((model) => model.id === "local-only" ? { ...model, package: null } : model),
    })
    expect(normalizedProviders(localFile)[input.id]!.models["local-only"]).not.toHaveProperty("package")
    expect(provider(input.id).models.find((model) => model.id === "local-only")?.package).toBeUndefined()
    expect(provider(input.id).package).toBe(chatPackage)
    expect(normalizedProviders(originalFile)[input.id]!.models).not.toHaveProperty("local-only")
  })

  test("disables a removed inherited model locally and reenables it when recreated", () => {
    const input = provider("alpha-chat")
    const chat = input.models.find((model) => model.id === "chat")!
    GambiarraCustomProviders.upsert({ ...input, models: input.models.filter((model) => model.id !== "chat") })
    expect(readConfig(localFile).providers["alpha-chat"]!.models.chat?.disabled).toBe(true)
    expect(provider("alpha-chat").models.some((model) => model.id === "chat")).toBe(false)
    const edited = provider("alpha-chat")
    GambiarraCustomProviders.upsert({ ...edited, models: [...edited.models, chat] })
    expect(normalizedProviders(localFile)["alpha-chat"]!.models.chat?.disabled).toBe(false)
    expect(provider("alpha-chat").models.find((model) => model.id === "chat")).toEqual(chat)
    expect(readConfig(originalFile).providers["alpha-chat"]!.models.chat).not.toHaveProperty("disabled")
  })

  test("removing a local override reveals the inherited provider again", () => {
    const input = provider("alpha-chat")
    GambiarraCustomProviders.upsert({ ...input, name: "Temporary local edit", apiKey: "fixture-local-key-placeholder" })
    expect(GambiarraCustomProviders.remove(input.id)).toEqual({ configPath: localFile, removed: true })
    expect(readConfig(localFile).providers).not.toHaveProperty(input.id)
    expect(provider(input.id)).toMatchObject({ name: "Imported alpha", apiKey: alphaKey, imported: true, overridden: false })
    expect(provider(input.id).models.map((model) => model.id).sort()).toEqual(["chat", "reasoner", "spare"])
    expect(GambiarraCustomProviders.remove(input.id).removed).toBe(false)
  })

  test("editing and removing beta preserves the other local provider and unrelated config", () => {
    const before = readConfig(localFile)
    const input = provider("beta-messages")
    GambiarraCustomProviders.upsert({ ...input, apiKey: "fixture-beta-local-key-placeholder", name: "Edited beta" })
    expect(readConfig(localFile).providers["alpha-chat"]).toEqual(before.providers["alpha-chat"])
    expect(GambiarraCustomProviders.remove(input.id).removed).toBe(true)
    expect(readConfig(localFile)).toEqual(before)
    expect(provider(input.id)).toMatchObject({ apiKey: betaKey, name: "Imported beta", overridden: false })
  })

  test("list-to-save leaves an inherited relative API key file reference beside its original", () => {
    const input = provider("beta-messages")
    GambiarraCustomProviders.upsert(input)
    const stored = normalizedProviders(localFile)[input.id]!
    expect(stored.settings).not.toHaveProperty("apiKey")
    expect(stored.settings).not.toHaveProperty("baseURL")
    expect(provider(input.id).apiKey).toBe(betaKey)
    expect(fs.readFileSync(localFile, "utf8")).not.toContain("fixture-file-placeholder-never-a-real-key")
    expect(fs.existsSync(path.join(Global.Path.config, "keys/beta.txt"))).toBe(false)
  })

  test("list-to-save preserves an inherited env API key without writing the resolved value", () => {
    const input = provider("alpha-chat")
    GambiarraCustomProviders.upsert(input)
    expect(normalizedProviders(localFile)[input.id]!.settings).not.toHaveProperty("apiKey")
    expect(provider(input.id).apiKey).toBe(alphaKey)
    expect(fs.readFileSync(localFile, "utf8")).not.toContain(process.env.CATHORIZON_PROVIDER_EDITING_ALPHA_KEY!)
  })

  test("list-to-save preserves an inherited env baseURL and relative API key without shadowing either", () => {
    const input = provider("gamma-mixed")
    GambiarraCustomProviders.upsert(input)
    const stored = normalizedProviders(localFile)[input.id]!
    expect(stored.settings).not.toHaveProperty("apiKey")
    expect(stored.settings).not.toHaveProperty("baseURL")
    expect(provider(input.id)).toMatchObject({ apiKey: gammaKey, baseURL: gammaURL, imported: true, overridden: true })
  })

  test("vision toggles retain other input media and inherited or local output media", () => {
    function saveVision(vision: boolean) {
      const input = provider("beta-messages")
      GambiarraCustomProviders.upsert({
        ...input,
        models: input.models.map((model) => ({ ...model, vision })),
      })
      expect(provider(input.id).models[0]?.vision).toBe(vision)
      return normalizedProviders(localFile)[input.id]!.models.messages!.capabilities!
    }

    expect(provider("beta-messages").models[0]?.vision).toBe(true)
    const withoutVision = saveVision(false)
    expect(withoutVision.input).toEqual(expect.arrayContaining(["text", "audio", "pdf"]))
    expect(withoutVision.input).not.toContain("image")
    expect(withoutVision).not.toHaveProperty("output")
    const withVision = saveVision(true)
    expect(withVision.input).toEqual(expect.arrayContaining(["text", "image", "audio", "pdf"]))
    expect(withVision).not.toHaveProperty("output")
    expect(normalizedProviders(originalFile)["beta-messages"]!.models.messages!.capabilities!.output).toEqual(["text", "audio"])

    // A user's existing local output choice must survive the same vision edit.
    const edited = readConfig(localFile)
    const capabilities = edited.providers["beta-messages"]!.models.messages!.capabilities!
    capabilities.input = ["text", "image", "audio", "video"]
    capabilities.output = ["audio", "image"]
    fs.writeFileSync(localFile, `${JSON.stringify(edited, null, 2)}\n`)
    const localWithoutVision = saveVision(false)
    expect(localWithoutVision.input).toEqual(expect.arrayContaining(["text", "audio", "video"]))
    expect(localWithoutVision.input).not.toContain("image")
    expect(localWithoutVision.output).toEqual(["audio", "image"])
    const localWithVision = saveVision(true)
    expect(localWithVision.input).toEqual(expect.arrayContaining(["text", "image", "audio", "video"]))
    expect(localWithVision.output).toEqual(["audio", "image"])
  })

  test.each([
    '{"providers": {',
    '{"providers":{"alpha-chat":}}',
    '{"providers":{}} trailing-garbage',
  ])("preserves malformed local JSONC byte-for-byte during upsert and remove: %s", (malformed) => {
    const input = provider("alpha-chat")
    fs.writeFileSync(localFile, malformed)
    const before = fingerprint(localFile)
    expect(() => GambiarraCustomProviders.upsert({ ...input, apiKey: "fixture-local-key-placeholder" })).toThrow()
    expect(fingerprint(localFile)).toBe(before)
    expect(GambiarraCustomProviders.remove(input.id).removed).toBe(false)
    expect(fingerprint(localFile)).toBe(before)
  })
})
