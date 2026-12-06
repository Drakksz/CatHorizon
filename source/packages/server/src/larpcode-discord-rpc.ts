import { randomUUID } from "node:crypto"
import net from "node:net"
import path from "node:path"
import { LarpcodeAbliterated } from "@opencode/core/larpcode-abliterated"
import {
  buildDiscordRichPresenceActivity,
  DISCORD_RPC_ASSET_DEFAULT,
  DISCORD_RPC_DEFAULT_CLIENT_ID,
  DISCORD_RPC_FALLBACK_IMAGE_URL,
  DISCORD_RPC_TITLE_NORMAL,
  DISCORD_RPC_TITLE_SEM_CENSURA,
  normalizeDiscordRpcActivityType,
  normalizeDiscordRpcMode,
  type DiscordRpcActivityType,
  type DiscordRpcMode,
} from "@opencode/util/larpcode-discord-rpc"
import * as LarpcodeSettings from "@opencode/util/larpcode-settings"

let socket: net.Socket | undefined
let handshakeDone = false
let connecting = false
let reconnectTimer: ReturnType<typeof setTimeout> | undefined
let heartbeatTimer: ReturnType<typeof setInterval> | undefined
let currentSessionTitle = "Sessão ativa"
let lastDiscordError: string | undefined
let desktopManaged = process.env.LARPCODE_DESKTOP_MANAGES_RPC === "1"
const startedAtSec = Math.floor(Date.now() / 1000)

function rpcPid(): number {
  const desktopPid = Number(process.env.LARPCODE_DESKTOP_PID)
  return Number.isFinite(desktopPid) && desktopPid > 0 ? desktopPid : process.pid
}

function ensureHeartbeat(): void {
  if (heartbeatTimer) return
  heartbeatTimer = setInterval(() => {
    if (socket && handshakeDone && LarpcodeSettings.resolved().richPresence) sendActivity()
  }, 30_000)
  heartbeatTimer.unref?.()
}

function ipcCandidates(): string[] {
  if (process.platform === "win32") {
    return Array.from({ length: 10 }, (_, i) => `\\\\.\\pipe\\discord-ipc-${i}`)
  }
  const base =
    process.env.XDG_RUNTIME_DIR || process.env.TMPDIR || process.env.TMP || process.env.TEMP || "/tmp"
  return Array.from({ length: 10 }, (_, i) => path.join(base, `discord-ipc-${i}`))
}

function encodeFrame(opcode: number, payload: unknown): Buffer {
  const json = Buffer.from(JSON.stringify(payload), "utf8")
  const frame = Buffer.allocUnsafe(8 + json.length)
  frame.writeInt32LE(opcode, 0)
  frame.writeInt32LE(json.length, 4)
  json.copy(frame, 8)
  return frame
}

function sendActivity(): void {
  if (!socket || !handshakeDone) return
  const settings = LarpcodeSettings.resolved()
  const jbActive = LarpcodeAbliterated.enabled()
  const activity =
    !desktopManaged && settings.richPresence
      ? buildDiscordRichPresenceActivity({
          clientId: settings.richPresenceClientId,
          sessionTitle: currentSessionTitle,
          mode: settings.richPresenceMode,
          activityType: settings.richPresenceActivityType,
          jbActive,
          startedAtSec,
        })
      : null

  try {
    socket.write(
      encodeFrame(1, {
        cmd: "SET_ACTIVITY",
        args: {
          pid: rpcPid(),
          activity,
        },
        nonce: randomUUID(),
      }),
    )
  } catch {
    disconnect()
  }
}

function disconnect(): void {
  handshakeDone = false
  connecting = false
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer)
    heartbeatTimer = undefined
  }
  if (socket) {
    try {
      socket.destroy()
    } catch {
      /* ignore */
    }
    socket = undefined
  }
}

function scheduleReconnect(): void {
  if (reconnectTimer) return
  if (!LarpcodeSettings.resolved().richPresence) return
  reconnectTimer = setTimeout(() => {
    reconnectTimer = undefined
    void connectAndSync()
  }, 5_000)
  reconnectTimer.unref?.()
}

function tryPipe(pipePath: string, clientId: string): Promise<net.Socket | undefined> {
  return new Promise((resolve) => {
    const sock = net.connect(pipePath)
    let settled = false
    const fail = () => {
      if (settled) return
      settled = true
      sock.destroy()
      resolve(undefined)
    }
    sock.setTimeout(1500)
    sock.once("error", fail)
    sock.once("timeout", fail)
    sock.once("connect", () => {
      if (settled) return
      settled = true
      sock.setTimeout(0)
      sock.write(encodeFrame(0, { v: 1, client_id: clientId }))
      resolve(sock)
    })
  })
}

async function connectAndSync(): Promise<void> {
  const settings = LarpcodeSettings.resolved()
  if (desktopManaged || !settings.richPresence) {
    if (socket && handshakeDone) sendActivity()
    disconnect()
    return
  }
  if (socket && handshakeDone) {
    sendActivity()
    return
  }
  if (connecting) return
  connecting = true

  try {
    const clientId = settings.richPresenceClientId || DISCORD_RPC_DEFAULT_CLIENT_ID
    for (const candidate of ipcCandidates()) {
      const sock = await tryPipe(candidate, clientId)
      if (!sock) continue
      socket = sock
      sock.on("data", (buf) => {
        if (buf.length >= 8) {
          try {
            const txt = buf.subarray(8).toString("utf8")
            const parsed = JSON.parse(txt) as { evt?: string; data?: { message?: string } }
            if (parsed.evt === "ERROR") {
              lastDiscordError = parsed.data?.message ?? txt.slice(0, 200)
            } else {
              lastDiscordError = undefined
            }
          } catch {
            /* ignore partial frame */
          }
        }
        if (!handshakeDone && buf.length >= 8) {
          handshakeDone = true
          sendActivity()
          ensureHeartbeat()
        }
      })
      sock.on("close", () => {
        disconnect()
        scheduleReconnect()
      })
      sock.on("error", () => {
        disconnect()
        scheduleReconnect()
      })
      // Fallback if Discord responds without triggering READY before next tick.
      setTimeout(() => {
        if (socket === sock && !handshakeDone) {
          handshakeDone = true
          sendActivity()
          ensureHeartbeat()
        }
      }, 400).unref?.()
      connecting = false
      return
    }
  } finally {
    connecting = false
  }
  scheduleReconnect()
}

export function setDiscordRichPresenceDesktopManaged(managed: boolean): void {
  desktopManaged = managed
  if (managed) {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer)
      reconnectTimer = undefined
    }
    if (socket && handshakeDone) {
      try {
        socket.write(
          encodeFrame(1, {
            cmd: "SET_ACTIVITY",
            args: { pid: rpcPid(), activity: null },
            nonce: randomUUID(),
          }),
        )
      } catch {
        /* ignore */
      }
    }
    disconnect()
    return
  }
  if (LarpcodeSettings.resolved().richPresence) void connectAndSync()
}

export function startDiscordRichPresence(): void {
  if (desktopManaged || !LarpcodeSettings.resolved().richPresence) return
  void connectAndSync()
}

export function setDiscordRichPresenceSession(title: string | undefined): void {
  const clean = (title ?? "").trim()
  currentSessionTitle = clean || "Sessão ativa"
  if (desktopManaged || !LarpcodeSettings.resolved().richPresence) return
  if (socket && handshakeDone) sendActivity()
  else void connectAndSync()
}

export type DiscordRichPresencePatch = {
  enabled?: boolean
  clientId?: string
  mode?: DiscordRpcMode | string
  activityType?: DiscordRpcActivityType | number
}

export function setDiscordRichPresenceConfig(patch: DiscordRichPresencePatch): LarpcodeSettings.Resolved {
  const prevClientId = LarpcodeSettings.resolved().richPresenceClientId
  const next = LarpcodeSettings.set({
    ...(typeof patch.enabled === "boolean" ? { richPresence: patch.enabled } : {}),
    ...(patch.clientId !== undefined ? { richPresenceClientId: patch.clientId } : {}),
    ...(patch.mode !== undefined ? { richPresenceMode: normalizeDiscordRpcMode(patch.mode) } : {}),
    ...(patch.activityType !== undefined
      ? { richPresenceActivityType: normalizeDiscordRpcActivityType(patch.activityType) }
      : {}),
  })
  if (desktopManaged) return next
  if (patch.clientId !== undefined && next.richPresenceClientId !== prevClientId) {
    disconnect()
  }
  if (next.richPresence) {
    void connectAndSync()
  } else {
    if (socket && handshakeDone) sendActivity()
    disconnect()
  }
  return next
}

export function setDiscordRichPresenceEnabled(enabled: boolean, clientId?: string): LarpcodeSettings.Resolved {
  return setDiscordRichPresenceConfig({ enabled, clientId })
}

export function refreshDiscordRichPresence(): void {
  if (desktopManaged || !LarpcodeSettings.resolved().richPresence) return
  if (socket && handshakeDone) sendActivity()
  else void connectAndSync()
}

export function getDiscordRichPresenceStatus() {
  const settings = LarpcodeSettings.resolved()
  const jbActive = LarpcodeAbliterated.enabled()
  const title = jbActive ? DISCORD_RPC_TITLE_SEM_CENSURA : DISCORD_RPC_TITLE_NORMAL
  const activity = buildDiscordRichPresenceActivity({
    clientId: settings.richPresenceClientId,
    sessionTitle: currentSessionTitle,
    mode: settings.richPresenceMode,
    activityType: settings.richPresenceActivityType,
    jbActive,
    startedAtSec,
  })
  return {
    enabled: settings.richPresence,
    connected: desktopManaged ? settings.richPresence : Boolean(socket && handshakeDone),
    desktopManaged,
    clientId: settings.richPresenceClientId,
    sessionTitle: currentSessionTitle,
    mode: settings.richPresenceMode,
    activityType: settings.richPresenceActivityType,
    jbActive,
    title,
    imageUrl: settings.richPresenceClientId === DISCORD_RPC_DEFAULT_CLIENT_ID ? DISCORD_RPC_ASSET_DEFAULT : DISCORD_RPC_FALLBACK_IMAGE_URL,
    activity,
    ...(lastDiscordError ? { error: lastDiscordError } : {}),
  }
}

setTimeout(() => {
  startDiscordRichPresence()
}, 1_000).unref?.()
