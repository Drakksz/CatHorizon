import { describe, expect } from "bun:test"
import { Database } from "@opencode/core/database/database"
import { AppNodeBuilder } from "@opencode/core/effect/app-node-builder"
import { Project } from "@opencode/core/project"
import { ProjectTable } from "@opencode/core/project/sql"
import { AbsolutePath } from "@opencode/core/schema"
import { Session } from "@opencode/core/session"
import { SessionMessage } from "@opencode/core/session/message"
import { SessionMessageTable, SessionTable } from "@opencode/core/session/sql"
import { LayerNode } from "@opencode/util/effect/layer-node"
import { Effect } from "effect"
import { CathorizonUsageAnalytics } from "../src/cathorizon-usage-analytics"
import { testEffect } from "./lib/effect"

const it = testEffect(AppNodeBuilder.build(LayerNode.group([Database.node])))

const DAY_MS = 86_400_000
// Fixed UTC anchor: 2026-06-15T12:00:00.000Z
const ANCHOR_MS = Date.UTC(2026, 5, 15, 12, 0, 0)

function makeAssistantRow(input: {
  sessionID: Session.ID
  seq: number
  createdMs: number
  firstTokenMs?: number
  completedMs?: number
  providerID: string
  modelID: string
  tokens: { input: number; output: number; reasoning: number; cacheRead: number; cacheWrite: number }
}) {
  return {
    id: SessionMessage.ID.create(),
    session_id: input.sessionID,
    type: "assistant" as const,
    seq: input.seq,
    time_created: input.createdMs,
    time_updated: input.completedMs ?? input.createdMs,
    data: {
      agent: "build",
      model: { providerID: input.providerID, id: input.modelID },
      content: [],
      tokens: {
        input: input.tokens.input,
        output: input.tokens.output,
        reasoning: input.tokens.reasoning,
        cache: { read: input.tokens.cacheRead, write: input.tokens.cacheWrite },
      },
      time: {
        created: input.createdMs,
        ...(input.firstTokenMs !== undefined ? { firstToken: input.firstTokenMs } : {}),
        ...(input.completedMs !== undefined ? { completed: input.completedMs } : {}),
      },
    } as any,
  }
}

describe("CathorizonUsageAnalytics", () => {
  it.effect("aggregates totals, streaks, 84-day heatmap, TPS/TTFT, models, and excludes pre-fork messages", () =>
    Effect.gen(function* () {
      const { db } = yield* Database.Service
      yield* db
        .insert(ProjectTable)
        .values({ id: Project.ID.global, worktree: AbsolutePath.make("/analytics-proj"), sandboxes: [] })
        .onConflictDoNothing()
        .run()
        .pipe(Effect.orDie)

      const mainSession = Session.ID.create()
      const forkedSession = Session.ID.create()

      yield* db
        .insert(SessionTable)
        .values([
          {
            id: mainSession,
            project_id: Project.ID.global,
            slug: mainSession,
            directory: "/analytics-proj",
            title: "Main analytics session",
            version: "test",
            time_created: ANCHOR_MS - 15 * DAY_MS,
            time_updated: ANCHOR_MS,
          },
          {
            id: forkedSession,
            project_id: Project.ID.global,
            slug: forkedSession,
            fork_session_id: mainSession,
            directory: "/analytics-proj",
            title: "Forked session",
            version: "test",
            time_created: ANCHOR_MS - 1 * DAY_MS,
            time_updated: ANCHOR_MS,
          },
        ])
        .run()
        .pipe(Effect.orDie)

      // 3-day historical streak: days -10, -9, -8
      // 2-day current streak: days -1, 0
      const rows = [
        // Day -10: 1000 total
        makeAssistantRow({
          sessionID: mainSession,
          seq: 1,
          createdMs: ANCHOR_MS - 10 * DAY_MS,
          firstTokenMs: ANCHOR_MS - 10 * DAY_MS + 500,
          completedMs: ANCHOR_MS - 10 * DAY_MS + 2500, // 2s generation -> (200+0)/2 = 100 tps
          providerID: "opencode",
          modelID: "qwen3-free",
          tokens: { input: 600, output: 200, reasoning: 0, cacheRead: 200, cacheWrite: 0 },
        }),
        // Day -9: 2000 total
        makeAssistantRow({
          sessionID: mainSession,
          seq: 2,
          createdMs: ANCHOR_MS - 9 * DAY_MS,
          providerID: "opencode",
          modelID: "qwen3-free",
          tokens: { input: 1000, output: 500, reasoning: 100, cacheRead: 300, cacheWrite: 100 },
        }),
        // Day -8: 3000 total
        makeAssistantRow({
          sessionID: mainSession,
          seq: 3,
          createdMs: ANCHOR_MS - 8 * DAY_MS,
          providerID: "ovhcloud",
          modelID: "deepseek-r1",
          tokens: { input: 1400, output: 800, reasoning: 200, cacheRead: 600, cacheWrite: 0 },
        }),
        // Day -1: 4000 total
        makeAssistantRow({
          sessionID: mainSession,
          seq: 4,
          createdMs: ANCHOR_MS - 1 * DAY_MS,
          firstTokenMs: ANCHOR_MS - 1 * DAY_MS + 1500,
          completedMs: ANCHOR_MS - 1 * DAY_MS + 5500, // 4s -> (1000+200)/4 = 300 tps
          providerID: "ovhcloud",
          modelID: "deepseek-r1",
          tokens: { input: 1800, output: 1000, reasoning: 200, cacheRead: 900, cacheWrite: 100 },
        }),
        // Day 0 (today): 10000 total (peak day -> level 4)
        makeAssistantRow({
          sessionID: forkedSession,
          seq: 1,
          createdMs: ANCHOR_MS,
          providerID: "opencode",
          modelID: "qwen3-free",
          tokens: { input: 4000, output: 2000, reasoning: 500, cacheRead: 3000, cacheWrite: 500 },
        }),
        // Pre-fork copied message in forkedSession (time_created < forkedSession.time_created) -> MUST BE IGNORED
        makeAssistantRow({
          sessionID: forkedSession,
          seq: 2,
          createdMs: ANCHOR_MS - 5 * DAY_MS,
          providerID: "opencode",
          modelID: "should-be-ignored",
          tokens: { input: 999_999, output: 0, reasoning: 0, cacheRead: 0, cacheWrite: 0 },
        }),
      ]

      yield* db.insert(SessionMessageTable).values(rows).run().pipe(Effect.orDie)

      const analytics = yield* CathorizonUsageAnalytics.get({
        days: 84,
        timezone: "UTC",
        nowMs: ANCHOR_MS,
        force: true,
      })

      expect(analytics.ok).toBe(true)
      expect(analytics.days).toBe(84)
      expect(analytics.totals).toEqual({
        input: 8800,
        output: 4500,
        reasoning: 1000,
        cacheRead: 5000,
        cacheWrite: 700,
        total: 20_000,
        messages: 5,
        sessions: 2,
        books: 0.1, // round1((8800 + 4500 + 1000) / 120_000) = 0.1
        cacheHitPct: 36.2, // round1(5000 / (8800 + 5000) * 100)
        avgTps: 200, // mean(100, 300)
        avgTtftMs: 1000, // mean(500, 1500)
        todayTokens: 10_000,
        weekTokens: 14_000, // Day -1 (4000) + Day 0 (10000)
      })

      expect(analytics.streak).toEqual({
        current: 2,
        best: 3,
        activeDays: 5,
      })

      expect(analytics.heatmap).toHaveLength(84)
      expect(analytics.heatmap.at(-1)).toEqual({
        date: "2026-06-15",
        tokens: 10_000,
        messages: 1,
        level: 4,
      })
      expect(analytics.heatmap.at(-2)).toEqual({
        date: "2026-06-14",
        tokens: 4_000,
        messages: 1,
        level: 2, // 4000 / 10000 = 0.40 -> level 2
      })
      expect(analytics.heatmap.at(-3)).toEqual({
        date: "2026-06-13",
        tokens: 0,
        messages: 0,
        level: 0,
      })

      expect(analytics.models).toHaveLength(2)
      expect(analytics.models[0]).toMatchObject({
        id: "qwen3-free",
        provider: "opencode",
        total: 13_000,
        messages: 3,
        pct: 65,
        avgTps: 100,
      })
      expect(analytics.models[1]).toMatchObject({
        id: "deepseek-r1",
        provider: "ovhcloud",
        total: 7_000,
        messages: 2,
        pct: 35,
        avgTps: 300,
      })
    }),
  )

  it.effect("caches default queries for 15s and refreshes when force: true is passed", () =>
    Effect.gen(function* () {
      const { db } = yield* Database.Service
      yield* db
        .insert(ProjectTable)
        .values({ id: Project.ID.global, worktree: AbsolutePath.make("/cache-proj"), sandboxes: [] })
        .onConflictDoNothing()
        .run()
        .pipe(Effect.orDie)

      const sid = Session.ID.create()
      const now = Date.now()
      yield* db
        .insert(SessionTable)
        .values({
          id: sid,
          project_id: Project.ID.global,
          slug: sid,
          directory: "/cache-proj",
          title: "Cache test",
          version: "test",
          time_created: now - 1000,
          time_updated: now,
        })
        .run()
        .pipe(Effect.orDie)

      const first = yield* CathorizonUsageAnalytics.get({ days: 14, timezone: "UTC" })
      expect(first.totals.total).toBe(0)
      expect(first.heatmap).toHaveLength(14)

      yield* db
        .insert(SessionMessageTable)
        .values(
          makeAssistantRow({
            sessionID: sid,
            seq: 1,
            createdMs: now,
            providerID: "opencode",
            modelID: "m1",
            tokens: { input: 500, output: 500, reasoning: 0, cacheRead: 0, cacheWrite: 0 },
          }),
        )
        .run()
        .pipe(Effect.orDie)

      // Cached without force
      const cached = yield* CathorizonUsageAnalytics.get({ days: 14, timezone: "UTC" })
      expect(cached.totals.total).toBe(0)

      // Bypassed with force: true
      const refreshed = yield* CathorizonUsageAnalytics.get({ days: 14, timezone: "UTC", force: true })
      expect(refreshed.totals.total).toBe(1000)
      expect(refreshed.totals.messages).toBe(1)
    }),
  )
})
