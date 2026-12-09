import fs from "node:fs"
import path from "node:path"
import { roots } from "#global-roots"
import {
  DISCORD_RPC_ACTIVITY_TYPES,
  DISCORD_RPC_DEFAULT_CLIENT_ID,
  DISCORD_RPC_MODES,
  type DiscordRpcActivityType,
  type DiscordRpcMode,
  normalizeDiscordRpcActivityType,
  normalizeDiscordRpcMode,
} from "./larpcode-discord-rpc.js"

// Persistent LarpCode switches that are not part of OpenCode's config schema.
// Environment variables win when set, so existing launch scripts keep working;
// otherwise the file lets the desktop and TUI change behavior without a
// restart. Missing file means the defaults below.
const FILE = path.join(roots("opencode").data, "larpcode-settings.json")

export type Egress = "warp" | "tor"
/** How hard the Auto JB fast path trims per-request deliberation. */
export type Speed = "off" | "balanced" | "max"

/**
 * How much of the recovery ladder a request is allowed to climb.
 *
 * The ladder has five rungs and each one costs something the previous one did
 * not: a model switch is free, a block rotation spends an address, the fallback
 * provider spends a different service, and patience spends wall-clock time. Which
 * rung is appropriate depends on what the operator is doing, so this is a choice
 * rather than a fixed policy.
 *
 * Ordered from "always answers" to "always tries", because that is the tradeoff
 * an operator is actually making:
 *
 * - `garantido` — every rung, no time limit. Answers whatever it takes, including
 *   waiting hours for a dry shared bucket to refill. Slowest to give up, and the
 *   only mode that will not surface a refusal.
 * - `quase` — every rung, bounded to a long but finite window. Answers in almost
 *   every case, and gives up rather than hanging for a whole working day.
 * - `normal` — the default. Rotates and switches models a few times, then falls
 *   back. Balanced: the common wall is handled, a hard wall is reported.
 * - `ruinzin` — one model switch and the fallback. For a machine that is already
 *   known to be throttled and should not spend addresses on a lost cause.
 * - `ultimoscasos` — the fallback only. Nothing is retried and no address is
 *   spent; use when the free pool is exhausted for the day and only the fallback
 *   provider can answer.
 */
export type Mode = "garantido" | "quase" | "normal" | "ruinzin" | "ultimoscasos"

export type Key =
  | "autoRotate"
  | "freeFallback"
  | "forceTor"
  | "egress"
  | "speed"
  | "mode"
  | "richPresence"
  | "richPresenceMode"
  | "richPresenceActivityType"
export type Source = "env" | "file" | "default"

export type Stored = {
  autoRotate?: boolean
  autoRotateMaxPerHour?: number
  freeFallback?: boolean
  forceTor?: boolean
  egress?: Egress
  speed?: Speed
  mode?: Mode
  marketplaceApiKey?: string
  /** Legacy account fields are preserved on disk but never used for local authorization. */
  accountSessionToken?: string
  accountSiteUrl?: string
  localGatewayEnabled?: boolean
  localGatewayPort?: number
  localGatewayApiKey?: string
  localGatewayModel?: string
  localGatewayFailover?: boolean
  localGatewayCooldownSec?: number
  localGatewayMaxAttempts?: number
  localGatewayContextSanitize?: boolean
  richPresence?: boolean
  richPresenceClientId?: string
  richPresenceMode?: DiscordRpcMode
  richPresenceActivityType?: DiscordRpcActivityType
}

export type Resolved = {
  autoRotate: boolean
  autoRotateMaxPerHour: number
  freeFallback: boolean
  forceTor: boolean
  egress: Egress
  speed: Speed
  mode: Mode
  marketplaceApiKey: string
  /** Compatibility with recovered modules; Discord login stays disabled. */
  accountSessionToken: string
  accountSiteUrl: string
  localGatewayEnabled: boolean
  localGatewayPort: number
  localGatewayApiKey: string
  localGatewayModel: string
  localGatewayFailover: boolean
  localGatewayCooldownSec: number
  localGatewayMaxAttempts: number
  localGatewayContextSanitize: boolean
  richPresence: boolean
  richPresenceClientId: string
  richPresenceMode: DiscordRpcMode
  richPresenceActivityType: DiscordRpcActivityType
}

export type Patch = Partial<Resolved>

export const Defaults: Resolved = {
  autoRotate: true,
  autoRotateMaxPerHour: 30,
  freeFallback: true,
  forceTor: false,
  egress: "warp",
  speed: "balanced",
  mode: "normal",
  marketplaceApiKey: "",
  accountSessionToken: "",
  accountSiteUrl: "",
  localGatewayEnabled: true,
  localGatewayPort: 4199,
  localGatewayApiKey: "",
  localGatewayModel: "",
  localGatewayFailover: false,
  localGatewayCooldownSec: 45,
  localGatewayMaxAttempts: 3,
  localGatewayContextSanitize: false,
  richPresence: true,
  richPresenceClientId: DISCORD_RPC_DEFAULT_CLIENT_ID,
  richPresenceMode: DISCORD_RPC_MODES[0],
  richPresenceActivityType: 0,
}

/** Every mode, in ladder order, for validation and for the settings UI. */
export const Modes: readonly Mode[] = ["garantido", "quase", "normal", "ruinzin", "ultimoscasos"] as const

/** The behaviour each mode selects, resolved into the numbers the retry reads. */
export type ModePolicy = {
  /** Attempts before the ladder is abandoned, or `Infinity` to never abandon it. */
  attempts: number
  /** How long the whole ladder may run, in ms, or `Infinity` for no limit. */
  budgetMs: number
  /** Whether an attempt may move to a different exit block. */
  rotate: boolean
  /** Whether an attempt may move to a different free model. */
  switchModel: boolean
  /** Whether a refusal may be answered by the fallback provider. */
  fallback: boolean
  /** Milliseconds before an attempt is abandoned as hung. */
  timeoutMs: number
  /** One line describing the tradeoff, shown in the settings UI. */
  summary: string
}

const MINUTE = 60_000

/**
 * The ladder, resolved per mode.
 *
 * `garantido` deliberately uses `Infinity` rather than a very large number: the
 * intent is "there is no give-up point", and encoding that as a large constant
 * would make it quietly become false if anything downstream measured it.
 */
export const ModePolicies: Record<Mode, ModePolicy> = {
  garantido: {
    attempts: Infinity,
    budgetMs: Infinity,
    rotate: true,
    switchModel: true,
    fallback: true,
    timeoutMs: 10 * MINUTE,
    summary: "Climbs every rung with no time limit. Answers whatever it takes.",
  },
  quase: {
    // Twelve hours spans a dry afternoon and the UTC reset inside one window.
    attempts: Infinity,
    budgetMs: 12 * 60 * MINUTE,
    rotate: true,
    switchModel: true,
    fallback: true,
    timeoutMs: 10 * MINUTE,
    summary: "Every rung, bounded to twelve hours. Answers in almost every case.",
  },
  normal: {
    attempts: 6,
    budgetMs: 20 * MINUTE,
    rotate: true,
    switchModel: true,
    fallback: true,
    timeoutMs: 5 * MINUTE,
    summary: "Retries a few times, then falls back. Balanced.",
  },
  ruinzin: {
    attempts: 2,
    budgetMs: 3 * MINUTE,
    rotate: false,
    switchModel: true,
    fallback: true,
    timeoutMs: 2 * MINUTE,
    summary: "One model switch and the fallback. Spends no addresses.",
  },
  ultimoscasos: {
    attempts: 0,
    budgetMs: 0,
    rotate: false,
    switchModel: false,
    fallback: true,
    timeoutMs: 2 * MINUTE,
    summary: "Fallback only. Nothing is retried and no address is spent.",
  },
}

/** The resolved policy for the configured mode. */
export function policy(mode: Mode = resolved().mode): ModePolicy {
  return ModePolicies[mode] ?? ModePolicies.normal
}

export function filePath() {
  return FILE
}

function read(): Stored {
  try {
    const value = JSON.parse(fs.readFileSync(FILE, "utf8")) as unknown
    return value && typeof value === "object" ? (value as Stored) : {}
  } catch {
    return {}
  }
}

function write(state: Stored) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true })
  const temp = `${FILE}.${process.pid}.tmp`
  fs.writeFileSync(temp, JSON.stringify(state, null, 2), { encoding: "utf8", mode: 0o600 })
  fs.renameSync(temp, FILE)
}

function envBool(name: string): boolean | undefined {
  const value = process.env[name]?.trim().toLowerCase()
  if (!value) return undefined
  if (["1", "true", "yes", "on"].includes(value)) return true
  if (["0", "false", "no", "off"].includes(value)) return false
  return undefined
}

function envNumber(name: string): number | undefined {
  const value = Number(process.env[name])
  return Number.isFinite(value) && value >= 1 ? Math.floor(value) : undefined
}

function envEgress(name: string): Egress | undefined {
  const value = process.env[name]?.trim().toLowerCase()
  return value === "warp" || value === "tor" ? value : undefined
}

function storedBool(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined
}

function storedNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 1 ? Math.floor(value) : undefined
}

function storedEgress(value: unknown): Egress | undefined {
  return value === "warp" || value === "tor" ? value : undefined
}

function envSpeed(name: string): Speed | undefined {
  const value = process.env[name]?.trim().toLowerCase()
  return value === "off" || value === "balanced" || value === "max" ? value : undefined
}

function storedSpeed(value: unknown): Speed | undefined {
  return value === "off" || value === "balanced" || value === "max" ? value : undefined
}

function envMode(name: string): Mode | undefined {
  const value = process.env[name]?.trim().toLowerCase()
  return Modes.includes(value as Mode) ? (value as Mode) : undefined
}

function storedMode(value: unknown): Mode | undefined {
  return typeof value === "string" && Modes.includes(value as Mode) ? (value as Mode) : undefined
}

function envString(name: string): string | undefined {
  const value = process.env[name]?.trim()
  return value ? value : undefined
}

function storedString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined
}

function storedGatewayApiKey(value: unknown): string | undefined {
  if (typeof value !== "string" || /[\r\n\0]/.test(value)) return undefined
  const key = value.trim()
  return key === "" || (key.length >= 16 && key.length <= 256) ? key : undefined
}

function storedGatewayModel(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length > 256 || /[\u0000-\u001f\u007f-\u009f]/.test(value)) return undefined
  return value.trim()
}

function envBoundedInt(name: string, min: number, max: number): number | undefined {
  const value = Number(process.env[name])
  if (!Number.isFinite(value)) return undefined
  const floored = Math.floor(value)
  return floored >= min && floored <= max ? floored : undefined
}

function storedBoundedInt(value: unknown, min: number, max: number): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined
  const floored = Math.floor(value)
  return floored >= min && floored <= max ? floored : undefined
}

function envRpcMode(name: string): DiscordRpcMode | undefined {
  const raw = envString(name)
  if (!raw) return undefined
  const lower = raw.toLowerCase()
  return DISCORD_RPC_MODES.find((item) => item.toLowerCase() === lower)
}

function storedRpcMode(value: unknown): DiscordRpcMode | undefined {
  if (typeof value !== "string") return undefined
  const lower = value.trim().toLowerCase()
  return DISCORD_RPC_MODES.find((item) => item.toLowerCase() === lower)
}

function envRpcActivityType(name: string): DiscordRpcActivityType | undefined {
  const raw = envString(name)
  if (!raw) return undefined
  const numeric = Number(raw)
  return DISCORD_RPC_ACTIVITY_TYPES.includes(numeric as DiscordRpcActivityType)
    ? (numeric as DiscordRpcActivityType)
    : undefined
}

function storedRpcActivityType(value: unknown): DiscordRpcActivityType | undefined {
  return typeof value === "number" && DISCORD_RPC_ACTIVITY_TYPES.includes(value as DiscordRpcActivityType)
    ? (value as DiscordRpcActivityType)
    : undefined
}

export function resolved(): Resolved {
  const state = read()
  // `egress` is the public choice. `forceTor` stays as a compatibility alias
  // because the bootstrap and Tor dispatcher installed before this setting
  // existed, and older larpcode-settings.json files only carry forceTor.
  const forced = envBool("LARPCODE_FORCE_TOR")
  const egress =
    envEgress("LARPCODE_EGRESS") ??
    (forced === true ? "tor" : forced === false ? "warp" : undefined) ??
    storedEgress(state.egress) ??
    (storedBool(state.forceTor) === true ? "tor" : Defaults.egress)
  return {
    autoRotate: envBool("LARPCODE_AUTO_ROTATE") ?? storedBool(state.autoRotate) ?? Defaults.autoRotate,
    autoRotateMaxPerHour:
      envNumber("LARPCODE_AUTO_ROTATE_MAX_PER_HOUR") ??
      storedNumber(state.autoRotateMaxPerHour) ??
      Defaults.autoRotateMaxPerHour,
    freeFallback: envBool("LARPCODE_FREE_FALLBACK") ?? storedBool(state.freeFallback) ?? Defaults.freeFallback,
    forceTor: egress === "tor",
    egress,
    speed: envSpeed("LARPCODE_SPEED") ?? storedSpeed(state.speed) ?? Defaults.speed,
    mode: envMode("LARPCODE_MODE") ?? storedMode(state.mode) ?? Defaults.mode,
    marketplaceApiKey:
      envString("GAMBIARRA_API_KEY") ?? storedString(state.marketplaceApiKey) ?? Defaults.marketplaceApiKey,
    // Keep the recovered account contract without loading tokens or enabling a login gate.
    accountSessionToken: "",
    accountSiteUrl: "",
    localGatewayEnabled:
      envBool("GAMBIARRA_GATEWAY_ENABLED") ??
      storedBool(state.localGatewayEnabled) ??
      Defaults.localGatewayEnabled,
    localGatewayPort:
      envNumber("GAMBIARRA_GATEWAY_PORT") ?? storedNumber(state.localGatewayPort) ?? Defaults.localGatewayPort,
    localGatewayApiKey: storedGatewayApiKey(state.localGatewayApiKey) ?? Defaults.localGatewayApiKey,
    localGatewayModel: storedGatewayModel(state.localGatewayModel) ?? Defaults.localGatewayModel,
    localGatewayFailover:
      envBool("GAMBIARRA_GATEWAY_FAILOVER") ??
      storedBool(state.localGatewayFailover) ??
      Defaults.localGatewayFailover,
    localGatewayCooldownSec:
      envBoundedInt("GAMBIARRA_GATEWAY_COOLDOWN_SEC", 5, 3600) ??
      storedBoundedInt(state.localGatewayCooldownSec, 5, 3600) ??
      Defaults.localGatewayCooldownSec,
    localGatewayMaxAttempts:
      envBoundedInt("GAMBIARRA_GATEWAY_MAX_ATTEMPTS", 1, 8) ??
      storedBoundedInt(state.localGatewayMaxAttempts, 1, 8) ??
      Defaults.localGatewayMaxAttempts,
    localGatewayContextSanitize:
      envBool("GAMBIARRA_GATEWAY_CONTEXT_SANITIZE") ??
      storedBool(state.localGatewayContextSanitize) ??
      Defaults.localGatewayContextSanitize,
    richPresence: envBool("LARPCODE_RICH_PRESENCE") ?? storedBool(state.richPresence) ?? Defaults.richPresence,
    richPresenceClientId:
      envString("LARPCODE_RICH_PRESENCE_CLIENT_ID") ??
      storedString(state.richPresenceClientId) ??
      Defaults.richPresenceClientId,
    richPresenceMode:
      envRpcMode("LARPCODE_RICH_PRESENCE_MODE") ??
      storedRpcMode(state.richPresenceMode) ??
      Defaults.richPresenceMode,
    richPresenceActivityType:
      envRpcActivityType("LARPCODE_RICH_PRESENCE_TYPE") ??
      storedRpcActivityType(state.richPresenceActivityType) ??
      Defaults.richPresenceActivityType,
  }
}

export function sources(): Record<Key, Source> {
  const state = read()
  const source = (env: string, value: unknown): Source =>
    envBool(env) !== undefined ? "env" : storedBool(value) !== undefined ? "file" : "default"
  const egressSource: Source =
    envEgress("LARPCODE_EGRESS") !== undefined || envBool("LARPCODE_FORCE_TOR") !== undefined
      ? "env"
      : storedEgress(state.egress) !== undefined || storedBool(state.forceTor) !== undefined
        ? "file"
        : "default"
  const speedSource: Source =
    envSpeed("LARPCODE_SPEED") !== undefined ? "env" : storedSpeed(state.speed) !== undefined ? "file" : "default"
  const modeSource: Source =
    envMode("LARPCODE_MODE") !== undefined ? "env" : storedMode(state.mode) !== undefined ? "file" : "default"
  const rpcModeSource: Source =
    envRpcMode("LARPCODE_RICH_PRESENCE_MODE") !== undefined
      ? "env"
      : storedRpcMode(state.richPresenceMode) !== undefined
        ? "file"
        : "default"
  const rpcTypeSource: Source =
    envRpcActivityType("LARPCODE_RICH_PRESENCE_TYPE") !== undefined
      ? "env"
      : storedRpcActivityType(state.richPresenceActivityType) !== undefined
        ? "file"
        : "default"
  return {
    autoRotate: source("LARPCODE_AUTO_ROTATE", state.autoRotate),
    freeFallback: source("LARPCODE_FREE_FALLBACK", state.freeFallback),
    forceTor: egressSource,
    egress: egressSource,
    speed: speedSource,
    mode: modeSource,
    richPresence: source("LARPCODE_RICH_PRESENCE", state.richPresence),
    richPresenceMode: rpcModeSource,
    richPresenceActivityType: rpcTypeSource,
  }
}

export function set(patch: Patch): Resolved {
  const current = read()
  const next: Stored = { ...current }
  if (patch.autoRotate !== undefined) next.autoRotate = Boolean(patch.autoRotate)
  if (patch.freeFallback !== undefined) next.freeFallback = Boolean(patch.freeFallback)
  if (patch.egress !== undefined) {
    if (patch.egress !== "warp" && patch.egress !== "tor") throw new Error("egress must be warp or tor")
    next.egress = patch.egress
    next.forceTor = patch.egress === "tor"
  } else if (patch.forceTor !== undefined) {
    next.forceTor = Boolean(patch.forceTor)
    next.egress = patch.forceTor ? "tor" : "warp"
  }
  if (patch.autoRotateMaxPerHour !== undefined) {
    const value = Number(patch.autoRotateMaxPerHour)
    if (!Number.isFinite(value) || value < 1) throw new Error("autoRotateMaxPerHour must be at least 1")
    next.autoRotateMaxPerHour = Math.floor(value)
  }
  if (patch.speed !== undefined) {
    if (patch.speed !== "off" && patch.speed !== "balanced" && patch.speed !== "max")
      throw new Error("speed must be off, balanced or max")
    next.speed = patch.speed
  }
  if (patch.mode !== undefined) {
    if (!Modes.includes(patch.mode)) throw new Error(`mode must be one of ${Modes.join(", ")}`)
    next.mode = patch.mode
  }
  if (patch.marketplaceApiKey !== undefined) {
    const trimmed = String(patch.marketplaceApiKey).trim()
    if (trimmed) next.marketplaceApiKey = trimmed
    else delete next.marketplaceApiKey
  }
  if (patch.localGatewayEnabled !== undefined) {
    next.localGatewayEnabled = Boolean(patch.localGatewayEnabled)
  }
  if (patch.localGatewayPort !== undefined) {
    const port = Number(patch.localGatewayPort)
    if (!Number.isFinite(port) || port < 1024 || port > 65535) {
      throw new Error("localGatewayPort must be between 1024 and 65535")
    }
    next.localGatewayPort = Math.floor(port)
  }
  if (patch.localGatewayApiKey !== undefined) {
    const key = storedGatewayApiKey(patch.localGatewayApiKey)
    if (key === undefined) throw new Error("localGatewayApiKey must be empty or 16 to 256 characters without CR, LF or NUL")
    next.localGatewayApiKey = key
  }
  if (patch.localGatewayModel !== undefined) {
    const model = storedGatewayModel(patch.localGatewayModel)
    if (model === undefined) throw new Error("localGatewayModel must be at most 256 characters without control characters")
    next.localGatewayModel = model
  }
  if (patch.localGatewayFailover !== undefined) {
    if (typeof patch.localGatewayFailover !== "boolean") {
      throw new Error("localGatewayFailover must be a boolean")
    }
    next.localGatewayFailover = patch.localGatewayFailover
  }
  if (patch.localGatewayCooldownSec !== undefined) {
    const sec = storedBoundedInt(patch.localGatewayCooldownSec, 5, 3600)
    if (sec === undefined) throw new Error("localGatewayCooldownSec must be between 5 and 3600")
    next.localGatewayCooldownSec = sec
  }
  if (patch.localGatewayMaxAttempts !== undefined) {
    const attempts = storedBoundedInt(patch.localGatewayMaxAttempts, 1, 8)
    if (attempts === undefined) throw new Error("localGatewayMaxAttempts must be between 1 and 8")
    next.localGatewayMaxAttempts = attempts
  }
  if (patch.localGatewayContextSanitize !== undefined) {
    if (typeof patch.localGatewayContextSanitize !== "boolean") {
      throw new Error("localGatewayContextSanitize must be a boolean")
    }
    next.localGatewayContextSanitize = patch.localGatewayContextSanitize
  }
  if (patch.richPresence !== undefined) {
    next.richPresence = Boolean(patch.richPresence)
  }
  if (patch.richPresenceClientId !== undefined) {
    const trimmed = String(patch.richPresenceClientId).trim()
    if (trimmed) next.richPresenceClientId = trimmed
    else delete next.richPresenceClientId
  }
  if (patch.richPresenceMode !== undefined) {
    next.richPresenceMode = normalizeDiscordRpcMode(patch.richPresenceMode)
  }
  if (patch.richPresenceActivityType !== undefined) {
    next.richPresenceActivityType = normalizeDiscordRpcActivityType(patch.richPresenceActivityType)
  }
  write(next)
  return resolved()
}
