import { describe, expect, test } from "bun:test"
import { verifiedWarpTraceIp } from "../src/larpcode-warp.js"
import { freshEgressBlock, isInfiniteEgressModel, isIpWideEgressError } from "../src/larpcode-egress.js"
import fs from "node:fs"
import path from "node:path"
import { fetchWithHeadersTimeout } from "../src/no-timeout-fetch.js"
import { freeFallbackEnabled, runFreeFallback } from "../src/larpcode-egress.js"
import * as Settings from "../src/larpcode-settings.js"

describe("WARP egress proof", () => {
  test("accepts only a Cloudflare trace proving warp on or plus", () => {
    expect(verifiedWarpTraceIp({ ok: true, ip: "203.0.113.10", warp: "on", leak: false })).toBe("203.0.113.10")
    expect(verifiedWarpTraceIp({ ok: true, ip: "203.0.113.11", warp: "plus", leak: false })).toBe("203.0.113.11")
  })

  test("rejects direct or unverified IPs instead of masking a silent leak", () => {
    expect(verifiedWarpTraceIp({ ok: true, ip: "203.0.113.12", warp: "off", leak: true })).toBeNull()
    expect(verifiedWarpTraceIp({ ok: true, ip: "203.0.113.13", warp: "unknown", leak: false })).toBeNull()
    expect(verifiedWarpTraceIp({ ok: false, ip: "203.0.113.14", warp: "on", leak: false })).toBeNull()
  })
})

test("rejects a same IPv6 /64, spent block, invalid IP, and family change", () => {
  expect(freshEgressBlock("2001:db8:1:1::1", "2001:db8:1:1::ff", new Set())).toBeUndefined()
  expect(freshEgressBlock("2001:db8:1:1::1", "203.0.113.1", new Set())).toBeUndefined()
  expect(freshEgressBlock("203.0.113.1", "2001:db8:1:1::1", new Set())).toBeUndefined()
  expect(freshEgressBlock("203.0.113.1", "invalid", new Set())).toBeUndefined()
  expect(freshEgressBlock("203.0.113.1", "203.0.113.2", new Set(["203.0.113.2"]))).toBeUndefined()
})

test("a call-signature fetcher keeps SSE alive after headers and forwards cancellation", async () => {
  const parent = new AbortController()
  let observed: AbortSignal | null | undefined
  const response = await fetchWithHeadersTimeout("https://fixture.invalid/stream", { signal: parent.signal }, 10,
    async (_input, init) => {
      observed = init?.signal
      return new Response(new ReadableStream({ start(controller) { controller.enqueue(new TextEncoder().encode("data: fixture\n\n")) } }))
    })
  await Bun.sleep(25)
  expect(observed?.aborted).toBe(false)
  const reader = response.body!.getReader()
  expect(new TextDecoder().decode((await reader.read()).value)).toBe("data: fixture\n\n")
  parent.abort()
  expect(observed?.aborted).toBe(true)
  await reader.cancel()
})

test("only nine catalog identities with no positive price component can rotate", () => {
  const included = ["opencode", "pollinations", "beaverai", "ovhcloud", "kilo-free", "vireonix", "jarvisclaw", "apisfreellm", "miklium"]
  for (const provider of included) {
    expect(isInfiniteEgressModel(provider, {})).toBe(true)
    expect(isInfiniteEgressModel(provider, { cost: [] })).toBe(true)
    for (const cost of [{ input: 1 }, { output: 1 }, { cache: { read: 1 } }, { cache: { write: 1 } }, { input: NaN }]) {
      expect(isInfiniteEgressModel(provider, { cost: [cost] })).toBe(false)
    }
  }
  for (const provider of ["xingchi", "freegg", "agentrouter", "agentrouter-gemini", "ollama", "custom-free", "llm7", "aihorde", "yqcloud"]) {
    expect(isInfiniteEgressModel(provider, { cost: [] })).toBe(false)
  }
  expect(isIpWideEgressError(429, "IP address quota reached")).toBe(true)
  for (const body of ["BudgetLimit", "GoUsageLimit", "account quota reached", "FreeUsageLimit billing", "PROMOTION_MODEL_LIMIT_REACHED", "Sign up for free to continue"]) {
    expect(isIpWideEgressError(429, body)).toBe(false)
  }
  expect(isIpWideEgressError(402, "IP quota")).toBe(false)
})

test("free-provider fallback gate respects the user toggle and mode policy", async () => {
  const oldFallback = process.env.LARPCODE_FREE_FALLBACK
  const oldMode = process.env.LARPCODE_MODE
  let sent = 0
  try {
    process.env.LARPCODE_FREE_FALLBACK = "0"
    process.env.LARPCODE_MODE = "normal"
    expect(freeFallbackEnabled()).toBe(false)
    expect(await runFreeFallback(async () => { sent++; return true })).toBeUndefined()
    process.env.LARPCODE_FREE_FALLBACK = "1"
    Settings.ModePolicies.normal.fallback = false
    expect(freeFallbackEnabled()).toBe(false)
    expect(await runFreeFallback(async () => { sent++; return true })).toBeUndefined()
    Settings.ModePolicies.normal.fallback = true
    expect(freeFallbackEnabled()).toBe(true)
    expect(await runFreeFallback(async () => { sent++; return true })).toBe(true)
    expect(sent).toBe(1)
  } finally {
    Settings.ModePolicies.normal.fallback = true
    if (oldFallback === undefined) delete process.env.LARPCODE_FREE_FALLBACK
    else process.env.LARPCODE_FREE_FALLBACK = oldFallback
    if (oldMode === undefined) delete process.env.LARPCODE_MODE
    else process.env.LARPCODE_MODE = oldMode
  }
})

for (const scenario of ["rotated", "same-ip", "same-block", "trace-off", "trace-unknown", "post-off", "endpoint-failure", "family-change", "fallback-endpoint", "command-failure", "connect-failure", "budgets", "tor-unverified", "tor-same", "exceptions", "fallback-off", "proxy-off", "proxy-unverified", "proxy-unavailable", "proxy-plus", "proxy-cache"]) {
  test(`production rotation entry points in isolated mocked child: ${scenario}`, async () => {
    const root = process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "Temp", "opencode") : process.cwd()
    const temporary = fs.mkdtempSync(path.join(root, "cathorizon-egress-"))
    try {
      const child = Bun.spawn([process.execPath, path.join(import.meta.dir, "fixtures/cathorizon-egress-child.ts"), scenario], {
        env: { ...process.env, XDG_DATA_HOME: path.join(temporary, "data"), XDG_CONFIG_HOME: path.join(temporary, "config"),
          XDG_STATE_HOME: path.join(temporary, "state"), XDG_CACHE_HOME: path.join(temporary, "cache"),
          LARPCODE_EGRESS: "warp", LARPCODE_FORCE_TOR: "0", LARPCODE_AUTO_ROTATE: "1", LARPCODE_MODE: "normal",
          LARPCODE_AUTO_ROTATE_MAX_PER_HOUR: "1000", LARPCODE_WARP_ROTATE: "1" },
        stdout: "pipe", stderr: "pipe",
      })
      const [stdout, stderr, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited])
      expect({ code, stderr, stdout }).toMatchObject({ code: 0, stderr: "" })
      expect(JSON.parse(stdout).passed).toBe(true)
    } finally { fs.rmSync(temporary, { recursive: true, force: true }) }
  })
}
