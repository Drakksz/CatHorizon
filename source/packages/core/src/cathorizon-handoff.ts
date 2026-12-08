export * as CathorizonHandoff from "./cathorizon-handoff.js"

import { Agent } from "@opencode/schema/agent"
import { Model } from "@opencode/schema/model"
import { Provider } from "@opencode/schema/provider"
import { asc, desc, eq, isNull, sql } from "drizzle-orm"
import { Effect } from "effect"
import { Database } from "./database/database.js"
import { AbsolutePath } from "./schema.js"
import { Session } from "./session.js"
import { SessionMessageTable, SessionPartTable, SessionTable } from "./session/sql.js"

/**
 * Provider-agnostic, on-demand Session Handoff brief generator and native
 * continuation session creator. Reads `session_v2`, `session_message`, and
 * `session_part` read-only via `Database.Service` and creates continuation
 * sessions natively through `Session.Service.create()` (no CLI subprocesses,
 * no OS keystrokes).
 */

export const FIRST_MAX = 4_000
export const SUMMARY_MAX = 24_000
export const RECENT_MAX = 24_000
export const THOUGHT_MAX = 2_000

export type HandoffResult =
  | {
      ok: true
      sessionID: string
      rootSessionID: string
      title: string
      directory: string
      agent: string | null
      model: { providerID: string; id: string; variant?: string } | null
      archived: boolean
      markdown: string
      stats: {
        messages: number
        hasSummary: boolean
        recentBlocks: number
        hasLastThought: boolean
        chars: number
      }
    }
  | {
      ok: false
      error: string
    }

export type RecentSessionSummary = {
  id: string
  parentID: string | null
  title: string
  directory: string
  agent: string | null
  model: { providerID: string; id: string; variant?: string } | null
  timeCreated: number
  timeUpdated: number
  tokensTotal: number
  messagesCount: number
}

export type CreateContinuationResult =
  | {
      ok: true
      fromSessionID: string
      rootSessionID: string
      newSessionID: string
      title: string
      directory: string
      markdown: string
    }
  | {
      ok: false
      error: string
    }

function clip(text: string, limit: number): string {
  const clean = (text ?? "").trim()
  if (clean.length <= limit) return clean
  return `${clean.slice(0, Math.max(1, limit - 1)).trimEnd()}…`
}

function asObject(value: unknown): Record<string, unknown> {
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value) as unknown
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {}
    } catch {
      return {}
    }
  }
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function summarizeToolPart(part: Record<string, unknown>): string {
  const name = typeof part.name === "string" && part.name.trim() ? part.name.trim() : "tool"
  const state = asObject(part.state)
  const input = asObject(state.input)
  let detail = ""
  for (const key of ["description", "command", "filePath", "path", "pattern", "url", "query", "prompt"] as const) {
    const v = input[key]
    if (typeof v === "string" && v.trim()) {
      detail = v.replace(/\s+/g, " ").trim()
      break
    }
  }
  return detail ? `${name}: ${clip(detail, 140)}` : name
}

function continuationTitle(title: string): string {
  const clean = (title || "Session").trim()
  const match = /\(continued(?: (\d+))?\)$/i.exec(clean)
  if (match) {
    const next = (Number(match[1] ?? "1") || 1) + 1
    return `${clean.slice(0, match.index).trimEnd()} (continued ${next})`
  }
  return `${clean} (continued)`
}

/** Follow `parent_id` pointers up to 10 hops to resolve the top-level root session. */
export const resolveRootSession = Effect.fn("CathorizonHandoff.resolveRootSession")(function* (sessionID: string) {
  const { db } = yield* Database.Service
  let current = sessionID
  for (let hop = 0; hop < 10; hop++) {
    const row = yield* db
      .select({ parent_id: SessionTable.parent_id })
      .from(SessionTable)
      .where(eq(SessionTable.id, current as Session.ID))
      .get()
      .pipe(Effect.orDie)
    if (!row || !row.parent_id) return current
    current = row.parent_id
  }
  return current
})

/** Build a bounded, provider-agnostic Markdown handoff brief for `sessionID`. */
export const buildHandoff = Effect.fn("CathorizonHandoff.buildHandoff")(function* (
  sessionID: string,
  options: { originalRequest?: string } = {},
): Effect.fn.Return<HandoffResult, never, Database.Service> {
  const trimmed = sessionID.trim()
  if (!trimmed) return { ok: false, error: "Session ID is required." }

  const { db } = yield* Database.Service
  const rootSessionID = yield* resolveRootSession(trimmed)

  const sessionRow = yield* db
    .select({
      id: SessionTable.id,
      title: SessionTable.title,
      directory: SessionTable.directory,
      agent: SessionTable.agent,
      model: SessionTable.model,
      time_archived: SessionTable.time_archived,
    })
    .from(SessionTable)
    .where(eq(SessionTable.id, rootSessionID as Session.ID))
    .get()
    .pipe(Effect.orDie)

  if (!sessionRow) {
    return { ok: false, error: `Session not found: ${trimmed}` }
  }

  const messageRows = yield* db
    .select({
      id: SessionMessageTable.id,
      seq: SessionMessageTable.seq,
      type: SessionMessageTable.type,
      data: SessionMessageTable.data,
    })
    .from(SessionMessageTable)
    .where(eq(SessionMessageTable.session_id, rootSessionID as Session.ID))
    .orderBy(asc(SessionMessageTable.seq))
    .all()
    .pipe(Effect.orDie)

  const partRows = yield* db
    .select({
      message_id: SessionPartTable.message_id,
      ordinal: SessionPartTable.ordinal,
      type: SessionPartTable.type,
      data: SessionPartTable.data,
    })
    .from(SessionPartTable)
    .where(eq(SessionPartTable.session_id, rootSessionID as Session.ID))
    .orderBy(asc(SessionPartTable.ordinal))
    .all()
    .pipe(Effect.orDie)

  const partsByMessage = new Map<string, Array<Record<string, unknown>>>()
  for (const part of partRows) {
    const list = partsByMessage.get(part.message_id) ?? []
    list.push({ type: part.type, ...asObject(part.data) })
    partsByMessage.set(part.message_id, list)
  }

  let firstRequest = (options.originalRequest ?? "").trim()
  let latestSummary = ""
  let summarySeq = -1

  for (const row of messageRows) {
    const data = asObject(row.data)
    if (!firstRequest && row.type === "user") {
      const text = typeof data.text === "string" ? data.text.trim() : ""
      if (text) firstRequest = text
    }
    if (row.type === "compaction") {
      const status = typeof data.status === "string" ? data.status : "completed"
      const summary = typeof data.summary === "string" ? data.summary.trim() : ""
      if (status === "completed" && summary) {
        latestSummary = summary
        summarySeq = row.seq
      }
    }
  }

  const blocks: string[] = []
  let lastThought = ""

  for (const row of messageRows) {
    if (row.seq <= summarySeq) continue
    const data = asObject(row.data)

    if (row.type === "user") {
      const text = typeof data.text === "string" ? data.text.trim() : ""
      if (text && text.toLowerCase() !== "continue") {
        blocks.push(`**User:** ${clip(text, 3_000)}`)
      }
    } else if (row.type === "assistant") {
      const inlineContent = Array.isArray(data.content) ? data.content.map(asObject) : []
      const tableParts = partsByMessage.get(row.id) ?? []
      const parts = inlineContent.length > 0 ? inlineContent : tableParts

      const texts: string[] = []
      const tools: string[] = []
      for (const part of parts) {
        const ptype = typeof part.type === "string" ? part.type : ""
        if (ptype === "text" && typeof part.text === "string" && part.text.trim()) {
          texts.push(part.text.trim())
        } else if (ptype === "tool") {
          tools.push(summarizeToolPart(part))
        } else if (ptype === "reasoning" && typeof part.text === "string" && part.text.trim()) {
          lastThought = part.text.trim()
        }
      }
      if (texts.length > 0) {
        blocks.push(`**Assistant:** ${clip(texts.join(" "), 2_500)}`)
      }
      if (tools.length > 0) {
        const line = tools.map((t) => clip(t, 160)).join("; ")
        const prev = blocks.at(-1)
        if (prev && prev.startsWith("*Tools used:* ") && prev.length < 1_500) {
          blocks[blocks.length - 1] = `${prev}; ${line}`
        } else {
          blocks.push(`*Tools used:* ${line}`)
        }
      }
    } else if (row.type === "shell") {
      const cmd = typeof data.command === "string" ? data.command.trim() : ""
      if (cmd) blocks.push(`*Shell:* \`${clip(cmd.replace(/\s+/g, " "), 180)}\``)
    } else if (row.type === "synthetic") {
      const desc = typeof data.description === "string" ? data.description.trim() : ""
      const text = typeof data.text === "string" ? data.text.trim() : ""
      const label = desc || (/description="([^"]*)"/.exec(text)?.[1] ?? "")
      if (label) blocks.push(`*Note:* ${clip(label, 200)}`)
    }
  }

  // Keep newest recent blocks within RECENT_MAX
  const recent: string[] = []
  let recentChars = 0
  for (let i = blocks.length - 1; i >= 0; i--) {
    const block = blocks[i]!
    if (recentChars + block.length > RECENT_MAX) {
      recent.push("*(older messages omitted to fit handoff budget)*")
      break
    }
    recent.push(block)
    recentChars += block.length
  }
  recent.reverse()

  const title = (sessionRow.title ?? "").trim() || "Untitled Session"
  const lines: string[] = [
    `# Session Handoff — ${title}`,
    "",
    `Continuing work from session \`${rootSessionID}\` in \`${sessionRow.directory}\`.`,
    "Pick up directly where the previous session stopped without redoing completed steps. Inspect current workspace files when exact line numbers are needed, and keep replying in the user's language.",
    "",
    "## Original Request",
    "",
    firstRequest ? clip(firstRequest, FIRST_MAX) : "(not found)",
  ]

  if (latestSummary) {
    lines.push("", "## Latest Compaction Summary", "", clip(latestSummary, SUMMARY_MAX))
  }
  if (recent.length > 0) {
    lines.push("", "## Recent Exchanges", "", ...recent.map((b) => `${b}\n`))
  }
  if (lastThought) {
    lines.push("", "## Last Recorded Reasoning", "", clip(lastThought, THOUGHT_MAX))
  }

  const markdown = `${lines.join("\n").trimEnd()}\n`
  const modelVal = sessionRow.model && typeof sessionRow.model === "object" ? sessionRow.model : null

  return {
    ok: true,
    sessionID: trimmed,
    rootSessionID,
    title,
    directory: sessionRow.directory,
    agent: sessionRow.agent ?? null,
    model: modelVal
      ? {
          providerID: String(modelVal.providerID),
          id: String(modelVal.id),
          ...(modelVal.variant ? { variant: String(modelVal.variant) } : {}),
        }
      : null,
    archived: sessionRow.time_archived !== null && sessionRow.time_archived !== undefined,
    markdown,
    stats: {
      messages: messageRows.length,
      hasSummary: Boolean(latestSummary),
      recentBlocks: recent.length,
      hasLastThought: Boolean(lastThought),
      chars: markdown.length,
    },
  }
})

/** Create a new native continuation session seeded with the handoff brief via `Session.Service`. */
export const createContinuationSession = Effect.fn("CathorizonHandoff.createContinuationSession")(function* (
  sessionID: string,
  options: { title?: string; resume?: boolean } = {},
): Effect.fn.Return<CreateContinuationResult, never, Database.Service | Session.Service> {
  const handoff = yield* buildHandoff(sessionID)
  if (!handoff.ok) return handoff

  const sessions = yield* Session.Service
  const nextTitle = options.title?.trim() || continuationTitle(handoff.title)

  const modelRef = handoff.model
    ? Model.Ref.make({
        providerID: Provider.ID.make(handoff.model.providerID),
        id: Model.ID.make(handoff.model.id),
        ...(handoff.model.variant ? { variant: Model.VariantID.make(handoff.model.variant) } : {}),
      })
    : undefined

  const created = yield* sessions
    .create({
      title: nextTitle,
      location: { directory: AbsolutePath.make(handoff.directory) },
      ...(handoff.agent ? { agent: Agent.ID.make(handoff.agent) } : {}),
      ...(modelRef ? { model: modelRef } : {}),
      metadata: {
        handoffFrom: handoff.rootSessionID,
        handoffAt: Date.now(),
      },
    })
    .pipe(
      Effect.catch((err) => Effect.fail(new Error(`Could not create continuation session: ${String(err)}`))),
      Effect.result,
    )

  if (created._tag === "Failure") {
    return { ok: false, error: created.failure.message }
  }

  const seeded = yield* sessions
    .synthetic({
      sessionID: created.success.id,
      text: handoff.markdown,
      description: `Session handoff from ${handoff.rootSessionID}`,
      resume: options.resume === true,
    })
    .pipe(
      Effect.catch((err) => Effect.fail(new Error(`Continuation created, but handoff note failed: ${String(err)}`))),
      Effect.result,
    )

  if (seeded._tag === "Failure") {
    return { ok: false, error: seeded.failure.message }
  }

  return {
    ok: true,
    fromSessionID: handoff.sessionID,
    rootSessionID: handoff.rootSessionID,
    newSessionID: created.success.id,
    title: nextTitle,
    directory: handoff.directory,
    markdown: handoff.markdown,
  }
})

/** List recent non-archived sessions for the handoff picker UI (`GET /_larpcode/sessions/recent`). */
export const listRecentSessions = Effect.fn("CathorizonHandoff.listRecentSessions")(function* (limit = 20) {
  const { db } = yield* Database.Service
  const bounded = Math.max(1, Math.min(100, Math.floor(limit) || 20))

  const rows = yield* db
    .select({
      id: SessionTable.id,
      parent_id: SessionTable.parent_id,
      title: SessionTable.title,
      directory: SessionTable.directory,
      agent: SessionTable.agent,
      model: SessionTable.model,
      time_created: SessionTable.time_created,
      time_updated: SessionTable.time_updated,
      tokens_input: SessionTable.tokens_input,
      tokens_output: SessionTable.tokens_output,
      tokens_reasoning: SessionTable.tokens_reasoning,
      tokens_cache_read: SessionTable.tokens_cache_read,
      tokens_cache_write: SessionTable.tokens_cache_write,
    })
    .from(SessionTable)
    .where(isNull(SessionTable.time_archived))
    .orderBy(desc(SessionTable.time_updated))
    .limit(bounded)
    .all()
    .pipe(Effect.orDie)

  const counts = yield* db
    .all<{ session_id: string; cnt: number }>(
      sql`SELECT session_id, COUNT(*) AS cnt FROM ${SessionMessageTable} GROUP BY session_id`,
    )
    .pipe(Effect.orDie)
  const countMap = new Map(counts.map((r) => [r.session_id, Number(r.cnt) || 0]))

  const sessions: RecentSessionSummary[] = rows.map((row) => ({
    id: row.id,
    parentID: row.parent_id ?? null,
    title: (row.title ?? "").trim() || "Untitled Session",
    directory: row.directory,
    agent: row.agent ?? null,
    model:
      row.model && typeof row.model === "object"
        ? {
            providerID: String(row.model.providerID),
            id: String(row.model.id),
            ...(row.model.variant ? { variant: String(row.model.variant) } : {}),
          }
        : null,
    timeCreated: Number(row.time_created) || 0,
    timeUpdated: Number(row.time_updated) || 0,
    tokensTotal:
      (Number(row.tokens_input) || 0) +
      (Number(row.tokens_output) || 0) +
      (Number(row.tokens_reasoning) || 0) +
      (Number(row.tokens_cache_read) || 0) +
      (Number(row.tokens_cache_write) || 0),
    messagesCount: countMap.get(row.id) ?? 0,
  }))

  return { ok: true as const, sessions }
})
