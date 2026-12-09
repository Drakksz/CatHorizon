export type PromptEnhancerMode = "auto" | "architect" | "surgical" | "ultra"
export type PromptEnhancerConfig = { enabled: boolean; mode: PromptEnhancerMode }

const marker = "\n\n[CatHorizon · Prompt]\n"
const instructions = {
  pt: {
    explain: "Direcione a explicação à pergunta e use os termos do pedido.",
    implement: "Relacione o comportamento solicitado às condições e aos limites já indicados.",
    refactor: "Distinga a mudança estrutural pedida do comportamento que precisa permanecer igual.",
    debug: "Distinga o sintoma observado da causa e identifique quais detalhes do relato sustentam o diagnóstico.",
    general: "Concentre a resposta no resultado pedido, respeitando as restrições e o formato indicados.",
    auto: "",
    architect: "Quando pertinente, relacione as partes mencionadas e explique suas dependências.",
    surgical: "Concentre-se no ponto específico do pedido e preserve as demais escolhas.",
    ultra: "Associe cada requisito explícito ao resultado correspondente e identifique as informações que faltam para sustentá-lo.",
  },
  en: {
    explain: "Focus the explanation on the question and use the terms in the request.",
    implement: "Connect the requested behavior to the conditions and limits already given.",
    refactor: "Distinguish the requested structural change from the behavior that should stay the same.",
    debug: "Distinguish the observed symptom from its cause and identify which details in the report support the diagnosis.",
    general: "Focus on the requested outcome, constraints and response format.",
    auto: "",
    architect: "Where relevant, explain how the parts mentioned in the request depend on one another.",
    surgical: "Concentrate on the specific point requested and preserve the remaining choices.",
    ultra: "Connect each explicit requirement to the corresponding result and identify any missing information needed to support it.",
  },
} as const

const intents = [
  {
    intent: "explain",
    pt: /^(?:explique|explicar?|descreva|resuma|compare|revise|como|por que|qual|o que)\b/,
    en: /^(?:explain|describe|summari[sz]e|compare|review|how|why|which|what)\b/,
  },
  {
    intent: "refactor",
    pt: /^(?:refatore|refatorar?|reorganize|simplifique|reestruture)\b/,
    en: /^(?:refactor|reorgani[sz]e|simplify|restructure|clean up)\b/,
  },
  {
    intent: "debug",
    pt: /^(?:corrija|corrigir|conserte|arrume|depure|investigue|diagnostique|resolva)\b/,
    en: /^(?:fix|debug|troubleshoot|diagnose|investigate|resolve)\b/,
  },
  {
    intent: "implement",
    pt: /^(?:implemente|implementar?|crie|criar|adicione|adicionar?|construa|desenvolva|faca|integre)\b/,
    en: /^(?:implement|create|add|build|develop|make|integrate)\b/,
  },
  {
    intent: "general",
    pt: /^(?:preciso|quero|gostaria|me ajude|ajude-me)\b/,
    en: /^(?:i need|i want|i would like|i'd like|help me)\b/,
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
  /^(?:create|alter|drop)\s+(?:or replace\s+)?(?:table|index|view|trigger|database|schema|function|procedure)\b/,
  /^explain\s+(?:analyze\s+|query plan\s+)?(?:select|with|insert|update|delete)\b/,
  /^make\s+[\w./:=+-]+$|^make\s+(?:-\S+|test|install|build|check|clean)(?:\s|$)|^(?:build|make)\s+--?\S/,
]
const smallTalk = /^(?:how are you(?: doing)?(?: today)?|how's it going|what's up|como vai(?: voce)?|como voce esta|make sense)[.!? ]*$/

function sharedVerbLanguage(request: string) {
  const portuguese = request.match(/\b(?:e|os|as|um|uma|com|sem|para|entre|dos|das|este|esta|dois|duas)\b/g)?.length ?? 0
  const english = request.match(/\b(?:and|the|an|with|without|for|between|from|this|that|these|those|two)\b/g)?.length ?? 0
  if (portuguese === english) return undefined
  return portuguese > english ? "pt" : "en"
}

/**
 * The authored text controls intent. The full transport text can additionally
 * contain file references or comments assembled by the composer.
 */
export function enhancePrompt(text: string, options: PromptEnhancerConfig, authored = text): string {
  if (!options.enabled || !text.trim() || text.includes(marker) || /(?:^|\s)#(?:raw|noenhance)\b/iu.test(authored)) return text
  const normalized = authored.trim().normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
  if (
    normalized.length < 10 || smallTalk.test(normalized) ||
    commandsAndCode.some((rule) => rule.test(normalized)) || exactOutput.some((rule) => rule.test(normalized))
  ) return text
  const request = normalized.replace(/^(?:(?:por favor|please),?\s+|(?:can|could|would) you (?:please )?|(?:voce )?(?:pode|poderia)\s+|(?:i(?:'d| would) like you to|i (?:need|want) you to|quero que voce|gostaria que voce)\s+)+/, "")
  for (const { intent, pt, en } of intents) {
    const portuguese = pt.test(request)
    const english = en.test(request)
    if (!portuguese && !english) continue
    const language = portuguese && english ? sharedVerbLanguage(request) : portuguese ? "pt" : "en"
    if (language) {
      const focus = instructions[language]
      return text + marker + [focus[intent], focus[options.mode]].filter(Boolean).join(" ")
    }
  }
  return text
}
