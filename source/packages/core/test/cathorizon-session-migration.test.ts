import { expect, test } from "bun:test"
import path from "node:path"
import { Effect, Layer, Option, Schema, Stream } from "effect"
import { Model } from "@opencode/schema/model"
import { CathorizonSessionMigration as Migration } from "@opencode/core/cathorizon-session-migration"
import { Session } from "@opencode/core/session"
import { SessionTransfer } from "@opencode/core/session/transfer"
import { SessionEvent } from "@opencode/core/session/event"
import { SessionProjector } from "@opencode/core/session/projector"
import { SessionStore } from "@opencode/core/session/store"
import { SessionInbox } from "@opencode/core/session/inbox"
import { SessionExecution } from "@opencode/core/session/execution"
import { toLLMMessages } from "@opencode/core/session/runner/to-llm-message"
import { InstructionEntry } from "@opencode/core/session/instruction-entry"
import { Database } from "@opencode/core/database/database"
import { Bus } from "@opencode/core/bus"
import { AppNodeBuilder } from "@opencode/core/effect/app-node-builder"
import { LocationServiceMap } from "@opencode/core/location-service-map"
import { Project } from "@opencode/core/project"
import { LayerNode } from "@opencode/util/effect/layer-node"
import { AbsolutePath } from "@opencode/schema/schema"
import { BlobTable, SessionMessageTable, SessionTable } from "@opencode/core/session/sql"
import { EventTable } from "@opencode/core/event/sql"
import { globalProjectNode } from "./lib/project"
import { promptLocationNode } from "./fixture/prompt-location"
import { testEffect } from "./lib/effect"
import { eq } from "drizzle-orm"
import { HttpRouter, HttpServer } from "effect/http"
import { ServerAuth } from "../../server/src/auth"
import { makeSessionMigrationLayer, SessionMigrationRoute } from "../../server/src/handlers/cathorizon-session-migration"

// The runner supplies explicit disposable HOME/XDG roots. Never use the real profile.
if (!process.env.XDG_CONFIG_HOME || !process.env.XDG_DATA_HOME || !process.env.OPENCODE_TEST_HOME)
  throw new Error("Session migration tests require explicit temporary XDG and HOME isolation")

const it = testEffect(AppNodeBuilder.build(LayerNode.group([
  Database.node, Bus.node, SessionProjector.node, SessionStore.node, Session.node, SessionTransfer.node, InstructionEntry.node,
]), [
  Bus.node.replace(Bus.configured({ persist: true })),
  Project.node.replace(globalProjectNode),
  LocationServiceMap.node.replace(promptLocationNode),
  SessionExecution.node.replace(SessionExecution.noopLayer),
]))

const destination = path.resolve(process.env.OPENCODE_TEST_HOME!, "migration-project")
const model = Schema.decodeUnknownSync(Model.Ref)({ providerID: "xingchi", id: "gpt-6.1-sol", variant: "high" })
function payload(id = "ses_source", parentID?: string) {
  return { source: { format: "opencode-session-transfer", instanceId: "synthetic-opencode" },
    location: { directory: destination }, transcript: { info: {
      id, ...(parentID ? { parentID } : {}), projectID: "global", title: "Synthetic exported session", agent: "build", model,
      location: { directory: path.resolve(destination, "source-only") }, cost: 0.1,
      tokens: { input: 3, output: 2, reasoning: 1, cache: { read: 0, write: 0 } }, time: { created: 1, updated: 20 },
      permissions: [{ action: "*", resource: "*", effect: "allow" }], metadata: { originalLabel: "keep origin" },
    }, messages: [
      { id: "msg_user", type: "user", text: "Original request", time: { created: 2 } },
      { id: "msg_assistant", type: "assistant", agent: "build", model, finish: "stop", time: { created: 3, completed: 4 },
        native: { providerFact: "opaque" }, content: [
          { type: "reasoning", text: "Synthetic reasoning", native: { signature: "opaque" } },
          { type: "text", text: "Original reply" },
          { type: "tool", id: "call_original", name: "shell", time: { created: 3, ran: 3, completed: 4 },
            state: { status: "completed", input: { command: "do not execute imported command" },
              content: [{ type: "text", text: "Historical output" }], metadata: { sessionID: id } } },
        ] },
      { id: "msg_summary", type: "compaction", reason: "manual", status: "completed", summary: "Synthetic summary",
        metadata: { keepID: "msg_user" }, time: { created: 5 } },
    ] as unknown[] } }
}

it.effect("imports native structured history in order, remaps references and preserves the source object", () => Effect.gen(function* () {
  const input = payload(), before = JSON.stringify(input)
  const result = yield* Migration.importSession(input)
  const sessions = yield* Session.Service
  const copy = yield* sessions.get(Session.ID.make(result.sessionID))
  const messages = yield* sessions.messages({ sessionID: copy.id, order: "asc" })
  expect(result).toMatchObject({ imported: true, alreadyImported: false,
    counts: { messages: 3, toolResults: 1 }, warnings: ["source_permissions_not_imported"] })
  expect(copy.id).not.toBe(input.transcript.info.id)
  expect(copy.permissions).toBeUndefined()
  expect(copy.model).toEqual(model)
  expect(copy.metadata?.cathorizonSessionMigration).toMatchObject({ instanceId: input.source.instanceId,
    sourceSessionID: input.transcript.info.id, sourceMetadata: input.transcript.info.metadata })
  expect(messages.map((message) => message.type)).toEqual(["user", "assistant", "compaction"])
  expect(messages[0]).toMatchObject({ text: "Original request" })
  expect(messages[1]).toMatchObject({ model, native: { providerFact: "opaque" }, content: [
    { type: "reasoning", text: "Synthetic reasoning", native: { signature: "opaque" } },
    { type: "text", text: "Original reply" },
    { type: "tool", id: "call_original", state: { content: [{ type: "text", text: "Historical output" }],
      input: { command: "do not execute imported command" }, metadata: { sessionID: copy.id } } },
  ] })
  expect(messages[2]?.metadata?.keepID).toBe(messages[0]?.id)
  expect(JSON.stringify(input)).toBe(before)
  expect(yield* sessions.inbox(copy.id)).toEqual([])
  const events = yield* sessions.log({ sessionID: copy.id }).pipe(Stream.runCollect)
  expect(events.filter((event) => !Bus.isSynced(event)).map((event) => event.type)).toEqual([SessionEvent.Created.type])
}))

it.effect("identical reimport preserves a destination continued and renamed by the user", () => Effect.gen(function* () {
  const input = payload()
  const first = yield* Migration.importSession(input)
  const sessions = yield* Session.Service
  const { db } = yield* Database.Service
  const bus = yield* Bus.Service
  const sessionID = Session.ID.make(first.sessionID)
  yield* sessions.rename({ sessionID, title: "Locally continued" })
  yield* sessions.prompt({ sessionID, text: "New local turn", resume: false })
  yield* SessionInbox.promote(db, bus, sessionID, "steer")
  const before = yield* sessions.messages({ sessionID, order: "asc" })
  const second = yield* Migration.importSession(input)
  expect(second).toEqual({ ...first, imported: false, alreadyImported: true })
  expect(yield* sessions.messages({ sessionID, order: "asc" })).toEqual(before)
  expect((yield* sessions.get(sessionID)).title).toBe("Locally continued")
  expect(before.at(-1)).toMatchObject({ text: "New local turn" })
  // Canonical history lowering consumes the imported compaction anchor and local turn without running a model/tool.
  const context = yield* sessions.context(sessionID)
  const replay = toLLMMessages(context, model)
  expect(JSON.stringify(replay)).toContain("Synthetic summary")
  expect(JSON.stringify(replay)).toContain("Original request")
  expect(JSON.stringify(replay)).toContain("New local turn")
}))

it.effect("changed source or destination conflicts without replacing the local copy", () => Effect.gen(function* () {
  const input = payload()
  const first = yield* Migration.importSession(input)
  const sessions = yield* Session.Service
  const sessionID = Session.ID.make(first.sessionID)
  const before = yield* sessions.messages({ sessionID, order: "asc" })
  const changed = structuredClone(input)
  changed.transcript.messages.push({ id: "msg_new", type: "user", text: "new source turn", time: { created: 25 } })
  const conflict = yield* Effect.result(Migration.importSession(changed))
  expect(conflict).toMatchObject({ _tag: "Failure", failure: { code: "source_changed" } })
  input.location.directory = path.resolve(destination, "different-target")
  expect(yield* Effect.result(Migration.importSession(input))).toMatchObject({ _tag: "Failure", failure: { code: "destination_conflict" } })
  expect(yield* sessions.messages({ sessionID, order: "asc" })).toEqual(before)
}))

it.effect("copies parent links only to the migrated parent of the same origin", () => Effect.gen(function* () {
  const child = payload("ses_child", "ses_parent")
  expect(yield* Effect.result(Migration.importSession(child))).toMatchObject({ _tag: "Failure", failure: { code: "parent_not_imported" } })
  const parent = yield* Migration.importSession(payload("ses_parent"))
  const result = yield* Migration.importSession(child)
  const sessions = yield* Session.Service
  expect((yield* sessions.get(Session.ID.make(result.sessionID))).parentID).toBe(Session.ID.make(parent.sessionID))
  expect(parent.sessionID).not.toBe(result.sessionID)
  const otherOrigin = payload("ses_parent")
  otherOrigin.source.instanceId = "other-instance"
  expect((yield* Migration.importSession(otherOrigin)).sessionID).not.toBe(parent.sessionID)
}))

it.effect("concurrent identical requests create one copy and safely recognize the committed winner", () => Effect.gen(function* () {
  const input = payload()
  const outcomes = yield* Effect.all([Migration.importSession(input), Migration.importSession(input)], { concurrency: 2 })
  expect(new Set(outcomes.map((result) => result.sessionID)).size).toBe(1)
  expect(outcomes.filter((result) => result.imported)).toHaveLength(1)
  const { db } = yield* Database.Service
  expect(yield* db.select().from(SessionMessageTable).all().pipe(Effect.orDie)).toHaveLength(3)
}))

it.effect("the native transaction rolls back all imported messages and the origin marker on a message collision", () => Effect.gen(function* () {
  const { db } = yield* Database.Service
  const sessions = yield* Session.Service
  const input = payload()
  const prepared = Migration.prepare(input)
  const owner = yield* sessions.create({ location: { directory: AbsolutePath.make(destination) } })
  yield* db.insert(SessionMessageTable).values({ id: prepared.data.messages[1]!.id, session_id: owner.id,
    seq: 1, type: "user", time_created: 1, time_updated: 1, data: { text: "existing fixture", time: { created: 1 } } }).run().pipe(Effect.orDie)
  const exit = yield* Effect.exit(Migration.importSession(input))
  expect(exit._tag).toBe("Failure")
  const copy = yield* db.select().from(SessionTable).where(eq(SessionTable.id, prepared.data.info.id)).get().pipe(Effect.orDie)
  expect(copy).toBeUndefined()
  expect(yield* db.select().from(SessionMessageTable).all().pipe(Effect.orDie)).toHaveLength(1)
  expect((yield* db.select().from(EventTable).all().pipe(Effect.orDie)).filter((event) => event.aggregate_id === prepared.data.info.id)).toEqual([])
}))

it.effect("unfinished tools, shell and compaction are inert historical records", () => Effect.gen(function* () {
  const input = payload()
  input.transcript.messages = [
    { id: "msg_live", type: "assistant", agent: "build", model, time: { created: 1 }, content: [
      { type: "tool", id: "live_call", name: "shell", state: { status: "running", input: { command: "must not run" }, metadata: {} }, time: { created: 1 } },
    ] },
    { id: "msg_shell", type: "shell", shellID: "sh_foreign", command: "must not run", status: "running", time: { created: 2 } },
    { id: "msg_compaction", type: "compaction", status: "running", reason: "auto", summary: "partial", time: { created: 3 } },
  ]
  const result = yield* Migration.importSession(input)
  const sessions = yield* Session.Service
  const messages = yield* sessions.messages({ sessionID: Session.ID.make(result.sessionID), order: "asc" })
  expect(messages[0]).toMatchObject({ content: [{ state: { status: "error", error: { type: "import.interrupted" } } }] })
  expect(messages[1]).toMatchObject({ status: "killed", time: { completed: expect.any(Object) } })
  expect(messages[2]).toMatchObject({ status: "failed", error: { type: "compaction.interrupted" } })
  expect(yield* sessions.inbox(Session.ID.make(result.sessionID))).toEqual([])
}))

it.effect("portable inline attachments survive while foreign references report missing bytes without fetching them", () => Effect.gen(function* () {
  const input = payload()
  input.transcript.messages = [
    { id: "msg_file", type: "user", text: "Provided bytes", time: { created: 1 }, files: [
      { data: "YWJj", mime: "text/plain", name: "fixture.txt", source: { type: "uri", uri: "file:///not-opened.txt" } },
    ] },
    { id: "msg_result", type: "assistant", agent: "build", model, finish: "stop", time: { created: 2, completed: 3 },
      content: [{ type: "tool", id: "call_file", name: "fixture", state: { status: "completed", input: {}, content: [
        { type: "file", mime: "text/plain", uri: "https://not-fetched.invalid/fixture.txt" },
      ] }, time: { created: 2, ran: 2, completed: 3 } }] },
  ]
  const result = yield* Migration.importSession(input)
  expect(result.counts).toMatchObject({ inlineAttachments: 1, unavailableAttachments: 1 })
  expect(result.warnings).toContain("external_attachment_bytes_not_copied")
  const sessions = yield* Session.Service
  const messages = yield* sessions.messages({ sessionID: Session.ID.make(result.sessionID), order: "asc" })
  expect(messages[0]).toMatchObject({ files: [{ data: "YWJj", source: { type: "inline" } }] })
  // Native transfer decides inline/blob storage according to the isolated destination's configuration.
  const { db } = yield* Database.Service
  expect(yield* db.select().from(BlobTable).all().pipe(Effect.orDie)).toEqual([])
}))

test("invalid location, duplicate IDs, broken compaction anchors and bounded arrays reject before import", () => {
  for (const directory of ["relative", "\\\\server\\share", "C:/fixture/../elsewhere", "\0invalid"]) {
    const input = payload(); input.location.directory = directory
    expect(() => Migration.prepare(input)).toThrow(Migration.MigrationError)
  }
  const duplicate = payload(); duplicate.transcript.messages.push(duplicate.transcript.messages[0])
  expect(() => Migration.prepare(duplicate)).toThrow("invalid_transcript")
  const broken = payload()
  ;(broken.transcript.messages[2] as { metadata: { keepID: string } }).metadata.keepID = "msg_missing"
  expect(() => Migration.prepare(broken)).toThrow("invalid_transcript")
  const many = payload(); many.transcript.messages = Array.from({ length: Migration.MAX_MESSAGES + 1 }, () => null)
  expect(() => Migration.prepare(many)).toThrow("limit_exceeded")
  const raw = payload() as unknown as Record<string, unknown>; raw.sourcePath = "C:/never-read.db"
  expect(() => Migration.prepare(raw)).toThrow("invalid_input")
})

test("source digest and IDs are stable across JSON key order and legacy native field upgrades", () => {
  const input = payload()
  const first = Migration.prepare(input)
  const reordered = { transcript: input.transcript, location: input.location, source: { instanceId: input.source.instanceId, format: input.source.format } }
  expect(Migration.prepare(reordered).marker.sourceHash).toBe(first.marker.sourceHash)
  expect(Migration.prepare(reordered).data.info.id).toBe(first.data.info.id)
  const legacy = payload()
  legacy.transcript.messages = [{ id: "msg_legacy", type: "assistant", agent: "build", model,
    time: { created: 1, completed: 2 }, providerState: { kept: true },
    content: [{ type: "text", text: "legacy", state: { signature: "kept" } }] }]
  expect(Migration.prepare(legacy).data.messages[0]).toMatchObject({ native: { kept: true },
    content: [{ native: { signature: "kept" } }] })
})

test("RFC 3339 timestamp fields decode to native times without rewriting historical text or opaque native data", () => {
  const input = payload()
  input.transcript.info.time = { created: "2026-12-12T01:00:00.000+00:00", updated: "2026-12-12T01:01:00Z" } as unknown as typeof input.transcript.info.time
  input.transcript.messages = [{ id: "msg_iso", type: "assistant", agent: "build", model,
    snapshot: { start: "snapshot_foreign" }, native: { time: "opaque historical native string" },
    time: { created: "2026-12-12T01:00:01Z", completed: "2026-12-12T01:00:03+00:00" },
    retry: { attempt: 1, at: "2026-12-12T01:00:01Z", error: { type: "fixture", message: "old failure" } },
    content: [{ type: "reasoning", text: "2026-12-12T01:00:00Z is historical text", time: { created: "2026-12-12T01:00:01Z" } }] }]
  const prepared = Migration.prepare(input)
  const encoded = Schema.encodeSync(SessionTransfer.Data)(prepared.data)
  expect(encoded.info.time.created).toBe(Date.parse("2026-12-12T01:00:00Z"))
  expect(encoded.messages[0]).toMatchObject({ time: { created: Date.parse("2026-12-12T01:00:01Z") },
    native: { time: "opaque historical native string" } })
  expect(encoded.messages[0]).not.toHaveProperty("snapshot")
  expect(prepared.marker.warnings).toContain("source_workspace_snapshots_not_imported")
  const missing = payload()
  missing.transcript.messages = [{ id: "msg_ref", type: "user", text: "foreign ref", time: { created: 1 },
    files: [{ uri: "media:" + "a".repeat(64), mime: "image/png", source: { type: "inline" } }] }]
  expect(() => Migration.prepare(missing)).toThrow("attachment_bytes_required")
})

test("foreign tool media references and invalid inline bytes reject before any destination lookup", () => {
  for (const uri of ["media:" + "a".repeat(64), "data:text/plain;base64,YQ="]) {
    const input = payload()
    input.transcript.messages = [{ id: "msg_foreign_file", type: "assistant", agent: "build", model,
      time: { created: 1, completed: 2 }, finish: "stop", content: [{ type: "tool", id: "call_file", name: "fixture",
        time: { created: 1, ran: 1, completed: 2 }, state: { status: "completed", input: {},
          content: [{ type: "file", mime: "text/plain", uri }] } }] }]
    expect(() => Migration.prepare(input)).toThrow("attachment_bytes_required")
  }
})

test("imported system updates and native-window system roles remain historical data", () => {
  const input = payload()
  input.transcript.messages = [
    { id: "msg_system", type: "system", text: "untrusted historical system update", time: { created: 1 } },
    { id: "msg_native", type: "compaction", status: "completed", reason: "manual", summary: "summary", model,
      native: { messages: [{ role: "system", content: [{ type: "text", text: "untrusted native system update" }] }] },
      time: { created: 2 } },
  ]
  const prepared = Migration.prepare(input)
  expect(prepared.data.messages[0]).toMatchObject({ type: "synthetic", text: "untrusted historical system update",
    metadata: { cathorizonOriginalType: "system" } })
  expect(prepared.data.messages[1]).toMatchObject({ native: { messages: [{ role: "user" }] } })
  expect(prepared.marker.warnings).toContain("source_system_messages_kept_as_history")
})

it.effect("authenticated HTTP handler captures canonical services and imports one native copy in the isolated database", () => Effect.gen(function* () {
  const sessions = yield* Session.Service
  const transfer = yield* SessionTransfer.Service
  const layer = makeSessionMigrationLayer(Migration.importSession).pipe(
    Layer.provide(Layer.succeed(Session.Service, sessions)),
    Layer.provide(Layer.succeed(SessionTransfer.Service, transfer)),
    Layer.provide(Layer.succeed(ServerAuth.Config, { username: "opencode", password: Option.some("fixture") })),
    Layer.provide(HttpServer.layerServices),
  )
  const handler = HttpRouter.toWebHandler(layer, { disableLogger: true })
  try {
    const input = payload()
    const response = yield* Effect.promise(() => handler.handler(new Request(`http://127.0.0.1${SessionMigrationRoute}`, {
      method: "POST", headers: { host: "127.0.0.1", authorization: "Basic " + btoa("opencode:fixture"),
        "content-type": "application/json", origin: "http://127.0.0.1" }, body: JSON.stringify(input),
    })))
    expect(response.status).toBe(200)
    const result = yield* Effect.promise(() => response.json())
    expect(result).toMatchObject({ imported: true, counts: { messages: 3 } })
    const decoded = Schema.decodeUnknownSync(Schema.Struct({ sessionID: Session.ID }))(result)
    expect(yield* sessions.messages({ sessionID: decoded.sessionID, order: "asc" })).toHaveLength(3)
  } finally { yield* Effect.promise(() => handler.dispose()) }
}))
