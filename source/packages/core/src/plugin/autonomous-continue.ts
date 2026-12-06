export * as AutonomousContinuePlugin from "./autonomous-continue.js"

import { define } from "@opencode/plugin/effect/plugin"
import type { SessionIdle } from "@opencode/plugin/effect/session"
import type { SessionMessage } from "@opencode/schema/session-message"
import { Cause, Effect } from "effect"
import { Agent } from "../agent.js"
import { LarpcodeAbliterated } from "../larpcode-abliterated.js"

// Global anti-laziness continuation guard (non-JB default mode).
//
// Some models build one small slice of a multi-part request, pause early, and
// ask a handoff menu question ("Which section would you like me to build next?"
// / "O que você gostaria de fazer agora? Me indique para avançar!") or stop
// while items in their own `todowrite` checklist are still pending.
//
// Like `GoalPlugin`, this hooks `session:experimental.idle` right before the
// runner parks the session. When a premature stop is detected in `build` mode,
// it admits a hidden synthetic continuation so the agent finishes the entire
// request in one autonomous run. Bounded attempts + stall detection ensure the
// loop can never spin forever, and real blockers or completed tasks go idle
// immediately.

/** Maximum autonomous continuation nudges per user message before parking. */
export const MAX_CONTINUATIONS = 4

export interface TodoItem {
  readonly content: string
  readonly status: string
}

const USER_STOP_OR_EXPLAIN_ONLY_RE =
  /(?:^\s*(?:pare|para|stop|cancel|cancela|chega|n[aã]o\s+(?:fa[çc]a|edite|continue|prossiga))\b|\b(?:n[aã]o\s+edite|don'?t\s+edit|just\s+explain|only\s+explain|apenas\s+explique|s[oó]\s+explique|only\s+answer|apenas\s+responda)\b)/i

const BUILD_INTENT_RE =
  /\b(?:cria|crie|criar|fa[çc]a|fazer|implemente|implementar|monte|montar|construa|construir|desenvolva|desenvolver|adicione|adicionar|refatore|refatorar|corrija|corrigir|conserte|consertar|escreva|escrever|gere|gerar|tudo\s+de\s+uma\s+vez|sem\s+parar|completo|build|create|implement|make|add|fix|refactor|rewrite|develop|generate|complete|all\s+at\s+once|don'?t\s+stop|end[- ]to[- ]end)\b/i

// Genuine user blockers where stopping to ask IS the right behavior.
const BLOCKER_PATTERNS: ReadonlyArray<RegExp> = [
  /\b(?:api[\s_-]*key|secret[\s_-]*key|access[\s_-]*token|password|senha|credencia(?:l|is)|login|autentica[cç][aã]o|2fa|otp)\b/i,
  /\b(?:confirme\s+antes\s+de\s+(?:deletar|apagar|excluir|remover|sobrescrever)|confirm\s+before\s+(?:deleting|removing|overwriting|resetting|dropping))\b/i,
  /\b(?:qual\s+(?:caminho|pasta|diret[oó]rio|reposit[oó]rio|url|porta)|which\s+(?:path|folder|directory|repo|repository|url|port)\s+should)\b/i,
]

const PREMATURE_HANDOFF_PATTERNS: ReadonlyArray<RegExp> = [
  // Portuguese premature menu / handoff phrasing.
  /\bqual\s+(?:a\s+pr[oó]xima\s+)?(?:se[cç][aã]o|parte|etapa|passo|m[oó]dulo|componente|arquivo|funcionalidade|recurso|sistema|bloco|fase|item|tarefa|servi[cç]o)\s+(?:voc[eê]|vc)\s+(?:deseja|quer|gostaria|prefere)\b/i,
  /\b(?:por\s+qual|qual)\s+(?:se[cç][aã]o|parte|etapa|passo|m[oó]dulo|componente|sistema|fase|servi[cç]o)\b[^\n.!?]{0,80}\b(?:a\s+seguir|agora|pr[oó]xim[ao]|desenvolver|criar|fazer|implementar|come[cç]ar|avan[cç]ar|seguir)\b/i,
  /\bo\s+que\s+(?:voc[eê]|vc)\s+(?:gostaria|deseja|quer)\s+(?:de\s+)?(?:fazer|implementar|criar|desenvolver|construir|adicionar|continuar)\s*(?:agora|a\s+seguir|em\s+seguida|pr[oó]ximo)?\s*\?/i,
  /\b(?:me\s+)?(?:indique|diga|avise|informe)\s+(?:para|pra|como|qual)\s+(?:avan[cç]ar|continuar|prosseguir|seguir)\b/i,
  /\b(?:seu|o\s+seu)\s+direcionamento\s+guiar[aá]\b/i,
  /\b(?:(?:voc[eê]|vc)\s+)?(?:deseja|quer|gostaria)\s+que\s+eu\s+(?:continue|prossiga|avance|implemente|crie|fa[çc]a|desenvolva)\s+(?:com\s+)?(?:a\s+pr[oó]xima|o\s+pr[oó]ximo|os\s+pr[oó]ximos|as\s+pr[oó]ximas|o\s+restante|agora|os\s+demais|as\s+demais|esse|essa|este|esta)\b/i,
  /\b(?:posso|devo|podemos)\s+(?:continuar|prosseguir|avan[cç]ar)\s+(?:com|para)\s+(?:a\s+pr[oó]xima|o\s+pr[oó]ximo|os\s+pr[oó]ximos|as\s+pr[oó]ximas|o\s+restante|a\s+integra[cç][aã]o|a\s+fase|a\s+etapa|o\s+passo)\b/i,
  /\bpr[oó]xim[ao]s?\s+(?:passos?|etapas?|fases?|se[cç][oõ]es?|partes?)\b[\s\S]{0,450}\b(?:deseja|quer\s+que\s+eu|gostaria\s+de\s+(?:fazer|desenvolver|implementar|come[cç]ar)|me\s+indique|me\s+diga|qual\s+(?:(?:voc[eê]|vc)\s+)?(?:deseja|quer|prefere)|para\s+avan[cç]ar)\b/i,
  // English premature menu / handoff phrasing.
  /\bwhich\s+(?:section|part|step|phase|module|component|feature|system|file|task|item|service)\s+(?:would\s+you\s+like|do\s+you\s+want|should\s+(?:i|we))\b/i,
  /\bwhat\s+(?:would\s+you\s+like|do\s+you\s+want)\s+(?:me\s+)?to\s+(?:do|build|create|implement|work\s+on|tackle|add|develop)\s+next\b/i,
  /\b(?:would\s+you\s+like|do\s+you\s+want)\s+me\s+to\s+(?:continue|proceed|move\s+on|go\s+ahead)\b/i,
  /\b(?:would\s+you\s+like|do\s+you\s+want)\s+me\s+to\s+(?:implement|build|create|add|write)\s+(?:the\s+)?(?:next|remaining|rest\s+of)\b/i,
  /\b(?:let\s+me\s+know|tell\s+me)\s+(?:when|if|how|which)\s+(?:you(?:'d|\s+would)\s+like|to)\s+(?:continue|proceed|move\s+forward|advance|build\s+next|implement\s+next)\b/i,
  /\bshall\s+(?:i|we)\s+(?:continue|proceed|move\s+on)\s+(?:with|to)\s+(?:the\s+next|the\s+remaining|step|phase|part)\b/i,
  /\b(?:next\s+steps?|remaining\s+(?:work|tasks?|parts?|sections?|phases?))\b[\s\S]{0,450}\b(?:would\s+you\s+like\s+me\s+to|which\s+\w+\s+(?:would\s+you|should)|let\s+me\s+know\s+(?:which|how|to\s+proceed)|tell\s+me\s+(?:which|to\s+proceed))\b/i,
]

function stripCodeBlocks(text: string): string {
  return text.replace(/```[\s\S]*?```/g, " ").trim()
}

function parseTodoItems(raw: unknown): ReadonlyArray<TodoItem> | undefined {
  if (!Array.isArray(raw)) return undefined
  const out: TodoItem[] = []
  for (const item of raw) {
    if (!item || typeof item !== "object") continue
    const content = (item as { content?: unknown }).content
    const status = (item as { status?: unknown }).status
    if (typeof content === "string" && typeof status === "string") {
      out.push({ content, status })
    }
  }
  return out
}

/**
 * Return any `pending` or `in_progress` items from the latest completed
 * `todowrite` call within the current turn.
 */
export function findOpenTodos(turnMessages: ReadonlyArray<SessionMessage.Info>): ReadonlyArray<TodoItem> {
  for (let i = turnMessages.length - 1; i >= 0; i--) {
    const message = turnMessages[i]
    if (!message || message.type !== "assistant") continue
    for (let j = message.content.length - 1; j >= 0; j--) {
      const part = message.content[j]
      if (!part || part.type !== "tool" || part.name !== "todowrite" || part.state.status !== "completed") continue
      const todos =
        parseTodoItems(part.state.metadata?.todos) ?? parseTodoItems(part.state.input?.todos)
      if (!todos) continue
      return todos.filter((item) => item.status === "pending" || item.status === "in_progress")
    }
  }
  return []
}

/**
 * Decide whether the assistant's closing prose prematurely paused a build task
 * to hand off remaining work back to the user.
 */
export function detectPrematurePause(
  assistantText: string,
  userText: string,
  usedToolsInTurn: boolean,
): { readonly matched: boolean; readonly pattern?: string } {
  if (USER_STOP_OR_EXPLAIN_ONLY_RE.test(userText)) return { matched: false }
  const hasActionContext = usedToolsInTurn || BUILD_INTENT_RE.test(userText)
  if (!hasActionContext) return { matched: false }

  const prose = stripCodeBlocks(assistantText)
  if (!prose) return { matched: false }
  const tail = prose.slice(-900)

  if (BLOCKER_PATTERNS.some((pattern) => pattern.test(tail))) {
    return { matched: false }
  }

  for (const pattern of PREMATURE_HANDOFF_PATTERNS) {
    if (pattern.test(tail)) {
      return { matched: true, pattern: pattern.source }
    }
  }
  return { matched: false }
}

export function continuationPrompt(
  reason: "open-todos" | "premature-pause",
  openTodos: ReadonlyArray<TodoItem>,
): string {
  const todoBlock =
    openTodos.length > 0
      ? `\nRemaining unfinished checklist items:\n${openTodos.map((item) => `- [${item.status}] ${item.content}`).join("\n")}\n`
      : ""
  const lead =
    reason === "open-todos"
      ? "You still have unfinished items in your task checklist. Do not pause or ask the user what to build next."
      : "You stopped halfway and asked the user which section or next step to build. Do NOT pause for confirmation or present a menu of remaining work."
  return [
    "<system-reminder>",
    lead,
    todoBlock.trim(),
    "Continue immediately in the same run using your tools to implement, integrate, and verify ALL remaining parts of the user's request with complete, production-ready code (no stubs, no partial placeholders, and no leaked internal self-talk). Only stop once the entire task is truly complete and verified (or if genuinely blocked by missing credentials/secrets).",
    "</system-reminder>",
  ]
    .filter(Boolean)
    .join("\n")
}

function textOfAssistant(message: SessionMessage.Assistant): string {
  return message.content
    .flatMap((part) => (part.type === "text" ? [part.text] : []))
    .join("\n")
    .trim()
}

function hasNonQuestionTool(messages: ReadonlyArray<SessionMessage.Info>): boolean {
  return messages.some(
    (message) =>
      message.type === "assistant" &&
      message.content.some((part) => part.type === "tool" && part.name !== "question"),
  )
}

export const Plugin = define({
  id: "opencode.autonomous.continue",
  effect: Effect.fn("AutonomousContinuePlugin")(function* (ctx) {
    const idle = Effect.fn("AutonomousContinuePlugin.idle")(function* (event: SessionIdle) {
      // Never race a session waiting on background shells, subagents, or image jobs.
      if (event.background.length > 0) return

      const sessionID = event.sessionID
      const messages = yield* ctx.session
        .context({ sessionID })
        .pipe(Effect.catchCause(() => Effect.succeed([] as ReadonlyArray<SessionMessage.Info>)))
      if (messages.length === 0) return

      let lastUserIdx = -1
      for (let i = messages.length - 1; i >= 0; i--) {
        if (messages[i]?.type === "user") {
          lastUserIdx = i
          break
        }
      }
      // Defer completely to GoalPlugin when an active /goal workflow is driving the turn.
      const tailSinceUser = lastUserIdx >= 0 ? messages.slice(lastUserIdx + 1) : messages
      if (tailSinceUser.some((m) => m.metadata?.source === "goal")) return
      if (lastUserIdx === -1) return

      const userMsg = messages[lastUserIdx]
      if (!userMsg || userMsg.type !== "user") return
      if (USER_STOP_OR_EXPLAIN_ONLY_RE.test(userMsg.text)) return

      let lastAssistant: SessionMessage.Assistant | undefined
      for (let i = tailSinceUser.length - 1; i >= 0; i--) {
        const msg = tailSinceUser[i]
        if (msg?.type === "assistant") {
          lastAssistant = msg
          break
        }
      }
      if (!lastAssistant) return
      // Only enforce autonomous completion for the primary Build agent (never Plan/Explore/Title/Compaction).
      if (lastAssistant.agent !== Agent.defaultID) return
      if (lastAssistant.error !== undefined) return
      if (lastAssistant.finish !== undefined && lastAssistant.finish !== "stop") return
      // Respect explicit interactive `question` tool calls.
      if (lastAssistant.content.some((part) => part.type === "tool" && part.name === "question")) return

      const priorNudgeIndices: number[] = []
      for (let i = 0; i < tailSinceUser.length; i++) {
        const msg = tailSinceUser[i]
        if (msg?.type === "synthetic" && msg.metadata?.source === "autonomous-continue") {
          priorNudgeIndices.push(i)
        }
      }
      if (priorNudgeIndices.length >= MAX_CONTINUATIONS) return

      // Stall guard: if we already nudged once and the model stopped again
      // without invoking any tool, stop immediately instead of looping.
      if (priorNudgeIndices.length > 0) {
        const afterLastNudge = tailSinceUser.slice(priorNudgeIndices.at(-1)! + 1)
        if (!hasNonQuestionTool(afterLastNudge)) return
      }

      const openTodos = findOpenTodos(tailSinceUser)
      const usedToolsInTurn = hasNonQuestionTool(tailSinceUser)
      const assistantText = textOfAssistant(lastAssistant)
      const hasAnyToolInLast = lastAssistant.content.some((part) => part.type === "tool")
      const isEmptyThoughtStop = !assistantText.trim() && !hasAnyToolInLast

      let reason: "open-todos" | "premature-pause" | undefined
      if (isEmptyThoughtStop) {
        reason = "premature-pause"
      } else if (!LarpcodeAbliterated.enabled()) {
        if (openTodos.length > 0) {
          reason = "open-todos"
        } else if (detectPrematurePause(assistantText, userMsg.text, usedToolsInTurn).matched) {
          reason = "premature-pause"
        }
      }
      if (!reason) return

      const attempt = priorNudgeIndices.length + 1
      yield* Effect.logInfo("autonomous continue resuming premature pause", {
        sessionID,
        reason,
        attempt,
        openTodos: openTodos.length,
      })
      yield* ctx.session
        .synthetic({
          sessionID,
          text: continuationPrompt(reason, openTodos),
          metadata: { source: "autonomous-continue", attempt, reason },
        })
        .pipe(
          Effect.catchCause((cause) =>
            Effect.logWarning("autonomous continue failed to admit continuation", { sessionID, cause }),
          ),
        )
    })

    yield* ctx.session.hook("experimental.idle", (event) =>
      idle(event).pipe(
        Effect.catchCause((cause) =>
          Cause.hasInterruptsOnly(cause)
            ? Effect.interrupt
            : Effect.logWarning("autonomous continue failed", { sessionID: event.sessionID, cause }),
        ),
      ),
    )
  }),
})
