import { afterEach, expect } from "bun:test"
import fs from "node:fs"
import path from "node:path"
import { Global } from "@opencode/util/global"
import { GambiarraPromptEnhancer as Enhancer } from "../src/gambiarra-prompt-enhancer"
import { contract, root } from "../../../../tools/test_current_integration_support"

const guardedFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = guardedFetch })
const stateFile = path.join(Global.Path.data, "gambiarra-prompt-enhancer.json")
const modes = ["auto", "architect", "surgical", "ultra"] as const

contract("ENH01", "mode and custom instructions persist without overwriting disabled selection", () => {
  expect(Enhancer.MODES.map((mode) => mode.id)).toEqual([...modes])
  Enhancer.setEnabled(false)
  for (const mode of modes) {
    Enhancer.setMode(mode)
    expect(Enhancer.getState()).toMatchObject({ enabled: false, mode })
  }
  Enhancer.setMode("auto")
  Enhancer.setCustomInstructions("Preserve exact identifiers. " + "x".repeat(17_000))
  expect(Enhancer.getState().customInstructions).toHaveLength(16_000)
  expect(JSON.parse(fs.readFileSync(stateFile, "utf8"))).toEqual(Enhancer.getState())
  const copy = Enhancer.getState()
  copy.mode = "surgical"
  expect(Enhancer.getState().mode).toBe("auto")
})

contract("ENH02", "explicit bypass and slash commands preserve the authored original and never request a rewrite", async () => {
  let calls = 0
  globalThis.fetch = (async () => { calls++; throw new Error("Unexpected fixture request") }) as typeof fetch
  for (const tag of ["#raw", "#noenhance", "#skip"]) {
    const original = `  Refatore parse(42), sem editar config.json. ${tag}\r\n`
    const result = await Enhancer.enhance({ text: original })
    expect(result).toMatchObject({ original, skipped: true, engine: "bypass", skipReason: "explicit_bypass_tag" })
    expect(result.enhanced).toContain("parse(42), sem editar config.json.")
    expect(result.enhanced).not.toContain(tag)
  }
  expect((await Enhancer.enhance({ text: "/help" })).skipReason).toBe("slash_command")
  expect((await Enhancer.enhance({ text: "Valeu!" })).skipped).toBe(true)
  expect(calls).toBe(0)
})

contract("ENH03", "real rewrite pipeline uses workspace, recent history and attachment labels with fixture HTTP only", async () => {
  const workspace = path.join(root, "workspace")
  fs.mkdirSync(path.join(workspace, "src"), { recursive: true })
  fs.writeFileSync(path.join(workspace, "package.json"), JSON.stringify({ name: "current-fixture", dependencies: { "solid-js": "1.9.17" }, scripts: { test: "bun test fixture-only" } }))
  fs.writeFileSync(path.join(workspace, "src", "parser.ts"), "export const parse = (value: string) => value\n")
  fs.writeFileSync(path.join(workspace, "AGENTS.md"), "Keep the fixture API stable. RULE_SENTINEL_17")
  const original = "  Corrija parser.ts sem mudar parse(42), nem a porta 6065.\r\n"
  const rewritten = "Corrija parser.ts preservando parse(42), a porta 6065 e a API existente. Verifique os testes pertinentes."
  const requests: Array<{ url: string; body: any; signal: AbortSignal | null | undefined }> = []
  Enhancer.setCustomInstructions("CUSTOM_SENTINEL_23: preserve all constraints")
  globalThis.fetch = (async (input, init) => {
    const url = new URL(String(input))
    expect(url.protocol).toBe("https:")
    requests.push({ url: url.origin, body: JSON.parse(String(init?.body)), signal: init?.signal })
    return new Response(JSON.stringify({ choices: [{ message: { content: rewritten } }] }))
  }) as typeof fetch
  const result = await Enhancer.enhance({ text: original, directory: workspace, mode: "surgical", recentHistory: [{ role: "user", text: "HISTORY_SENTINEL_31: parser em 6065" }], attachmentNames: ["screenshot-fixture.png"] })
  expect(result).toMatchObject({ original, enhanced: rewritten, skipped: false, mode: "surgical" })
  expect(requests).toHaveLength(2)
  for (const request of requests) {
    const content = request.body.messages.map((message: any) => message.content).join("\n")
    for (const sentinel of [original.trim(), "current-fixture", "SolidJS", "RULE_SENTINEL_17", "CUSTOM_SENTINEL_23", "HISTORY_SENTINEL_31", "screenshot-fixture.png"])
      expect(content).toContain(sentinel)
    expect(request.body.stream).toBe(false)
    expect(request.signal?.aborted).toBe(true)
  }
  expect((await Enhancer.enhance({ text: rewritten })).skipReason).toBe("already_enhanced")
  expect(requests).toHaveLength(2)
})

contract("ENH04", "failed fixture backends reach the local compiler while retaining paths, negation, code and numbers", async () => {
  let calls = 0
  globalThis.fetch = (async () => { calls++; return new Response("fixture unavailable", { status: 503 }) }) as typeof fetch
  const original = "Não altere C:\\fixture\\config.json; corrija `parse(42)` e preserve a porta 6065."
  const result = await Enhancer.enhance({ text: original, mode: "ultra" })
  expect(calls).toBe(4)
  expect(result).toMatchObject({ original, engine: "local-compiler", skipped: false })
  for (const token of [original, "<objective>", "<verification>"]) expect(result.enhanced).toContain(token)
})

contract("ENH05", "language, explain intent and output bounds remain observable without a model", () => {
  expect(Enhancer.detectLanguage("Explique por que a função falha sem mudar os arquivos.")).toBe("pt")
  expect(Enhancer.detectLanguage("Explain the function without changing the files.")).toBe("en")
  expect(Enhancer.classifyPromptIntent("Explique como funciona o parser.")).toBe("explain")
  expect(Enhancer.cleanEnhancedOutput("<think>fixture reasoning</think>\n```text\n" + "a".repeat(10_000) + "\n```")).toHaveLength(9_000)
  expect(Enhancer.cleanEnhancedOutput("```xml\n<objective>Fixture</objective>\n```")).toBe("<objective>Fixture</objective>")
})

contract("ENH06", "offline fallback keeps an explanation request as an explanation without an implementation mandate", async () => {
  globalThis.fetch = (async () => new Response("fixture unavailable", { status: 503 })) as typeof fetch
  for (const original of ["Explique como funciona o parser. Não edite os arquivos.", "Explain how the parser works. Do not edit any files."]) {
    const result = await Enhancer.enhance({ text: original, mode: "auto" })
    expect(result).toMatchObject({ original, intent: "explain", engine: "local-compiler" })
    expect(result.enhanced).toContain(original)
    expect(result.enhanced).not.toContain("Implemente de ponta a ponta")
    expect(result.enhanced).not.toContain("Implement end-to-end")
  }
})
