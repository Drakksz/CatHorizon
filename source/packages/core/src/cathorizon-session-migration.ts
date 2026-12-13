export * as CathorizonSessionMigration from "./cathorizon-session-migration.js"

import { createHash } from "node:crypto"
import path from "node:path"
import { DateTime, Effect, Schema } from "effect"
import { SessionLegacy } from "@opencode/schema/session-legacy"
import { SessionMessage } from "@opencode/schema/session-message"
import { AbsolutePath } from "@opencode/schema/schema"
import { Session } from "./session.js"
import { SessionTransfer } from "./session/transfer.js"

export const MAX_INPUT_BYTES = 64 * 1024 * 1024
export const MAX_MESSAGES = 100_000
export const MAX_PARTS = 100_000
const MAX_ARRAY = 200_000
const MAX_NODES = 1_000_000
const MARKER = "cathorizonSessionMigration"
const FORMAT = "opencode-session-transfer"

type Code = "invalid_input" | "invalid_transcript" | "limit_exceeded" | "attachment_bytes_required"
  | "source_changed" | "destination_conflict" | "parent_not_imported"
export class MigrationError extends Error {
  readonly _tag = "CathorizonSessionMigration.Error"
  constructor(readonly code: Code) { super(code) }
}
export type Counts = { messages: number; toolResults: number; inlineAttachments: number; unavailableAttachments: number }
export type ImportResult = {
  sessionID: string
  imported: boolean
  alreadyImported: boolean
  counts: Counts
  warnings: string[]
}
type ObjectValue = Record<string, unknown>
function object(value: unknown): value is ObjectValue {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}
function requireInput(condition: unknown, code: Code = "invalid_input"): asserts condition {
  if (!condition) throw new MigrationError(code)
}
function keys(value: ObjectValue, allowed: string[]) {
  requireInput(Object.keys(value).every((key) => allowed.includes(key)))
}

/** Stable JSON digest, with bounded structure and bytes before schema decoding or any write. */
function jsonHash(value: unknown) {
  const hash = createHash("sha256")
  let bytes = 0, nodes = 0
  const write = (text: string) => {
    bytes += Buffer.byteLength(text)
    requireInput(bytes <= MAX_INPUT_BYTES, "limit_exceeded")
    hash.update(text)
  }
  const visit = (item: unknown, depth: number) => {
    requireInput(++nodes <= MAX_NODES && depth <= 64, "limit_exceeded")
    if (item === null || typeof item === "boolean" || typeof item === "string" || typeof item === "number") {
      requireInput(typeof item !== "number" || Number.isFinite(item))
      write(JSON.stringify(item))
      return
    }
    if (Array.isArray(item)) {
      requireInput(item.length <= MAX_ARRAY, "limit_exceeded")
      write("[")
      item.forEach((child, index) => { if (index) write(","); visit(child, depth + 1) })
      write("]")
      return
    }
    requireInput(object(item) && [Object.prototype, null].includes(Object.getPrototypeOf(item)))
    const entries = Object.getOwnPropertyDescriptors(item)
    write("{")
    Object.keys(entries).sort().forEach((key, index) => {
      const entry = entries[key]!
      requireInput("value" in entry && entry.enumerable)
      if (index) write(",")
      write(JSON.stringify(key)); write(":"); visit(entry.value, depth + 1)
    })
    write("}")
  }
  visit(value, 0)
  return hash.digest("hex")
}

const identity = (prefix: string, values: string[]) => prefix + createHash("sha256").update(JSON.stringify(values)).digest("hex")
export const copiedSessionID = (instanceId: string, sourceID: string) =>
  Session.ID.make(identity("ses_", [FORMAT, instanceId, sourceID]))

function normalizeDirectory(directory: string): string {
  const normalized = path.normalize(directory)
  const root = path.parse(normalized).root
  if (normalized === root) return normalized
  return normalized.replace(/[\\/]+$/, "")
}

function sameDirectory(left: unknown, right: unknown): boolean {
  if (typeof left !== "string" || typeof right !== "string") return false
  const a = normalizeDirectory(left)
  const b = normalizeDirectory(right)
  return process.platform === "win32" ? a.toLowerCase() === b.toLowerCase() : a === b
}

export function prepare(input: unknown) {
  // Check the complete supplied JSON, including opaque metadata and provider replay data.
  jsonHash(input)
  requireInput(object(input) && object(input.source) && object(input.location) && object(input.transcript))
  keys(input, ["source", "location", "transcript"])
  keys(input.source, ["format", "instanceId"])
  keys(input.location, ["directory"])
  keys(input.transcript, ["info", "messages"])
  const source = input.source
  requireInput(source.format === FORMAT && typeof source.instanceId === "string" && source.instanceId.trim().length > 0
    && source.instanceId.length <= 256 && !/[\x00-\x1f\x7f]/.test(source.instanceId))
  const instanceId = source.instanceId
  const directory = input.location.directory
  requireInput(typeof directory === "string" && directory.length <= 4096 && path.isAbsolute(directory)
    && !/[\x00-\x1f\x7f]/.test(directory) && !directory.startsWith("\\\\") && !directory.startsWith("//")
    && !directory.split(/[\\/]/).includes(".."))
  const normalizedDir = normalizeDirectory(directory)
  const location = { directory: AbsolutePath.make(normalizedDir) }
  requireInput(Array.isArray(input.transcript.messages) && input.transcript.messages.length <= MAX_MESSAGES, "limit_exceeded")
  const sourceHash = jsonHash(input.transcript)
  const time = (value: unknown) => {
    requireInput(object(value), "invalid_transcript")
    return Object.fromEntries(Object.entries(value).map(([key, at]) => {
      if (typeof at !== "string") return [key, at]
      requireInput(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(at)
        && Number.isFinite(Date.parse(at)), "invalid_transcript")
      return [key, Date.parse(at)]
    }))
  }
  requireInput(object(input.transcript.info), "invalid_transcript")
  const rawMessages = SessionLegacy.messages(input.transcript.messages).map((message) => {
    requireInput(object(message), "invalid_transcript")
    if (message.type === "user" && Array.isArray(message.files))
      requireInput(message.files.every((file) => object(file) && typeof file.data === "string"), "attachment_bytes_required")
    return { ...message, time: time(message.time),
      ...(message.type === "assistant" && object(message.retry) && typeof message.retry.at === "string"
        ? { retry: { ...message.retry, at: time({ at: message.retry.at }).at } } : {}),
      ...(message.type === "assistant" && Array.isArray(message.content) ? { content: message.content.map((part) => {
        requireInput(object(part), "invalid_transcript")
        return { ...part, ...(part.time !== undefined ? { time: time(part.time) } : {}) }
      }) } : {}),
    }
  })
  // Accept native pre-v2.1 field names through the same compatibility upgrade as the native HTTP import.
  let transcript: SessionTransfer.Data
  try {
    transcript = Schema.decodeUnknownSync(SessionTransfer.Data)({
      info: { ...input.transcript.info, time: time(input.transcript.info.time) }, messages: rawMessages,
    })
  } catch { throw new MigrationError("invalid_transcript") }
  const info = transcript.info
  const sessionID = copiedSessionID(instanceId, info.id)
  requireInput(info.parentID !== info.id, "invalid_transcript")
  const messageIDs = new Map<string, SessionMessage.ID>()
  let parts = 0
  for (const message of transcript.messages) {
    requireInput(!messageIDs.has(message.id), "invalid_transcript")
    messageIDs.set(message.id, SessionMessage.ID.make(identity("msg_", [FORMAT, instanceId, info.id, message.id])))
    if (message.type === "assistant") parts += message.content.length
    requireInput(parts <= MAX_PARTS, "limit_exceeded")
  }
  const warnings = new Set<string>()
  const counts: Counts = { messages: transcript.messages.length, toolResults: 0, inlineAttachments: 0, unavailableAttachments: 0 }
  if (info.permissions?.length) warnings.add("source_permissions_not_imported")
  if (info.fork || info.revert) warnings.add("source_workspace_snapshots_not_imported")
  // Only known foreign references are remapped. Tool inputs/results and provider-native records stay opaque JSON.
  const metadata = (value: Readonly<Record<string, unknown>> | undefined) => {
    if (!value) return value
    const result = { ...value }
    if (typeof result.keepID === "string") {
      requireInput(messageIDs.has(result.keepID), "invalid_transcript")
      result.keepID = messageIDs.get(result.keepID)!
    }
    for (const key of ["sessionID", "parentID"])
      if (typeof result[key] === "string") result[key] = copiedSessionID(instanceId, result[key])
    if (typeof result.shellID === "string") result.shellID = identity("sh_", [instanceId, info.id, result.shellID])
    return result
  }
  const at = DateTime.makeUnsafe(Date.now())
  const messages = transcript.messages.map((message): SessionMessage.Info => {
    const common = { ...message, id: messageIDs.get(message.id)!, ...(message.metadata ? { metadata: metadata(message.metadata) } : {}) }
    if (common.type === "system") {
      warnings.add("source_system_messages_kept_as_history")
      return { ...common, type: "synthetic", metadata: { ...common.metadata, cathorizonOriginalType: "system" } }
    }
    if (common.type === "compaction" && common.status === "completed" && Array.isArray(common.native?.messages)) {
      // The provider window is historical context too; its system roles cannot acquire destination authority.
      const window = common.native.messages.map((item: unknown) => {
        if (!object(item) || item.role !== "system") return item
        warnings.add("source_system_messages_kept_as_history")
        return { ...item, role: "user" }
      })
      return { ...common, native: { ...common.native, messages: window } }
    }
    if (common.type === "user") {
      const files = common.files?.map((file) => {
        if (file.data.length > 0) counts.inlineAttachments++
        else { counts.unavailableAttachments++; warnings.add("empty_attachment_bytes") }
        // Exported bytes are durable inline data; never reopen or fetch the original URI.
        return { ...file, source: { type: "inline" as const } }
      })
      return { ...common, ...(files ? { files } : {}) }
    }
    if (common.type === "shell") return { ...common,
      shellID: identity("sh_", [instanceId, info.id, common.shellID]) as typeof common.shellID }
    if (common.type !== "assistant") return common
    if (common.snapshot) warnings.add("source_workspace_snapshots_not_imported")
    const { snapshot: _snapshot, ...assistant } = common
    return { ...assistant, content: common.content.map((part) => {
      if (part.type !== "tool") return part
      if (part.state.status === "running" || part.state.status === "streaming") {
        warnings.add("unfinished_tools_settled_without_execution")
        return { ...part, time: { ...part.time, completed: at }, state: {
          status: "error" as const, input: part.state.status === "running" ? part.state.input : { partialInput: part.state.input },
          error: { type: "import.interrupted", message: "Historical tool call imported without execution" },
        } }
      }
      counts.toolResults++
      for (const item of part.state.content ?? []) {
        if (item.type === "file") {
          // A foreign blob reference must never resolve to unrelated bytes already present at the destination.
          requireInput(!item.uri.toLowerCase().startsWith("media:"), "attachment_bytes_required")
          const inline = /^data:[^,]*;base64,([A-Za-z0-9+/]*={0,2})$/.exec(item.uri)
          if (inline) {
            const bytes = inline[1]!
            requireInput(bytes.length % 4 === 0, "attachment_bytes_required")
            if (bytes.length > 0) counts.inlineAttachments++
            else { counts.unavailableAttachments++; warnings.add("empty_attachment_bytes") }
          }
          else { counts.unavailableAttachments++; warnings.add("external_attachment_bytes_not_copied") }
        }
      }
      return { ...part, state: { ...part.state,
        ...(part.state.metadata ? { metadata: metadata(part.state.metadata) as typeof part.state.metadata } : {}),
      } }
    }) }
  })
  const marker = { schemaVersion: 1, format: FORMAT, instanceId, sourceSessionID: info.id, sourceHash,
    destinationDirectory: location.directory, counts, warnings: [...warnings],
    sourceLocation: info.location.directory, sourceMetadata: info.metadata ?? null }
  // No permissions, execution claims, pending inbox, workspace/fork/revert or source automation metadata is activated.
  const data: SessionTransfer.Data = { info: {
    id: sessionID, ...(info.parentID ? { parentID: copiedSessionID(instanceId, info.parentID) } : {}),
    projectID: info.projectID, location, title: info.title, agent: info.agent, model: info.model,
    cost: info.cost, tokens: info.tokens, time: { created: info.time.created, updated: info.time.updated },
    metadata: { [MARKER]: marker },
  }, messages }
  return { data, location, marker, sourceParentID: info.parentID }
}

/** One native transactional import; the provenance marker commits with the new transcript. */
export const importSession = (input: unknown) => Effect.gen(function* () {
  const prepared = yield* Effect.try({ try: () => prepare(input),
    catch: (error) => error instanceof MigrationError ? error : new MigrationError("invalid_input") })
  const sessions = yield* Session.Service
  const transfer = yield* SessionTransfer.Service
  const find = (id: Session.ID) => sessions.get(id).pipe(
    Effect.catchTag("Session.NotFoundError", () => Effect.succeed(undefined)),
  )
  const result = (alreadyImported: boolean): ImportResult => ({ sessionID: prepared.data.info.id,
    imported: !alreadyImported, alreadyImported, counts: prepared.marker.counts, warnings: prepared.marker.warnings })
  const existing = (session: Session.Info) => Effect.try({ try: () => {
    const marker = session.metadata?.[MARKER]
    requireInput(object(marker) && marker.schemaVersion === 1 && marker.format === prepared.marker.format
      && marker.instanceId === prepared.marker.instanceId && marker.sourceSessionID === prepared.marker.sourceSessionID,
      "destination_conflict")
    requireInput(marker.sourceHash === prepared.marker.sourceHash, "source_changed")
    requireInput(sameDirectory(marker.destinationDirectory, prepared.marker.destinationDirectory), "destination_conflict")
    // A locally continued, renamed or moved copy must survive an identical source reimport untouched.
    return result(true)
  }, catch: (error) => error instanceof MigrationError ? error : new MigrationError("destination_conflict") })
  const recorded = yield* find(prepared.data.info.id)
  if (recorded) return yield* existing(recorded)
  if (prepared.sourceParentID) {
    const parent = yield* find(prepared.data.info.parentID!)
    const provenance = parent?.metadata?.[MARKER]
    if (!parent || !object(provenance) || provenance.instanceId !== prepared.marker.instanceId
      || provenance.sourceSessionID !== prepared.sourceParentID
      || !sameDirectory(provenance.destinationDirectory, prepared.location.directory))
      return yield* Effect.fail(new MigrationError("parent_not_imported"))
  }
  return yield* transfer.import({ data: prepared.data, location: prepared.location }).pipe(
    Effect.as(result(false)),
    Effect.catchTag("Session.NotFoundError", () => Effect.fail(new MigrationError("parent_not_imported"))),
    Effect.catchTag("SessionTransfer.ImportConflictError", () => Effect.gen(function* () {
      const raced = yield* find(prepared.data.info.id)
      return raced ? yield* existing(raced) : yield* Effect.fail(new MigrationError("destination_conflict"))
    })),
  )
})
