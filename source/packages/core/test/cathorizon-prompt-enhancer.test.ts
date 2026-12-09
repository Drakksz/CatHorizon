import { describe, expect, test } from "bun:test"
import { enhancePrompt } from "../src/cathorizon-prompt-enhancer"

const prefs = { enabled: true, mode: "auto" } as const

describe("local prompt enhancement", () => {
  test("preserves the original bytes, constraints and code while adapting to the user's intent", () => {
    const explain = "  Explique por que `render()` falha com um array vazio. Não edite os arquivos.\r\n"
    const build = "Implement a UTF-8 reader without changing `read(file)`."
    const refactor = "Refatore a função `parse` sem mudar o formato de saída."
    const debug = "Debug an empty result in `query()` when the filter is blank."
    for (const [raw, focus] of [
      [explain, /explicação/iu], [build, /behavior/i], [refactor, /comportamento/iu], [debug, /cause/i],
    ] as const) {
      const actual = enhancePrompt(raw, prefs)
      expect(actual.startsWith(raw)).toBe(true)
      expect(actual.indexOf(raw, raw.length)).toBe(-1)
      expect(actual.slice(raw.length)).toMatch(focus)
      expect(enhancePrompt(actual, prefs)).toBe(actual)
    }
  })

  test("the four modes give distinct guidance and disabling them restores literal delivery", () => {
    const request = "Implement a date filter for the existing report."
    const outputs = (["auto", "architect", "surgical", "ultra"] as const)
      .map((mode) => enhancePrompt(request, { enabled: true, mode }))
    expect(new Set(outputs).size).toBe(4)
    expect(enhancePrompt(request, { enabled: false, mode: "ultra" })).toBe(request)
  })

  test("keeps chat, explicit literal output, code, slash commands and opt-outs untouched", () => {
    for (const raw of [
      "", "Valeu, obrigado!", "How are you today?", "Como vai você?", "OK", "Continuar", "/fix a failing test", "!git status",
      "git show --stat", "make target-test", "make test", "CREATE TABLE example (id INTEGER);",
      "Add-Content C:\\log.txt -Value test", "build(project);", "Explain in a single line.",
      "```ts\nfunction build() { return 1 }\n```", "const fix = () => 'x';",
      "Build a title and return only the title.", "Explique em exatamente cinco palavras.",
      "Refactor this method #raw", " #noenhance implemente o filtro solicitado.",
      "Explique usando só JSON.", "解析这个函数。",
    ]) expect(enhancePrompt(raw, prefs)).toBe(raw)
  })

  test("shared request verbs follow the language of the surrounding words", () => {
    const english = "Compare UTF-8 and UTF-16."
    const portuguese = "Compare UTF-8 e UTF-16."
    expect(enhancePrompt(english, prefs).slice(english.length)).toContain("explanation")
    expect(enhancePrompt(portuguese, prefs).slice(portuguese.length)).toContain("explicação")
  })

  test("uses only authored text to decide intent while preserving attached context once", () => {
    const authored = "Refatore o parser sem mudar a API."
    const assembled = authored + "\nAttached file: `parser.ts`"
    const enhanced = enhancePrompt(assembled, prefs, authored)
    expect(enhanced.startsWith(assembled)).toBe(true)
    expect(enhanced.slice(assembled.length)).toMatch(/comportamento/iu)
    expect(enhanced.match(/parser\.ts/gu)).toHaveLength(1)
    expect(enhancePrompt(enhanced, prefs, authored)).toBe(enhanced)
    expect(enhancePrompt("Implement a widget", prefs, "")).toBe("Implement a widget")
    expect(enhancePrompt("", prefs, authored)).toBe("")
  })
})
