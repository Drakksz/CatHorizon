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

function fixtureFetch(handler: (...args: Parameters<typeof fetch>) => Promise<Response>) {
  globalThis.fetch = Object.assign(handler, { preconnect: guardedFetch.preconnect })
}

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
  fixtureFetch(async () => { calls++; throw new Error("Unexpected fixture request") })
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
  fixtureFetch(async (input, init) => {
    const url = new URL(String(input))
    expect(url.protocol).toBe("https:")
    requests.push({ url: url.origin, body: JSON.parse(String(init?.body)), signal: init?.signal })
    return new Response(JSON.stringify({ choices: [{ message: { content: rewritten } }] }))
  })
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
  fixtureFetch(async () => { calls++; return new Response("fixture unavailable", { status: 503 }) })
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
  fixtureFetch(async () => new Response("fixture unavailable", { status: 503 }))
  for (const original of ["Explique como funciona o parser. Não edite os arquivos.", "Explain how the parser works. Do not edit any files."]) {
    const result = await Enhancer.enhance({ text: original, mode: "auto" })
    expect(result).toMatchObject({ original, intent: "explain", engine: "local-compiler" })
    expect(result.enhanced).toContain(original)
    expect(result.enhanced).not.toContain("Implemente de ponta a ponta")
    expect(result.enhanced).not.toContain("Implement end-to-end")
  }
})

contract("ENH07", "the actual request outranks UI, error and code keywords in every fallback mode", async () => {
  const original = '  Explique o erro 500 no layout de `test.ts`. Sem editar.\r\n```ts\r\n  const test = "the function and the component"\r\n```\r\n'
  const workspace = path.join(root, "fallback")
  fs.mkdirSync(workspace, { recursive: true })
  fs.writeFileSync(path.join(workspace, "test-unrelated.lnk"), "fixture")
  fs.writeFileSync(path.join(workspace, "package.json"), JSON.stringify({ scripts: { test: "bun run unrelated" } }))
  const bodies: string[] = []
  fixtureFetch(async (_, init) => {
    bodies.push(JSON.parse(String(init?.body)).messages[1].content)
    return Response.json({ error: { message: "fixture failure" } })
  })
  for (const mode of modes) {
    const result = await Enhancer.enhance({ text: original, mode, directory: workspace, attachmentNames: ["screen.png"] })
    expect(result).toMatchObject({ original, language: "pt", intent: "explain", engine: "local-compiler" })
    expect(result.enhanced.split(original)).toHaveLength(2)
    expect(result.enhanced).toContain("screen.png")
    expect(result.enhanced).not.toMatch(/unrelated|Execute|Aplique|regressões|responsiva|placeholders|TODOs|stubs/i)
  }
  expect(bodies.length).toBeGreaterThan(0)
  expect(bodies.every((body) => body.includes(original) && !body.includes("unrelated"))).toBe(true)
  expect(Enhancer.classifyPromptIntent("Why does the UI crash on startup? Do not change it.")).toBe("explain")
  expect(Enhancer.classifyPromptIntent("Refactor the error modal without changing its appearance.")).toBe("refactor")
  expect(Enhancer.classifyPromptIntent("Crie uma tela de erro 404.")).toBe("build_ui")
  expect(Enhancer.detectLanguage("Compare UTF-8 e UTF-16.\nExample: create, build and test the component")).toBe("pt")
})

contract("ENH08", "an incomplete first candidate cannot cancel a faithful sibling with multipart text", async () => {
  const original = "Explique o erro 500 no layout de `test.ts`. Sem editar."
  const valid = "Explique o motivo do erro 500 no layout de `test.ts`. Sem editar."
  let calls = 0
  fixtureFetch(async () => {
    calls++
    if (calls === 1) return Response.json({ choices: [{ finish_reason: "length", message: { content: valid + " E também" } }] })
    return Response.json({ choices: [{ finish_reason: "stop", message: { content: [
      { type: "text", text: "<think>fixture</think>\n```text\n" + valid.slice(0, 12) },
      { type: "text", text: valid.slice(12) + "\n```" },
    ] } }] })
  })
  expect(await Enhancer.enhance({ text: original })).toMatchObject({ engine: "vireonix", enhanced: valid, skipped: false })
  expect(calls).toBe(2)
})

contract("ENH09", "invalid provider replies never replace a draft with partial, empty or error text", async () => {
  const original = "Explain the behavior of the parser."
  const partial = "Explain the behavior of the parser under"
  const answer = { message: { content: partial } }
  for (const payload of [
    { error: { message: "fixture" }, choices: [answer] },
    { status: "incomplete", choices: [answer] },
    { choices: [{ ...answer, finish_reason: "length" }] },
    { choices: [{ ...answer, finish_reason: "content_filter" }] },
    { choices: [{ message: { refusal: "fixture", content: partial } }] },
    ...[" ", null, "<think>" + partial, "<think>fixture</think>", "Error: " + partial, "<objective>" + partial,
      partial + "...", partial + " [truncated]", "The parser operates by consuming tokens.", original + " Run tests.",
      "```markdown\n" + partial, partial + "x".repeat(9000), [{ text: partial }, { type: "reasoning" }],
    ].map((content) => ({ choices: [{ message: { content } }] })),
  ]) {
    fixtureFetch(async () => Response.json(payload))
    const result = await Enhancer.enhance({ text: original, force: true })
    expect(result.engine).toBe("local-compiler")
    expect(result.enhanced).toContain(original)
    expect(result.enhanced).not.toContain(partial)
  }
})

contract("ENH10", "preserves examples, code, constraints and references or declines the remote rewrite", async () => {
  const original = [
    "Explique o erro no arquivo src/parser.ts para @equipe, sem editar. Use https://fixture.invalid/docs e a porta 6065.",
    "Exemplo: valor inicial => valor final", "```ts", '  parse("<think>literal</think>")', "```",
  ].join("\n")
  const valid = original.replace("Explique o erro", "Explique a origem do erro")
  for (const candidate of [
    valid.replace("@equipe", "@outra"), valid.replace("6065", "6056"), valid.replace("src/parser.ts", "src/parse.ts"),
    valid.replace(".invalid/docs", ".invalid/other"), valid.replace("valor final", "final"), valid.replace("  parse", "parse"),
    valid.replace("sem editar", "edite"), valid.replace("Explique", "Corrija"), valid.replace("Explique", "Explain"),
    valid + "\nUse o arquivo extra.ts.",
  ]) {
    fixtureFetch(async () => Response.json({ choices: [{ message: { content: candidate } }] }))
    const result = await Enhancer.enhance({ text: original, force: true })
    expect(result.engine).toBe("local-compiler")
    expect(result.enhanced).toContain(original)
  }
  fixtureFetch(async () => Response.json({ choices: [{ message: { content: valid } }] }))
  expect((await Enhancer.enhance({ text: original })).enhanced).toBe(valid)
})

contract("ENH11", "literal commands, exact formats, opt-outs in examples and oversized prompts stay intact", async () => {
  let calls = 0
  fixtureFetch(async () => { calls++; throw new Error("Unexpected request") })
  for (const text of [
    "!git status --short", "git status --short", "const value = 'example'", "```js\nconst value = 1\n```",
    "Explique este trecho:\n```ts\nconst value = 1", "Explique usando só JSON.", "Reply only with the filename.",
    "Explique `use #raw in a comment` sem alterar o código.", "Explain " + "x".repeat(9000) + "\nEND",
  ]) {
    expect(await Enhancer.enhance({ text, force: true })).toMatchObject({ original: text, enhanced: text, skipped: true })
  }
  expect(calls).toBe(0)
})

contract("ENH12", "secondary race accepts a complete rewrite after malformed and partial replies", async () => {
  const text = "Se houver falha, explique apenas parseInput em inglês, formato JSON."
  const valid = "Se houver falha, explique apenas parseInput em inglês. Use o formato JSON."
  const replies = [
    new Response("{invalid"),
    Response.json({ choices: [{ message: { content: valid.replace("JSON", "CSV") } }] }),
    Response.json({ choices: [{ message: { content: valid.replace("parseInput", "parseOutput") } }] }),
    Response.json({ choices: [{ finish_reason: "stop", message: { content: valid } }] }),
  ]
  fixtureFetch(async () => replies.shift()!)
  expect(await Enhancer.enhance({ text })).toMatchObject({ enhanced: valid, engine: "ovhcloud", skipped: false })
  expect(replies).toHaveLength(0)
})

contract("ENH13", "ambiguous drafts and identical rewrites preserve authored bytes without extra tasks", async () => {
  fixtureFetch(async () => { throw new Error("offline fixture") })
  for (const text of ["  Escreva um cartão sobre o jogo.\r\n", "请解释这个组件的作用。", "Use the same one as before."]) {
    expect(await Enhancer.enhance({ text, mode: "architect" })).toMatchObject({ original: text, enhanced: text, skipped: true })
  }
  const text = "  Explain the difference between the two options.\r\n"
  fixtureFetch(async () => Response.json({ choices: [{ message: { content: text.trim() } }] }))
  expect((await Enhancer.enhance({ text: "请解释这两个选项有什么区别。" })).enhanced).toBe("请解释这两个选项有什么区别。")
  expect(await Enhancer.enhance({ text })).toMatchObject({ original: text, enhanced: text, skipped: true, skipReason: "unchanged" })
})

const brief = "Crie um filtro de datas. Apenas no painel. Sem bibliotecas. Ao limpar o filtro, mostre todos os itens."
const history = [
  { role: "user", text: brief },
  { role: "assistant", text: "Poderíamos incluir um calendário no desktop." },
] as const

contract("ENH14", "a first request becomes a brief made only of supplied requirements", async () => {
  fixtureFetch(async () => new Response(null, { status: 503 }))
  const initial = await Enhancer.enhance({ text: brief, mode: "auto", recentHistory: [
    { role: "user", text: "Olá!" }, { role: "assistant", text: "  " }, { role: "user", text: "ok" },
    { role: "assistant", text: "[Active session files/folders touched recently: unrelated.ts]" },
  ] })
  expect(initial).toMatchObject({ turn: "initial", engine: "local-compiler", intent: "feature", language: "pt", skipped: false })
  expect(initial.enhanced).toBe([
    "Objetivo: Crie um filtro de datas.", "Escopo: Apenas no painel.", "Restrições: Sem bibliotecas.",
    "Critério de aceite: Ao limpar o filtro, mostre todos os itens.",
  ].join("\n\n"))
  const text = "Add a date filter. Only in the report. Keep the export format."
  const result = await Enhancer.enhance({ text, mode: "ultra" })
  expect(result.enhanced).toContain("<requirements>\nOnly in the report.\n</requirements>")
  expect(result.enhanced).toContain("<constraints>\nKeep the export format.\n</constraints>")
  expect(result.enhanced).not.toContain("<verification>")
})

contract("ENH15", "local follow-ups narrow scope, ask about alternatives and correct the current values in every mode", async () => {
  fixtureFetch(async () => Response.json({ error: "offline" }))
  for (const mode of modes) {
    const run = (text: string) => Enhancer.enhance({ text, recentHistory: history, mode })
    expect(await run("agora só no celular")).toMatchObject({
      turn: "followup", engine: "local-compiler", language: "pt", enhanced: "Considere o filtro de datas apenas no celular.",
    })
    expect(await run("e o outro?")).toMatchObject({
      turn: "followup", language: "pt", intent: "explain", skipped: false, enhanced: "E quanto ao outro?",
    })
    expect(await run("Na verdade, use 12 em vez de 10.")).toMatchObject({
      turn: "followup", language: "pt", enhanced: "Correção: use 12 em vez de 10.",
    })
  }
  const ambiguous = await Enhancer.enhance({ text: "agora só no celular", recentHistory: [
    { role: "user", text: "Crie um filtro. Crie uma tabela." }, history[1],
  ] })
  expect(ambiguous.enhanced).toContain("apenas no celular")
  expect(ambiguous.enhanced).not.toMatch(/filtro|tabela|calendário|desktop/i)
})

contract("ENH16", "the turn and current intent survive preflight and bypass without inventing context", async () => {
  let calls = 0
  fixtureFetch(async () => { calls++; throw new Error("Unexpected rewrite") })
  expect(Enhancer.shouldSkipEnhancement("e o outro?").skip).toBe(false)
  for (const text of ["e o outro?", "agora só no celular"]) {
    expect(await Enhancer.enhance({ text, force: true, recentHistory: [{ role: "user", text: "Obrigado!" }] }))
      .toMatchObject({ enhanced: text, turn: "initial", skipped: true, engine: "bypass" })
  }
  for (const text of ["/help", "ok", "Explique usando só JSON.", "Refactor this function #raw"]) {
    expect(await Enhancer.enhance({ text, recentHistory: history }))
      .toMatchObject({ original: text, turn: "followup", skipped: true, engine: "bypass", intent: Enhancer.classifyPromptIntent(text) })
  }
  expect(calls).toBe(0)
})

contract("ENH17", "model messages use the active topic, bounded history and the untouched current draft", async () => {
  const requests: Array<{ system: string; user: string }> = []
  const text = "agora só no celular"
  const candidate = "Aplique o filtro de datas apenas no celular."
  const recentHistory = Array.from({ length: 7 }, (_, i) => ({ role: "user" as const, text: `TURN_${i} ` + "x".repeat(510) + "TAIL" }))
  recentHistory.push(history[0])
  fixtureFetch(async (_, init) => {
    const [system, user] = JSON.parse(String(init?.body)).messages
    requests.push({ system: system.content, user: user.content })
    return Response.json({ choices: [{ finish_reason: "stop", message: { content: candidate } }] })
  })
  const result = await Enhancer.enhance({ text, mode: "ultra", recentHistory, sessionID: "ses_internal_fixture" })
  expect(result).toMatchObject({ enhanced: candidate, turn: "followup", skipped: false })
  expect(requests).toHaveLength(2)
  const { system, user } = requests[0]
  expect(system).toContain("Follow-up")
  expect(system).toContain("exclusivity")
  expect(user).toContain(`<raw_draft>\n${text}\n</raw_draft>`)
  expect(user).toContain(brief)
  expect(user).not.toMatch(/TURN_[01]|TAIL/)
  const lines = user.split("\n").filter((line) => line.startsWith("[USER]: "))
  expect(lines).toHaveLength(6)
  expect(lines.every((line) => line.slice(8).length <= 480)).toBe(true)
  expect(JSON.stringify(requests)).not.toContain("ses_internal_fixture")
})

contract("ENH18", "a topic change starts an independent brief but retains the conversation turn", async () => {
  for (const text of ["Outro assunto: explique o DNS.", "Agora explique o DNS.", "Explique o DNS."]) {
    const requests: string[] = []
    const candidate = "Explique o funcionamento do DNS."
    fixtureFetch(async (_, init) => {
      requests.push(String(init?.body))
      return Response.json({ choices: [{ message: { content: candidate } }] })
    })
    const result = await Enhancer.enhance({ text, recentHistory: history })
    expect(result).toMatchObject({ turn: "followup", language: "pt", intent: "explain", enhanced: candidate })
    expect(requests).toHaveLength(2)
    expect(requests[0]).toContain("standalone brief")
    expect(requests[0]).not.toMatch(/recent_history|calendário|filtro de datas/)
  }
})

contract("ENH19", "a short model question can win; an invented antecedent, broader scope or reversed correction cannot", async () => {
  for (const [text, wrong, right] of [
    ["e o outro?", "E quanto ao calendário no desktop?", "E quanto ao outro?"],
    ["agora só no celular", "Aplique o filtro no celular e no desktop.", "Aplique o filtro apenas no celular."],
    ["agora só no celular", "Aplique o filtro apenas no celular e no desktop.", "Aplique o filtro só no celular."],
    ["agora só no celular", "Crie um calendário apenas no celular.", "Aplique o filtro apenas no celular."],
    ["agora só no celular", "<objective>Use apenas no celular.</objective>", "Aplique apenas no celular."],
    ["Na verdade, use 12 em vez de 10.", "Correção: use 10 em vez de 12.", "Correção: use 12 em vez de 10."],
    ["Actually, use blue instead of green.", "Use green instead of blue.", "Use blue instead of green."],
  ] as const) {
    let calls = 0
    fixtureFetch(async () => Response.json({ choices: [{ message: { content: ++calls === 1 ? wrong : right } }] }))
    expect(await Enhancer.enhance({ text, recentHistory: history, force: true })).toMatchObject({
      enhanced: right, engine: "vireonix", turn: "followup", skipped: false,
    })
    expect(calls).toBe(2)
  }
})

contract("ENH20", "explicit marks and automatic results never deduplicate another session or the legacy scope", async () => {
  const text = "Explique como consultar o histórico de vendas."
  const candidate = "Explique como consultar o histórico das vendas."
  const first = "ses_first_fixture"
  const second = "ses_second_fixture"
  const requests: string[] = []
  fixtureFetch(async (_, init) => {
    requests.push(String(init?.body))
    return Response.json({ choices: [{ message: { content: candidate } }] })
  })
  Enhancer.markEnhanced(`  ${text}\r\n`, first)
  expect(Enhancer.wasRecentlyEnhanced(text, first)).toBe(true)
  expect(Enhancer.wasRecentlyEnhanced(text)).toBe(false)
  expect(Enhancer.wasRecentlyEnhanced(text, second)).toBe(false)
  expect(await Enhancer.enhance({ text, sessionID: first, recentHistory: history })).toMatchObject({
    skipReason: "already_enhanced", skipped: true, turn: "followup",
  })
  expect(requests).toHaveLength(0)
  expect(await Enhancer.enhance({ text, sessionID: second })).toMatchObject({ enhanced: candidate, turn: "initial" })
  expect(requests).toHaveLength(2)
  expect(JSON.stringify(requests)).not.toContain(second)
  expect(Enhancer.wasRecentlyEnhanced(candidate, second)).toBe(true)
  expect(Enhancer.wasRecentlyEnhanced(candidate, first)).toBe(false)
  expect(Enhancer.wasRecentlyEnhanced(candidate)).toBe(false)
  expect(Enhancer.shouldSkipEnhancement(candidate, { sessionID: second, force: true }).skip).toBe(false)
  Enhancer.markEnhanced(candidate)
  expect(Enhancer.shouldSkipEnhancement(candidate).reason).toBe("already_enhanced")
  expect(Enhancer.shouldSkipEnhancement(candidate, { sessionID: first }).skip).toBe(false)
  expect(Enhancer.wasRecentlyEnhanced("", first)).toBe(false)
})

contract("ENH21", "the initial model brief retains the actual trigger and outcome before it wins the race", async () => {
  const candidate = [
    "Objetivo: Crie um filtro de datas.", "Escopo: Apenas no painel.", "Restrições: Sem bibliotecas.",
    "Critério de aceite: Ao limpar o filtro, exiba todos os itens.",
  ].join("\n")
  const requests: string[] = []
  fixtureFetch(async (_, init) => {
    requests.push(String(init?.body))
    const content = requests.length === 1 ? candidate.replace("exiba todos os itens", "volte ao painel") : candidate
    return Response.json({ choices: [{ finish_reason: "stop", message: { content } }] })
  })
  expect(await Enhancer.enhance({ text: brief, mode: "architect" })).toMatchObject({
    turn: "initial", intent: "feature", original: brief, enhanced: candidate, engine: "vireonix", skipped: false,
  })
  expect(requests).toHaveLength(2)
  const [system, user] = JSON.parse(requests[0]).messages
  expect(system.content).toContain("observable acceptance criteria")
  expect(system.content).not.toContain("Follow-up:")
  expect(user.content).not.toContain("<recent_history>")
  expect(user.content).toContain(brief)
})

contract("ENH22", "a new subject clears older details and an unchanged offline fallback remains retryable", async () => {
  const sessionID = "ses_retry_fixture"
  const text = "Explique o protocolo de entrega."
  const recentHistory = [history[0], { role: "user", text: "Novo assunto: protocolo de entrega." }] as const
  const requests: string[] = []
  fixtureFetch(async (_, init) => {
    requests.push(String(init?.body))
    return new Response(null, { status: 503 })
  })
  const first = await Enhancer.enhance({ text, recentHistory, sessionID })
  expect(first).toMatchObject({ turn: "followup", skipped: true, enhanced: text, skipReason: "unchanged" })
  expect(requests).toHaveLength(4)
  expect(requests[0]).toContain("protocolo de entrega")
  expect(requests[0]).not.toContain("filtro de datas")
  expect(Enhancer.wasRecentlyEnhanced(text, sessionID)).toBe(false)
  const valid = "Explique como funciona o protocolo de entrega."
  fixtureFetch(async () => Response.json({ choices: [{ message: { content: valid } }] }))
  expect(await Enhancer.enhance({ text, recentHistory, sessionID })).toMatchObject({ turn: "followup", enhanced: valid, skipped: false })
})

contract("ENH23", "the reviewed first brief can itself serve as the user context for the next turn", async () => {
  fixtureFetch(async () => Response.json({ error: "offline" }))
  for (const mode of modes) {
    const sessionID = `ses_reviewed_${mode}`
    const first = await Enhancer.enhance({ text: brief, mode, sessionID })
    expect(first.turn).toBe("initial")
    const next = await Enhancer.enhance({
      text: "agora só no celular", mode, sessionID, recentHistory: [{ role: "user", text: first.enhanced }, history[1]],
    })
    expect(next).toMatchObject({ turn: "followup", enhanced: "Considere o filtro de datas apenas no celular." })
    expect(Enhancer.wasRecentlyEnhanced(next.enhanced, sessionID)).toBe(true)
    expect(Enhancer.wasRecentlyEnhanced(next.enhanced, sessionID + "_other")).toBe(false)
  }
})

contract("ENH24", "short acknowledgements preserve a recent topic but do not cause unbounded lookback", async () => {
  const text = "agora só no celular"
  const acks = Array.from({ length: 12 }, () => ({ role: "user" as const, text: "Ok!" }))
  fixtureFetch(async () => new Response(null, { status: 503 }))
  expect(await Enhancer.enhance({ text, recentHistory: [...history, ...acks] })).toMatchObject({
    turn: "followup", enhanced: "Considere o filtro de datas apenas no celular.",
  })
  expect(await Enhancer.enhance({ text, recentHistory: [...history, ...acks, ...acks] })).toMatchObject({
    turn: "initial", enhanced: text, skipReason: "missing_context",
  })
})
