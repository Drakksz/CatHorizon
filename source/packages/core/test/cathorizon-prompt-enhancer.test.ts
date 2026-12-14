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

  test("structures a brief once and keeps the trigger with its observable outcome", () => {
    const draft = "Adicione o filtro apenas no painel, sem mudar a API. Ao limpar, não esconda os itens."
    const result = enhancePrompt(draft, prefs)
    expect(result).toBe("Objetivo: Adicione o filtro\n\nEscopo: apenas no painel\n\nRestrições: sem mudar a API.\n\nCritério de aceite: Ao limpar, não esconda os itens.")
    expect(enhancePrompt(result, prefs)).toBe(result)
    const report = "Fix the report. Currently, it opens blank. When opened, it should list the orders."
    const debug = enhancePrompt(report, { ...prefs, mode: "surgical" })
    expect(debug).toBe("Fix the report.\nContext: Currently, it opens blank.\nAcceptance criterion: When opened, it should list the orders.")
    expect(enhancePrompt(debug, prefs)).toBe(debug)
  })

  test("makes a casual first request direct without inventing a stack or an acceptance checklist", () => {
    expect(enhancePrompt("quero que vc crie um painel", prefs)).toBe("Crie um painel.")
    expect(enhancePrompt("adiciona uma coluna, mas sem alterar o arquivo original.", prefs))
      .toBe("Objetivo: Adicione uma coluna\n\nRestrições: sem alterar o arquivo original.")
    expect(enhancePrompt("I want you to add a filter to the report.", prefs)).toBe("Add a filter to the report.")
    const draft = "quero um site simples sem bibliotecas"
    const result = enhancePrompt(draft, prefs)
    expect(result).toContain("Restrições: sem bibliotecas")
    expect(result).not.toMatch(/React|CSS|framework|critério|testes/iu)
  })

  test("the reported failure is not an acceptance criterion, and inline literals keep their boundaries", () => {
    const draft = 'Corrija o painel. Ao abrir, a tela trava. Deve mostrar "Ativo. Sem filtros". Não altere `src/view.ts`.'
    expect(enhancePrompt(draft, prefs)).toBe([
      "Objetivo: Corrija o painel.", "Contexto: Ao abrir, a tela trava.",
      'Critério de aceite: Deve mostrar "Ativo. Sem filtros".', "Restrições: Não altere `src/view.ts`.",
    ].join("\n\n"))
    const english = "Fix the report. On load, the screen freezes. It should show the totals."
    expect(enhancePrompt(english, prefs)).toContain("Context: On load, the screen freezes.\n\nAcceptance criterion: It should show the totals.")
  })

  test("Studio uses only relevant user context and keeps the transport suffix intact", () => {
    const history = [
      { role: "user", text: "Crie um painel." },
      { role: "assistant", text: "Posso também criar uma tabela." },
    ] as const
    const change = "agora só no celular"
    const suffix = "\r\nAttached file: `design.png`"
    expect(enhancePrompt(change + suffix, prefs, change, history)).toBe("Considere o painel apenas no celular." + suffix)
    expect(enhancePrompt(change, prefs, change)).toBe(change)
    expect(enhancePrompt(change, { ...prefs, enabled: false }, change, history)).toBe(change)
    expect(enhancePrompt("e o outro?", prefs, undefined, history)).toBe("E quanto ao outro?")
    expect(enhancePrompt("e o outro?", prefs, undefined, [])).toBe("e o outro?")
    expect(enhancePrompt("actually, use 3 instead of 2", prefs, undefined, history)).toBe("Correction: use 3 instead of 2")
    expect(enhancePrompt("now only on mobile", prefs, undefined, [{ role: "user", text: "Add a date filter." }])).toBe("Apply the date filter only on mobile.")
    expect(enhancePrompt("agora só no celular", prefs, undefined, [{ role: "assistant", text: "Crie um formulário." }])).not.toContain("formulário")
    const fresh = "Outro assunto: crie um poema. Sem rimas."
    expect(enhancePrompt(fresh, prefs, fresh, history)).toBe(enhancePrompt(fresh, prefs))
    for (const raw of ["agora só no celular #skip", "e o outro? #raw", "agora responda só JSON.", "!git log"]) {
      expect(enhancePrompt(raw, prefs, raw, history)).toBe(raw)
    }
  })

  test("uses a complete focus, never a bare verb, a broken identifier or a truncated draft", () => {
    const draft = "Corrija `parse()`. Sem alterar a porta 3000."
    const result = enhancePrompt(draft, prefs)
    expect(result.match(/`parse\(\)`/g)).toHaveLength(1)
    expect(result).not.toMatch(/Causa a investigar: Corrija\s*$/i)
    const code = 'Explique este exemplo:\r\n```ts\r\n  const x = "a. Sem b."\r\n```'
    expect(enhancePrompt(code, prefs)).toBe(code)
    const large = "Crie " + "x".repeat(8970) + ". Sem dependências."
    expect(enhancePrompt(large, prefs)).toBe(large)
  })
})
