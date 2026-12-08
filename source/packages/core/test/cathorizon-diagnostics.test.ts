import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { ipv6Prefix64, parseCloudflareTrace, probeWarpTrace } from "@opencode/util/larpcode-warp"
import {
  ALLOWED_REPAIR_ACTIONS,
  detectVpnInterfaces,
  isAllowedRepairAction,
  readNetworkStartupReport,
  runDiagnostics,
  runRepair,
} from "../src/cathorizon-diagnostics.js"

let tempDir: string
let prevEgress: string | undefined
let prevForceTor: string | undefined

beforeEach(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "cathorizon-diag-test-"))
  prevEgress = process.env.LARPCODE_EGRESS
  prevForceTor = process.env.LARPCODE_FORCE_TOR
  process.env.LARPCODE_EGRESS = "warp"
  delete process.env.LARPCODE_FORCE_TOR
})

afterEach(() => {
  if (prevEgress === undefined) delete process.env.LARPCODE_EGRESS
  else process.env.LARPCODE_EGRESS = prevEgress
  if (prevForceTor === undefined) delete process.env.LARPCODE_FORCE_TOR
  else process.env.LARPCODE_FORCE_TOR = prevForceTor
  fs.rmSync(tempDir, { recursive: true, force: true })
})

describe("cathorizon-diagnostics", () => {
  test("parses Cloudflare /cdn-cgi/trace warp state, colo, and IPv6 /64 prefix", () => {
    const traceOn = parseCloudflareTrace("fl=29f12\nh=1.1.1.1\nip=2606:4700:110:8a3f:1::5\ncolo=GRU\nwarp=on\n")
    expect(traceOn).toEqual({
      ip: "2606:4700:110:8a3f:1::5",
      warp: "on",
      colo: "GRU",
    })
    expect(ipv6Prefix64(traceOn.ip)).toBe("2606:4700:0110:8a3f::/64")
    expect(ipv6Prefix64("203.0.113.42")).toBeNull()

    const traceLeak = parseCloudflareTrace("ip=198.51.100.7\ncolo=MIA\nwarp=off\n")
    expect(traceLeak).toEqual({
      ip: "198.51.100.7",
      warp: "off",
      colo: "MIA",
    })
  })

  test("probeWarpTrace flags warp=off as a silent leak and accepts warp=on/plus", async () => {
    const leakResult = await probeWarpTrace({
      proxyUrl: "socks5h://127.0.0.1:40000",
      fetchImpl: (async () =>
        new Response("ip=198.51.100.12\ncolo=GRU\nwarp=off\n", { status: 200 })) as unknown as typeof fetch,
    })
    expect(leakResult.ok).toBe(true)
    expect(leakResult.warp).toBe("off")
    expect(leakResult.leak).toBe(true)
    expect(leakResult.colo).toBe("GRU")
    expect(leakResult.via).toBe("warp-proxy")

    const okResult = await probeWarpTrace({
      proxyUrl: "socks5h://127.0.0.1:40000",
      fetchImpl: (async () =>
        new Response("ip=104.28.10.5\ncolo=GIG\nwarp=plus\n", { status: 200 })) as unknown as typeof fetch,
    })
    expect(okResult.ok).toBe(true)
    expect(okResult.warp).toBe("plus")
    expect(okResult.leak).toBe(false)
    expect(okResult.colo).toBe("GIG")
  })

  test("detects third-party VPN interfaces while ignoring WARP, Ethernet, Wi-Fi, and hypervisors", () => {
    const detected = detectVpnInterfaces({
      CloudflareWARP: [
        { address: "172.16.0.2", netmask: "255.255.255.255", family: "IPv4", mac: "00:00:00:00:00:00", internal: false, cidr: "172.16.0.2/32" },
      ],
      "vEthernet (WSL)": [
        { address: "172.24.0.1", netmask: "255.255.240.0", family: "IPv4", mac: "00:15:5d:00:00:01", internal: false, cidr: "172.24.0.1/20" },
      ],
      Ethernet: [
        { address: "192.168.1.50", netmask: "255.255.255.0", family: "IPv4", mac: "aa:bb:cc:dd:ee:ff", internal: false, cidr: "192.168.1.50/24" },
      ],
      ProtonVPN: [
        { address: "10.2.0.2", netmask: "255.255.255.255", family: "IPv4", mac: "00:00:00:00:00:00", internal: false, cidr: "10.2.0.2/32" },
      ],
      NordLynx: [
        { address: "10.5.0.2", netmask: "255.255.255.255", family: "IPv4", mac: "00:00:00:00:00:00", internal: false, cidr: "10.5.0.2/32" },
      ],
      "WireGuard Tunnel": [
        { address: "fe80::1", netmask: "ffff:ffff:ffff:ffff::", family: "IPv6", mac: "00:00:00:00:00:00", internal: false, cidr: "fe80::1/64", scopeid: 4 },
      ],
    })

    expect(detected.map((d) => d.provider)).toEqual(["Proton VPN", "NordVPN"])
    expect(detected[0].addresses).toEqual(["10.2.0.2"])
  })

  test("reads network-startup.json with strict field redaction", () => {
    const profileRoot = path.join(tempDir, "profile")
    fs.mkdirSync(profileRoot, { recursive: true })
    expect(readNetworkStartupReport(profileRoot)).toEqual({ present: false })

    fs.writeFileSync(
      path.join(profileRoot, "network-startup.json"),
      JSON.stringify({
        ok: true,
        secretToken: "SUPER-SECRET-SHOULD-NEVER-APPEAR",
        privatePath: "C:\\Users\\secret\\private.key",
        connection: {
          connected: true,
          mode_verified: true,
          proxy_ready: true,
          proxy: "127.0.0.1:40000",
          proxy_protocol: "socks5",
          authHeader: "Bearer leaked",
        },
        gui: { running: true, reused: true, exe: "C:\\secret\\warp.exe" },
        local_proxy: {
          healthy: true,
          reused: true,
          address: "http://127.0.0.1:8080",
          command: "secret-cmd --token=xyz",
        },
      }),
      "utf8",
    )

    const report = readNetworkStartupReport(profileRoot)
    const serialized = JSON.stringify(report)
    expect(report.present).toBe(true)
    expect(report.ok).toBe(true)
    expect(report.connection?.proxy).toBe("127.0.0.1:40000")
    expect(report.local_proxy?.address).toBe("http://127.0.0.1:8080")
    expect(serialized).not.toContain("SUPER-SECRET")
    expect(serialized).not.toContain("Bearer leaked")
    expect(serialized).not.toContain("secret-cmd")
    expect(serialized).not.toContain("private.key")
  })

  test("runDiagnostics redacts integrations.json secrets and reports WARP silent leak when probe=true", async () => {
    const profileRoot = path.join(tempDir, "profile")
    const dataDir = path.join(profileRoot, "data")
    const cacheDir = path.join(profileRoot, "cache")
    fs.mkdirSync(dataDir, { recursive: true })
    fs.mkdirSync(cacheDir, { recursive: true })
    const dbPath = path.join(dataDir, "opencode.db")
    fs.writeFileSync(dbPath, "sqlite-fixture")

    fs.writeFileSync(
      path.join(profileRoot, "integrations.json"),
      JSON.stringify({
        localProxyHealthUrl: "http://127.0.0.1:18317/health",
        localProxySecretToken: "SECRET-PROXY-TOKEN-999",
        localProxyBinaryPath: "C:\\Users\\Private\\hidden-proxy.exe",
        apiKey: "sk-live-never-expose",
      }),
      "utf8",
    )

    const mockFetch = (async (input: string | URL | Request) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url
      if (url === "http://127.0.0.1:18317/health") {
        return new Response(JSON.stringify({ ok: true, secret: "should-not-read-body" }), { status: 200 })
      }
      return new Response("ok", { status: 200 })
    }) as unknown as typeof fetch

    const leakReport = await runDiagnostics({
      probe: true,
      version: "0.2.0",
      profileRoot,
      dataDir,
      dbPath,
      cacheDir,
      networkInterfaces: {},
      fetchImpl: mockFetch,
      probeWarpImpl: async () => ({
        status: { state: "connected", raw: "Status update: Connected" },
        socksOpen: true,
        trace: {
          ok: true,
          ip: "198.51.100.77",
          warp: "off",
          colo: "GRU",
          leak: true,
          ipv6Prefix: null,
          via: "warp-proxy",
        },
      }),
    })

    const serialized = JSON.stringify(leakReport)
    expect(leakReport.ok).toBe(false)
    expect(leakReport.probed).toBe(true)
    const egressCheck = leakReport.checks.find((c) => c.id === "egress_probe")
    expect(egressCheck?.status).toBe("fail")
    expect(egressCheck?.detail).toMatch(/SILENT LEAK DETECTED/i)

    const proxyCheck = leakReport.checks.find((c) => c.id === "local_proxy")
    expect(proxyCheck?.status).toBe("ok")
    expect(proxyCheck?.detail).toContain("http://127.0.0.1:18317")

    // Zero secrets or private paths leaked
    expect(serialized).not.toContain("SECRET-PROXY-TOKEN-999")
    expect(serialized).not.toContain("hidden-proxy.exe")
    expect(serialized).not.toContain("sk-live-never-expose")
    expect(serialized).not.toContain("should-not-read-body")
  })

  test("runDiagnostics enforces strict Tor-only probe with zero direct fetch fallback", async () => {
    process.env.LARPCODE_EGRESS = "tor"
    const profileRoot = path.join(tempDir, "profile-tor")
    const dataDir = path.join(profileRoot, "data")
    fs.mkdirSync(dataDir, { recursive: true })

    let directTraceCalls = 0
    const mockFetch = (async (input: string | URL | Request) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url
      if (!url.startsWith("http://127.0.0.1:")) directTraceCalls += 1
      return new Response("ok", { status: 200 })
    }) as unknown as typeof fetch

    const report = await runDiagnostics({
      probe: true,
      version: "0.2.0",
      profileRoot,
      dataDir,
      dbPath: ":memory:",
      cacheDir: path.join(profileRoot, "cache"),
      networkInterfaces: {},
      fetchImpl: mockFetch,
      probeTorImpl: async () => ({
        socksOpen: false,
        controlOpen: false,
        exitIp: null,
      }),
    })

    expect(directTraceCalls).toBe(0)
    expect(report.egress).toBe("tor")
    expect(report.ok).toBe(false)
    const egressCheck = report.checks.find((c) => c.id === "egress_probe")
    expect(egressCheck?.status).toBe("fail")
    expect(egressCheck?.detail).toMatch(/no direct fallback/i)
  })

  test("enforces strict repair action allowlist and supports clear_free_cooldown", async () => {
    expect(ALLOWED_REPAIR_ACTIONS).toEqual(["reconnect_warp", "restart_tor", "clear_free_cooldown"])
    expect(isAllowedRepairAction("reconnect_warp")).toBe(true)
    expect(isAllowedRepairAction("restart_tor")).toBe(true)
    expect(isAllowedRepairAction("clear_free_cooldown")).toBe(true)
    expect(isAllowedRepairAction("delete_warp_registration")).toBe(false)
    expect(isAllowedRepairAction("cmd.exe /c whoami")).toBe(false)
    expect(isAllowedRepairAction(null)).toBe(false)

    const result = await runRepair("clear_free_cooldown")
    expect(result.ok).toBe(true)
    expect(result.action).toBe("clear_free_cooldown")
  })
})
