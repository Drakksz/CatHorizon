// Independent local build: preserve the compatibility API without Discord IPC.
// Optional account OAuth is implemented separately in the Marketplace handler.
import * as LarpcodeSettings from "@opencode/util/larpcode-settings"
import type { DiscordRpcActivityType, DiscordRpcMode } from "@opencode/util/larpcode-discord-rpc"

let currentSessionTitle = "Sessão ativa"

export type DiscordRichPresencePatch = {
  enabled?: boolean
  clientId?: string
  mode?: DiscordRpcMode | string
  activityType?: DiscordRpcActivityType | number
}

export function setDiscordRichPresenceDesktopManaged(_managed: boolean): void {}
export function startDiscordRichPresence(): void {}
export function refreshDiscordRichPresence(): void {}

export function setDiscordRichPresenceSession(title: string | undefined): void {
  currentSessionTitle = title?.trim() || "Sessão ativa"
}

export function setDiscordRichPresenceConfig(_patch: DiscordRichPresencePatch): LarpcodeSettings.Resolved {
  // Do not rewrite any saved preference or provider credential.
  return { ...LarpcodeSettings.resolved(), richPresence: false }
}

export function setDiscordRichPresenceEnabled(_enabled: boolean, _clientId?: string): LarpcodeSettings.Resolved {
  return setDiscordRichPresenceConfig({})
}

export function getDiscordRichPresenceStatus() {
  const settings = LarpcodeSettings.resolved()
  return {
    enabled: false,
    connected: false,
    desktopManaged: false,
    state: "disabled" as const,
    clientId: "",
    sessionTitle: currentSessionTitle,
    mode: settings.richPresenceMode,
    activityType: settings.richPresenceActivityType,
    jbActive: false,
    title: "",
    imageUrl: "",
    activity: null,
  }
}
