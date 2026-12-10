import { mock } from "bun:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import net from "node:net"
import * as childProcess from "node:child_process"
import type { EgressRotationOutcome } from "../../src/larpcode-egress.js"

// Exercise the installed production sink and real coordinator in an isolated profile.
const dataRoot = process.env.XDG_DATA_HOME
assert.ok(dataRoot && process.env.XDG_CONFIG_HOME && process.env.XDG_STATE_HOME && process.env.XDG_CACHE_HOME)
const scenario = process.argv[2]
let blockedIO = 0
const forbiddenIO = () => { blockedIO++; throw new Error("Fixture must not execute network or commands") }
globalThis.fetch = Object.assign(forbiddenIO, { preconnect: forbiddenIO })
mock.module("node:child_process", () => ({ ...childProcess, execFile: forbiddenIO, spawn: forbiddenIO }))
const realNet = { ...net }
mock.module("node:net", () => ({ ...realNet, connect: forbiddenIO, default: { ...realNet, connect: forbiddenIO } }))

const egress = await import("../../src/larpcode-egress.js")
const registerSink = egress.setEgressDiagnostics
let emit!: (message: string) => void
mock.module("../../src/larpcode-egress.js", () => ({
  ...egress,
  setEgressDiagnostics(sink: (message: string) => void) { emit = sink; registerSink(sink) },
}))
await import("../../src/larpcode-impersonate-fetch.js")
assert.equal(typeof emit, "function")

let assertions = 0
const equal = (actual: unknown, expected: unknown) => { assert.deepEqual(actual, expected); assertions++ }
const fixedEvents = [
  ["[warp] initial status=connected", "routing.warp-started"],
  ["[warp] disconnected status=disconnected", "routing.warp-disconnected"],
  ["[warp] status after reconnect=connected", "routing.warp-reconnected"],
  ["[warp] retry status=connected", "routing.warp-reconnected"],
  ["[egress] mode=warp post_status=rotated", "routing.warp-rotated"],
  ["[egress] mode=warp post_status=same_ip", "routing.warp-same-ip"],
  ["[egress] mode=warp post_status=unverified", "routing.warp-unverified"],
  ["[egress] mode=warp post_status=failed", "routing.warp-failed"],
  ["[egress] mode=warp post_status=skipped", "routing.warp-skipped"],
] as const
const expected: string[] = []

if (scenario === "events") {
  for (const [message, event] of fixedEvents) { emit(message); expected.push(event) }
} else if (scenario === "privacy") {
  const privateMessages = [
    "[warp] ip_before=203.0.113.77",
    "[egress] ip_after=2001:db8:1234:5678::77",
    "[warp] connect code=0 out=fixture-private-body",
    "[warp] exception step=connect error=fixture-private-error",
    "Authorization: Bearer fixture-private-token",
    'body={"prompt":"fixture-private-prompt"}',
    "[warp] trace endpoint=https://fixture-private.test/path?secret=fixture-private-query",
    "[warp] initial status=disconnected",
    "[warp] disconnected status=connected",
    "[warp] status after reconnect=unknown",
    "[warp] retry status=disconnected",
    ...["rotated", "same_ip", "unverified", "failed", "skipped"].flatMap((status) => [
      `[warp] post_status=${status}`,
      `[egress] mode=tor post_status=${status}`,
    ]),
    ...fixedEvents.flatMap(([message]) => [
      `fixture-private-prefix ${message}`,
      `${message} fixture-private-suffix`,
      `${message}\n`,
      `${message}\r\nfixture-private-line`,
      `${message}\0fixture-private-nul`,
      `\u001b[31m${message}`,
      ` ${message}`,
    ]),
  ]
  for (const message of privateMessages) { emit(message); expected.push("routing.egress") }
} else if (scenario === "coordinator") {
  const before = "2001:db8:1:1::1"
  const after = "2001:db8:2:2::1"
  const outcomes: Array<[EgressRotationOutcome, EgressRotationOutcome["status"], string]> = [
    [{ status: "rotated", mode: "warp", ip_before: before, ip_after: after, steps: [] }, "rotated", "routing.warp-rotated"],
    [{ status: "same_ip", mode: "warp", ip_before: before, ip_after: before, steps: [] }, "same_ip", "routing.warp-same-ip"],
    [{ status: "unverified", mode: "warp", ip_before: null, ip_after: null, steps: [] }, "unverified", "routing.warp-unverified"],
    [{ status: "failed", mode: "warp", step: "connect", error: "fixture-private-error", steps: [] }, "failed", "routing.warp-failed"],
    [{ status: "skipped", mode: "warp", reason: "fixture-private-reason" }, "skipped", "routing.warp-skipped"],
    [{ status: "rotated", mode: "warp", ip_before: before, ip_after: before, steps: [] }, "unverified", "routing.warp-unverified"],
    [{ status: "rotated", mode: "warp", ip_before: before, ip_after: "2001:db8:1:1::99", steps: [] }, "same_ip", "routing.warp-same-ip"],
    [{ status: "rotated", mode: "warp", ip_before: before, ip_after: "203.0.113.77", steps: [] }, "unverified", "routing.warp-unverified"],
  ]
  for (const [outcome, status, event] of outcomes) {
    egress.resetEgressRotationStateForTests()
    const result = await egress.runEgressRotation("warp", async () => {
      emit("[warp] post_status=rotated") // The cycle's optimistic line cannot authorize a final success.
      return outcome
    }, false)
    equal(result.status, status)
    expected.push("routing.egress", event)
  }
  egress.resetEgressRotationStateForTests()
  const thrown = await egress.runEgressRotation("warp", async () => { throw new Error("fixture-private-error") }, false)
  equal(thrown.status, "failed")
  expected.push("routing.warp-failed")
} else throw new Error("Unknown diagnostic fixture scenario")

const rawLog = fs.readFileSync(path.join(dataRoot, "opencode", "log", "larpcode-diag.log"), "utf8")
const entries = rawLog.trimEnd().split("\n").map((line) => {
  const match = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z) (\{.*\})$/.exec(line)
  equal(Boolean(match), true)
  return JSON.parse(match![2]!) as Record<string, unknown>
})
equal(entries, expected.map((event) => ({ event })))
for (const entry of entries) equal(/^(?:impersonate|fallback|context-engine|routing|retry)\.[a-z-]+$/.test(String(entry.event)), true)
for (const secret of ["203.0.113.77", "2001:db8:", "fixture-private", "Authorization", "post_status=", "[warp]", "[egress]"]) {
  equal(rawLog.includes(secret), false)
}
equal(blockedIO, 0)
console.log(JSON.stringify({ scenario, passed: true, assertions, entries: entries.length, blockedIO }))
