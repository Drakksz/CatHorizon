export type PromptEnhancerMode = "auto" | "architect" | "surgical" | "ultra"
export type PromptEnhancerConfig = { enabled: boolean; mode: PromptEnhancerMode }
export type DraftKind = "brief" | "update" | "scope" | "correction" | "reference"
export type PromptTurn = "initial" | "followup"
export interface RecentHistoryTurn {
  role: "user" | "assistant"
  text: string
}
export interface DraftPlan {
  turn: PromptTurn
  kind: DraftKind
  history: RecentHistoryTurn[]
}

export const MAX_ENHANCED_CHARS = 9_000
export const TRIVIAL_REPLY_RE =
  /^(?:oi+|ol[aá]+|salve+|e\s*a[ií]+|fala+|bom\s+dia|boa\s+tarde|boa\s+noite|hey+|hi+|hello+|yo+|sim|n[aã]o|nao|yes|no|ok+|okay|blz|beleza|show|top|massa|perfeito|obrigad[oa]|valeu|vlw|tmj|thanks?|thx|continua|continue|pode\s+(?:ir|ser|criar|fazer|continuar)|faz\s+logo|bora|vai|manda\s+ver|entendi|entendido|n\s*entendi|não\s+entendi|nao\s+entendi|test|teste|ping)[!?.…\s]*$/i

const marker = "\n\n[CatHorizon · Prompt]\n"
const labels = {
  pt: { objective: "Objetivo", requirements: "Escopo", constraints: "Restrições", verification: "Critério de aceite", context: "Contexto" },
  en: { objective: "Objective", requirements: "Scope", constraints: "Constraints", verification: "Acceptance criterion", context: "Context" },
} as const
type Section = keyof typeof labels.pt
type Language = keyof typeof labels

const intents = [
  {
    intent: "explain",
    pt: /^(?:explique|explicar?|descreva|resuma|compare|analise|revise|como|por ?que|qual|quais|onde|quando|o que|(?:quero|preciso|gostaria de) (?:entender|saber))\b/,
    en: /^(?:explain|describe|summari[sz]e|compare|review|analy[sz]e|how|why|which|what|where|when|i (?:want|need) to (?:understand|know))\b/,
  },
  {
    intent: "refactor",
    pt: /^(?:refatore|refatorar?|reorganize|simplifique|reestruture)\b/,
    en: /^(?:refactor|reorgani[sz]e|simplify|restructure|clean up)\b/,
  },
  {
    intent: "debug",
    pt: /^(?:corrija|corrigir|corrige|consert[ea]|arrum[ea]|depure|investigue|diagnostique|resolva)\b/,
    en: /^(?:fix|debug|troubleshoot|diagnose|investigate|resolve)\b/,
  },
  {
    intent: "implement",
    pt: /^(?:implemente|implementar?|crie|criar?|adicione|adicionar?|construa|desenvolva|faca|faz|integre|inclua|ajust[ae]|melhor[ae])\b/,
    en: /^(?:implement|create|add|build|develop|make|integrate|include|adjust|improve)\b/,
  },
  {
    intent: "general",
    pt: /^(?:preciso|quero|gostaria|ajude|ajude-me|escreva|redija|traduza|reescreva)\b/,
    en: /^(?:i need|i want|i would like|i'd like|help me|write|rewrite|translate)\b/,
  },
] as const

// A literal output format leaves no room for extra guidance.
const exactOutput = [
  /\b(?:verbatim|exactly|literally|literalmente|exatamente|palavra por palavra)\b/,
  /\b(?:return|output|print|answer|reply|respond|responda|retorne|devolva|imprima|usando)\s+(?:(?:with|in|em|com)\s+)?(?:only|just|apenas|somente|so)\b/,
  /\b(?:only|somente|apenas|so)\s+(?:json|xml|yaml|csv|codigo|code)\b/,
  /\b(?:single|one)\s+(?:line|word)\b|\b(?:uma unica|uma so)\s+(?:linha|palavra)\b/,
]
const commandsAndCode = [
  /^[!/$`~>]|^[a-z_$][\w$.]*\(|^[a-z]+-[a-z][\w-]*(?:\s|$)/,
  /^(?:git|npm|pnpm|yarn|bun|cargo|pip)\s+(?:--?\S+|status|diff|log|show|commit|install|add|run|build|check|test)(?:\s|$)/,
  /^(?:(?:export\s+)?(?:const|let|var)\s+[\w$]+\s*[:=]|(?:async\s+)?(?:def|function)\s+[\w$]+\s*\()/,
  /^(?:create|alter|drop)\s+(?:or replace\s+)?(?:table|index|view|trigger|database|schema|function|procedure)\b/,
  /^explain\s+(?:analyze\s+|query plan\s+)?(?:select|with|insert|update|delete)\b/,
  /^make\s+[\w./:=+-]+$|^make\s+(?:-\S+|test|install|build|check|clean)(?:\s|$)|^(?:build|make)\s+--?\S/,
]
const smallTalk = /^(?:how are you(?: doing)?(?: today)?|how's it going|what's up|como vai(?: voce)?|como voce esta|make sense)[.!? ]*$/

export function isLiteralPrompt(text: string) {
  const normalized = text.trim().normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
  return commandsAndCode.some((rule) => rule.test(normalized)) || exactOutput.some((rule) => rule.test(normalized)) || hasOpenFence(text)
}

export function hasOpenFence(text: string) {
  let open: string | undefined
  for (const [line, marker] of text.matchAll(/^[ \t]*(`{3,}|~{3,})[^\r\n]*/gm)) {
    if (!open) open = marker
    else if (marker.startsWith(open) && line.trim() === marker) open = undefined
  }
  return Boolean(open)
}

// Only prose should vote on language and intent. Never normalize the delivered draft.
export function promptProse(text: string) {
  return text
    .replace(/(```|~~~)[\s\S]*?(?:\1|$)|`[^`\r\n]*`|"[^"\r\n]*"|“[^”\r\n]*”|(?:https?:\/\/|@)[^\s<>]+/g, " ")
    .replace(/^[ \t]*(?:examples?|exemplos?|input|output|entrada|saída)[ \t]*:[^\r\n]*/gim, " ")
    .trim()
}

const topicChange = /^(?:(?:agora|now)[, ]+)?(?:outro assunto|mudando de assunto|outra coisa|nov[oa] (?:assunto|pedido|tarefa|projeto)|new (?:topic|task|request|project)|switching topics|unrelated question)(?:\s*[:.,!–—-]\s*|\s+)/i
const correction = /^(?:na verdade|corrigindo|corre[çc][aã]o|quis dizer|actually|correction|i meant)(?:\s*[:,–—-]\s*|\s+)(?=\S)/i
const other = /^(?:e (?:quanto (?:ao?|à)|o|a) outr[oa]|(?:and|what about|how about) the other(?: one)?)\s*\?$/i
const replacement = /\s+(?:em vez de|no lugar de|instead of|rather than)\s+/i

// A standalone instruction such as “only explain ...” is not an elliptical scope change.
function scopeChange(text: string) {
  const value = text.trim().replace(/[.!]$/, "")
  const pt = /^(?:agora,?\s+)?(?:s[oó]|apenas|somente|exclusivamente)\s+((?:no|na|nos|nas|em|para)\s+.+)$/i.exec(value)
  if (pt) return { language: "pt", target: pt[1] } as const
  const en = /^(?:now,?\s+)?(?:only|just)\s+((?:on|in|for)\s+.+)$/i.exec(value)
  if (en) return { language: "en", target: en[1] } as const
  const suffix = /^(?:now,?\s+)?(?:on )?(mobile|desktop|tablet) only$/i.exec(value)
  if (suffix) return { language: "en", target: `on ${suffix[1]}` } as const
}

export function currentTopic(text: string) {
  return text.trim().replace(topicChange, "")
}

// A conversational cue is not evidence that a referent exists. The caller checks history separately.
export function draftKind(text: string): DraftKind {
  const draft = text.trim()
  if (topicChange.test(draft)) return "brief"
  if (other.test(draft)) return "reference"
  if (correction.test(draft) || /^(?:n[aã]o|no),\s/i.test(draft) || replacement.test(draft)) return "correction"
  if (scopeChange(draft)) return "scope"
  if (/^(?:agora|tamb[eé]m|ainda|o mesmo|a mesma|e (?:se|no|na|os?|as?)|now|also|still|same|what about|what if|and the|instead)\b/i.test(draft)) return "update"
  return "brief"
}

export const HISTORY_SCAN_LIMIT = 24
export const HISTORY_TURN_LIMIT = 6

// Apply the same eligibility rule before counting turns in storage and for direct callers.
export function historyLine(text: string) {
  const line = text.split(marker, 1)[0].replace(/\[Active session files\/folders touched recently:[^\r\n]*\]\s*$/i, "")
    .trim().replace(/\s+/g, " ").slice(0, 480)
  if (!/[\p{L}\p{N}]/u.test(line) || line.startsWith("/") || TRIVIAL_REPLY_RE.test(line) || smallTalk.test(line.toLowerCase())) return
  return line
}

// Turn describes the conversation. A new, independent request in it still needs a fresh brief.
export function planDraft(text: string, recent: readonly RecentHistoryTurn[] = []): DraftPlan {
  const history: RecentHistoryTurn[] = []
  for (const item of recent.slice(-HISTORY_SCAN_LIMIT).reverse()) {
    if (typeof item?.text !== "string" || (item.role !== "user" && item.role !== "assistant")) continue
    const line = historyLine(item.text)
    if (!line) continue
    history.push({ role: item.role, text: line })
    if (history.length === HISTORY_TURN_LIMIT || (item.role === "user" && currentTopic(line) !== line)) break
  }
  history.reverse()
  if (!history.length) return { turn: "initial", kind: "brief", history: [] }

  const fresh: DraftPlan = { turn: "followup", kind: "brief", history: [] }
  if (currentTopic(text) !== text.trim()) return fresh
  const prose = promptProse(text)
  const kind = draftKind(text)
  const pointsBack = /\b(?:isso|esse|essa|anterior|mesm[oa]|nesse|nessa|previous|same|those|it)\b/i.test(prose)
  // Explicit, self-contained requests can also start with “now”. Require a shared subject.
  if (!pointsBack && (kind === "brief" || (kind === "update" && promptAction(prose)))) {
    const terms = (value: string) => value.toLowerCase().match(/[\p{L}\p{N}_]{4,}/gu) ?? []
    const previous = new Set(history.flatMap((item) => terms(item.text)))
    const subject = terms(text.replace(/^(?:agora|now),?\s+/i, "").replace(/^\S+\s+/, ""))
    if (!subject.some((word) => previous.has(word) && !/^(?:para|como|with|from|this|only|apenas|without|sobre|about)$/.test(word))) return fresh
  }
  return { turn: "followup", kind: kind === "brief" ? "update" : kind, history }
}

function sharedVerbLanguage(request: string) {
  const portuguese = request.match(/\b(?:e|os|as|um|uma|com|sem|para|entre|dos|das|este|esta|dois|duas)\b/g)?.length ?? 0
  const english = request.match(/\b(?:and|the|an|with|without|for|between|from|this|that|these|those|two)\b/g)?.length ?? 0
  if (portuguese === english) return undefined
  return portuguese > english ? "pt" : "en"
}

export function promptAction(prose: string) {
  const normalized = currentTopic(prose).replace(correction, "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/^(?:agora|now),?\s+/, "")
    .replace(/^(?:nao|sem|do not|don't|without)\b[^;\r\n]*?(?:[;\r\n]|\.(?=\s))\s*/, "")
  if (smallTalk.test(normalized)) return
  if (other.test(normalized)) return { intent: "explain", language: normalized.startsWith("e ") ? "pt" : "en" } as const
  const request = normalized.replace(/^(?:(?:por favor|please),?\s+|(?:can|could|would) you (?:please )?|(?:voce )?(?:pode|poderia)\s+|(?:i(?:'d| would) like you to|i (?:need|want) you to|(?:quero|gostaria) que (?:voce|vc)|apenas|somente|so|me|only|just)\s+)+/, "")
  for (const { intent, pt, en } of intents) {
    const portuguese = pt.test(request)
    const english = en.test(request)
    if (!portuguese && !english) continue
    const language = portuguese && english ? sharedVerbLanguage(request) : portuguese ? "pt" : "en"
    return { intent, language } as const
  }
}

const structured = /^(?:<objective>|(?:##?\s+|\*\*)?(?:objetivo|objective|escopo|scope|restrições|constraints|contexto|context|critério de aceite|acceptance criterion)(?:\s*:|\s*\n))/im
const protectedText = /```|~~~|\b(?:examples?|exemplos?|input|output|entrada|saída)\s*:|^\s*(?:[-*#>]|\d+\.|const |let |function |def )/im

// Only normalize a known request verb. Leave conditional phrasing, quotes and technical tokens alone.
function directObjective(value: string, standalone: boolean) {
  if (/[?\r\n`"“”@<>]|\w\.\w|https?:|\w\(/i.test(value) || protectedText.test(value)) return value
  const draft = value.trim().replace(/^(?:(?:quero|gostaria) que (?:voc[eê]|vc)|i (?:need|want) you to|i(?:'d| would) like you to)\s+/i, "")
  if (!/^(?:cri[ae]|adicion[ae]|implemente|ajust[ae]|arrum[ae]|melhor[ae]|consert[ae]|faz|faça|corrija|refatore|explique|create|add|implement|adjust|fix|refactor|explain)\s+\S/i.test(draft)) return value
  const direct = draft
    .replace(/^(cri|adicion|ajust|arrum|melhor|consert)a(?= (?:um|uma|os?|as?) )/i, "$1e")
    .replace(/^faz(?= (?:um|uma|os?|as?) )/i, "faça")
  const sentence = direct[0].toUpperCase() + direct.slice(1)
  if (sentence === value.trim()) return value
  return standalone && /\p{L}$/u.test(sentence) ? sentence + "." : sentence
}

function sectionFor(clause: string, debugging = false): Section | undefined {
  if (/^(?:s[oó] |apenas |somente |exclusivamente |inclua |limite |only |include |restrict |limit |for .+ only\b)/i.test(clause)) return "requirements"
  if (/^(?:sem|n[aã]o|nunca|exceto|mantenha|preserve|evite|without|do not|don't|no|never|except|keep|avoid)\b/i.test(clause)) return "constraints"
  if (/^(?:hoje|atualmente|agora mesmo|currently|at present|observed|sintoma)\b/i.test(clause)) return "context"
  if (/^(?:verifique|confirme|valide|verify|check|confirm)\b|\b(?:devem?|must|should)\s+\S/i.test(clause)) return "verification"
  const trigger = /^(?:quando|ao|se|when|on|if)\s+[^,]+,\s*(\S.*)/i.exec(clause)
  if (!trigger) return
  // In bug reports a trigger often describes how to reproduce a symptom, not the desired outcome.
  if (debugging && !/^(?:mostre|exiba|retorne|mantenha|show|display|return|keep)\b/i.test(trigger[1])) return "context"
  return "verification"
}

// Split only at explicit clause boundaries. Unknown clauses stay with their predecessor in author order.
function briefSections(text: string, intent: (typeof intents)[number]["intent"]) {
  const sections: Array<{ key: Section; value: string }> = [{ key: "objective", value: text }]
  if (intent === "explain" || protectedText.test(text)) return sections
  // Mask quoted strings and identifiers without shifting the offsets into the original.
  const masked = text.replace(/`[^`\r\n]*`|"[^"\r\n]*"|“[^”\r\n]*”|(?<!\w)'[^'\r\n]*'(?!\w)|https?:\/\/\S+/gi, (s) => "x".repeat(s.length))
  if (/[`"“”]/.test(masked)) return sections
  const inline = /^(?:(?:s[oó]|somente|apenas|only) (?:n[oa]s?|em|para|on|in|for) |(?:sem|without) (?:alterar|mudar|mexer|modificar|adicionar|changing|modifying|adding|bibliotecas?|depend[eê]ncias?|libraries|dependencies|frameworks?)\b)/i
  let start = 0
  for (const match of masked.matchAll(/[ \t]+|\r?\n+/g)) {
    const end = match.index + match[0].length
    const separator = masked[match.index - 1]
    const sentence = /[.;!?]/.test(separator) || match[0].includes("\n")
    const next = masked.slice(end, end + 64)
    if (!sentence && !inline.test(next) && !(separator === "," && /^(?:mas |but )?(?:sem|n[aã]o|without|do not|only|somente|apenas) /i.test(next))) continue
    const clause = masked.slice(end).split(/[;.!?\r\n]/, 1)[0].trim()
    const key = sectionFor(clause.replace(/^(?:mas|but) /i, ""), intent === "debug")
    const last = sections[sections.length - 1]
    if (!key || last.key === key || !text.slice(start, match.index).trim()) continue
    if (!sentence && (last.key === "verification" || /^(?:ao|quando|se|if|when|on)\s/i.test(masked.slice(start).trimStart()))) continue
    last.value = text.slice(start, match.index).trim().replace(/[,;]$/, "")
    start = end + (next.match(/^(?:mas|but) /i)?.[0].length ?? 0)
    sections.push({ key, value: "" })
  }
  if (start) sections[sections.length - 1].value = text.slice(start).trim()
  return sections
}

export function organizeBrief(text: string, mode: PromptEnhancerMode, language: Language, context = "") {
  const action = promptAction(promptProse(text))
  if (!action?.language || structured.test(text.trim()) || text.includes(marker) || isLiteralPrompt(text)) return text
  const sections = briefSections(text, action.intent)
  if (action.intent === "general" && sections.length === 1) return text
  sections[0].value = directObjective(sections[0].value, sections.length === 1)
  if (context) sections.push({ key: "context", value: context })
  if (mode === "ultra" && sections.length === 1 && !protectedText.test(text) && action.intent !== "explain") {
    // In an unsplit brief only echo an explicit invariant, not a test plan.
    const invariant = /\b(?:e|and) ((?:preserve|mantenha|keep) [^.!?\r\n]{1,100}[.!]?)\s*$/i.exec(text)
    if (invariant) sections.push({ key: "verification", value: invariant[1] })
  }
  if (sections.length === 1 && mode === "auto") return sections[0].value.length <= MAX_ENHANCED_CHARS ? sections[0].value : text
  const output = sections.map(({ key, value }) => {
    if (mode === "ultra") return `<${key}>\n${value}\n</${key}>`
    const title = labels[language][key]
    if (mode === "architect") return `## ${title}\n${value}`
    if (mode === "surgical" && key === "objective") return value
    return `${title}: ${value}`
  }).join(mode === "surgical" ? "\n" : "\n\n")
  return output.length <= MAX_ENHANCED_CHARS ? output : text
}

// A reviewed brief may have returned as plain headings, Markdown or XML. Parse only our section names.
const heading = Object.values(labels).flatMap((language) => Object.values(language)).join("|")
const briefBoundary = new RegExp(`(?:^|\\s)(?:## (?:${heading}) |(?:${heading}): )|</?(?:${Object.keys(labels.pt).join("|")})>|(?<=[.!?])\\s+`, "i")

// Only reuse a simple noun phrase explicitly named by the latest user. Never copy an assistant proposal.
const headingPrefix = new RegExp(`^(?:##\\s+(?:${heading})\\s+|(?:${heading}):\\s+)`, "i")
function scopeTarget(plan: DraftPlan, lang: Language) {
  const prior = plan.history.findLast((turn) => turn.role === "user")
  const [subject, ...details] = currentTopic(prior?.text ?? "")
    .split(briefBoundary)
    .map((part) => part.trim().replace(headingPrefix, "").trim())
    .filter(Boolean)
  if (!subject) return
  if (details.some((line) => !sectionFor(line) || promptAction(line)?.intent === "implement")) return
  if (lang === "pt") {
    const match = /^(?:crie|adicione|implemente|ajuste|corrija) (um|uma|o|a) (\p{L}+(?: d[aeo]s? \p{L}+)?)\s*[.!]?$/iu.exec(subject)
    return match ? `${/a$/i.test(match[1]) ? "a" : "o"} ${match[2]}` : undefined
  }
  const match = /^(?:create|add|implement|adjust|fix) (?:a|an|the) (\p{L}+(?: \p{L}+)?)\s*[.!]?$/iu.exec(subject)
  return match ? `the ${match[1]}` : undefined
}

// Retaining the same tokens is not enough when an edit swaps the old and new values.
export function preservesUpdate(original: string, text: string, plan: DraftPlan) {
  const { kind } = plan
  if (kind === "reference") return other.test(text) && /outra/i.test(original) === /outra/i.test(text)
  const normalize = (value: string) => value.trim().toLowerCase().replace(/[.!]$/, "").replace(/\s+/g, " ")
  if (kind === "scope") {
    const scope = scopeChange(original)
    if (!scope || normalize(original) === normalize(text)) return true
    const qualifier = /(?:^|\s)(?:s[oó]|somente|apenas|exclusivamente|only|just|exclusively)\s+/i
    const parts = normalize(text).split(qualifier)
    if (parts.length !== 2 || parts[1] !== normalize(scope.target)) return false
    // A narrowed request may name the user's subject, never an alternative suggested by the assistant.
    const target = parts[0].replace(/^(?:agora|now),?\s*/, "")
      .replace(/^(?:aplique|considere|restrinja|limite|mantenha|apply|consider|restrict|limit|keep)\b\s*/, "")
    if (!target || /^(?:(?:este|o) pedido|(?:esta|a) alteraç[ãa]o|(?:this|the) (?:request|change))$/.test(target)) return true
    const subject = scopeTarget(plan, scope.language)?.toLowerCase()
    return subject !== undefined && (subject === target || subject.startsWith(`${target} de `))
  }
  if (kind === "correction" && replacement.test(original)) {
    const before = normalize(original).replace(correction, "").split(replacement)
    const after = normalize(text).replace(correction, "").split(replacement)
    if (before.length !== after.length || before.some((part, i) => part !== after[i])) return false
  }
  return true
}

// Keep the reference relative. In particular, never turn “the other one” into a guessed file or task.
export function refineUpdate(text: string, plan: DraftPlan): string {
  const draft = text.trim()
  if (!plan.history.length || protectedText.test(draft) || /[\r\n]/.test(draft) || draft.length > 240 || isLiteralPrompt(draft)) return text
  if (plan.kind === "reference") {
    if (/^e o outro\s*\?$/i.test(draft)) return "E quanto ao outro?"
    if (/^e a outra\s*\?$/i.test(draft)) return "E quanto à outra?"
    if (/^and the other/i.test(draft)) return "What about the other one?"
  }
  if (plan.kind === "correction") {
    const change = draft.replace(correction, "")
    if (/^(?:na verdade|corrigindo|quis dizer)\b/i.test(draft)) return `Correção: ${change}`
    if (/^(?:actually|i meant)\b/i.test(draft)) return `Correction: ${change}`
  }
  if (plan.kind === "scope" && !draft.endsWith("?")) {
    const scope = scopeChange(draft)
    if (scope?.language === "pt") return `Considere ${scopeTarget(plan, "pt") ?? "este pedido"} apenas ${scope.target}.`
    if (scope?.language === "en") return `Apply ${scopeTarget(plan, "en") ?? "this request"} only ${scope.target}.`
  }
  if (plan.kind === "update" && /^(?:agora|now)\s+\S/i.test(draft)) return draft.replace(/^(agora|now)\s+/i, (_, word: string) => `${word[0].toUpperCase()}${word.slice(1)}, `)
  return text
}

// Studio keeps the authored prefix and any attached context. Only highlight a complete phrase.
function studioFocus(text: string, mode: PromptEnhancerMode) {
  if (protectedText.test(text) || /(?:https?:\/\/|@|\w\.\w)/i.test(text)) return ""
  const prose = currentTopic(text)
  const action = promptAction(promptProse(prose))
  if (!action?.language || action.intent === "general") return ""
  const title = action.language === "pt"
    ? { explain: "Foco da explicação", implement: "Resultado esperado", refactor: "Comportamento a preservar", debug: "Causa a investigar" }
    : { explain: "Focus of the explanation", implement: "Expected behavior", refactor: "Behavior to preserve", debug: "Cause to investigate" }
  // Do not copy inline literals into the note, or leave a dangling preposition where one was removed.
  const first = prose.replace(/(?:\b(?:in|at|em|no|na)\s+)?`[^`\r\n]*`/gi, " ")
    .split(/[.!?;\r\n]/, 1)[0].trim().replace(/\s+/g, " ")
  const preserve = /\b(?:sem (?:mudar|alterar|modificar)|without (?:changing|modifying)) (.+)$/i.exec(first)
  const target = action.intent === "refactor" && preserve ? preserve[1] : first
    .replace(/^(?:explique|explain|compare|crie|create|implemente?|adicione|add|debug|corrija|fix|refatore|refactor)(?:\s+|$)/i, "")
    .replace(/\s+(?:without|sem)\s+.*$/i, "")
  if (!target || target.length > 160 || /["“”`]|(?:^|\s)(?:the|a|o|de|do|da|in|em|no|na|para|porque|por que|why)$/i.test(target)) return ""
  const focus = `${title[action.intent]}: ${target}`
  if (mode === "ultra") return `<objective>${focus}</objective>`
  if (mode === "architect") return `## ${title[action.intent]}\n${target}`
  if (mode === "surgical") return `**${title[action.intent]}:** ${target}`
  return focus
}

/**
 * The authored text controls intent. The full transport text can additionally
 * contain file references or comments assembled by the composer.
 */
export function enhancePrompt(
  text: string,
  options: PromptEnhancerConfig,
  authored = text,
  history?: readonly RecentHistoryTurn[],
): string {
  if (!options.enabled || !text.trim() || text.includes(marker) || /(?:^|\s)#(?:raw|noenhance|skip)\b/iu.test(authored)) return text
  if (text.length > MAX_ENHANCED_CHARS || isLiteralPrompt(authored) || structured.test(authored.trim())) return text
  const plan = planDraft(authored, history)
  if (plan.kind !== "brief") {
    const update = refineUpdate(authored, plan)
    if (update === authored || !text.startsWith(authored)) return text
    const output = update + text.slice(authored.length)
    return output.length <= MAX_ENHANCED_CHARS ? output : text
  }
  if (authored.trim().length < 10 || draftKind(authored) === "reference") return text
  const action = promptAction(promptProse(authored))
  if (!action?.language) return text
  if (authored === text && (!/[`"“”]/.test(text) || /[.;!]\s+\S/.test(text))) {
    if (directObjective(text, true) !== text || briefSections(text, action.intent).length > 1) {
      return organizeBrief(text, options.mode, action.language)
    }
  }
  const focus = studioFocus(authored, options.mode)
  const output = text + marker + focus
  return focus && output.length <= MAX_ENHANCED_CHARS ? output : text
}
