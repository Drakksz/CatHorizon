export const DISCORD_RPC_DEFAULT_CLIENT_ID = "1575683780587560970"
export const DISCORD_RPC_TITLE_NORMAL = "Gambiarra Infinite"
export const DISCORD_RPC_TITLE_SEM_CENSURA = "Gambiarra Infinite ( Sem Censura )"
export const DISCORD_RPC_ASSET_DEFAULT = "7caa7c31-a51e-4ec5-a4eb-54cd51dd2e66"
export const DISCORD_RPC_ASSET_SEM_CENSURA = "a6a01b2e-5efd-4f49-be75-02b665dc99b7"
export const DISCORD_RPC_FALLBACK_IMAGE_URL =
  "https://cdn.discordapp.com/icons/1567662787134627840/106be48e8ae5c986f5d837fa4a05e252.webp?size=1280"

export const DISCORD_RPC_BUTTONS = [
  {
    label: "Instalar Programa",
    url: "https://discord.gg/gambiarra",
  },
] as const

export const DISCORD_RPC_MODES = [
  "Vibecoding",
  "Programando",
  "Vibecodando",
  "Desenvolvendo",
  "Codificando",
  "Crackeando",
  "Planejando",
] as const

export type DiscordRpcMode = (typeof DISCORD_RPC_MODES)[number]

/**
 * Discord Desktop IPC (`SET_ACTIVITY`) restricts `type` to `[0, 2, 3, 5]`:
 * Playing (0), Listening (2), Watching (3), Competing (5).
 */
export const DISCORD_RPC_ACTIVITY_TYPES = [0, 2, 3, 5] as const

export type DiscordRpcActivityType = (typeof DISCORD_RPC_ACTIVITY_TYPES)[number]

export function normalizeDiscordRpcMode(value: unknown): DiscordRpcMode {
  if (typeof value !== "string") return DISCORD_RPC_MODES[0]
  const trimmed = value.trim().toLowerCase()
  const matched = DISCORD_RPC_MODES.find((mode) => mode.toLowerCase() === trimmed)
  return matched ?? DISCORD_RPC_MODES[0]
}

export function normalizeDiscordRpcActivityType(value: unknown): DiscordRpcActivityType {
  const numeric = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : NaN
  if (numeric === 0 || numeric === 2 || numeric === 3 || numeric === 5) return numeric
  return 0
}

export type DiscordActivityInput = {
  clientId?: string
  sessionTitle?: string
  mode?: unknown
  activityType?: unknown
  jbActive?: boolean
  startedAtSec: number
}

export function buildDiscordRichPresenceActivity(input: DiscordActivityInput) {
  const mode = normalizeDiscordRpcMode(input.mode)
  const type = normalizeDiscordRpcActivityType(input.activityType)
  const jbActive = input.jbActive === true
  const details = jbActive ? DISCORD_RPC_TITLE_SEM_CENSURA : DISCORD_RPC_TITLE_NORMAL
  const cleanTitle = (input.sessionTitle ?? "").trim() || "Sessão ativa"
  const statePrefix = `${mode} em: `
  const maxSessionChars = Math.max(16, 128 - statePrefix.length)
  const activeClientId = (input.clientId ?? "").trim() || DISCORD_RPC_DEFAULT_CLIENT_ID
  const assetKey = jbActive ? DISCORD_RPC_ASSET_SEM_CENSURA : DISCORD_RPC_ASSET_DEFAULT

  return {
    type,
    status_display_type: 0,
    name: mode,
    details,
    state: `${statePrefix}${cleanTitle.slice(0, maxSessionChars)}`,
    timestamps: { start: input.startedAtSec },
    assets: {
      large_image: activeClientId === DISCORD_RPC_DEFAULT_CLIENT_ID ? assetKey : DISCORD_RPC_FALLBACK_IMAGE_URL,
      large_text: details,
    },
    buttons: DISCORD_RPC_BUTTONS.map((button) => ({ ...button })),
    instance: false,
  }
}
