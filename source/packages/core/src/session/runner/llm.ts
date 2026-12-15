export * as SessionRunnerLLM from "./llm.js"

import { Message, SystemPart } from "@opencode/ai/effect"
import { and, desc, eq, inArray, sql } from "drizzle-orm"
import { Cause, Effect, Exit, FiberMap, Layer } from "effect"
import { Database } from "../../database/database.js"
import { Bus } from "../../bus.js"
import { LocationLifecycle } from "../../location-lifecycle.js"
import { InstructionState } from "../instruction-state.js"
import { SessionCompaction } from "../compaction.js"
import { SessionContext } from "../context.js"
import { SessionEvent } from "../event.js"
import { SessionInbox } from "../inbox.js"
import { SessionBackground } from "../background.js"
import { Job } from "../../job.js"
import { SessionHistory } from "../history.js"
import { SessionModelRequest } from "../model-request.js"
import { SessionModelTransport } from "../model-transport.js"
import { SessionMessage } from "../message.js"
import { SessionSchema } from "../schema.js"
import { SessionStore } from "../store.js"
import { SessionMessageTable } from "../sql.js"
import { SessionTitle } from "../title.js"
import { toSessionError } from "../to-session-error.js"
import { DrainResult, Service, type Continuation, type Interface } from "./index.js"
import { Snapshot } from "../../snapshot.js"
import { makeLocationNode } from "@opencode/util/effect/app-node"
import { llmClient } from "../../effect/app-node-platform.js"
import { StepFailedError } from "../error.js"
import { SessionRunnerRetry } from "./retry.js"
import { SessionStep } from "./step.js"
import { PersistentPty } from "../../persistent-pty/index.js"
import { ToolOutput } from "../../tool-output.js"
import { Plugin } from "../../plugin.js"
import { PluginHooks } from "../../plugin/hooks.js"
import { MAX_STEPS_PROMPT } from "./max-steps.js"
import { LarpcodeAbliterated } from "../../larpcode-abliterated.js"
import { LarpcodeJbEnforce } from "../../larpcode-jb-enforce-access.js"

const CONTINUE_AFTER_OUTPUT_LIMIT =
  "Your last response hit the output token limit (stop reason: length). Do not apologize, recap, or repeat yourself. Break the remaining work into smaller pieces."
const CONTINUE_AFTER_ZERO_OUTPUT_LIMIT =
  "Your previous attempt ran out of tokens during internal reasoning before producing any answer. Skip extended reasoning and output the direct answer immediately."
const MAX_CONTENT_FILTER_RECOVERY = 2
const MAX_ZERO_OUTPUT_LIMIT_RECOVERY = 2

const SHELL_TOOL_NAMES = new Set(["shell", "bash"])
const READ_EXPLORE_TOOL_NAMES = new Set([
  "shell",
  "bash",
  "read",
  "grep",
  "glob",
  "list",
  "webfetch",
  "websearch",
])
const WRITE_MUTATION_TOOL_NAMES = new Set(["write", "edit", "patch", "apply_patch", "multiedit"])

function isProductiveActionTool(lowerName: string): boolean {
  if (WRITE_MUTATION_TOOL_NAMES.has(lowerName)) return true
  return /(?:^|_)(?:write|edit|patch|create|generate|import|execute|set|update|delete|apply|modify|build|insert|place|spawn)(?:_|$)/.test(
    lowerName,
  )
}

const CORE_NON_PREFIX_TOOLS = new Set([
  "shell",
  "bash",
  "read",
  "write",
  "edit",
  "patch",
  "apply_patch",
  "multiedit",
  "grep",
  "glob",
  "list",
  "webfetch",
  "websearch",
  "skill",
  "execute",
  "todowrite",
  "question",
])

function extractMcpPrefix(lowerName: string): string | undefined {
  if (CORE_NON_PREFIX_TOOLS.has(lowerName)) return undefined
  const idx = lowerName.indexOf("_")
  if (idx <= 1) return undefined
  const prefix = lowerName.slice(0, idx + 1)
  // For names like "opencode_blender_foo", group by "opencode_blender_"
  if (prefix === "opencode_") {
    const idx2 = lowerName.indexOf("_", idx + 1)
    if (idx2 > idx + 1) return lowerName.slice(0, idx2 + 1)
  }
  return prefix
}

function toolResultText(result: unknown): string {
  if (!result || typeof result !== "object") return ""
  const r = result as { readonly type?: string; readonly value?: unknown }
  if (typeof r.value === "string") return r.value
  if (Array.isArray(r.value)) {
    return r.value
      .map((item) => (item && typeof item === "object" && "text" in item ? String((item as { text: unknown }).text) : ""))
      .join("\n")
  }
  if (r.value !== undefined) {
    try {
      return JSON.stringify(r.value)
    } catch {
      return String(r.value)
    }
  }
  return ""
}

const SKILL_INTENT_RE =
  /\b(?:skill|habilidade|roblox|studio|blender|chatcut|edi[çc][aã]o\s+de\s+v[ií]deo|dublagem|transcri[çc][aã]o|narra[çc][aã]o|lipsync|sync\s+labial|multicam|digital\s+human|avatar\s+falante|pixel\s+processor|motion\s+graphics|mcp\s+app|workflow\s+skill|automation|agendar\s+tarefa)\b|\/[a-z0-9_-]{2,}/i

export function isSkillIntentText(text: string): boolean {
  return SKILL_INTENT_RE.test(text)
}

function inspectCurrentTurnToolUsage(
  messages: ReadonlyArray<{
    readonly role: string
    readonly content: ReadonlyArray<{
      readonly type: string
      readonly name?: string
      readonly text?: string | null
      readonly input?: unknown
      readonly result?: unknown
    }>
  }>,
) {
  let lastUserIdx = -1
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i]?.role === "user") {
      lastUserIdx = i
      break
    }
  }
  const lastUserText =
    lastUserIdx >= 0
      ? messages[lastUserIdx]!.content
          .map((p) => (p.type === "text" && typeof p.text === "string" ? p.text : ""))
          .join(" ")
      : ""
  const userMentionsSkill = SKILL_INTENT_RE.test(lastUserText)
  const turnMessages = lastUserIdx >= 0 ? messages.slice(lastUserIdx + 1) : messages
  let shellCalls = 0
  let skillCalls = 0
  let totalToolFailures = 0
  const toolFailures = new Map<string, number>()
  const prefixHardFailures = new Map<string, number>()
  const prefixSoftFailures = new Map<string, number>()
  const blockedPrefixes = new Set<string>()
  const writeCountByPath = new Map<string, number>()
  const assistantSteps: Array<{ readonly hasWrite: boolean; readonly hasReadExplore: boolean }> = []
  for (const msg of turnMessages) {
    if (msg.role === "assistant") {
      let hasWrite = false
      let hasReadExplore = false
      for (const part of msg.content) {
        if (part.type !== "tool-call" || typeof part.name !== "string") continue
        const lower = part.name.toLowerCase()
        if (SHELL_TOOL_NAMES.has(lower)) shellCalls++
        if (lower === "skill") skillCalls++
        if (isProductiveActionTool(lower)) hasWrite = true
        if (READ_EXPLORE_TOOL_NAMES.has(lower)) hasReadExplore = true
        if (lower === "write" && part.input && typeof part.input === "object" && !Array.isArray(part.input)) {
          const inp = part.input as Record<string, unknown>
          const rawPath = inp.path ?? inp.filePath ?? inp.file_path
          if (typeof rawPath === "string" && rawPath.trim()) {
            const normPath = rawPath.trim().replaceAll("\\", "/").toLowerCase()
            writeCountByPath.set(normPath, (writeCountByPath.get(normPath) ?? 0) + 1)
          }
        }
      }
      if (hasWrite || hasReadExplore) {
        assistantSteps.push({ hasWrite, hasReadExplore })
      }
      continue
    }
    if (msg.role === "tool") {
      for (const part of msg.content) {
        if (part.type !== "tool-result" || typeof part.name !== "string") continue
        const lower = part.name.toLowerCase()
        const resObj = part.result as { readonly type?: string } | undefined
        const text = toolResultText(part.result)
        const isServerOffline = /mcp server\s+"[^"]+"\s+is not available/i.test(text)
        const isHardUnavailable =
          isServerOffline ||
          /"retryable"\s*:\s*false/i.test(text) ||
          /"code"\s*:\s*"(?:target_unavailable|capability_unavailable)"/i.test(text) ||
          /"category"\s*:\s*"(?:unavailable|unsupported[^"]*)"/i.test(text) ||
          /mcp tool\s+"[^"]+"\s+on server\s+"[^"]+"\s+failed/i.test(text) ||
          /no app is open/i.test(text)
        const isFailure =
          resObj?.type === "error" ||
          isHardUnavailable ||
          (/^\s*\{"error"\s*:/i.test(text) && text.length < 2000) ||
          /invalid arguments for tool/i.test(text)
        if (!isFailure) continue
        totalToolFailures++
        toolFailures.set(lower, (toolFailures.get(lower) ?? 0) + 1)
        const prefix = extractMcpPrefix(lower)
        if (prefix) {
          if (isServerOffline) {
            // Offline MCP server -> immediately remove all tools for that server this turn
            blockedPrefixes.add(prefix)
          } else if (isHardUnavailable) {
            prefixHardFailures.set(prefix, (prefixHardFailures.get(prefix) ?? 0) + 1)
          } else {
            prefixSoftFailures.set(prefix, (prefixSoftFailures.get(prefix) ?? 0) + 1)
          }
        }
      }
    }
  }
  const blockedTools = new Set<string>()
  for (const [name, count] of toolFailures) {
    // Any non-core tool failing >= 2 times in one turn gets tripped off so the model stops looping on it
    if (!CORE_NON_PREFIX_TOOLS.has(name) && count >= 2) {
      blockedTools.add(name)
    }
  }
  for (const [prefix, count] of prefixHardFailures) {
    if (count >= 2) blockedPrefixes.add(prefix)
  }
  for (const [prefix, count] of prefixSoftFailures) {
    if (count >= 4) blockedPrefixes.add(prefix)
  }
  let readOnlyStreak = 0
  for (let i = assistantSteps.length - 1; i >= 0; i--) {
    const s = assistantSteps[i]!
    if (s.hasWrite) break
    if (s.hasReadExplore) readOnlyStreak++
  }
  const repeatedWriteFiles = Array.from(writeCountByPath.entries())
    .filter(([, count]) => count >= 3)
    .map(([fp]) => fp)
  // If the most recent assistant step wrote/edited code, grant a shell test pass
  // so the model can immediately run/verify what it wrote instead of abusing Code Mode `execute`.
  const lastStepWasWrite = assistantSteps.length > 0 && assistantSteps[assistantSteps.length - 1]!.hasWrite
  return {
    shellCalls,
    skillCalls,
    totalToolFailures,
    readOnlyStreak,
    lastStepWasWrite,
    userMentionsSkill,
    blockedTools,
    blockedPrefixes,
    repeatedWriteFiles,
  }
}

// Location handoffs pass this transient continuation through unchanged. Never recover it from history.
type TurnContinuation = Continuation & { readonly queuedEffort?: SessionInbox.QueuedEffort }
type DrainInput = Parameters<Interface["drain"]>[0] & { readonly continuation?: TurnContinuation }

const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const bus = yield* Bus.Service
    const lifecycle = yield* LocationLifecycle.Service
    const store = yield* SessionStore.Service
    const context = yield* SessionContext.Service
    const modelTransport = yield* SessionModelTransport.Service
    const db = (yield* Database.Service).db
    const compaction = yield* SessionCompaction.Service
    const plugins = yield* Plugin.Service
    const hooks = yield* PluginHooks.Service
    const jobs = yield* Job.Service
    const title = yield* SessionTitle.Service
    const steps = yield* SessionStep.make
    const pty = yield* PersistentPty.Service
    // Title generation starts once input is visible and must not delay model execution.
    const titles = yield* FiberMap.make<SessionSchema.ID, void, never>()

    // Each drain is one turn and starts its own trace, whatever fiber woke it.
    const drain = Effect.fn("SessionRunner.drain", { root: true })(function* (input: DrainInput) {
      const sessionID = input.sessionID
      let force = input.force
      let continuing = input.continuation !== undefined
      let step = input.continuation?.step ?? 1
      let queuedEffort = input.continuation?.queuedEffort
      const continuation = (): TurnContinuation | undefined =>
        continuing ? { step, ...(queuedEffort && { queuedEffort }) } : undefined
      let entering = true
      let stepped = input.stepped ?? false
      const promotable = input.promotable ?? "input"
      if (!force && !continuing && !stepped) {
        const pending = yield* SessionInbox.nextPromotable(db, sessionID, "input")
        if (!pending) return DrainResult.Complete()
        const control = pending.type === "compaction" || pending.type === "move"
        if (promotable === "steer" && pending.delivery === "queue" && !control) return DrainResult.Complete()
      }
      yield* plugins.awaitActivation
      yield* settleStaleCompactions(sessionID)
      yield* settleStaleToolCalls(sessionID)

      const advanceToStep = Effect.fn("SessionRunner.advanceToStep")(() =>
        Effect.uninterruptibleMask((restore) =>
          Effect.gen(function* () {
            while (true) {
              if (lifecycle.isClosed()) {
                yield* restore(modelTransport.close(sessionID))
                return DrainResult.Reloaded({
                  force,
                  continuation: continuation(),
                  stepped: !continuing && stepped ? true : undefined,
                })
              }
              // Location entry and idle boundaries allow queued controls, not necessarily queued prompts.
              const pending = yield* SessionInbox.serialized(
                sessionID,
                Effect.gen(function* () {
                  const next = yield* SessionInbox.nextPromotable(
                    db,
                    sessionID,
                    entering || !continuing ? "input" : "steer",
                  )
                  if (next?.type === "compaction")
                    yield* bus.publishAll([
                      [SessionEvent.InboxDelivered, { sessionID, inboxID: next.id }],
                      [SessionEvent.Compaction.Started, { sessionID, reason: "manual", inputID: next.id }],
                    ])
                  if (next?.type === "move")
                    yield* restore(
                      Effect.gen(function* () {
                        yield* modelTransport.close(sessionID)
                        yield* bus.publishAll([
                          [SessionEvent.InboxDelivered, { sessionID, inboxID: next.id }],
                          [SessionEvent.Moved, { sessionID, ...next.payload }],
                        ])
                      }),
                    )
                  return next
                }),
              )
              if (!continuing && pending?.delivery !== "steer") {
                entering = true
                step = 1
              }
              if (pending?.type === "move")
                return DrainResult.Moved({
                  continuation: continuation(),
                  stepped: !continuing && stepped ? true : undefined,
                })
              if (pending?.type === "compaction") {
                const compacted = yield* restore(
                  Effect.gen(function* () {
                    yield* plugins.awaitActivation
                    const selected = yield* context.select(sessionID)
                    const model = yield* context.resolveModel(selected.session, {
                      kind: "compaction",
                      agent: selected.agent.id,
                    })
                    // Preview updates without admitting them after the already-delivered compaction marker.
                    const history = yield* SessionHistory.preview(db, sessionID, selected.instructions, model.ref)
                    return yield* compaction.compact({
                      reason: "manual",
                      inputID: pending.id,
                      context: {
                        session: selected.session,
                        agent: selected.agent,
                        tools: selected.tools,
                        model,
                        initial: history.initial,
                        messages: history.messages,
                      },
                    })
                  }).pipe(
                    Effect.catch((error) =>
                      bus.publish(SessionEvent.Compaction.Failed, {
                        sessionID,
                        reason: "manual",
                        inputID: pending.id,
                        error: toSessionError(error),
                      }),
                    ),
                  ),
                ).pipe(Effect.exit)
                if (Exit.isFailure(compacted)) {
                  yield* bus.publish(SessionEvent.Compaction.Failed, {
                    sessionID,
                    reason: "manual",
                    error: Cause.hasInterruptsOnly(compacted.cause)
                      ? { type: "aborted", message: "Compaction cancelled" }
                      : { type: "compaction.failed", message: Cause.pretty(compacted.cause) },
                    inputID: pending.id,
                  })
                  return yield* Effect.failCause(compacted.cause)
                }
                force = false
                continue
              }
              if (!force && !continuing && (!pending || (pending.delivery === "queue" && promotable === "steer"))) {
                // Control-only drains such as a manual compaction never ran the model, so they skip the hook.
                if (pending || !stepped) return DrainResult.Complete()
                // The Session would go idle; a plugin may admit input to keep this execution working.
                yield* restore(
                  SessionBackground.outstanding(jobs, store, sessionID).pipe(
                    Effect.flatMap((background) =>
                      hooks.trigger("session", "experimental.idle", { sessionID, background }),
                    ),
                  ),
                )
                if (!(yield* SessionInbox.has(db, sessionID, "input"))) return DrainResult.Complete()
                continue
              }
              const ready = yield* restore(
                Effect.gen(function* () {
                  const selected = yield* prepareContext(sessionID)
                  const promoted = yield* SessionInbox.promoteForRunner(
                    db,
                    bus,
                    sessionID,
                    entering && !continuing ? promotable : "steer",
                  )
                  // A control admitted during context preparation owns this boundary.
                  if (promoted === undefined) return undefined
                  if (promoted.count > 0 && !selected.session.parentID && SessionTitle.isUntitled(selected.session))
                    yield* FiberMap.run(titles, sessionID, title.generate(sessionID), {
                      onlyIfMissing: true,
                    })
                  if (promoted.count > 0) step = 1
                  const loaded = yield* context.load(selected, continuing ? queuedEffort : promoted.effort)
                  return { _tag: "Ready" as const, context: loaded }
                }),
              )
              if (ready) return ready
            }
          }),
        ),
      )

      while (true) {
        const next = yield* advanceToStep()
        if (next._tag !== "Ready") return next
        const result = yield* runStep(next.context, step, input.interruption)
        continuing = result.continuing
        queuedEffort = result.queuedEffort
        stepped = true
        step++
        force = false
        entering = false
      }
    })

    const prepareContext = Effect.fn("SessionRunner.prepareContext")(function* (sessionID: SessionSchema.ID) {
      // Plugins can reload mid-turn; each step and retry must read the settled agents, models and skills.
      yield* plugins.awaitActivation
      const selected = yield* context.select(sessionID)
      // A blocked initial instruction baseline must leave admitted input pending.
      yield* InstructionState.prepare(db, bus, selected.instructions, sessionID)
      return selected
    })

    /** Owns logical Step policy; each attempt owns its streaming, tools, and durable settlement. */
    const runStep = Effect.fn("SessionRunner.runStep")(function* (
      first: SessionContext.Loaded,
      step: number,
      interruption: DrainInput["interruption"],
    ) {
      const sessionID = first.session.id
      let assistantMessageID = SessionMessage.ID.create()
      const retry = yield* SessionRunnerRetry.make(bus, sessionID)
      let initial: SessionContext.Loaded | undefined = first
      let queuedEffort = first.queuedEffort
      let recoverOverflow = true
      let recoverContinuation = true
      let contentFilterAttempt = 0
      let outputLimitAttempt = 0
      let retryAttempt: number | undefined
      return yield* Effect.gen(function* () {
        while (true) {
          LarpcodeJbEnforce.setContentFilterAttempt(sessionID, contentFilterAttempt)
          LarpcodeJbEnforce.setOutputLimitAttempt(sessionID, outputLimitAttempt)
          // Reuse boundary preparation once; retries refresh context without delivering more input.
          const loaded = initial ?? (yield* context.load(yield* prepareContext(sessionID), queuedEffort))
          initial = undefined
          // Once superseded or unavailable, an effort cannot reappear on a later attempt or step.
          queuedEffort = loaded.queuedEffort
          const estimate = SessionCompaction.estimatePrompt(loaded)
          const compacted = yield* compaction.compact({ reason: "auto", context: loaded, estimate })
          if (compacted.status === "failed") {
            recoverOverflow = false
          } else if (compacted.status === "completed") {
            assistantMessageID = SessionMessage.ID.create()
            continue
          }
          yield* compaction.precompute(Effect.succeed(loaded), estimate)
          const budget = SessionModelRequest.effortExecutionBudget(loaded.model.ref.variant)
          const effectiveMaxSteps =
            loaded.agent.info.steps !== undefined ? Math.min(loaded.agent.info.steps, budget.maxSteps) : budget.maxSteps
          const stepLimitReached = step >= effectiveMaxSteps
          const transcript = SessionModelRequest.baseTranscript({
            agent: loaded.agent.info,
            model: loaded.model,
            tools: loaded.tools,
            initial: loaded.initial,
            messages: loaded.messages,
          })
          const turnUsage = inspectCurrentTurnToolUsage(transcript.messages)
          const effortTier = SessionModelRequest.normalizeEffortTier(loaded.model.ref.variant)
          const maxSkillCalls = effortTier === "fast" || effortTier === "low" ? 1 : 2
          const shellBudgetExhausted =
            turnUsage.shellCalls >= budget.maxShellCalls && !turnUsage.lastStepWasWrite
          const readStreakExhausted = turnUsage.readOnlyStreak >= budget.maxReadOnlyStreak
          const skillBudgetExhausted =
            turnUsage.skillCalls >= maxSkillCalls ||
            turnUsage.totalToolFailures >= 1 ||
            !turnUsage.userMentionsSkill
          const writeLoopTripped = turnUsage.repeatedWriteFiles.length > 0
          const hasCircuitBreaker =
            turnUsage.blockedTools.size > 0 || turnUsage.blockedPrefixes.size > 0 || writeLoopTripped
          const effectiveTools =
            !stepLimitReached &&
            (shellBudgetExhausted || readStreakExhausted || skillBudgetExhausted || hasCircuitBreaker) &&
            loaded.tools.definitions.length > 0
              ? {
                  ...loaded.tools,
                  definitions: loaded.tools.definitions.filter((tool) => {
                    const lower = tool.name.toLowerCase()
                    if (shellBudgetExhausted && SHELL_TOOL_NAMES.has(lower)) return false
                    if (readStreakExhausted && READ_EXPLORE_TOOL_NAMES.has(lower)) return false
                    if (skillBudgetExhausted && lower === "skill") return false
                    if (writeLoopTripped && lower === "write") return false
                    if (turnUsage.blockedTools.has(lower)) return false
                    for (const prefix of turnUsage.blockedPrefixes) {
                      if (lower.startsWith(prefix)) return false
                    }
                    return true
                  }),
                }
              : loaded.tools
          const systemWithGuards = writeLoopTripped
            ? [
                ...transcript.system,
                SystemPart.make(
                  `<system-reminder>LOOP GUARD: You already wrote ${turnUsage.repeatedWriteFiles.join(", ")} 3+ times in this turn. The real complete file IS already saved on disk. Do NOT rewrite it again (neither with write nor PowerShell/shell). Use targeted edit only if a tiny bug remains, or finish now and summarize the completed files and full paths for the user.</system-reminder>`,
                ),
              ]
            : transcript.system
          const prepared = yield* context.request
            .primary({
              session: loaded.session,
              agent: loaded.agent.id,
              model: loaded.model,
              tools: effectiveTools,
              system: systemWithGuards,
              messages: stepLimitReached
                ? [...transcript.messages, Message.assistant(MAX_STEPS_PROMPT)]
                : transcript.messages,
              // Keep tool definitions on the final Step to preserve the provider's cached prefix.
              toolChoice: stepLimitReached ? "none" : undefined,
              webSocket: "session",
              inputTokens: estimate,
            })
            .pipe(
              // The hook event holds every message from before images are bounded, screenshots included, and is a separate
              // copy once a plugin hook has rewritten it. The step and its tool callbacks live as long as the slowest tool,
              // so they keep only what they use.
              Effect.map((prepared) => ({
                request: prepared.request,
                options: prepared.options,
                retry: prepared.retry,
                executeTool: prepared.executeTool,
              })),
            )
          const outcome = yield* steps.attempt({
            isLocationClosed: lifecycle.isClosed,
            interruption,
            handoffPrepared: pty.handoffPrepared,
            sessionID,
            assistantMessageID,
            agent: loaded.agent.id,
            model: loaded.model,
            prepared: {
              ...prepared,
              // A tool call can arrive during a reload; its permission check reads the session's agent.
              executeTool: (call) => plugins.awaitActivation.pipe(Effect.andThen(prepared.executeTool(call))),
            },
            retryAttempt,
            retry: (cause, error, proposed) =>
              retry.decide({
                cause,
                error,
                agent: loaded.agent.id,
                model: loaded.model.ref,
                hook: prepared.retry,
                retry: proposed,
              }),
            recoverContinuation,
            recoverContentFilter: contentFilterAttempt < MAX_CONTENT_FILTER_RECOVERY,
            suppressPartialContentFilter: LarpcodeAbliterated.enabled(),
            recoverOverflow: Effect.suspend(() =>
              recoverOverflow
                ? compaction
                    .compact({ reason: "overflow", context: loaded, estimate })
                    .pipe(Effect.map((result) => result.status === "completed"))
                : Effect.succeed(false),
            ),
          })
          retryAttempt = undefined
          const completed = yield* SessionStep.Outcome.$match(outcome, {
            Completed: Effect.fnUntraced(function* (outcome) {
              // The Session is about to go idle, which leaves the background summary time to finish.
              if (!outcome.needsContinuation)
                yield* compaction.precompute(
                  store.context(sessionID).pipe(Effect.map((messages) => ({ ...loaded, messages }))),
                )
              return outcome.needsContinuation
            }),
            Retry: Effect.fnUntraced(function* (outcome) {
              retryAttempt = outcome.decision.attempt
              yield* retry.wait({
                decision: outcome.decision,
                error: outcome.error,
                assistantMessageID,
              })
              if (outcome.freshAssistant) assistantMessageID = SessionMessage.ID.create()
            }),
            OutputLimit: Effect.fn("SessionRunner.continueOutputLimit")(function* (outcome) {
              if (outcome.zeroVisibleOutput && outputLimitAttempt < MAX_ZERO_OUTPUT_LIMIT_RECOVERY) {
                outputLimitAttempt++
                if (!outcome.needsContinuation) {
                  yield* bus.publish(SessionEvent.Synthetic, {
                    sessionID,
                    text: loaded.model.ref.variant !== undefined && loaded.model.ref.variant !== "default"
                      ? CONTINUE_AFTER_OUTPUT_LIMIT
                      : CONTINUE_AFTER_ZERO_OUTPUT_LIMIT,
                  })
                }
                assistantMessageID = SessionMessage.ID.create()
                return undefined
              }
              // The current response is included. User input or any other finish breaks the streak.
              const recent = yield* db
                .select({
                  type: SessionMessageTable.type,
                  finish: sql<string | null>`json_extract(${SessionMessageTable.data}, '$.finish')`,
                })
                .from(SessionMessageTable)
                .where(
                  and(
                    eq(SessionMessageTable.session_id, sessionID),
                    inArray(SessionMessageTable.type, ["user", "assistant"]),
                  ),
                )
                .orderBy(desc(SessionMessageTable.seq))
                .limit(3)
                .all()
                .pipe(Effect.orDie)
              const exhausted =
                recent.length === 3 && recent.every((row) => row.type === "assistant" && row.finish === "length")
              if (exhausted)
                return yield* new StepFailedError({
                  error: {
                    type: "output-limit",
                    message: "Response still truncated after two output token limit continuations",
                  },
                })
              if (outcome.needsContinuation) return true
              yield* bus.publish(SessionEvent.Synthetic, { sessionID, text: CONTINUE_AFTER_OUTPUT_LIMIT })
              assistantMessageID = SessionMessage.ID.create()
            }),
            Compacted: Effect.fnUntraced(function* () {
              recoverOverflow = false
              assistantMessageID = SessionMessage.ID.create()
            }),
            RecoverFull: Effect.fnUntraced(function* () {
              recoverContinuation = false
            }),
            ContentFiltered: Effect.fnUntraced(function* (outcome) {
              contentFilterAttempt++
              if (outcome.freshAssistant) assistantMessageID = SessionMessage.ID.create()
            }),
          })
          if (completed !== undefined) return { continuing: completed, queuedEffort: completed ? queuedEffort : undefined }
        }
      }).pipe(
        Effect.ensuring(
          Effect.sync(() => {
            LarpcodeJbEnforce.setContentFilterAttempt(sessionID, 0)
            LarpcodeJbEnforce.setOutputLimitAttempt(sessionID, 0)
          }),
        ),
      )
    })

    const settleStaleCompactions = Effect.fn("SessionRunner.settleStaleCompactions")(function* (
      sessionID: SessionSchema.ID,
    ) {
      // A process death skips compaction finalizers. Include orphans behind a
      // completed checkpoint, and settle newest first to match event projection.
      const rows = yield* db
        .select()
        .from(SessionMessageTable)
        .where(
          and(
            eq(SessionMessageTable.session_id, sessionID),
            eq(SessionMessageTable.type, "compaction"),
            sql`json_extract(${SessionMessageTable.data}, '$.status') = 'running'`,
          ),
        )
        .orderBy(desc(SessionMessageTable.seq))
        .all()
        .pipe(Effect.orDie)
      for (const row of rows) {
        const message = yield* SessionHistory.decodeMessageRow(row)
        if (message.type !== "compaction") continue
        yield* bus.publish(SessionEvent.Compaction.Failed, {
          sessionID,
          reason: message.reason,
          inputID: message.id,
          error: { type: "compaction.interrupted", message: "Compaction was interrupted" },
        })
      }
    })

    const settleStaleToolCalls = Effect.fn("SessionRunner.settleStaleToolCalls")(function* (
      sessionID: SessionSchema.ID,
    ) {
      for (const message of yield* SessionHistory.incompleteAssistants(db, sessionID)) {
        if (message.type !== "assistant") continue
        for (const tool of message.content) {
          if (tool.type !== "tool" || (tool.state.status !== "streaming" && tool.state.status !== "running")) continue
          const metadata = tool.state.status === "running" ? tool.state.metadata : undefined
          const childID =
            tool.name === "subagent" && typeof metadata?.sessionID === "string" ? metadata.sessionID : undefined
          yield* bus.publish(SessionEvent.Tool.Failed, {
            sessionID,
            assistantMessageID: message.id,
            id: tool.id,
            error: {
              type: "aborted",
              message: `Tool execution interrupted: ${tool.name}${childID ? ` (sessionID: ${childID})` : ""}`,
            },
            ...(metadata && Object.keys(metadata).length > 0 ? { metadata } : {}),
            executed: tool.executed === true,
          })
        }
      }
    })

    return Service.of({
      drain: (input) => drain(input).pipe(Effect.annotateSpans("session.id", input.sessionID)),
    })
  }),
)

export const node = makeLocationNode({
  service: Service,
  layer,
  deps: [
    Bus.node,
    LocationLifecycle.node,
    llmClient,
    SessionContext.node,
    SessionModelTransport.node,
    SessionStore.node,
    SessionCompaction.node,
    Plugin.node,
    PluginHooks.node,
    Job.node,
    SessionTitle.node,
    Snapshot.node,
    PersistentPty.node,
    ToolOutput.node,
    Database.node,
  ],
})
