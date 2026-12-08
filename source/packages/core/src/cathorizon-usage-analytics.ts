export * as CathorizonUsageAnalytics from "./cathorizon-usage-analytics.js"

import { sql } from "drizzle-orm"
import { Effect } from "effect"
import { Database } from "./database/database.js"
import { LarpcodeFast } from "./larpcode-fast.js"
import { SessionMessageTable, SessionTable } from "./session/sql.js"

/**
 * Read-only usage analytics and 84-day activity heatmap computed directly from
 * CatHorizon's SQLite `session_v2` and `session_message` tables via Drizzle.
 */

export type UsageHeatmapDay = {
  date: string
  tokens: number
  messages: number
  level: 0 | 1 | 2 | 3 | 4
}

export type UsageModelEntry = {
  id: string
  provider: string
  input: number
  output: number
  reasoning: number
  total: number
  messages: number
  pct: number
  avgTps: number
  cacheHitPct: number
}

export type UsageAnalyticsResult = {
  ok: true
  days: number
  totals: {
    input: number
    output: number
    reasoning: number
    cacheRead: number
    cacheWrite: number
    total: number
    messages: number
    sessions: number
    books: number
    cacheHitPct: number
    avgTps: number
    avgTtftMs: number
    todayTokens: number
    weekTokens: number
  }
  streak: {
    current: number
    best: number
    activeDays: number
  }
  heatmap: UsageHeatmapDay[]
  models: UsageModelEntry[]
}

export type UsageAnalyticsOptions = {
  days?: number
  timezone?: string
  force?: boolean
  nowMs?: number
}

type AssistantAnalyticsRow = {
  timeCreated: number | null
  dataCreated: number | null
  firstToken: number | null
  streamed: number | null
  completed: number | null
  providerID: string | null
  modelID: string | null
  input: number | null
  output: number | null
  reasoning: number | null
  cacheRead: number | null
  cacheWrite: number | null
}

const CACHE_TTL_MS = 15_000
const cacheByDb = new WeakMap<object, Map<string, { at: number; data: UsageAnalyticsResult }>>()

export function clearCache(): void {
  /* WeakMap entries are scoped per db instance; callers can pass force: true */
}

function resolveTimezone(requested?: string): string {
  const candidate = requested?.trim() || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: candidate })
    return candidate
  } catch {
    return "UTC"
  }
}

function makeDateFormatter(timezone: string): (ms: number) => string {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
  return (ms: number) => {
    const parts = Object.fromEntries(fmt.formatToParts(ms).map((p) => [p.type, p.value]))
    return `${parts.year}-${parts.month}-${parts.day}`
  }
}

function parseIsoDayOrdinal(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number)
  return Math.floor(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1) / 86_400_000)
}

function formatOrdinalIso(ordinal: number): string {
  const dt = new Date(ordinal * 86_400_000)
  const y = dt.getUTCFullYear()
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0")
  const d = String(dt.getUTCDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

function normalizeEpochMs(raw: number | null | undefined): number {
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw <= 0) return 0
  // Handle seconds vs milliseconds defensively
  return raw < 1e11 ? raw * 1000 : raw
}

function toSafeInt(value: number | null | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return 0
  return Math.floor(value)
}

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

export const get = Effect.fn("CathorizonUsageAnalytics.get")(function* (options: UsageAnalyticsOptions = {}) {
  const { db } = yield* Database.Service
  const days = Math.max(7, Math.min(365, Math.floor(options.days ?? 84) || 84))
  const timezone = resolveTimezone(options.timezone)
  const nowMs = options.nowMs ?? Date.now()
  const cacheKey = `${days}:${timezone}`

  if (!options.force && options.nowMs === undefined) {
    const dbCache = cacheByDb.get(db as object)
    const cached = dbCache?.get(cacheKey)
    if (cached && nowMs - cached.at < CACHE_TTL_MS) {
      return cached.data
    }
  }

  const sessionCountRow = yield* db
    .get<{ count: number }>(sql`SELECT COUNT(*) AS count FROM ${SessionTable}`)
    .pipe(Effect.orDie)
  const sessionsCount = toSafeInt(sessionCountRow?.count)

  const rows = yield* db
    .all<AssistantAnalyticsRow>(
      sql`
        SELECT
          message.time_created AS timeCreated,
          json_extract(message.data, '$.time.created') AS dataCreated,
          json_extract(message.data, '$.time.firstToken') AS firstToken,
          json_extract(message.data, '$.time.streamed') AS streamed,
          json_extract(message.data, '$.time.completed') AS completed,
          json_extract(message.data, '$.model.providerID') AS providerID,
          json_extract(message.data, '$.model.id') AS modelID,
          json_extract(message.data, '$.tokens.input') AS input,
          json_extract(message.data, '$.tokens.output') AS output,
          json_extract(message.data, '$.tokens.reasoning') AS reasoning,
          json_extract(message.data, '$.tokens.cache.read') AS cacheRead,
          json_extract(message.data, '$.tokens.cache.write') AS cacheWrite
        FROM ${SessionMessageTable} AS message
        JOIN ${SessionTable} AS session ON session.id = message.session_id
        WHERE message.type = 'assistant'
          AND (session.fork_session_id IS NULL OR message.time_created >= session.time_created)
      `,
    )
    .pipe(Effect.orDie)

  const dateOf = makeDateFormatter(timezone)
  const todayIso = dateOf(nowMs)
  const todayOrdinal = parseIsoDayOrdinal(todayIso)
  const weekCutoffOrdinal = todayOrdinal - 6

  let totIn = 0
  let totOut = 0
  let totReas = 0
  let totCr = 0
  let totCw = 0
  let totMsgs = 0
  let todayTokens = 0
  let weekTokens = 0
  let tpsSum = 0
  let tpsCnt = 0
  let ttftSum = 0
  let ttftCnt = 0

  const byDay = new Map<string, { tokens: number; messages: number }>()
  type ModelBucket = {
    id: string
    provider: string
    input: number
    output: number
    reasoning: number
    cacheRead: number
    cacheWrite: number
    total: number
    messages: number
    tpsSum: number
    tpsCnt: number
  }
  const byModel = new Map<string, ModelBucket>()

  for (const row of rows) {
    const tIn = toSafeInt(row.input)
    const tOut = toSafeInt(row.output)
    const tReas = toSafeInt(row.reasoning)
    const tCr = toSafeInt(row.cacheRead)
    const tCw = toSafeInt(row.cacheWrite)
    const msgTotal = tIn + tOut + tReas + tCr + tCw
    if (msgTotal <= 0) continue

    totIn += tIn
    totOut += tOut
    totReas += tReas
    totCr += tCr
    totCw += tCw
    totMsgs += 1

    const createdMs = normalizeEpochMs(row.dataCreated) || normalizeEpochMs(row.timeCreated)
    const firstTokenMs = normalizeEpochMs(row.firstToken)
    const doneMs = normalizeEpochMs(row.completed) || normalizeEpochMs(row.streamed)

    let msgTps = 0
    if (firstTokenMs > 0 && doneMs > firstTokenMs && tOut + tReas > 0) {
      const durSec = (doneMs - firstTokenMs) / 1000
      if (durSec >= 0.05 && durSec <= 600) {
        const candidate = (tOut + tReas) / durSec
        if (candidate <= 2500) {
          msgTps = candidate
          tpsSum += candidate
          tpsCnt += 1
        }
      }
    }
    if (createdMs > 0 && firstTokenMs > createdMs) {
      const ttft = firstTokenMs - createdMs
      if (ttft >= 10 && ttft <= 120_000) {
        ttftSum += ttft
        ttftCnt += 1
      }
    }

    if (createdMs > 0) {
      const iso = dateOf(createdMs)
      const ordinal = parseIsoDayOrdinal(iso)
      const slot = byDay.get(iso)
      if (slot) {
        slot.tokens += msgTotal
        slot.messages += 1
      } else {
        byDay.set(iso, { tokens: msgTotal, messages: 1 })
      }
      if (ordinal === todayOrdinal) todayTokens += msgTotal
      if (ordinal >= weekCutoffOrdinal && ordinal <= todayOrdinal) weekTokens += msgTotal
    }

    const mId = (typeof row.modelID === "string" && row.modelID.trim()) || "unknown"
    const mProv = (typeof row.providerID === "string" && row.providerID.trim()) || ""
    const mKey = mProv ? `${mProv}/${mId}` : mId
    let mSlot = byModel.get(mKey)
    if (!mSlot) {
      mSlot = {
        id: mId,
        provider: mProv,
        input: 0,
        output: 0,
        reasoning: 0,
        cacheRead: 0,
        cacheWrite: 0,
        total: 0,
        messages: 0,
        tpsSum: 0,
        tpsCnt: 0,
      }
      byModel.set(mKey, mSlot)
    }
    mSlot.input += tIn
    mSlot.output += tOut
    mSlot.reasoning += tReas
    mSlot.cacheRead += tCr
    mSlot.cacheWrite += tCw
    mSlot.total += msgTotal
    mSlot.messages += 1
    if (msgTps > 0) {
      mSlot.tpsSum += msgTps
      mSlot.tpsCnt += 1
    }
  }

  // Fallback TPS from live LarpcodeFast samples (approx 4 chars/token) when DB timestamps lacked firstToken
  let avgTps = tpsCnt > 0 ? round1(tpsSum / tpsCnt) : 0
  if (avgTps === 0) {
    const fastSamples = LarpcodeFast.samples()
    if (fastSamples.length > 0) {
      const avgCharsPerSec = fastSamples.reduce((s, item) => s + item.rate, 0) / fastSamples.length
      avgTps = round1(avgCharsPerSec / 4)
    }
  }

  const grandTotal = totIn + totOut + totReas + totCr + totCw
  const cacheDenom = totIn + totCr
  const cacheHitPct = cacheDenom > 0 ? round1((totCr / cacheDenom) * 100) : 0
  const avgTtftMs = ttftCnt > 0 ? Math.round(ttftSum / ttftCnt) : 0
  const books = round1((totIn + totOut + totReas) / 120_000)

  // Dense N-day heatmap ending today
  const rawHeatmap: Array<{ date: string; tokens: number; messages: number }> = []
  let maxDayTokens = 0
  for (let offset = days - 1; offset >= 0; offset--) {
    const iso = formatOrdinalIso(todayOrdinal - offset)
    const slot = byDay.get(iso)
    const tokens = slot?.tokens ?? 0
    const messages = slot?.messages ?? 0
    if (tokens > maxDayTokens) maxDayTokens = tokens
    rawHeatmap.push({ date: iso, tokens, messages })
  }

  const heatmap: UsageHeatmapDay[] = rawHeatmap.map(({ date, tokens, messages }) => {
    let level: 0 | 1 | 2 | 3 | 4 = 0
    if (tokens > 0 && maxDayTokens > 0) {
      const ratio = tokens / maxDayTokens
      level = ratio < 0.22 ? 1 : ratio < 0.48 ? 2 : ratio < 0.76 ? 3 : 4
    }
    return { date, tokens, messages, level }
  })

  // Streaks across all recorded active days
  const activeOrdinals = [...byDay.entries()]
    .filter(([, v]) => v.tokens > 0)
    .map(([iso]) => parseIsoDayOrdinal(iso))
    .sort((a, b) => a - b)
  const activeSet = new Set(activeOrdinals)

  let bestStreak = 0
  let curRun = 0
  let prevOrd: number | undefined
  for (const ord of activeOrdinals) {
    curRun = prevOrd !== undefined && ord - prevOrd === 1 ? curRun + 1 : 1
    if (curRun > bestStreak) bestStreak = curRun
    prevOrd = ord
  }

  let currentStreak = 0
  let probe = activeSet.has(todayOrdinal) ? todayOrdinal : todayOrdinal - 1
  while (activeSet.has(probe)) {
    currentStreak += 1
    probe -= 1
  }

  const models: UsageModelEntry[] = [...byModel.values()]
    .sort((a, b) => b.total - a.total)
    .slice(0, 12)
    .map((m) => {
      const denom = m.input + m.cacheRead
      return {
        id: m.id,
        provider: m.provider,
        input: m.input,
        output: m.output,
        reasoning: m.reasoning,
        total: m.total,
        messages: m.messages,
        pct: grandTotal > 0 ? round1((m.total / grandTotal) * 100) : 0,
        avgTps: m.tpsCnt > 0 ? round1(m.tpsSum / m.tpsCnt) : 0,
        cacheHitPct: denom > 0 ? round1((m.cacheRead / denom) * 100) : 0,
      }
    })

  const result: UsageAnalyticsResult = {
    ok: true,
    days,
    totals: {
      input: totIn,
      output: totOut,
      reasoning: totReas,
      cacheRead: totCr,
      cacheWrite: totCw,
      total: grandTotal,
      messages: totMsgs,
      sessions: sessionsCount,
      books,
      cacheHitPct,
      avgTps,
      avgTtftMs,
      todayTokens,
      weekTokens,
    },
    streak: {
      current: currentStreak,
      best: bestStreak,
      activeDays: activeOrdinals.length,
    },
    heatmap,
    models,
  }

  if (options.nowMs === undefined) {
    let dbCache = cacheByDb.get(db as object)
    if (!dbCache) {
      dbCache = new Map()
      cacheByDb.set(db as object, dbCache)
    }
    dbCache.set(cacheKey, { at: nowMs, data: result })
  }

  return result
})
