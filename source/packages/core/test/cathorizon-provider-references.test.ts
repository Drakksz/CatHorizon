import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import fs from "node:fs"
import path from "node:path"
import { Effect } from "effect"
import { parse, type ParseError } from "jsonc-parser"
import { FSUtil } from "@opencode/util/fs-util"
import { Global } from "@opencode/util/global"
import { AppNodeBuilder } from "../src/effect/app-node-builder"
import { ConfigVariable } from "../src/config/variable"
import { GambiarraCustomProviders } from "../src/gambiarra-custom-providers"

// Run from tools with its offline preload and a disposable inherited/XDG tree.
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
  throw new Error("Provider reference tests require the offline preload and an isolated inherited fixture/XDG tree")
}

const originalFile = inheritedFile!
const localFile = path.join(Global.Path.config, "opencode.jsonc")
if (path.resolve(originalFile) === path.resolve(localFile)) {
  throw new Error("The inherited fixture and editable local configuration must be different files")
}

const providerID = "reference-fixture"
const modelID = "reference-model"
const origin = "http://127.0.0.1:9/references"
const baseURL = "{env:CATHORIZON_PROVIDER_REFERENCES_ORIGIN}/v1"
const references = {
  providerPackage: "{file:./refs/provider-package.txt}",
  providerName: "{file:./refs/provider-name.txt}",
  modelPackage: "{file:./refs/model-package.txt}",
  modelName: "{file:./refs/model-name.txt}",
}
const referencedValues = {
  providerPackage: "@opencode/ai/providers/openai/responses",
  providerName: "Inherited provider label",
  modelPackage: "@opencode/ai/providers/openai-compatible",
  modelName: "Inherited model label",
}
const imported = {
  providers: {
    [providerID]: {
      name: references.providerName,
      package: references.providerPackage,
      settings: { baseURL, apiKey: "fixture-placeholder-not-a-real-key" },
      models: {
        [modelID]: { name: references.modelName, package: references.modelPackage },
      },
    },
  },
}

type StoredModel = { name?: string; package?: string }
type StoredProvider = StoredModel & {
  settings: { baseURL?: string; apiKey?: string }
  models: Record<string, StoredModel>
}
type StoredConfig = { providers: Record<string, StoredProvider> }

function parsed(text: string): StoredConfig {
  const errors: ParseError[] = []
  const data = parse(text, errors, { allowTrailingComma: true })
  expect(errors).toEqual([])
  return data
}

function localProvider() {
  return parsed(fs.readFileSync(localFile, "utf8")).providers[providerID]!
}

function provider() {
  const found = GambiarraCustomProviders.list().providers.find((item) => item.id === providerID)
  if (!found) throw new Error(`Missing reference fixture provider: ${providerID}`)
  return found
}

async function resolvedOriginal() {
  const text = await Effect.runPromise(
    ConfigVariable.substitute({ type: "path", path: originalFile, text: fs.readFileSync(originalFile, "utf8") })
      .pipe(Effect.provide(AppNodeBuilder.build(FSUtil.node))),
  )
  return parsed(text).providers[providerID]!
}

const originals = new Map<string, Buffer>()

beforeEach(() => {
  process.env.CATHORIZON_PROVIDER_REFERENCES_ORIGIN = origin
  fs.mkdirSync(path.join(path.dirname(originalFile), "refs"), { recursive: true })
  fs.mkdirSync(Global.Path.config, { recursive: true })
  fs.writeFileSync(originalFile, `// Preserve the inherited references and their original directory.\n${JSON.stringify(imported, null, 2)}\n`)
  fs.writeFileSync(localFile, "// Local reference fixture.\n{\"providers\":{}}\n")
  originals.clear()
  originals.set(originalFile, fs.readFileSync(originalFile))
  for (const key of Object.keys(references) as (keyof typeof references)[]) {
    const file = path.resolve(path.dirname(originalFile), references[key].slice("{file:".length, -1))
    fs.writeFileSync(file, `${referencedValues[key]}\n`)
    originals.set(file, fs.readFileSync(file))
  }
  expect(GambiarraCustomProviders.configFilePath()).toBe(localFile)
})

afterEach(() => {
  for (const [file, before] of originals) expect(fs.readFileSync(file)).toEqual(before)
  expect(guard!.attempts).toEqual([])
})

describe("CatHorizon inherited provider references", () => {
  test("saves an env baseURL with a suffix without shadowing the inherited expression", async () => {
    const input = provider()
    expect(input.baseURL).toBe(baseURL)
    expect((await resolvedOriginal()).settings.baseURL).toBe(`${origin}/v1`)

    GambiarraCustomProviders.upsert({ ...input, apiKey: "fixture-local-key-not-a-real-key" })

    const stored = localProvider()
    expect(stored.settings.apiKey).toBe("fixture-local-key-not-a-real-key")
    expect(stored.settings).not.toHaveProperty("baseURL")
    expect(provider().baseURL).toBe(baseURL)
    expect(fs.readFileSync(localFile, "utf8")).not.toContain(origin)
    expect(parsed(fs.readFileSync(originalFile, "utf8")).providers[providerID]!.settings.baseURL).toBe(baseURL)
    expect((await resolvedOriginal()).settings.baseURL).toBe(`${origin}/v1`)
  })

  test("keeps unchanged provider and model package/name file references beside the original", async () => {
    const input = provider()
    const resolvedBefore = await resolvedOriginal()
    expect(input).toMatchObject({ name: references.providerName, package: references.providerPackage })
    expect(input.models).toEqual([expect.objectContaining({ id: modelID, name: references.modelName, package: references.modelPackage })])
    expect(resolvedBefore).toMatchObject({
      name: referencedValues.providerName,
      package: referencedValues.providerPackage,
      models: { [modelID]: { name: referencedValues.modelName, package: referencedValues.modelPackage } },
    })

    GambiarraCustomProviders.upsert(input)

    const stored = localProvider()
    expect(stored.models).toHaveProperty(modelID)
    for (const entry of [stored, stored.models[modelID]!]) {
      expect(entry).not.toHaveProperty("package")
      expect(entry).not.toHaveProperty("name")
    }
    const text = fs.readFileSync(localFile, "utf8")
    for (const reference of Object.values(references)) expect(text).not.toContain(reference)
    for (const value of Object.values(referencedValues)) expect(text).not.toContain(value)
    expect(fs.existsSync(path.join(Global.Path.config, "refs"))).toBe(false)
    expect(provider()).toMatchObject({ name: input.name, package: input.package, models: input.models })
    expect(await resolvedOriginal()).toEqual(resolvedBefore)
  })

  test("writes explicit provider and model package changes without copying unchanged name references", async () => {
    const input = provider()
    const providerPackage = "@opencode/ai/providers/google"
    const modelPackage = "@opencode/ai/providers/anthropic"

    GambiarraCustomProviders.upsert({
      ...input,
      package: providerPackage,
      models: input.models.map((model) => ({ ...model, package: modelPackage })),
    })

    const stored = localProvider()
    expect(stored.package).toBe(providerPackage)
    expect(stored.models[modelID]!.package).toBe(modelPackage)
    expect(stored).not.toHaveProperty("name")
    expect(stored.models[modelID]!).not.toHaveProperty("name")
    expect(provider()).toMatchObject({
      package: providerPackage,
      name: references.providerName,
      models: [expect.objectContaining({ id: modelID, package: modelPackage, name: references.modelName })],
    })
    expect(await resolvedOriginal()).toMatchObject({
      package: referencedValues.providerPackage,
      models: { [modelID]: { package: referencedValues.modelPackage } },
    })
  })
})
