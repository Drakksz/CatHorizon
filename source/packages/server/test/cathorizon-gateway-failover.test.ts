import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from "bun:test"
import fs from "node:fs"
import http from "node:http"
import net from "node:net"
import os from "node:os"
import path from "node:path"
import * as LarpcodeSettings from "@opencode/util/larpcode-settings"
import { Layer } from "effect"
import { HttpRouter, HttpServer } from "effect/http"
import {
  clearCooldowns,
  gatewayStateFilePath,
  getGatewayStatus,
  getGatewayTelemetry,
  resetGatewayTelemetryForTesting,
  setGatewayBridgeForTesting,
  startGateway,
  stopGateway,
  type GatewayModelEntry,
  type RuntimeBridge,
} from "../src/gambiarra-local-gateway"
import { CathorizonClaudeStatus } from "../src/cathorizon-claude-status"
import { CatHorizonExtensionsApiLayer } from "../src/handlers/cathorizon-extensions-api"

const TEST_API_KEY = "cathorizon-failover-test-key-123456"
const settingsFile = LarpcodeSettings.filePath()
const envKeys = [
  "XDG_DATA_HOME",
  "XDG_CONFIG_HOME",
  "GAMBIARRA_GATEWAY_ENABLED",
  "GAMBIARRA_GATEWAY_FAILOVER",
  "GAMBIARRA_GATEWAY_COOLDOWN_SEC",
  "GAMBIARRA_GATEWAY_MAX_ATTEMPTS",
  "GAMBIARRA_GATEWAY_CONTEXT_SANITIZE",
  "CLAUDE_CONFIG_DIR",
] as const

let originalSettingsBytes: Buffer | null = null
let savedEnv: Record<string, string | undefined> = {}
let tmpRoot = ""
let port = 0

async function reserveEphemeralPort(): Promise<number> {
  const srv = net.createServer()
  await new Promise<void>((resolve) => srv.listen(0, "127.0.0.1", resolve))
  const addr = srv.address()
  if (!addr || typeof addr === "string") throw new Error("Failed to reserve ephemeral TCP port")
  const p = addr.port
  await new Promise<void>((resolve) => srv.close(() => resolve()))
  return p
}

function httpRequest(options: {
  port: number
  method: "GET" | "POST" | "OPTIONS"
  path: string
  headers?: Record<string, string>
  body?: unknown
}): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string }> {
  return new Promise((resolve, reject) => {
    const payload = options.body !== undefined ? JSON.stringify(options.body) : undefined
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port: options.port,
        method: options.method,
        path: options.path,
        headers: {
          ...(payload !== undefined ? { "content-type": "application/json", "content-length": String(Buffer.byteLength(payload)) } : {}),
          ...(options.headers ?? {}),
        },
      },
      (res) => {
        let data = ""
        res.setEncoding("utf8")
        res.on("data", (chunk) => {
          data += chunk
        })
        res.on("end", () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: data }))
      },
    )
    req.on("error", reject)
    if (payload !== undefined) req.write(payload)
    req.end()
  })
}

const catalogModels: GatewayModelEntry[] = [
  { id: "opencode/model-a", providerID: "opencode", modelID: "model-a", name: "Model A" },
  { id: "ovhcloud/model-b", providerID: "ovhcloud", modelID: "model-b", name: "Model B" },
  { id: "pollinations/model-c", providerID: "pollinations", modelID: "model-c", name: "Model C" },
  // Excluded providers intentionally included in mock bridge to prove gateway always filters them out!
  { id: "xingchi/private-1", providerID: "xingchi", modelID: "private-1", name: "Private Xingchi" },
  { id: "freegg/private-2", providerID: "freegg", modelID: "private-2", name: "Private FreeGG" },
  { id: "agentrouter/private-3", providerID: "agentrouter", modelID: "private-3", name: "Private AgentRouter" },
  { id: "agentrouter-gemini/private-4", providerID: "agentrouter-gemini", modelID: "private-4", name: "Private ARG" },
  { id: "cathorizon-local/self-loop", providerID: "cathorizon-local", modelID: "self-loop", name: "Self" },
]

beforeAll(() => {
  originalSettingsBytes = fs.existsSync(settingsFile) ? fs.readFileSync(settingsFile) : null
})

afterAll(async () => {
  await stopGateway()
  setGatewayBridgeForTesting(undefined)
  if (originalSettingsBytes !== null) {
    fs.mkdirSync(path.dirname(settingsFile), { recursive: true })
    fs.writeFileSync(settingsFile, originalSettingsBytes)
  } else if (fs.existsSync(settingsFile)) {
    fs.unlinkSync(settingsFile)
  }
})

beforeEach(async () => {
  savedEnv = Object.fromEntries(envKeys.map((k) => [k, process.env[k]]))
  tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cathorizon-gw-failover-"))
  const xdgData = path.join(tmpRoot, "xdg-data")
  const xdgConfig = path.join(tmpRoot, "xdg-config")
  fs.mkdirSync(path.join(xdgData, "opencode"), { recursive: true })
  fs.mkdirSync(path.join(xdgConfig, "opencode"), { recursive: true })
  process.env.XDG_DATA_HOME = xdgData
  process.env.XDG_CONFIG_HOME = xdgConfig
  process.env.GAMBIARRA_GATEWAY_ENABLED = "1"
  process.env.GAMBIARRA_GATEWAY_FAILOVER = "0"
  process.env.GAMBIARRA_GATEWAY_COOLDOWN_SEC = "45"
  process.env.GAMBIARRA_GATEWAY_MAX_ATTEMPTS = "3"
  process.env.GAMBIARRA_GATEWAY_CONTEXT_SANITIZE = "0"

  LarpcodeSettings.set({ localGatewayApiKey: TEST_API_KEY, localGatewayModel: "" })
  resetGatewayTelemetryForTesting()
  CathorizonClaudeStatus.resetCaches()
  port = await reserveEphemeralPort()
})

afterEach(async () => {
  await stopGateway()
  setGatewayBridgeForTesting(undefined)
  resetGatewayTelemetryForTesting()
  for (const k of envKeys) {
    if (savedEnv[k] === undefined) delete process.env[k]
    else process.env[k] = savedEnv[k]
  }
  try {
    fs.rmSync(tmpRoot, { recursive: true, force: true })
  } catch {
    /* ignore */
  }
})

describe("CatHorizon local gateway failover, strict 404 gate, cooldowns, and sanitization", () => {
  test("explicit excluded or unknown models ALWAYS return HTTP 404 before SSE even with localGatewayFailover=true", async () => {
    process.env.GAMBIARRA_GATEWAY_FAILOVER = "1"
    const calledModels: string[] = []
    const bridge: RuntimeBridge = {
      listModels: async () => catalogModels,
      streamChat: async (input) => {
        calledModels.push(String(input.model))
        return { model: String(input.model), fullText: "ok", reasoningText: "", toolCalls: [], finishReason: "stop" }
      },
    }
    setGatewayBridgeForTesting(bridge)
    await startGateway(port)

    const forbiddenRequests = [
      "xingchi/private-1",
      "freegg/private-2",
      "agentrouter/private-3",
      "agentrouter-gemini/private-4",
      "cathorizon-local/self-loop",
      "opencode/does-not-exist",
      "nonexistent-provider/model-x",
    ]

    for (const model of forbiddenRequests) {
      for (const stream of [false, true]) {
        const res = await httpRequest({
          port,
          method: "POST",
          path: "/v1/chat/completions",
          headers: { authorization: `Bearer ${TEST_API_KEY}` },
          body: { model, stream, messages: [{ role: "user", content: "hello" }] },
        })
        expect(res.status).toBe(404)
        expect(res.headers["content-type"]).toContain("application/json")
        expect(JSON.parse(res.body).error.type).toBe("model_not_found")
      }
    }
    // Zero upstream calls — never fell back silently!
    expect(calledModels).toEqual([])
  })

  test("with failover disabled (default), 429 on an allowed model returns 429 without switching models", async () => {
    process.env.GAMBIARRA_GATEWAY_FAILOVER = "0"
    const calledModels: string[] = []
    const bridge: RuntimeBridge = {
      listModels: async () => catalogModels,
      streamChat: async (input) => {
        calledModels.push(String(input.model))
        const err = Object.assign(new Error("Rate limit exceeded (429)"), { status: 429 })
        throw err
      },
    }
    setGatewayBridgeForTesting(bridge)
    await startGateway(port)

    const res = await httpRequest({
      port,
      method: "POST",
      path: "/v1/chat/completions",
      headers: { authorization: `Bearer ${TEST_API_KEY}` },
      body: { model: "opencode/model-a", stream: false, messages: [{ role: "user", content: "hi" }] },
    })
    expect(res.status).toBe(429)
    expect(calledModels).toEqual(["opencode/model-a"])
    expect(getGatewayTelemetry().failovers).toBe(0)
    expect(getGatewayTelemetry().cooldowns).toEqual([])
  })

  test("with failover enabled, 429/503 fails over across allowed models (JSON + deferred SSE), persists cooldown, degrades images on retry, and clears cooldowns", async () => {
    process.env.GAMBIARRA_GATEWAY_FAILOVER = "1"
    process.env.GAMBIARRA_GATEWAY_COOLDOWN_SEC = "60"
    process.env.GAMBIARRA_GATEWAY_MAX_ATTEMPTS = "3"

    const attempts: Array<{ model: string; userText: string }> = []
    const bridge: RuntimeBridge = {
      listModels: async () => catalogModels,
      streamChat: async (input) => {
        const model = String(input.model)
        const userMsg = input.messages.find((m) => m.role === "user")
        attempts.push({ model, userText: userMsg && "text" in userMsg ? userMsg.text : "" })

        if (model === "opencode/model-a") {
          throw Object.assign(new Error("429 Too Many Requests"), {
            status: 429,
            headers: { "retry-after": "120" },
          })
        }
        if (model === "ovhcloud/model-b") {
          throw Object.assign(new Error("503 Service Unavailable — daily quota exceeded"), { status: 503 })
        }
        input.onDelta({ content: "Recovered by Model C" })
        return {
          model,
          fullText: "Recovered by Model C",
          reasoningText: "",
          toolCalls: [],
          finishReason: "stop",
        }
      },
    }
    setGatewayBridgeForTesting(bridge)
    await startGateway(port)

    // 1. Streaming request with image part: A fails 429, B fails 503 daily limit, C succeeds with deferred SSE 200
    const sseRes = await httpRequest({
      port,
      method: "POST",
      path: "/v1/chat/completions",
      headers: { authorization: `Bearer ${TEST_API_KEY}` },
      body: {
        model: "opencode/model-a",
        stream: true,
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: "Describe image" },
              { type: "image_url", image_url: { url: "data:image/png;base64,AAAA" } },
            ],
          },
        ],
      },
    })

    expect(sseRes.status).toBe(200)
    expect(sseRes.headers["content-type"]).toContain("text/event-stream")
    expect(sseRes.body).toContain("Recovered by Model C")
    expect(sseRes.body).toContain("data: [DONE]")
    expect(attempts.map((a) => a.model)).toEqual(["opencode/model-a", "ovhcloud/model-b", "pollinations/model-c"])
    // Fallback attempts degraded multimodal image parts into text note
    expect(attempts[1]!.userText).toContain("[image omitted in fallback mode]")
    expect(attempts[2]!.userText).toContain("[image omitted in fallback mode]")
    // Never touched any excluded provider
    expect(attempts.some((a) => a.model.startsWith("xingchi/") || a.model.startsWith("freegg/"))).toBe(false)

    // Cooldowns persisted to disk with Retry-After (~120s) for A and daily limit (~3600s) for B
    const stateFile = gatewayStateFilePath()
    expect(fs.existsSync(stateFile)).toBe(true)
    const telemetry = getGatewayTelemetry()
    expect(telemetry.failovers).toBe(2)
    expect(telemetry.lastModel).toBe("pollinations/model-c")
    expect(telemetry.lastStatus).toBe(200)
    const coolA = telemetry.cooldowns.find((c) => c.key === "opencode/model-a")
    const coolB = telemetry.cooldowns.find((c) => c.key === "ovhcloud/model-b")
    expect(coolA).toBeDefined()
    expect(coolB).toBeDefined()
    const now = Date.now()
    expect(coolA!.until - now).toBeGreaterThan(90_000)
    expect(coolA!.until - now).toBeLessThanOrEqual(125_000)
    expect(coolB!.until - now).toBeGreaterThan(3_500_000)

    // 2. Subsequent request skips already-cooled A & B and goes straight to C!
    attempts.length = 0
    const nextRes = await httpRequest({
      port,
      method: "POST",
      path: "/v1/chat/completions",
      headers: { authorization: `Bearer ${TEST_API_KEY}` },
      body: { model: "opencode/model-a", stream: false, messages: [{ role: "user", content: "second" }] },
    })
    expect(nextRes.status).toBe(200)
    expect(JSON.parse(nextRes.body).model).toBe("pollinations/model-c")
    expect(attempts.map((a) => a.model)).toEqual(["pollinations/model-c"])

    // 3. /health exposes telemetry and cooldowns
    const health = await httpRequest({ port, method: "GET", path: "/health" })
    expect(health.status).toBe(200)
    const healthJson = JSON.parse(health.body)
    expect(healthJson.ok).toBe(true)
    expect(healthJson.telemetry.cooldowns).toHaveLength(2)

    // 4. clearCooldowns resets active cooldowns in memory and on disk
    const cleared = clearCooldowns()
    expect(cleared.cleared).toBe(2)
    expect(getGatewayTelemetry().cooldowns).toEqual([])
    expect(JSON.parse(fs.readFileSync(stateFile, "utf8")).cooldowns).toEqual([])
  })

  test("localGatewayContextSanitize=true clamps max_tokens, caps system prompt, and deduplicates tools", async () => {
    process.env.GAMBIARRA_GATEWAY_CONTEXT_SANITIZE = "1"
    let captured: { system: string[]; maxTokens?: number; toolsCount: number } | undefined
    const bridge: RuntimeBridge = {
      listModels: async () => catalogModels,
      streamChat: async (input) => {
        captured = {
          system: input.system,
          maxTokens: input.maxTokens,
          toolsCount: input.tools?.length ?? 0,
        }
        return { model: String(input.model), fullText: "sanitized", reasoningText: "", toolCalls: [], finishReason: "stop" }
      },
    }
    setGatewayBridgeForTesting(bridge)
    await startGateway(port)

    const res = await httpRequest({
      port,
      method: "POST",
      path: "/v1/chat/completions",
      headers: { authorization: `Bearer ${TEST_API_KEY}` },
      body: {
        model: "opencode/model-a",
        max_tokens: 99_999,
        reasoning_effort: "high",
        tools: [
          { type: "function", function: { name: "read", description: "1" } },
          { type: "function", function: { name: "READ", description: "dup" } },
          { type: "function", function: { name: "edit", description: "2" } },
        ],
        messages: [
          { role: "system", content: "S".repeat(40_000) },
          { role: "user", content: "hello" },
        ],
      },
    })
    expect(res.status).toBe(200)
    expect(captured?.maxTokens).toBe(4096)
    expect(captured?.toolsCount).toBe(2)
    expect(captured?.system[0]!.length).toBeLessThanOrEqual(32_000)
  })

  test("CatHorizonExtensionsApiLayer serves cooldown clear, backups, Claude usage, JB agents-sync, and OPTIONS preflights", async () => {
    // Seed a local Claude JSONL project transcript under isolated CLAUDE_CONFIG_DIR
    const claudeDir = path.join(tmpRoot, "claude-home")
    const projDir = path.join(claudeDir, "projects", "demo-proj")
    fs.mkdirSync(projDir, { recursive: true })
    fs.writeFileSync(
      path.join(projDir, "session1.jsonl"),
      [
        JSON.stringify({ type: "user", message: { role: "user", content: "hi" } }),
        JSON.stringify({
          type: "assistant",
          message: {
            id: "msg_1",
            usage: { input_tokens: 100, output_tokens: 40, cache_read_input_tokens: 20, cache_creation_input_tokens: 10 },
          },
        }),
        // Duplicate message ID with higher output_tokens -> deduplicated via Math.max
        JSON.stringify({
          type: "assistant",
          message: {
            id: "msg_1",
            usage: { input_tokens: 100, output_tokens: 80, cache_read_input_tokens: 20, cache_creation_input_tokens: 10 },
          },
        }),
      ].join("\n") + "\n",
      "utf8",
    )
    process.env.CLAUDE_CONFIG_DIR = claudeDir

    const web = HttpRouter.toWebHandler(CatHorizonExtensionsApiLayer.pipe(Layer.provide(HttpServer.layerServices)))
    try {
      const opt = await web.handler(new Request("http://127.0.0.1/_larpcode/backups", { method: "OPTIONS" }))
      expect(opt.status).toBe(204)

      const clearRes = await web.handler(
        new Request("http://127.0.0.1/_larpcode/gateway/cooldowns/clear", { method: "POST" }),
      )
      expect(clearRes.status).toBe(200)
      expect(await clearRes.json()).toMatchObject({ ok: true, cleared: 0 })

      const claudeUsageRes = await web.handler(
        new Request("http://127.0.0.1/_larpcode/claude/usage?force=1", { method: "GET" }),
      )
      expect(claudeUsageRes.status).toBe(200)
      expect(await claudeUsageRes.json()).toMatchObject({
        ok: true,
        input: 100,
        output: 80,
        cacheRead: 20,
        cacheWrite: 10,
        total: 210,
        projects: 1,
        chats: 1,
      })

      const targetProject = path.join(tmpRoot, "http-agents-project")
      fs.mkdirSync(targetProject, { recursive: true })
      const syncApply = await web.handler(
        new Request("http://127.0.0.1/_larpcode/jb/agents-sync", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ project: targetProject, action: "apply", name: "HTTP Test", text: "Test rule" }),
        }),
      )
      expect(syncApply.status).toBe(200)
      const appliedJson = (await syncApply.json()) as { ok: boolean; revision: string; backupId?: string }
      expect(appliedJson.ok).toBe(true)
      expect(appliedJson.backupId).toBeDefined()

      const listBackups = await web.handler(new Request("http://127.0.0.1/_larpcode/backups?kind=agents-md"))
      expect(listBackups.status).toBe(200)
      const listJson = (await listBackups.json()) as { ok: boolean; items: Array<{ id: string }> }
      expect(listJson.ok).toBe(true)
      expect(listJson.items.some((i) => i.id === appliedJson.backupId)).toBe(true)

      // getGatewayStatus reports the new fields cleanly
      expect(getGatewayStatus()).toMatchObject({
        failover: false,
        cooldownSec: 45,
        maxAttempts: 3,
        contextSanitize: false,
      })
    } finally {
      await web.dispose()
    }
  })
})
