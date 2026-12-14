export * as SessionPrompt from "./prompt.js"

import { Base64, FileAttachment } from "@opencode/schema/prompt"
import { PromptInput } from "@opencode/schema/prompt-input"
import { SessionInbox } from "@opencode/schema/session-inbox"
import type { Session } from "@opencode/schema/session"
import type { SessionMessage } from "@opencode/schema/session-message"
import { FSUtil } from "@opencode/util/fs-util"
import { and, desc, eq, inArray, lt } from "drizzle-orm"
import { Cause, Effect, Option, Schema } from "effect"
import path from "path"
import { fileURLToPath } from "url"
import { enhancePrompt, historyLine, HISTORY_SCAN_LIMIT, HISTORY_TURN_LIMIT, isLiteralPrompt } from "../cathorizon-prompt-enhancer.js"
import { CatHorizonStudioState } from "../cathorizon-studio-state.js"
import { Database } from "../database/database.js"
import { GambiarraPromptEnhancer } from "../gambiarra-prompt-enhancer.js"
import { Image } from "../image.js"
import { Mime } from "../mime.js"
import { Plugin } from "../plugin/service.js"
import { PluginHooks } from "../plugin/hooks.js"
import { Skill } from "../skill.js"
import { SessionBlob } from "./blob.js"
import { AttachmentError, SkillNotFoundError } from "./error.js"
import { withParts } from "./history.js"
import { SessionMessageTable, SessionTable } from "./sql.js"
import { SessionStored } from "./stored.js"

// Image types the resizer can decode; others such as HEIC and AVIF go to the provider unchanged.
const RESIZABLE_IMAGE_MIMES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp", "image/bmp"])

export type Input = {
  text: string
  files?: PromptInput.Prompt["files"]
  agents?: PromptInput.Prompt["agents"]
  skills?: PromptInput.Prompt["skills"]
  metadata?: Record<string, unknown>
  delivery?: SessionInbox.Delivery
}

/** Automatic rewriting must preserve commands, source code and literal output requests. */
export function shouldBypassAutomaticEnhancement(authored: string) {
  return isLiteralPrompt(authored) || /(?:^|\s)#(?:raw|noenhance|skip)\b/i.test(authored)
}

export const loadEnhancerContext = Effect.fn("SessionPrompt.loadEnhancerContext")(function* (
  sessionID: Session.ID,
  revisionOnly = false,
) {
  const { db } = yield* Database.Service
  // Both editor preview and admission can precede a staged revert's commit.
  const session = yield* db
    .select({ revert: SessionTable.revert, directory: SessionTable.directory })
    .from(SessionTable)
    .where(eq(SessionTable.id, sessionID))
    .get()
    .pipe(Effect.catch(() => Effect.succeed(undefined)))
  if (!session) return
  const turns: GambiarraPromptEnhancer.RecentHistoryTurn[] = []
  const before = session.revert?.messageID
  // A mark on an abandoned branch must not suppress a new draft after undo. Never send these IDs to a model.
  const context = { directory: session.directory, recentHistory: turns, historyRevision: JSON.stringify([before, null]) }
  const boundary = before
    ? yield* db
        .select({ seq: SessionMessageTable.seq })
        .from(SessionMessageTable)
        .where(and(eq(SessionMessageTable.session_id, sessionID), eq(SessionMessageTable.id, before)))
        .get()
        .pipe(Effect.catch(() => Effect.succeed(undefined)))
    : undefined
  if (before && !boundary) return context
  const rows = yield* db
    .select()
    .from(SessionMessageTable)
    .where(and(
      eq(SessionMessageTable.session_id, sessionID),
      inArray(SessionMessageTable.type, ["user", "assistant"]),
      boundary ? lt(SessionMessageTable.seq, boundary.seq) : undefined,
    ))
    .orderBy(desc(SessionMessageTable.seq))
    .limit(revisionOnly ? 1 : HISTORY_SCAN_LIMIT)
    .all()
    .pipe(Effect.catch(() => Effect.succeed([])))
  if (rows.length === 0) return context
  context.historyRevision = JSON.stringify([before, rows[0].id])
  if (revisionOnly) return context
  // Optional history hydration can fail as a defect. Never turn cancellation into a rewrite.
  const hydrated = yield* withParts(db, rows).pipe(
    Effect.catchCauseIf((cause) => !Cause.hasInterrupts(cause), () => Effect.succeed(rows)),
  )
  for (const row of hydrated) {
    if (turns.length === HISTORY_TURN_LIMIT) break
    try {
      const data = (typeof row.data === "string" ? JSON.parse(row.data) : row.data) as {
        text?: string
        metadata?: { displayText?: unknown; promptEnhancer?: { original?: unknown } }
        content?: Array<{ type?: string; text?: string; state?: { input?: Record<string, unknown> } }>
      }
      if (!data || typeof data !== "object") continue
      if (row.type === "user") {
        // Avoid feeding an earlier rewrite or serialized attachment comments back as requirements.
        const shown = data.metadata?.displayText
        const authored = data.metadata?.promptEnhancer?.original
        const text = typeof shown === "string" ? shown : typeof authored === "string" ? authored : data.text
        if (typeof text === "string" && historyLine(text)) turns.push({ role: "user", text: text.trim() })
      } else if (row.type === "assistant" && Array.isArray(data.content)) {
        const text: string[] = []
        const recentFiles = new Set<string>()
        for (const part of data.content) {
          if (!part) continue
          if (part.type === "text" && typeof part.text === "string" && part.text.trim()) text.push(part.text.trim())
          if (part.type !== "tool" || !part.state?.input || typeof part.state.input !== "object") continue
          for (const key of ["path", "filePath", "filepath", "file", "workdir", "directory"]) {
            const value = part.state.input[key]
            if (typeof value === "string" && value.trim() && value.length < 180) recentFiles.add(value.trim())
          }
        }
        if (!text.length || !historyLine(text.join("\n"))) continue
        if (recentFiles.size) text.push(`[Active session files/folders touched recently: ${[...recentFiles].slice(-10).join(", ")}]`)
        turns.push({ role: "assistant", text: text.join("\n") })
      }
    } catch {
      /* A malformed historical row must not prevent the current prompt from being sent. */
    }
  }
  turns.reverse()
  return context
})

export const loadRecentEnhancerHistory = Effect.fn("SessionPrompt.loadRecentEnhancerHistory")(function* (
  sessionID: Session.ID,
) {
  return (yield* loadEnhancerContext(sessionID))?.recentHistory ?? []
})

export const prepare = Effect.fn("SessionPrompt.prepare")(function* (request: {
  session: Session.Info
  messageID: SessionMessage.ID
  input: Input
}) {
  const fs = yield* FSUtil.Service
  yield* Plugin.awaitActivation
  const hooks = yield* PluginHooks.Service
  const event = yield* hooks.trigger("session", "prompt", {
    sessionID: request.session.id,
    messageID: request.messageID,
    prompt: structuredClone({
      text: request.input.text,
      files: request.input.files?.slice(),
      agents: request.input.agents?.slice(),
      skills: request.input.skills?.slice(),
    }),
    metadata: structuredClone(request.input.metadata),
    delivery: request.input.delivery ?? "steer",
  })
  const input = event.prompt
  const original = typeof event.metadata?.displayText === "string" ? event.metadata.displayText : request.input.text
  let text = input.text
  let metadata = event.metadata
  let enhanced: GambiarraPromptEnhancer.EnhancePromptResult | undefined
  const sessionID = request.session.id
  if (request.input.metadata?.promptEnhancerReviewed === true || shouldBypassAutomaticEnhancement(original)) {
    // Preserve reviewed wording even when context, mentions or hooks changed the transport text.
  } else if (GambiarraPromptEnhancer.enabled()) {
    const attachmentNames = input.files?.map(attachmentLabel)
    const skip = GambiarraPromptEnhancer.shouldSkipEnhancement(text, { preflight: true, hasAttachments: Boolean(attachmentNames?.length) })
    if (!skip.skip) {
      const context = yield* loadEnhancerContext(sessionID)
      const recentHistory = context?.recentHistory ?? []
      enhanced = yield* Effect.tryPromise(() => GambiarraPromptEnhancer.enhance({
        text,
        sessionID,
        historyRevision: context?.historyRevision,
        directory: request.session.location.directory,
        recentHistory,
        attachmentNames,
      })).pipe(Effect.catch(() => Effect.succeed(undefined)))
      if (enhanced && !enhanced.skipped && enhanced.enhanced.trim()) text = enhanced.enhanced
      else if (!enhanced) text = enhancePrompt(text, CatHorizonStudioState.getState().promptEnhancer, original, recentHistory)
    }
  } else {
    const preference = CatHorizonStudioState.getState().promptEnhancer
    if (preference.enabled) text = enhancePrompt(text, preference, original, yield* loadRecentEnhancerHistory(sessionID))
  }
  if (text !== input.text) {
    metadata = {
      ...metadata,
      displayText: original,
      comments: Array.isArray(metadata?.comments) ? metadata.comments : [],
      ...(enhanced && !enhanced.skipped ? {
        promptEnhancer: {
          original: enhanced.original,
          mode: enhanced.mode,
          turn: enhanced.turn,
          intent: enhanced.intent,
          engine: enhanced.engine,
          durationMs: enhanced.durationMs,
          contextSummary: enhanced.contextSummary,
        },
      } : {}),
    }
  }
  const files = input.files
    ? yield* Effect.forEach(input.files, materializeAttachment, { concurrency: 8 })
    : undefined
  const requested = input.skills
  const selected = yield* Effect.gen(function* () {
    if (!requested?.length) return undefined
    const skillService = yield* Skill.Service
    const prepared = new Map<Skill.ID, Skill.Name>()
    return yield* Effect.forEach(requested, (attachment) =>
      Effect.gen(function* () {
        const name = prepared.get(attachment.id)
        if (name !== undefined) return { id: attachment.id, name, mention: attachment.mention }
        const skill = yield* skillService.get(attachment.id)
        if (!skill) return yield* new SkillNotFoundError({ skill: attachment.id })
        prepared.set(skill.id, skill.name)
        const files = yield* skillService.files(skill.id)
        return {
          id: skill.id,
          name: skill.name,
          text: (yield* Skill.prepare(fs, skill, files).pipe(Effect.orDie)).output,
          mention: attachment.mention,
        }
      }),
    )
  })
  return {
    type: "user",
    payload: SessionInbox.UserPayload.make({
      text,
      agents: input.agents,
      files,
      skills: selected?.length ? selected : undefined,
      metadata,
    }),
    delivery: event.delivery,
  } satisfies SessionInbox.Item
})

const materializeAttachment = Effect.fn("SessionPrompt.materializeAttachment")(function* (
  input: PromptInput.FileAttachment,
) {
  // Stored blob bytes were normalized when first admitted, so a `media:` ref re-admits them unchanged.
  const ref = Schema.decodeUnknownOption(SessionStored.Ref)(input.uri)
  if (Option.isSome(ref)) {
    const blob = yield* readBlobAttachment(ref.value)
    return FileAttachment.create({
      data: Base64.make(Buffer.from(blob.data).toString("base64")),
      mime: blob.mime,
      source: input.source ?? { type: "inline" },
      name: input.name,
      description: input.description,
      mention: input.mention,
    })
  }
  const label = attachmentLabel(input)
  const resolved = input.uri.startsWith("data:")
    ? {
        bytes: yield* decodeDataURL(input.uri, label),
        source: input.source ?? { type: "inline" as const },
        start: undefined,
        end: undefined,
        name: undefined,
        mime: undefined,
      }
    : yield* readFileAttachment(input.uri)
  if (resolved.bytes.byteLength > MAX_ATTACHMENT_BYTES)
    return yield* new AttachmentError({
      uri: label,
      message: `Attachment exceeds the ${MAX_ATTACHMENT_BYTES} byte limit: ${label}`,
    })

  const mime = resolved.mime ?? Mime.detect(resolved.bytes)
  const content =
    mime === "text/plain" && resolved.start !== undefined
      ? Buffer.from(
          Buffer.from(resolved.bytes)
            .toString("utf8")
            .split("\n")
            .slice(resolved.start - 1, resolved.end)
            .join("\n"),
        )
      : resolved.bytes
  const normalized = yield* normalizeImageAttachment(input, Buffer.from(content).toString("base64"), mime)
  return FileAttachment.create({
    data: normalized.data,
    mime: normalized.mime,
    source: resolved.source,
    name: input.name ?? resolved.name,
    description: input.description,
    mention: input.mention,
  })
})

const normalizeImageAttachment = Effect.fn("SessionPrompt.normalizeImageAttachment")(function* (
  input: PromptInput.FileAttachment,
  data: string,
  mime: string,
) {
  if (!RESIZABLE_IMAGE_MIMES.has(mime)) return { data: Base64.make(data), mime }
  const image = yield* Image.Service
  const label = attachmentLabel(input)
  const content = { uri: label, content: data, encoding: "base64" as const, mime }
  const normalized = yield* image.normalize(label, content).pipe(
    Effect.catchTag("Image.ResizerUnavailableError", () => Effect.succeed(content)),
    Effect.mapError((error) => new AttachmentError({ uri: label, message: error.message })),
  )
  return { data: Base64.make(normalized.content), mime: normalized.mime }
})

/** A `media:` ref a client received from an experimental `experimental-media-uri` read, sent back as an attachment. */
const readBlobAttachment = Effect.fn("SessionPrompt.readBlobAttachment")(function* (uri: SessionStored.Ref) {
  const { db } = yield* Database.Service
  const blob = yield* SessionBlob.read(db, SessionStored.refHash(uri))
  if (!blob) return yield* new AttachmentError({ uri, message: `Attachment is no longer stored: ${uri}` })
  return blob
})

const readFileAttachment = Effect.fn("SessionPrompt.readFileAttachment")(function* (uri: string) {
  const fs = yield* FSUtil.Service
  const url = yield* Effect.try({
    try: () => new URL(uri),
    catch: () => new AttachmentError({ uri, message: `Invalid attachment URI: ${uri}` }),
  })
  if (url.protocol !== "file:")
    return yield* new AttachmentError({ uri, message: `Unsupported attachment URI: ${uri}` })
  const start = positiveInt(url.searchParams.get("start"))
  const end = positiveInt(url.searchParams.get("end"))
  const target = yield* Effect.try({
    try: () => {
      url.search = ""
      url.hash = ""
      return fileURLToPath(url)
    },
    catch: () => new AttachmentError({ uri, message: `Invalid file URI: ${uri}` }),
  })
  const info = yield* fs
    .stat(target)
    .pipe(Effect.mapError(() => new AttachmentError({ uri, message: `Unable to read attachment: ${uri}` })))
  if (info.type === "Directory") {
    const entries = yield* fs
      .readDirectoryEntries(target)
      .pipe(Effect.mapError(() => new AttachmentError({ uri, message: `Unable to read attachment: ${uri}` })))
    return {
      bytes: Buffer.from(
        entries
          .filter((entry) => entry.type === "File" || entry.type === "Directory")
          .sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === "Directory" ? -1 : 1))
          .map((entry) => entry.name + (entry.type === "Directory" ? path.sep : ""))
          .join("\n"),
      ),
      source: { type: "uri" as const, uri },
      start: undefined,
      end: undefined,
      name: path.basename(target),
      mime: "application/x-directory",
    }
  }
  if (info.type !== "File") return yield* new AttachmentError({ uri, message: `Attachment is not a file: ${uri}` })
  if (Number(info.size) > MAX_ATTACHMENT_BYTES)
    return yield* new AttachmentError({
      uri,
      message: `Attachment exceeds the ${MAX_ATTACHMENT_BYTES} byte limit: ${uri}`,
    })
  const bytes = yield* fs
    .readFile(target)
    .pipe(Effect.mapError(() => new AttachmentError({ uri, message: `Unable to read attachment: ${uri}` })))
  return { bytes, source: { type: "uri" as const, uri }, start, end, name: path.basename(target), mime: undefined }
})

const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024

// A data URL is the whole file; errors and logs must name the attachment, not echo its bytes.
function attachmentLabel(input: PromptInput.FileAttachment) {
  return input.name ?? (input.uri.startsWith("data:") ? "inline attachment" : input.uri)
}

function decodeDataURL(uri: string, label: string) {
  return Effect.try({
    try: () => {
      const comma = uri.indexOf(",")
      if (comma === -1) throw new Error("Invalid data URL")
      const metadata = uri.slice(5, comma)
      const payload = uri.slice(comma + 1)
      if (!metadata.split(";").some((part) => part.toLowerCase() === "base64"))
        return Buffer.from(decodeURIComponent(payload))
      const bytes = Buffer.from(payload, "base64")
      if (bytes.toString("base64") !== payload) throw new Error("Non-canonical base64")
      return bytes
    },
    catch: () => new AttachmentError({ uri: label, message: `Invalid attachment data URL: ${label}` }),
  })
}

function positiveInt(value: string | null) {
  if (value === null) return
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined
}
