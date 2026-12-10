import { mock } from "bun:test"
import assert from "node:assert/strict"
import { EventEmitter } from "node:events"
import net from "node:net"
import * as childProcess from "node:child_process"

// This child never opens a network socket, runs warp-cli or reads the operator profile.
const scenario = process.argv[2]
const commands: string[] = []
const probes: string[] = []
const probeProxies: Array<string | undefined> = []
let status = "Connected"
let before = true
let clock = 1_800_000_000_000
let traceBarrier: Promise<void> | undefined
let traceStarted: (() => void) | undefined
Date.now = () => clock

mock.module("node:child_process", () => ({
  ...childProcess,
  execFile(_file: string, args: string[], _options: unknown,
    callback: (error: Error | null, stdout: string, stderr: string) => void) {
    const command = args.filter((arg) => arg !== "--accept-tos").join(" ")
    commands.push(command)
    if (command.includes("registration")) throw new Error("Registration must be preserved")
    if (command === "disconnect") status = "Disconnected"
    if (command === "connect") { status = scenario === "connect-failure" ? "Disconnected" : "Connected"; before = false }
    callback(command === "tunnel rotate-keys" && scenario === "command-failure" ? new Error("fixture command failure") : null,
      command === "status" ? status : "Success", "")
  },
}))
mock.module("../../src/larpcode-dependencies.js", () => ({ findWarp: () => "fixture-warp-cli" }))
const realNet = { ...net }
mock.module("node:net", () => {
  const socket = () => {
    const node = new EventEmitter()
    Object.assign(node, { setTimeout() {}, destroy() {} })
    queueMicrotask(() => node.emit("connect"))
    return node
  }
  return { ...realNet, connect: socket, default: { ...realNet, connect: socket } }
})
const nativeTimer = globalThis.setTimeout
globalThis.setTimeout = ((callback: (...args: unknown[]) => void, ms: number, ...args: unknown[]) => {
  // Production waits advance a deterministic clock without blocking the fixture.
  if (ms <= 1500) { clock += ms; queueMicrotask(() => callback(...args)); return nativeTimer(() => {}, 0) }
  return nativeTimer(callback, ms, ...args)
}) as typeof setTimeout

globalThis.fetch = (async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url
  probes.push(url)
  probeProxies.push((init as (RequestInit & { proxy?: string }) | undefined)?.proxy)
  traceStarted?.()
  await traceBarrier
  if (url.includes("ipify")) throw new Error("ipify must never prove WARP")
  if (scenario === "fallback-endpoint" && before && url.includes("www.cloudflare")) return new Response("failed", { status: 503 })
  if (scenario === "endpoint-failure" && !before && url.includes("www.cloudflare")) return new Response("failed", { status: 503 })
  if (scenario === "proxy-unavailable") return new Response("failed", { status: 503 })
  const ip = before ? "2001:db8:1:1::1"
    : scenario === "same-ip" ? "2001:db8:1:1::1"
    : scenario === "same-block" ? "2001:db8:1:1::99"
    : scenario === "family-change" ? "203.0.113.15"
    : "2001:db8:2:2::1"
  const warp = ["trace-off", "proxy-off"].includes(scenario ?? "") || (!before && scenario === "post-off") ? "off"
    : ["trace-unknown", "proxy-unverified"].includes(scenario ?? "") ? "unknown"
    : scenario === "proxy-plus" ? "plus" : "on"
  return new Response(`ip=${ip}\nwarp=${warp}\ncolo=FIX\n`, { status: 200 })
}) as typeof fetch

const E = await import("../../src/larpcode-egress.js")
const R = await import("../../src/larpcode-account-renewal.js")
const W = await import("../../src/larpcode-warp.js")
const model = { providerID: "opencode", id: "fixture-free", cost: [] }
E.recordEgressModel(model)
const diagnostics: string[] = []
E.setEgressDiagnostics((line) => diagnostics.push(line))

if (scenario === "budgets") {
  process.env.LARPCODE_EGRESS = "tor"
  let torCycles = 0
  R.registerSecondaryEgressRotator(async () => {
    torCycles++
    return { status: "rotated", mode: "tor", ip_before: "203.0.113.1", ip_after: "203.0.113.2", steps: [] }
  })
  process.env.LARPCODE_AUTO_ROTATE = "0"
  assert.equal(await R.renewAllowance("IP limit", false, model), false)
  assert.equal(await R.rotateSecondaryTor("IP limit", model), undefined)
  assert.equal(torCycles, 0)
  process.env.LARPCODE_AUTO_ROTATE = "1"
  process.env.LARPCODE_MODE = "ruinzin"
  assert.equal(await R.renewAllowance("IP limit", false, model), false)
  process.env.LARPCODE_MODE = "normal"
  assert.equal(await R.renewAllowance("IP limit", false, { providerID: "llm7", id: "fixture" }), false)
  assert.equal(torCycles, 0)
  const results = await Promise.all(Array.from({ length: 12 }, () => R.renewAllowance("IP limit", false, model)))
  assert.ok(results.every(Boolean))
  assert.equal(torCycles, 1)
  assert.equal(await R.rotateSecondaryTor("IP limit", model), undefined)
  assert.equal(await R.renewAllowance("IP limit", true, model), false)
  for (let i = 1; i < 30; i++) {
    clock += 45_001
    assert.equal(await R.renewAllowance("IP limit", true, model), true)
  }
  clock += 45_001
  assert.equal(await R.renewAllowance("IP limit", true, model), false)
  assert.equal(torCycles, 30)
  assert.equal(E.egressRotationStatus().attempts, 30)
  assert.ok(!JSON.stringify(E.egressRotationStatus()).includes("203.0.113"))
  process.env.LARPCODE_EGRESS = "warp"
  assert.equal(await R.rotateSecondaryTor("IP limit", model), undefined)
  assert.equal(torCycles, 30)
} else if (scenario === "tor-unverified" || scenario === "tor-same") {
  process.env.LARPCODE_EGRESS = "tor"
  R.registerSecondaryEgressRotator(async () => scenario === "tor-same"
    ? { status: "rotated", mode: "tor", ip_before: "203.0.113.1", ip_after: "203.0.113.1", steps: [] }
    : { status: "unverified", mode: "tor", ip_before: null, ip_after: "203.0.113.2", steps: [] })
  assert.equal(await R.renewAllowance("IP limit", false, model), false)
  assert.equal(await R.rotateSecondaryTor("IP limit", model), undefined)
} else if (scenario === "exceptions") {
  const outcome = await E.runEgressRotation("warp", async () => { throw new Error("fixture private detail") })
  assert.equal(outcome.status, "failed")
  assert.ok(!JSON.stringify(outcome).includes("private"))
  assert.equal(E.egressRotationStatus().running, false)
  assert.equal((await E.runEgressRotation("warp", async () => { throw new Error("must not run") })).status, "skipped")
} else if (scenario === "fallback-off") {
  process.env.LARPCODE_FREE_FALLBACK = "0"
  assert.equal(E.freeFallbackEnabled(), false)
  let requests = 0
  assert.equal(await E.runFreeFallback(async () => { requests++; return "sent" }), undefined)
  assert.equal(requests, 0)
  process.env.LARPCODE_FREE_FALLBACK = "1"
  assert.equal(E.freeFallbackEnabled(), true)
  assert.equal(await E.runFreeFallback(async () => { requests++; return "sent" }), "sent")
  assert.equal(requests, 1)
} else if (scenario === "proxy-off" || scenario === "proxy-unverified" || scenario === "proxy-unavailable") {
  const proxy = await E.activeWarpProxyUrl()
  assert.equal(proxy, "http://127.0.0.1:40000")
  let sent = 0
  const request = () => E.fetchSelectedEgress("https://api.kilo.ai/v1/chat/completions", { method: "POST" }, async () => {
    sent++
    return new Response("must not be sent", { status: 200 })
  })
  await assert.rejects(request(), /unavailable or unverified/)
  await assert.rejects(request(), /unavailable or unverified/)
  assert.equal(sent, 0)
  const probeCount = scenario === "proxy-unavailable" ? 2 : 1
  assert.equal(probes.length, probeCount)
  assert.equal(probeProxies[0], proxy)
  clock += 1_001
  await assert.rejects(request(), /unavailable or unverified/)
  assert.equal(probes.length, probeCount * 2)
  assert.ok(probeProxies.every((value) => value === proxy))
  assert.equal(sent, 0)
} else if (scenario === "proxy-plus") {
  let sent = 0
  await E.fetchSelectedEgress("https://api.kilo.ai/v1/chat/completions", undefined, async (_input, init) => {
    assert.equal((init as RequestInit & { proxy?: string }).proxy, "http://127.0.0.1:40000")
    sent++
    return new Response("fixture plus")
  })
  assert.equal(sent, 1)
  assert.equal(probes.length, 1)
} else if (scenario === "proxy-cache") {
  const url = "https://api.kilo.ai/v1/chat/completions"
  const simultaneous = await Promise.all(Array.from({ length: 12 }, () => E.selectedEgressProxy(url)))
  assert.ok(simultaneous.every((proxy) => proxy === "http://127.0.0.1:40000"))
  assert.equal(await E.selectedEgressProxy(url), "http://127.0.0.1:40000")
  assert.equal(probes.length, 1)
  assert.equal(probeProxies[0], "http://127.0.0.1:40000")
  process.env.LARPCODE_WARP_PROXY = "http://127.0.0.1:40001"
  const switchedProxy = await E.selectedEgressProxy(url)
  assert.equal(switchedProxy, "http://127.0.0.1:40001")
  assert.equal(probes.length, 2)
  assert.equal(probeProxies.at(-1), "http://127.0.0.1:40001")
  process.env.LARPCODE_WARP_PROXY = "http://127.0.0.1:40000"
  assert.equal(await E.selectedEgressProxy(url), "http://127.0.0.1:40000")
  assert.equal(probes.length, 2)
  clock += 5_001
  let releaseTrace!: () => void
  traceBarrier = new Promise<void>((resolve) => { releaseTrace = resolve })
  const started = new Promise<void>((resolve) => { traceStarted = resolve })
  let sent = 0
  const stale = E.fetchSelectedEgress(url, undefined, async () => { sent++; return new Response("must not be sent") })
  await started
  assert.equal(probes.length, 3)
  let finish!: (outcome: import("../../src/larpcode-egress.js").EgressRotationOutcome) => void
  const rotation = E.runEgressRotation("warp", () => new Promise((resolve) => { finish = resolve }), false)
  await Promise.resolve()
  await Promise.resolve()
  releaseTrace()
  await assert.rejects(stale, /unavailable or unverified/)
  assert.equal(sent, 0)
  const waiting = E.selectedEgressProxy(url)
  await Promise.resolve()
  assert.equal(probes.length, 3)
  finish({ status: "unverified", mode: "warp", ip_before: null, ip_after: null, steps: [] })
  await rotation
  assert.equal(await waiting, "http://127.0.0.1:40000")
  assert.equal(probes.length, 4)
} else {
  const result = await E.rotateEgress()
  if (scenario === "rotated" || scenario === "fallback-endpoint") {
    assert.equal(result, "2001:0db8:0002:0002")
    assert.equal(E.egressRotationStatus().last?.status, "rotated")
    assert.ok(diagnostics.some((line) => line.includes("ip_before=")))
    assert.ok(diagnostics.some((line) => line.includes("ip_after=")))
    assert.ok(diagnostics.some((line) => line.includes("status after reconnect=connected")))
  } else assert.equal(result, undefined)
  if (["trace-off", "trace-unknown"].includes(scenario)) {
    assert.equal(commands.filter((command) => command !== "status").length, 0)
  }
  if (scenario === "post-off" || scenario === "family-change" || scenario === "endpoint-failure") {
    assert.equal(E.egressRotationStatus().last?.status, "unverified")
    assert.ok(probes.every((url) => url.includes("www.cloudflare")))
  }
  if (scenario === "fallback-endpoint") {
    assert.ok(probes[0].includes("www.cloudflare"))
    assert.ok(probes.slice(1).every((url) => url.includes("1.1.1.1")))
  }
  const beforeCommands = commands.length
  assert.equal(await E.forceRotateEgress(), undefined)
  assert.equal(commands.length, beforeCommands)
  assert.ok(!commands.some((command) => command.startsWith("registration")))
  assert.ok(!probes.some((url) => url.includes("ipify")))
  assert.equal(E.egressRotationStatus().running, false)
  // The actual trace API must also honor a pinned endpoint, without fallback.
  const pinned = await W.probeWarpTrace({ endpoint: "https://not-allowed.test/", proxyUrl: null })
  assert.equal(pinned.ok, false)
}
console.log(JSON.stringify({ scenario, passed: true, commands: commands.length, probes: probes.length }))
