export * as CatHorizonDiagnostics from "./cathorizon-diagnostics.js"

import { accessSync, constants, existsSync, readFileSync, statSync } from "node:fs"
import net from "node:net"
import os from "node:os"
import path from "node:path"
import { Global } from "@opencode/util/global"
import { inspect as inspectDependencies, findBundled } from "@opencode/util/larpcode-dependencies"
import { spentBlockCount } from "@opencode/util/larpcode-egress"
import * as LarpcodeImpersonateFetch from "@opencode/util/larpcode-impersonate-fetch"
import * as LarpcodeSettings from "@opencode/util/larpcode-settings"
import { probeWarpTrace, readWarpStatus, repairWarpConnection, type WarpTraceResult } from "@opencode/util/larpcode-warp"
import { restartTorEgress } from "./larpcode-egress.js"
import {
  geoipPath,
  getExcludedTorExits,
  isTorControlOpen,
  isTorSocksOpen,
  probeExitIp,
  TOR_CONTROL_PORT,
  TOR_SOCKS_PORT,
} from "./larpcode-tor.js"
import { getUpdateStatus, resolveCurrentProductVersion, type UpdateStatus } from "./cathorizon-updater.js"

export type DiagnosticStatus = "ok" | "warn" | "fail" | "info"

export type DiagnosticCheck = {
  id: string
  name: string
  status: DiagnosticStatus
  detail: string
  hint?: string
  critical?: boolean
  data?: Record<string, unknown>
}

export type VpnInterfaceInfo = {
  name: string
  provider: string
  addresses: string[]
}

export type RedactedNetworkStartup = {
  present: boolean
  ok?: boolean
  skipped?: boolean
  reason?: string
  error?: string
  connection?: {
    connected?: boolean
    mode_verified?: boolean
    proxy_ready?: boolean
    proxy?: string
    proxy_protocol?: string
  }
  gui?: {
    running?: boolean
    reused?: boolean
  }
  local_proxy?: {
    skipped?: boolean
    healthy?: boolean
    reused?: boolean
    address?: string
  }
}

export type RepairAction = "reconnect_warp" | "restart_tor" | "clear_free_cooldown"

export const ALLOWED_REPAIR_ACTIONS: readonly RepairAction[] = [
  "reconnect_warp",
  "restart_tor",
  "clear_free_cooldown",
] as const

export type RepairResult = {
  ok: boolean
  action: RepairAction
  detail: string
  data?: Record<string, unknown>
}

export type DiagnosticsOptions = {
  probe?: boolean
  version?: string
  dataDir?: string
  dbPath?: string
  profileRoot?: string
  cacheDir?: string
  networkInterfaces?: NodeJS.Dict<os.NetworkInterfaceInfo[]>
  fetchImpl?: typeof fetch
  probeWarpImpl?: () => Promise<{
    status?: { state: string; raw: string }
    socksOpen: boolean
    trace: WarpTraceResult
  }>
  probeTorImpl?: () => Promise<{
    socksOpen: boolean
    controlOpen: boolean
    exitIp: string | null
  }>
}

export type DiagnosticsReport = {
  ok: boolean
  timestamp: string
  version: string
  egress: LarpcodeSettings.Egress
  probed: boolean
  checks: DiagnosticCheck[]
  warnings: DiagnosticCheck[]
  vpnInterfaces: VpnInterfaceInfo[]
  networkStartup: RedactedNetworkStartup
  update: UpdateStatus
}

const NOT_VPN_RE =
  /cloudflare|warp|hyper-v|vethernet|virtualbox|vmware|loopback|bluetooth|wsl|docker|npcap|teredo|isatap|6to4|kernel debug|wan miniport|wi-fi direct|ethernet|wi-fi|wlan|lo\b/i

const VPN_PROVIDERS: ReadonlyArray<{ label: string; pattern: RegExp }> = [
  { label: "Proton VPN", pattern: /proton ?vpn/i },
  { label: "NordVPN", pattern: /nordlynx|nordvpn/i },
  { label: "Mullvad VPN", pattern: /mullvad/i },
  { label: "Windscribe", pattern: /windscribe/i },
  { label: "Surfshark", pattern: /surfshark/i },
  { label: "ExpressVPN", pattern: /expressvpn/i },
  { label: "CyberGhost", pattern: /cyberghost/i },
  { label: "Private Internet Access", pattern: /private internet access|wgpia|\bpia\b/i },
  { label: "TunnelBear", pattern: /tunnelbear/i },
  { label: "Norton VPN", pattern: /norton vpn/i },
  { label: "Kaspersky VPN", pattern: /kaspersky/i },
  { label: "Bitdefender VPN", pattern: /bitdefender/i },
  { label: "Tailscale", pattern: /tailscale/i },
  { label: "ZeroTier", pattern: /zerotier/i },
  { label: "WireGuard", pattern: /wireguard|\bwg\d*\b/i },
  { label: "OpenVPN", pattern: /openvpn|tap-windows/i },
  { label: "Generic Tunnel/VPN", pattern: /wintun|\btun\d+\b|\btap\b|vpn/i },
]

export function detectVpnInterfaces(
  interfaces: NodeJS.Dict<os.NetworkInterfaceInfo[]> = os.networkInterfaces(),
): VpnInterfaceInfo[] {
  const detected: VpnInterfaceInfo[] = []
  for (const [name, entries] of Object.entries(interfaces)) {
    if (!entries || entries.length === 0) continue
    if (NOT_VPN_RE.test(name)) continue
    const match = VPN_PROVIDERS.find((provider) => provider.pattern.test(name))
    if (!match) continue
    const addresses = entries
      .filter((entry) => !entry.internal && entry.address && !entry.address.toLowerCase().startsWith("fe80:") && !entry.address.startsWith("169.254."))
      .map((entry) => entry.address)
    if (addresses.length === 0) continue
    detected.push({ name, provider: match.label, addresses })
  }
  return detected
}

export function resolveProfileRoot(explicit?: string): string {
  if (explicit) return explicit
  if (process.env.CATHORIZON_PROFILE_ROOT) return process.env.CATHORIZON_PROFILE_ROOT
  if (process.env.XDG_DATA_HOME) return path.dirname(process.env.XDG_DATA_HOME)
  if (process.env.LOCALAPPDATA) return path.join(process.env.LOCALAPPDATA, "CatHorizon")
  return path.dirname(Global.Path.data)
}

function asString(value: unknown, maxLen = 200): string | undefined {
  if (typeof value !== "string") return undefined
  const clean = value.replace(/[\r\n\0]+/g, " ").trim()
  return clean ? clean.slice(0, maxLen) : undefined
}

function asBool(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined
}

function safeLoopbackHealthUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string" || !raw.trim()) return undefined
  try {
    const parsed = new URL(raw.trim())
    if (
      parsed.protocol !== "http:" ||
      parsed.hostname !== "127.0.0.1" ||
      parsed.pathname !== "/health" ||
      parsed.username ||
      parsed.password ||
      parsed.search ||
      parsed.hash
    ) {
      return undefined
    }
    return parsed.toString()
  } catch {
    return undefined
  }
}

export function readNetworkStartupReport(profileRoot?: string): RedactedNetworkStartup {
  const root = resolveProfileRoot(profileRoot)
  const file = path.join(root, "network-startup.json")
  if (!existsSync(file)) return { present: false }
  try {
    const raw = JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, "")) as Record<string, unknown>
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { present: true, ok: false, error: "invalid report" }
    const report: RedactedNetworkStartup = { present: true }
    if (typeof raw.ok === "boolean") report.ok = raw.ok
    if (typeof raw.skipped === "boolean") report.skipped = raw.skipped
    const reason = asString(raw.reason, 120)
    if (reason) report.reason = reason
    const err = asString(raw.error, 200)
    if (err) report.error = err

    if (raw.connection && typeof raw.connection === "object" && !Array.isArray(raw.connection)) {
      const conn = raw.connection as Record<string, unknown>
      report.connection = {
        connected: asBool(conn.connected),
        mode_verified: asBool(conn.mode_verified),
        proxy_ready: asBool(conn.proxy_ready),
        proxy: asString(conn.proxy, 64),
        proxy_protocol: asString(conn.proxy_protocol, 16),
      }
    }
    if (raw.gui && typeof raw.gui === "object" && !Array.isArray(raw.gui)) {
      const gui = raw.gui as Record<string, unknown>
      report.gui = {
        running: asBool(gui.running),
        reused: asBool(gui.reused),
      }
    }
    if (raw.local_proxy && typeof raw.local_proxy === "object" && !Array.isArray(raw.local_proxy)) {
      const lp = raw.local_proxy as Record<string, unknown>
      const addr = asString(lp.address, 64)
      report.local_proxy = {
        skipped: asBool(lp.skipped),
        healthy: asBool(lp.healthy),
        reused: asBool(lp.reused),
        address: addr && /^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(addr) ? addr : undefined,
      }
    }
    return report
  } catch {
    return { present: true, ok: false, error: "network-startup.json unreadable" }
  }
}

async function probeSocks5Loopback(port: number, timeoutMs = 1000): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const sock = net.connect({ host: "127.0.0.1", port })
    let settled = false
    let buf = Buffer.alloc(0)
    const finish = (ok: boolean) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      sock.destroy()
      resolve(ok)
    }
    const timer = setTimeout(() => finish(false), timeoutMs)
    sock.once("connect", () => sock.write(Buffer.from([0x05, 0x01, 0x00])))
    sock.on("data", (chunk) => {
      buf = Buffer.concat([buf, chunk])
      if (buf.length >= 2) finish(buf[0] === 0x05 && buf[1] === 0x00)
    })
    sock.once("error", () => finish(false))
    sock.once("close", () => finish(false))
  })
}

async function probeLoopbackHealth(url: string, fetcher: typeof fetch = fetch): Promise<{ ok: boolean; status?: number }> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 1500)
  try {
    const res = await fetcher(url, {
      method: "GET",
      signal: controller.signal,
      headers: { "cache-control": "no-cache" },
    })
    return { ok: res.ok, status: res.status }
  } catch {
    return { ok: false }
  } finally {
    clearTimeout(timer)
  }
}

function findWhisperDirectory(): string | undefined {
  const envDir = process.env.GAMBIARRA_WHISPER_DIR
  if (envDir && existsSync(envDir)) return envDir
  return findBundled("deps", "whisper")
}

function isWritable(dir: string): boolean {
  try {
    accessSync(dir, constants.W_OK)
    return true
  } catch {
    return false
  }
}

function safeFileSize(file: string): number {
  try {
    return statSync(file).size
  } catch {
    return 0
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`
}

export async function runDiagnostics(options: DiagnosticsOptions = {}): Promise<DiagnosticsReport> {
  const version = resolveCurrentProductVersion(options.version)
  const profileRoot = resolveProfileRoot(options.profileRoot)
  const dataDir = options.dataDir ?? Global.Path.data
  const dbPath = options.dbPath ?? path.join(dataDir, "opencode.db")
  const settings = LarpcodeSettings.resolved()
  const fetcher = options.fetchImpl ?? fetch
  const checks: DiagnosticCheck[] = []

  // 1. Product version
  checks.push({
    id: "version",
    name: "CatHorizon",
    status: "ok",
    detail: `v${version}`,
    data: { version },
  })

  // 2. Profile writability
  const dataExists = existsSync(dataDir)
  const writable = dataExists ? isWritable(dataDir) : isWritable(path.dirname(dataDir))
  checks.push({
    id: "profile",
    name: "Profile directory",
    status: !dataExists ? "warn" : writable ? "ok" : "fail",
    detail: dataExists
      ? writable
        ? dataDir
        : `${dataDir} (not writable)`
      : `${dataDir} (not created yet)`,
    hint: writable ? undefined : "Verifique permissões da pasta do perfil ou XDG_DATA_HOME.",
    critical: true,
  })

  // 3. Database health
  const dbExists = dbPath !== ":memory:" && existsSync(dbPath)
  const dbSize = dbExists ? safeFileSize(dbPath) : 0
  checks.push({
    id: "database",
    name: "Database",
    status: dbPath === ":memory:" ? "info" : dbExists ? "ok" : "warn",
    detail:
      dbPath === ":memory:"
        ? "in-memory database"
        : dbExists
          ? `${dbPath} (${formatBytes(dbSize)})`
          : `${dbPath} (not created yet)`,
    data: { exists: dbExists, bytes: dbSize },
  })

  // 4. Host network-startup.json report
  const networkStartup = readNetworkStartupReport(profileRoot)
  if (!networkStartup.present) {
    checks.push({
      id: "network_startup",
      name: "Host network startup",
      status: "info",
      detail: "network-startup.json not recorded yet.",
    })
  } else if (networkStartup.error || networkStartup.ok === false) {
    checks.push({
      id: "network_startup",
      name: "Host network startup",
      status: "warn",
      detail: networkStartup.error ?? "Last host startup reported an error.",
      data: { networkStartup },
    })
  } else if (networkStartup.skipped) {
    checks.push({
      id: "network_startup",
      name: "Host network startup",
      status: "info",
      detail: `Skipped (${networkStartup.reason ?? "configured"}).`,
      data: { networkStartup },
    })
  } else {
    const conn = networkStartup.connection
    const healthy = Boolean(conn?.connected && conn?.mode_verified && conn?.proxy_ready && networkStartup.gui?.running)
    checks.push({
      id: "network_startup",
      name: "Host network startup",
      status: healthy ? "ok" : "warn",
      detail: healthy
        ? `WARP connected (${conn?.proxy ?? "127.0.0.1:40000"}, GUI active)`
        : "Last startup report incomplete.",
      data: { networkStartup },
    })
  }

  // 5. Egress configuration
  const spentCount = spentBlockCount()
  const excludedTorCount = getExcludedTorExits().length
  checks.push({
    id: "egress_mode",
    name: "Egress mode",
    status: "ok",
    detail: `${settings.egress.toUpperCase()} · autoRotate=${settings.autoRotate ? "on" : "off"} · mode=${settings.mode}`,
    data: {
      egress: settings.egress,
      autoRotate: settings.autoRotate,
      mode: settings.mode,
      spentWarpBlocks: spentCount,
      excludedTorExits: excludedTorCount,
    },
  })

  // 6. Runtime helpers (warp-cli, tor, geoip, curl-impersonate, whisper)
  const deps = inspectDependencies()
  for (const dep of deps.dependencies) {
    checks.push({
      id: `helper_${dep.id}`,
      name: dep.name,
      status: dep.installed ? "ok" : "warn",
      detail: dep.detail,
      hint: dep.installed ? undefined : dep.hint,
    })
  }
  const geoip = geoipPath()
  checks.push({
    id: "helper_geoip",
    name: "Tor GeoIP",
    status: geoip ? "ok" : "info",
    detail: geoip ?? "Bundled Tor geoip file not found.",
  })
  const whisperDir = findWhisperDirectory()
  checks.push({
    id: "helper_whisper",
    name: "Whisper STT",
    status: whisperDir ? "ok" : "info",
    detail: whisperDir ?? "Local Whisper directory not detected.",
  })

  // 7. Local CatHorizon API Gateway health
  if (settings.localGatewayEnabled) {
    const gwUrl = `http://127.0.0.1:${settings.localGatewayPort}/health`
    const gw = await probeLoopbackHealth(gwUrl, fetcher)
    checks.push({
      id: "local_gateway",
      name: "CatHorizon API Gateway",
      status: gw.ok ? "ok" : "warn",
      detail: gw.ok ? `Healthy at 127.0.0.1:${settings.localGatewayPort}` : `Unreachable at 127.0.0.1:${settings.localGatewayPort}`,
      data: { enabled: true, port: settings.localGatewayPort, healthy: gw.ok },
    })
  } else {
    checks.push({
      id: "local_gateway",
      name: "CatHorizon API Gateway",
      status: "info",
      detail: "Disabled in settings.",
      data: { enabled: false, port: settings.localGatewayPort, healthy: false },
    })
  }

  // 8. Optional private local proxy health (redacted — loopback authority only, ZERO secrets/paths)
  const integrationsPath = path.join(profileRoot, "integrations.json")
  if (existsSync(integrationsPath)) {
    try {
      const cfg = JSON.parse(readFileSync(integrationsPath, "utf8").replace(/^\uFEFF/, "")) as Record<string, unknown>
      const healthUrl = safeLoopbackHealthUrl(cfg.localProxyHealthUrl)
      if (healthUrl) {
        const lp = await probeLoopbackHealth(healthUrl, fetcher)
        const authority = new URL(healthUrl).origin
        checks.push({
          id: "local_proxy",
          name: "Configured local proxy",
          status: lp.ok ? "ok" : "warn",
          detail: lp.ok ? `Healthy at ${authority}` : `Unreachable at ${authority}`,
          data: { configured: true, healthy: lp.ok, address: authority },
        })
      }
    } catch {
      checks.push({
        id: "local_proxy",
        name: "Configured local proxy",
        status: "warn",
        detail: "integrations.json could not be parsed (details redacted).",
      })
    }
  }

  // 9. Read-only third-party VPN interface detection
  const vpnInterfaces = detectVpnInterfaces(options.networkInterfaces)
  if (vpnInterfaces.length > 0) {
    const labels = vpnInterfaces.map((v) => `${v.provider} (${v.name})`).join(", ")
    checks.push({
      id: "vpn_interfaces",
      name: "Third-party VPN adapters",
      status: settings.egress === "warp" ? "warn" : "info",
      detail: `Active VPN interface(s): ${labels}`,
      hint:
        settings.egress === "warp"
          ? "Outra VPN ativa pode conflitar com o Cloudflare WARP ou alterar o IP de saída."
          : undefined,
      data: { count: vpnInterfaces.length, providers: vpnInterfaces.map((v) => v.provider) },
    })
  } else {
    checks.push({
      id: "vpn_interfaces",
      name: "Third-party VPN adapters",
      status: "ok",
      detail: "No conflicting third-party VPN tunnel adapters active.",
    })
  }

  // 10. On-demand live egress & silent-leak probe (?probe=1)
  if (options.probe) {
    if (settings.egress === "tor") {
      // Strict Tor invariant: probe ONLY through local Tor SOCKS5 (:9150), NEVER direct fallback.
      const torProbe = options.probeTorImpl
        ? await options.probeTorImpl()
        : await (async () => {
            const [socksOpen, controlOpen] = await Promise.all([isTorSocksOpen(1500), isTorControlOpen(1000)])
            const exitIp = socksOpen ? await probeExitIp(10_000) : null
            return { socksOpen, controlOpen, exitIp }
          })()
      checks.push({
        id: "egress_probe",
        name: "Tor egress probe",
        status: torProbe.socksOpen && torProbe.exitIp ? "ok" : "fail",
        detail:
          torProbe.socksOpen && torProbe.exitIp
            ? `Tor SOCKS5 :${TOR_SOCKS_PORT} ready · Control :${TOR_CONTROL_PORT}=${torProbe.controlOpen ? "open" : "closed"} · Exit IP ${torProbe.exitIp}`
            : `Tor SOCKS5 :${TOR_SOCKS_PORT}=${torProbe.socksOpen ? "open" : "closed"} · Control :${TOR_CONTROL_PORT}=${torProbe.controlOpen ? "open" : "closed"} · Exit IP unavailable (no direct fallback)`,
        hint: torProbe.socksOpen && torProbe.exitIp ? undefined : "Execute o reparo restart_tor ou verifique o processo Tor empacotado.",
        data: torProbe,
      })
    } else {
      const warpProbe = options.probeWarpImpl
        ? await options.probeWarpImpl()
        : await (async () => {
            const [status, socksOpen] = await Promise.all([readWarpStatus(), probeSocks5Loopback(40000, 1200)])
            const trace = await probeWarpTrace({
              timeoutMs: 6_000,
              proxyUrl: socksOpen ? "socks5h://127.0.0.1:40000" : null,
              fetchImpl: fetcher,
            })
            return { status, socksOpen, trace }
          })()
      if (warpProbe.trace.ok && warpProbe.trace.leak) {
        checks.push({
          id: "egress_probe",
          name: "WARP egress probe",
          status: "fail",
          detail: `SILENT LEAK DETECTED: warp=off via ${warpProbe.trace.via} (colo=${warpProbe.trace.colo ?? "unknown"})`,
          hint: "WARP reporta conectado mas o tráfego está saindo fora do túnel. Execute o reparo reconnect_warp.",
          data: {
            warpState: warpProbe.status?.state ?? "unknown",
            socks40000: warpProbe.socksOpen,
            trace: warpProbe.trace,
          },
        })
      } else if (warpProbe.trace.ok && (warpProbe.trace.warp === "on" || warpProbe.trace.warp === "plus")) {
        checks.push({
          id: "egress_probe",
          name: "WARP egress probe",
          status: "ok",
          detail: `WARP ${warpProbe.trace.warp} (${warpProbe.trace.via}) · ${warpProbe.trace.ipv6Prefix ?? warpProbe.trace.ip} · colo=${warpProbe.trace.colo ?? "?"}`,
          data: {
            warpState: warpProbe.status?.state ?? "unknown",
            socks40000: warpProbe.socksOpen,
            trace: warpProbe.trace,
          },
        })
      } else {
        checks.push({
          id: "egress_probe",
          name: "WARP egress probe",
          status: "warn",
          detail: `WARP status=${warpProbe.status?.state ?? "unknown"} · SOCKS5 :40000=${warpProbe.socksOpen ? "open" : "closed"} · trace unavailable`,
          hint: "Execute reconnect_warp ou verifique a conectividade do Cloudflare WARP.",
          data: {
            warpState: warpProbe.status?.state ?? "unknown",
            socks40000: warpProbe.socksOpen,
            trace: warpProbe.trace,
          },
        })
      }
    }
  }

  const update = getUpdateStatus({ currentVersion: version, cacheDir: options.cacheDir })
  const warnings = checks.filter((c) => c.status === "warn" || c.status === "fail")
  const ok = !checks.some((c) => c.status === "fail" && (c.critical || c.id === "egress_probe"))

  return {
    ok,
    timestamp: new Date().toISOString(),
    version,
    egress: settings.egress,
    probed: Boolean(options.probe),
    checks,
    warnings,
    vpnInterfaces,
    networkStartup,
    update,
  }
}

export function isAllowedRepairAction(value: unknown): value is RepairAction {
  return typeof value === "string" && (ALLOWED_REPAIR_ACTIONS as readonly string[]).includes(value)
}

export async function runRepair(action: RepairAction): Promise<RepairResult> {
  switch (action) {
    case "reconnect_warp": {
      const outcome = await repairWarpConnection()
      return {
        ok: outcome.status === "connected",
        action,
        detail:
          outcome.status === "connected"
            ? outcome.wasConnected
              ? "WARP já está conectado e sem vazamento."
              : "WARP reconectado e verificado."
            : outcome.reason,
        data: { status: outcome.status },
      }
    }
    case "restart_tor": {
      const outcome = await restartTorEgress()
      return {
        ok: outcome.ok,
        action,
        detail: outcome.detail,
        data: { exitIp: outcome.exitIp ?? null },
      }
    }
    case "clear_free_cooldown": {
      LarpcodeImpersonateFetch.clearFreeLimit()
      return {
        ok: true,
        action,
        detail: "Cooldown local da rota gratuita limpo.",
        data: { freeRoute: LarpcodeImpersonateFetch.freeRouteStatus() },
      }
    }
  }
}
