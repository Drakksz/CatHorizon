export * as GambiarraBackendContext from "./gambiarra-backend-context.js"

import type { SessionMessage } from "./message.js"

const RECENT_VERBATIM_EXCHANGES = 4
const RECENT_VERBATIM_STEPS_IN_ACTIVE_EXCHANGE = 6
const OLDER_TOOL_STRING_FIELD_MAX = 480
const OLDER_TOOL_RESULT_TEXT_MAX = 1_200
const ACTIVE_STEP_TOOL_STRING_FIELD_MAX = 1_200
const ACTIVE_STEP_TOOL_RESULT_TEXT_MAX = 3_200
const RUNAWAY_SINGLE_TOOL_RESULT_MAX = 14_000
const LEDGER_MAX_CHARS = 16_000
const MAX_TOTAL_TRANSCRIPT_CHARS = 140_000

type FileLedgerEntry = {
  path: string
  ops: string[]
  lines?: number
  chars?: number
  landmarks: string[]
  latestPreview?: string
}

function truncateMiddle(text: string, max: number, note = "archived in <gambiarra-backend-memory-ledger>"): string {
  if (text.length <= max) return text
  const head = Math.max(60, Math.floor(max * 0.62))
  const tail = Math.max(40, max - head)
  const omitted = text.length - head - tail
  return `${text.slice(0, head)}\n...[ ${omitted} chars ${note} ]...\n${text.slice(text.length - tail)}`
}

function extractCodeLandmarks(content: string): string[] {
  const landmarks: string[] = []
  const seen = new Set<string>()
  const push = (item: string) => {
    const clean = item.replace(/\s+/g, " ").trim().slice(0, 90)
    if (!clean || seen.has(clean)) return
    seen.add(clean)
    landmarks.push(clean)
  }

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith("//") || line.startsWith("/*") || line.startsWith("*")) continue

    // HTML / JSX landmarks
    const htmlId = line.match(/<(?:section|div|header|footer|main|nav|form|aside)\b[^>]*(?:id|class)=["']([^"']+)["']/i)
    if (htmlId?.[1]) push(`<${htmlId[0].slice(1).split(/\s+/)[0]} "${htmlId[1]}">`)
    const titleMatch = line.match(/<title>([^<]+)<\/title>/i)
    if (titleMatch?.[1]) push(`title="${titleMatch[1]}"`)

    // TS / JS / Python / C++ / C# landmarks
    const decl = line.match(
      /^(?:export\s+|public\s+|private\s+|internal\s+|static\s+)*(?:default\s+)?(?:async\s+)?(?:function|class|interface|type|const|let|enum|def|struct|void)\s+([A-Za-z0-9_$]+)/,
    )
    if (decl?.[1]) push(decl[0].slice(0, 72))

    // CSS landmarks
    const cssRule = line.match(/^(\.[a-zA-Z0-9_-]+|#[a-zA-Z0-9_-]+|:root|@media\b[^{]+)\s*\{/)
    if (cssRule?.[1]) push(`css:${cssRule[1].trim()}`)

    if (landmarks.length >= 12) break
  }
  return landmarks
}

function extractFilePathFromInput(input: Record<string, unknown>): string | undefined {
  for (const key of ["filePath", "filepath", "path", "file", "target", "filename", "directory"]) {
    const val = input[key]
    if (typeof val === "string" && val.trim()) return val.trim()
  }
  return undefined
}

function extractToolResultText(tool: SessionMessage.AssistantTool): string {
  if (tool.state.status === "completed") {
    return tool.state.content
      .map((c) => (c.type === "text" ? c.text : ""))
      .filter(Boolean)
      .join("\n")
  }
  if (tool.state.status === "error") {
    return `ERROR: ${tool.state.error.message}`
  }
  return ""
}

function recordToolInLedger(
  tool: SessionMessage.AssistantTool,
  files: Map<string, FileLedgerEntry>,
  commands: string[],
) {
  const name = tool.name.toLowerCase()
  const rawInput = tool.state.input
  const inputObj =
    rawInput && typeof rawInput === "object" && !Array.isArray(rawInput)
      ? (rawInput as Record<string, unknown>)
      : undefined

  const filePath = inputObj ? extractFilePathFromInput(inputObj) : undefined
  const resultText = extractToolResultText(tool)

  if (
    filePath &&
    (name.includes("write") ||
      name.includes("edit") ||
      name.includes("patch") ||
      name.includes("read") ||
      name.includes("view") ||
      name.includes("create"))
  ) {
    const key = filePath.replaceAll("\\", "/")
    const existing: FileLedgerEntry = files.get(key) ?? {
      path: filePath,
      ops: [],
      landmarks: [],
    }
    const opTag = name.includes("write")
      ? "WRITE"
      : name.includes("edit") || name.includes("patch")
        ? "EDIT"
        : "READ"
    if (existing.ops.at(-1) !== opTag) existing.ops.push(opTag)

    const bodySource =
      typeof inputObj?.content === "string"
        ? inputObj.content
        : typeof inputObj?.newString === "string"
          ? inputObj.newString
          : typeof inputObj?.new_string === "string"
            ? inputObj.new_string
            : typeof inputObj?.patch === "string"
              ? inputObj.patch
              : opTag === "READ" && resultText
                ? resultText
                : undefined

    if (bodySource && bodySource.length > 0) {
      existing.chars = bodySource.length
      existing.lines = bodySource.split(/\r?\n/).length
      const marks = extractCodeLandmarks(bodySource)
      if (marks.length > 0) {
        const merged = new Set([...existing.landmarks, ...marks])
        existing.landmarks = Array.from(merged).slice(0, 14)
      }
      const firstLine = bodySource
        .split(/\r?\n/)
        .map((l) => l.trim())
        .find((l) => l.length > 0)
      if (firstLine) existing.latestPreview = firstLine.slice(0, 100)
    }
    files.set(key, existing)
    return
  }

  // CodeMode `execute` or shell/bash/glob/grep calls
  if (
    name.includes("shell") ||
    name.includes("bash") ||
    name.includes("exec") ||
    name.includes("glob") ||
    name.includes("grep")
  ) {
    const cmdText =
      typeof inputObj?.command === "string"
        ? inputObj.command
        : typeof inputObj?.code === "string"
          ? inputObj.code
          : typeof inputObj?.pattern === "string"
            ? `${tool.name}(${inputObj.pattern}${filePath ? ` in ${filePath}` : ""})`
            : tool.name
    const cleanCmd = cmdText.replace(/\s+/g, " ").trim().slice(0, 130)
    const cleanOut = resultText.replace(/\s+/g, " ").trim().slice(0, 130)
    const entry = cleanOut ? `${tool.name}: \`${cleanCmd}\` -> ${cleanOut}` : `${tool.name}: \`${cleanCmd}\``
    if (commands.at(-1) !== entry) {
      commands.push(entry)
    }
  }
}

function slimToolInputObject(input: string, toolName: string, maxFieldChars: number): string
function slimToolInputObject(input: Record<string, unknown>, toolName: string, maxFieldChars: number): Record<string, unknown>
function slimToolInputObject(
  input: string | Record<string, unknown>,
  toolName: string,
  maxFieldChars: number,
): string | Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    if (typeof input === "string" && input.length > maxFieldChars) {
      return truncateMiddle(input, maxFieldChars)
    }
    return input
  }
  const obj = input as Record<string, unknown>
  const filePath = extractFilePathFromInput(obj) ?? toolName
  let changed = false
  const out: Record<string, unknown> = {}

  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === "string" && v.length > maxFieldChars) {
      const lineCount = v.split(/\r?\n/).length
      const marks = extractCodeLandmarks(v).slice(0, 5).join(", ")
      out[k] =
        `(HARNESS TRANSCRIPT OMISSION — REAL COMPLETE CODE ALREADY SAVED ON DISK: target=${filePath}, ${lineCount} lines, ${v.length} bytes${marks ? `, landmarks=[${marks}]` : ""}. Omitted from older chat history only to save tokens — DO NOT rewrite this file!)`
      changed = true
    } else {
      out[k] = v
    }
  }
  return changed ? out : input
}

function slimAssistantMessage(
  message: SessionMessage.Assistant,
  opts: {
    dropReasoning: boolean
    maxToolInputFieldChars: number
    maxToolResultChars: number
  },
): SessionMessage.Assistant {
  let modified = false
  const nextContent: SessionMessage.AssistantContent[] = []

  for (const item of message.content) {
    if (item.type === "reasoning") {
      if (opts.dropReasoning) {
        modified = true
        continue
      }
      if (item.text.length > 1_600) {
        modified = true
        nextContent.push({
          ...item,
          text: truncateMiddle(item.text, 1_600, "reasoning compacted"),
        })
        continue
      }
      nextContent.push(item)
      continue
    }

    if (item.type === "tool") {
      let nextTool = item
      if (item.state.status === "completed") {
        const slimmedInput = slimToolInputObject(item.state.input, item.name, opts.maxToolInputFieldChars)
        let contentChanged = false
        const slimPart = (part: (typeof item.state.content)[number]) => {
          if (part.type === "text" && part.text.length > opts.maxToolResultChars) {
            contentChanged = true
            return {
              ...part,
              text: truncateMiddle(part.text, opts.maxToolResultChars),
            }
          }
          return part
        }
        const [firstPart, ...remainingParts] = item.state.content
        const slimmedContent: typeof item.state.content = [slimPart(firstPart), ...remainingParts.map(slimPart)]
        if (slimmedInput !== item.state.input || contentChanged) {
          modified = true
          nextTool = {
            ...item,
            state: {
              ...item.state,
              input: slimmedInput,
              content: slimmedContent,
            },
          }
        }
      } else if (item.state.status === "running" || item.state.status === "error") {
        const slimmedInput = slimToolInputObject(item.state.input, item.name, opts.maxToolInputFieldChars)
        if (slimmedInput !== item.state.input) {
          modified = true
          nextTool = {
            ...item,
            state: {
              ...item.state,
              input: slimmedInput,
            },
          } as SessionMessage.AssistantTool
        }
      }
      nextContent.push(nextTool)
      continue
    }

    nextContent.push(item)
  }

  // Ensure an assistant message never becomes completely empty if it only had reasoning
  if (nextContent.length === 0 && message.content.length > 0) {
    const firstReasoning = message.content.find((c) => c.type === "reasoning")
    if (firstReasoning && firstReasoning.type === "reasoning") {
      nextContent.push({
        ...firstReasoning,
        text: truncateMiddle(firstReasoning.text, 200),
      })
    }
  }

  return modified ? { ...message, content: nextContent } : message
}

function slimCompactionMessage(message: SessionMessage.Info): SessionMessage.Info {
  if (message.type !== "compaction" || message.status !== "completed") return message
  let changed = false
  let summary = message.summary
  if (summary.length > 7_000) {
    summary = truncateMiddle(summary, 7_000, "summary compacted")
    changed = true
  }
  const recent = typeof message.metadata?.recent === "string" ? message.metadata.recent : undefined
  let nextMetadata = message.metadata
  if (recent && recent.length > 10_000) {
    nextMetadata = {
      ...message.metadata,
      recent: `...[earlier recent context archived in summary]...\n${recent.slice(-10_000)}`,
    }
    changed = true
  }
  return changed ? { ...message, summary, metadata: nextMetadata } : message
}

function deduplicateSystemCatalogMessages(
  messages: ReadonlyArray<SessionMessage.Info>,
): ReadonlyArray<SessionMessage.Info> {
  let latestCatalogIdx = -1
  let catalogCount = 0
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i]!
    if (m.type === "system" && m.text.includes("The Code Mode tool catalog has changed")) {
      latestCatalogIdx = i
      catalogCount++
    }
  }
  if (catalogCount <= 1) return messages
  return messages.filter((m, idx) => {
    if (m.type === "system" && m.text.includes("The Code Mode tool catalog has changed")) {
      return idx === latestCatalogIdx
    }
    return true
  })
}

function estimateMessageChars(msg: SessionMessage.Info): number {
  switch (msg.type) {
    case "user":
      return msg.text.length + 64
    case "system":
    case "synthetic":
    case "skill":
      return msg.text.length + 48
    case "shell":
      return msg.command.length + (msg.output?.output?.length ?? 0) + 64
    case "compaction":
      if (msg.status !== "completed") return 0
      return (
        msg.summary.length +
        (typeof msg.metadata?.recent === "string" ? msg.metadata.recent.length : 0) +
        160
      )
    case "assistant": {
      let sum = 64
      for (const item of msg.content) {
        if (item.type === "text" || item.type === "reasoning") {
          sum += item.text.length
        } else if (item.type === "tool") {
          sum += item.name.length + (JSON.stringify(item.state.input)?.length ?? 40)
          if (item.state.status === "completed") {
            for (const c of item.state.content) {
              if (c.type === "text") sum += c.text.length
            }
          } else if (item.state.status === "error") {
            sum += item.state.error.message.length
          }
        }
      }
      return sum
    }
    default:
      return 32
  }
}

export function harvestConversationIntelligence(messages: ReadonlyArray<SessionMessage.Info>) {
  const userTimeline: string[] = []
  const files = new Map<string, FileLedgerEntry>()
  const commands: string[] = []
  const assistantMilestones: string[] = []
  let previousSummary = ""

  let turnNumber = 0
  for (const msg of messages) {
    if (msg.type === "compaction" && msg.status === "completed" && msg.summary.trim()) {
      previousSummary = msg.summary.trim()
      continue
    }
    if (msg.type === "user") {
      turnNumber++
      const cleanText = msg.text.replace(/\s+/g, " ").trim()
      if (cleanText) {
        const cap = turnNumber === 1 ? 600 : 320
        userTimeline.push(`- Turn #${turnNumber}: ${cleanText.slice(0, cap)}${cleanText.length > cap ? "…" : ""}`)
      }
      continue
    }
    if (msg.type === "assistant") {
      for (const item of msg.content) {
        if (item.type === "tool") {
          recordToolInLedger(item, files, commands)
        } else if (item.type === "text") {
          const clean = item.text.replace(/\s+/g, " ").trim()
          if (clean.length >= 20) {
            assistantMilestones.push(`- ${clean.slice(0, 220)}${clean.length > 220 ? "…" : ""}`)
          }
        }
      }
    } else if (msg.type === "shell") {
      const cleanCmd = msg.command.replace(/\s+/g, " ").trim().slice(0, 120)
      const cleanOut = (msg.output?.output ?? "").replace(/\s+/g, " ").trim().slice(0, 120)
      commands.push(`user-shell: \`${cleanCmd}\`${cleanOut ? ` -> ${cleanOut}` : ""}`)
    }
  }

  return {
    previousSummary,
    userTimeline,
    files,
    commands,
    assistantMilestones,
  }
}

/**
 * Generates an instant, zero-token (<5ms) structured summary in the exact `SUMMARY_TEMPLATE`
 * format used by `SessionCompaction` without making any upstream LLM API request.
 */
export function buildInstantBackendCompactionSummary(
  messages: ReadonlyArray<SessionMessage.Info>,
  rawFallback?: string,
): string {
  const cleanRaw = (rawFallback ?? "").trim()
  const { previousSummary, userTimeline, files, commands, assistantMilestones } =
    harvestConversationIntelligence(messages)

  const firstGoal =
    userTimeline[0]?.replace(/^- Turn #\d+:\s*/, "") ||
    (previousSummary ? previousSummary.split(/\r?\n/).find((l) => l.startsWith("- "))?.slice(2) : undefined) ||
    "Continue the user's active development and debugging session."

  const recentGoals = userTimeline.slice(-5)
  const fileLines = Array.from(files.values())
    .slice(-15)
    .map((entry) => {
      const meta = [
        entry.ops.join("->"),
        entry.lines !== undefined ? `${entry.lines}L` : undefined,
        entry.chars !== undefined ? `${entry.chars}B` : undefined,
      ]
        .filter(Boolean)
        .join(", ")
      const marks = entry.landmarks.length > 0 ? ` (${entry.landmarks.slice(0, 5).join(", ")})` : ""
      return `- \`${entry.path}\`: [${meta}]${marks}`
    })

  const completedLines = [
    ...assistantMilestones.slice(-6),
    ...commands.slice(-6).map((c) => `- Executed ${c}`),
  ]

  const lines: string[] = [
    "## Objective",
    `- ${firstGoal}`,
    "",
    "## Requirements",
    ...(userTimeline.length > 0 ? userTimeline.slice(0, 6) : ["- Fulfill all user instructions accurately."]),
    "",
    "## Work State",
    "### Completed",
    ...(completedLines.length > 0 ? completedLines : ["- Initial exploration and setup steps completed."]),
    "",
    "### Active",
    ...(recentGoals.length > 0 ? recentGoals : [`- ${firstGoal}`]),
    ...(cleanRaw ? [`- ${cleanRaw.replace(/\s+/g, " ").slice(0, 400)}`] : []),
    "",
    "## Next Move",
    `1. Continue directly from the latest tool results and user request without repeating already completed steps.`,
    "",
    "## Relevant Files",
    ...(fileLines.length > 0 ? fileLines : ["- (none)"]),
    "",
    "## Important Context",
    `- Original first request: ${firstGoal}`,
    `- Compacted instantaneously by Gambiarra Backend Context Engine (0 provider tokens spent).`,
  ]

  return lines.join("\n")
}

export function optimizeSessionTranscript(input: {
  readonly messages: ReadonlyArray<SessionMessage.Info>
}): {
  readonly ledgerSystemBlock: string | undefined
  readonly messages: ReadonlyArray<SessionMessage.Info>
} {
  const deduped = deduplicateSystemCatalogMessages(input.messages).map(slimCompactionMessage)
  if (deduped.length <= 2) {
    const capped = deduped.map((m) =>
      m.type === "assistant"
        ? slimAssistantMessage(m, {
            dropReasoning: false,
            maxToolInputFieldChars: Number.MAX_SAFE_INTEGER,
            maxToolResultChars: RUNAWAY_SINGLE_TOOL_RESULT_MAX,
          })
        : m,
    )
    return { ledgerSystemBlock: undefined, messages: capped }
  }

  // Partition messages into exchanges starting at each real user message
  const userIndices: number[] = []
  for (let i = 0; i < deduped.length; i++) {
    if (deduped[i]!.type === "user") userIndices.push(i)
  }

  const recentStartExchangeIdx = Math.max(0, userIndices.length - RECENT_VERBATIM_EXCHANGES)
  const recentCutoffMsgIdx =
    userIndices.length > RECENT_VERBATIM_EXCHANGES ? (userIndices[recentStartExchangeIdx] ?? 0) : 0

  const activeStartMsgIdx = userIndices.at(-1) ?? 0
  const activeAssistantIndices: number[] = []
  for (let i = activeStartMsgIdx; i < deduped.length; i++) {
    if (deduped[i]!.type === "assistant") activeAssistantIndices.push(i)
  }
  const activeStepSlimCutoffMsgIdx =
    activeAssistantIndices.length > RECENT_VERBATIM_STEPS_IN_ACTIVE_EXCHANGE
      ? (activeAssistantIndices[activeAssistantIndices.length - RECENT_VERBATIM_STEPS_IN_ACTIVE_EXCHANGE] ??
        deduped.length)
      : -1

  const { userTimeline, files, commands, assistantMilestones } = harvestConversationIntelligence(deduped)

  let optimizedMessages: SessionMessage.Info[] = deduped.map((msg, idx) => {
    const isOlderExchange = idx < recentCutoffMsgIdx
    const isOlderActiveStep =
      !isOlderExchange &&
      activeStepSlimCutoffMsgIdx !== -1 &&
      idx >= activeStartMsgIdx &&
      idx < activeStepSlimCutoffMsgIdx

    if (msg.type === "assistant") {
      if (isOlderExchange) {
        return slimAssistantMessage(msg, {
          dropReasoning: true,
          maxToolInputFieldChars: OLDER_TOOL_STRING_FIELD_MAX,
          maxToolResultChars: OLDER_TOOL_RESULT_TEXT_MAX,
        })
      }
      if (isOlderActiveStep) {
        return slimAssistantMessage(msg, {
          dropReasoning: true,
          maxToolInputFieldChars: ACTIVE_STEP_TOOL_STRING_FIELD_MAX,
          maxToolResultChars: ACTIVE_STEP_TOOL_RESULT_TEXT_MAX,
        })
      }
      // NEVER replace active/recent `write`/`edit` tool inputs with a placeholder — otherwise
      // models mistake the transcript omission for placeholder text written on disk and loop!
      return slimAssistantMessage(msg, {
        dropReasoning: false,
        maxToolInputFieldChars: Number.MAX_SAFE_INTEGER,
        maxToolResultChars: RUNAWAY_SINGLE_TOOL_RESULT_MAX,
      })
    }

    if (msg.type === "shell" && isOlderExchange && (msg.output?.output?.length ?? 0) > OLDER_TOOL_RESULT_TEXT_MAX) {
      return {
        ...msg,
        output: msg.output
          ? {
              ...msg.output,
              output: truncateMiddle(msg.output.output, OLDER_TOOL_RESULT_TEXT_MAX),
            }
          : msg.output,
      }
    }

    return msg
  })

  // Hard Total Transcript Ceiling: if a session has dozens of tool steps and still exceeds
  // MAX_TOTAL_TRANSCRIPT_CHARS (~13,000 tokens), fold the oldest intermediate assistant/shell
  // messages (their facts are already in <gambiarra-backend-memory-ledger>) while preserving
  // any leading compaction checkpoint, the latest user message, and the newest 4 messages.
  let totalChars = optimizedMessages.reduce((sum, m) => sum + estimateMessageChars(m), 0)
  if (totalChars > MAX_TOTAL_TRANSCRIPT_CHARS && optimizedMessages.length > 5) {
    const protectedTailStart = Math.max(1, optimizedMessages.length - 4)
    const latestUserIdx = optimizedMessages.findLastIndex((m) => m.type === "user")
    const filtered: SessionMessage.Info[] = []
    for (let i = 0; i < optimizedMessages.length; i++) {
      const m = optimizedMessages[i]!
      const isLeadingCheckpoint = i === 0 && m.type === "compaction"
      const isLatestUser = i === latestUserIdx
      const isProtectedTail = i >= protectedTailStart
      if (totalChars > MAX_TOTAL_TRANSCRIPT_CHARS && !isLeadingCheckpoint && !isLatestUser && !isProtectedTail) {
        totalChars -= estimateMessageChars(m)
        continue
      }
      filtered.push(m)
    }
    optimizedMessages = filtered
  }

  const hasCompressedHistory =
    recentCutoffMsgIdx > 0 ||
    activeStepSlimCutoffMsgIdx !== -1 ||
    optimizedMessages.length < deduped.length ||
    files.size > 0 ||
    commands.length > 0

  if (!hasCompressedHistory) {
    return { ledgerSystemBlock: undefined, messages: optimizedMessages }
  }

  const ledgerLines: string[] = [
    "<gambiarra-backend-memory-ledger>",
    "BACKEND CONTEXT ENGINE — Zero-Loss Session Memory Ledger (automatically maintained across turns, IP rotations, and model switches).",
    "Older tool payloads in the transcript below were hidden only from history to save tokens. Any '(HARNESS TRANSCRIPT OMISSION — REAL COMPLETE CODE ALREADY SAVED ON DISK...)' notice means the real complete file IS ALREADY SAVED on disk — NEVER treat it as a placeholder you wrote and NEVER rewrite the file because of it.",
  ]

  if (userTimeline.length > 0) {
    ledgerLines.push("", "## Chronological User Requests & Goals", ...userTimeline.slice(-16))
    if (userTimeline.length > 16) {
      ledgerLines.splice(ledgerLines.length - 16, 0, userTimeline[0]!)
    }
  }

  if (files.size > 0) {
    ledgerLines.push("", "## Workspace File & Code Mutation Ledger")
    for (const entry of Array.from(files.values()).slice(-28)) {
      const meta = [
        entry.ops.join("->"),
        entry.lines !== undefined ? `${entry.lines}L` : undefined,
        entry.chars !== undefined ? `${entry.chars}B` : undefined,
      ]
        .filter(Boolean)
        .join(", ")
      const marks = entry.landmarks.length > 0 ? ` | structure: ${entry.landmarks.join(", ")}` : ""
      ledgerLines.push(`- \`${entry.path}\` [${meta}]${marks}`)
    }
  }

  if (commands.length > 0) {
    ledgerLines.push("", "## Earlier Commands & Searches", ...commands.slice(-14).map((c) => `- ${c}`))
  }

  if (assistantMilestones.length > 0) {
    ledgerLines.push("", "## Completed Assistant Milestones", ...assistantMilestones.slice(-10))
  }

  ledgerLines.push("</gambiarra-backend-memory-ledger>")
  const rawLedger = ledgerLines.join("\n")
  const ledgerSystemBlock =
    rawLedger.length > LEDGER_MAX_CHARS ? truncateMiddle(rawLedger, LEDGER_MAX_CHARS, "trimmed") : rawLedger

  return {
    ledgerSystemBlock,
    messages: optimizedMessages,
  }
}
