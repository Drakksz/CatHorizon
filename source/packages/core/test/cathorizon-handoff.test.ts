import { describe, expect } from "bun:test"
import { Database } from "@opencode/core/database/database"
import { AppNodeBuilder } from "@opencode/core/effect/app-node-builder"
import { Project } from "@opencode/core/project"
import { ProjectTable } from "@opencode/core/project/sql"
import { AbsolutePath } from "@opencode/core/schema"
import { Session } from "@opencode/core/session"
import { SessionMessage } from "@opencode/core/session/message"
import { SessionMessageTable, SessionPartTable, SessionTable } from "@opencode/core/session/sql"
import { LayerNode } from "@opencode/util/effect/layer-node"
import { Effect } from "effect"
import {
  CathorizonHandoff,
  FIRST_MAX,
  SUMMARY_MAX,
  THOUGHT_MAX,
} from "../src/cathorizon-handoff"
import { testEffect } from "./lib/effect"

const it = testEffect(AppNodeBuilder.build(LayerNode.group([Database.node])))

describe("CathorizonHandoff", () => {
  it.effect("resolves root session chain, builds bounded markdown brief, lists recent non-archived sessions, and creates native continuation session", () =>
    Effect.gen(function* () {
      const { db } = yield* Database.Service
      yield* db
        .insert(ProjectTable)
        .values({ id: Project.ID.global, worktree: AbsolutePath.make("/handoff-proj"), sandboxes: [] })
        .onConflictDoNothing()
        .run()
        .pipe(Effect.orDie)

      const rootId = Session.ID.create()
      const childId = Session.ID.create()
      const grandChildId = Session.ID.create()
      const archivedId = Session.ID.create()
      const now = Date.now()

      yield* db
        .insert(SessionTable)
        .values([
          {
            id: rootId,
            project_id: Project.ID.global,
            slug: rootId,
            directory: "/handoff-proj",
            title: "Refactor gateway failover",
            version: "test",
            agent: "build" as any,
            model: { providerID: "opencode", id: "qwen3-free" },
            tokens_input: 1200,
            tokens_output: 800,
            time_created: now - 5000,
            time_updated: now - 1000,
          },
          {
            id: childId,
            project_id: Project.ID.global,
            parent_id: rootId,
            slug: childId,
            directory: "/handoff-proj",
            title: "Subagent 1",
            version: "test",
            time_created: now - 4000,
            time_updated: now - 2000,
          },
          {
            id: grandChildId,
            project_id: Project.ID.global,
            parent_id: childId,
            slug: grandChildId,
            directory: "/handoff-proj",
            title: "Subagent 2",
            version: "test",
            time_created: now - 3000,
            time_updated: now - 500,
          },
          {
            id: archivedId,
            project_id: Project.ID.global,
            slug: archivedId,
            directory: "/handoff-proj",
            title: "Old archived session",
            version: "test",
            time_created: now - 10_000,
            time_updated: now - 9000,
            time_archived: now - 8000,
          },
        ])
        .run()
        .pipe(Effect.orDie)

      const assistMsgId = SessionMessage.ID.create()
      yield* db
        .insert(SessionMessageTable)
        .values([
          {
            id: SessionMessage.ID.create(),
            session_id: rootId,
            type: "user",
            seq: 1,
            data: { text: "Implement opt-in failover with strict 404 gate" } as any,
          },
          {
            id: SessionMessage.ID.create(),
            session_id: rootId,
            type: "user",
            seq: 2,
            data: { text: "Pre-compaction turn that should stay omitted after summary" } as any,
          },
          {
            id: SessionMessage.ID.create(),
            session_id: rootId,
            type: "compaction",
            seq: 3,
            data: { status: "completed", summary: "Completed settings schema and context sanitizer." } as any,
          },
          {
            id: SessionMessage.ID.create(),
            session_id: rootId,
            type: "user",
            seq: 4,
            data: { text: "continue" } as any,
          },
          {
            id: SessionMessage.ID.create(),
            session_id: rootId,
            type: "user",
            seq: 5,
            data: { text: "Now wire cooldown persistence to disk." } as any,
          },
          {
            id: assistMsgId,
            session_id: rootId,
            type: "assistant",
            seq: 6,
            data: { agent: "build", model: { providerID: "opencode", id: "qwen3-free" }, content: [] } as any,
          },
          {
            id: SessionMessage.ID.create(),
            session_id: rootId,
            type: "shell",
            seq: 7,
            data: { command: "bun test test/cathorizon-gateway-failover.test.ts" } as any,
          },
          {
            id: SessionMessage.ID.create(),
            session_id: rootId,
            type: "synthetic",
            seq: 8,
            data: { description: "Checkpoint saved", text: "details" } as any,
          },
        ])
        .run()
        .pipe(Effect.orDie)

      yield* db
        .insert(SessionPartTable)
        .values([
          {
            message_id: assistMsgId,
            session_id: rootId,
            ordinal: 0,
            type: "reasoning",
            data: { type: "reasoning", text: "Need to verify deferred SSE headers before retrying." } as any,
          },
          {
            message_id: assistMsgId,
            session_id: rootId,
            ordinal: 1,
            type: "text",
            data: { type: "text", text: "Cooldown persistence has been added to cathorizon-gateway-state.json." } as any,
          },
          {
            message_id: assistMsgId,
            session_id: rootId,
            ordinal: 2,
            type: "tool",
            data: {
              type: "tool",
              name: "edit",
              state: { input: { filePath: "packages/server/src/gambiarra-local-gateway.ts" } },
            } as any,
          },
        ])
        .run()
        .pipe(Effect.orDie)

      // 1. Root resolution walks grandchild -> child -> root
      const resolved = yield* CathorizonHandoff.resolveRootSession(grandChildId)
      expect(resolved).toBe(rootId)

      // 2. Build handoff from grandchild resolves to root content
      const brief = yield* CathorizonHandoff.buildHandoff(grandChildId)
      expect(brief.ok).toBe(true)
      if (!brief.ok) throw new Error(brief.error)

      expect(brief.rootSessionID).toBe(rootId)
      expect(brief.title).toBe("Refactor gateway failover")
      expect(brief.agent).toBe("build")
      expect(brief.model).toEqual({ providerID: "opencode", id: "qwen3-free" })
      expect(brief.stats.hasSummary).toBe(true)
      expect(brief.stats.hasLastThought).toBe(true)
      expect(brief.markdown).toContain("# Session Handoff — Refactor gateway failover")
      expect(brief.markdown).toContain("Implement opt-in failover with strict 404 gate")
      expect(brief.markdown).toContain("## Latest Compaction Summary")
      expect(brief.markdown).toContain("Completed settings schema and context sanitizer.")
      expect(brief.markdown).not.toContain("Pre-compaction turn that should stay omitted")
      expect(brief.markdown).not.toContain("**User:** continue")
      expect(brief.markdown).toContain("**User:** Now wire cooldown persistence to disk.")
      expect(brief.markdown).toContain("Cooldown persistence has been added to cathorizon-gateway-state.json.")
      expect(brief.markdown).toContain("*Tools used:* edit: packages/server/src/gambiarra-local-gateway.ts")
      expect(brief.markdown).toContain("*Shell:* `bun test test/cathorizon-gateway-failover.test.ts`")
      expect(brief.markdown).toContain("*Note:* Checkpoint saved")
      expect(brief.markdown).toContain("## Last Recorded Reasoning")
      expect(brief.markdown).toContain("Need to verify deferred SSE headers before retrying.")

      // Missing session returns clean error
      const missing = yield* CathorizonHandoff.buildHandoff("ses_does_not_exist")
      expect(missing.ok).toBe(false)

      // 3. listRecentSessions excludes archived and orders by time_updated DESC
      const recent = yield* CathorizonHandoff.listRecentSessions(10)
      expect(recent.ok).toBe(true)
      expect(recent.sessions.map((s) => s.id)).toEqual([grandChildId, rootId, childId])
      const rootSummary = recent.sessions.find((s) => s.id === rootId)!
      expect(rootSummary.tokensTotal).toBe(2000)
      expect(rootSummary.messagesCount).toBe(8)

      // 4. Native continuation session creation via Session.Service (zero subprocesses)
      const createdCalls: unknown[] = []
      const syntheticCalls: unknown[] = []
      const newSid = Session.ID.create()

      const mockSessions = {
        create: (input: unknown) => {
          createdCalls.push(input)
          return Effect.succeed({ id: newSid } as any)
        },
        synthetic: (input: unknown) => {
          syntheticCalls.push(input)
          return Effect.succeed({} as any)
        },
      } as unknown as Session.Interface

      const cont = yield* CathorizonHandoff.createContinuationSession(grandChildId, { resume: false }).pipe(
        Effect.provideService(Session.Service, mockSessions),
      )
      expect(cont.ok).toBe(true)
      if (!cont.ok) throw new Error(cont.error)
      expect(cont.newSessionID).toBe(newSid)
      expect(cont.title).toBe("Refactor gateway failover (continued)")
      expect(createdCalls).toHaveLength(1)
      expect(createdCalls[0]).toMatchObject({
        title: "Refactor gateway failover (continued)",
        location: { directory: "/handoff-proj" },
        agent: "build",
        model: { providerID: "opencode", id: "qwen3-free" },
        metadata: { handoffFrom: rootId },
      })
      expect(syntheticCalls).toHaveLength(1)
      expect(syntheticCalls[0]).toMatchObject({
        sessionID: newSid,
        resume: false,
        description: `Session handoff from ${rootId}`,
      })
    }),
  )

  it.effect("enforces FIRST_MAX, SUMMARY_MAX, and THOUGHT_MAX truncation budgets", () =>
    Effect.gen(function* () {
      const { db } = yield* Database.Service
      yield* db
        .insert(ProjectTable)
        .values({ id: Project.ID.global, worktree: AbsolutePath.make("/cap-proj"), sandboxes: [] })
        .onConflictDoNothing()
        .run()
        .pipe(Effect.orDie)

      const sid = Session.ID.create()
      yield* db
        .insert(SessionTable)
        .values({
          id: sid,
          project_id: Project.ID.global,
          slug: sid,
          directory: "/cap-proj",
          title: "Huge session (continued)",
          version: "test",
        })
        .run()
        .pipe(Effect.orDie)

      yield* db
        .insert(SessionMessageTable)
        .values([
          { id: SessionMessage.ID.create(), session_id: sid, type: "user", seq: 1, data: { text: "F".repeat(FIRST_MAX + 1500) } as any },
          {
            id: SessionMessage.ID.create(),
            session_id: sid,
            type: "compaction",
            seq: 2,
            data: { status: "completed", summary: "S".repeat(SUMMARY_MAX + 2000) } as any,
          },
          {
            id: SessionMessage.ID.create(),
            session_id: sid,
            type: "assistant",
            seq: 3,
            data: {
              agent: "build",
              model: { providerID: "opencode", id: "m" },
              content: [{ type: "reasoning", text: "T".repeat(THOUGHT_MAX + 1500) }],
            } as any,
          },
        ])
        .run()
        .pipe(Effect.orDie)

      const res = yield* CathorizonHandoff.buildHandoff(sid)
      expect(res.ok).toBe(true)
      if (!res.ok) throw new Error(res.error)
      expect(res.markdown.length).toBeLessThan(FIRST_MAX + SUMMARY_MAX + THOUGHT_MAX + 1000)
      expect(res.markdown).toContain("…")

      // Continuation numbering increments "(continued)" -> "(continued 2)"
      const mockSessions = {
        create: (input: any) => Effect.succeed({ id: Session.ID.create(), title: input.title } as any),
        synthetic: () => Effect.succeed({} as any),
      } as unknown as Session.Interface
      const cont2 = yield* CathorizonHandoff.createContinuationSession(sid).pipe(
        Effect.provideService(Session.Service, mockSessions),
      )
      expect(cont2.ok).toBe(true)
      if (cont2.ok) expect(cont2.title).toBe("Huge session (continued 2)")
    }),
  )
})
