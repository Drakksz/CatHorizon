import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test"
import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import { EventEmitter } from "node:events"
import * as Settings from "@opencode/util/larpcode-settings"
import {
  gatewayModelAllowed,
  getGatewayStatus,
  listGatewayModels,
  startGateway,
  stopGateway,
  syncGateway,
} from "../src/gambiarra-local-gateway"

// The caller sets disposable XDG roots before resolving production modules.
// Reuse the shared offline boundary without replacing settings or the filter.
const root = process.env.AUTOJB_VALIDATION_ROOT
const guard = (globalThis as typeof globalThis & {
  __autojbGuard?: { installed: string[]; attempts: { operation: string }[] }
}).__autojbGuard
const settingsFile = Settings.filePath()
const relativeSettings = root ? path.relative(root, settingsFile) : ".."
if (!root || !guard?.installed.includes("fetch") || !process.env.XDG_DATA_HOME ||
    relativeSettings.startsWith("..") || path.isAbsolute(relativeSettings) ||
    !settingsFile.startsWith(process.env.XDG_DATA_HOME + path.sep)) {
  throw new Error("Gateway separation tests require the offline preload and disposable XDG settings")
}

const configuredPort = 43711
const explicitPort = 43127
const fixtureKey = "gateway-fixture-placeholder-never-a-real-key"
const settingNames = ["GAMBIARRA_GATEWAY_ENABLED", "GAMBIARRA_GATEWAY_PORT"] as const
const originalEnvironment = new Map(settingNames.map((name) => [name, process.env[name]]))

// The lifecycle tests capture the real request callback using a memory-only
// server. They exercise the 503 response without opening a listening socket.
class MemoryServer extends EventEmitter {
  listens: { port: number; host: string }[] = []
  closed = false

  listen(port: number, host: string, callback: () => void) {
    this.listens.push({ port, host })
    callback()
    return this
  }

  close(callback: () => void) {
    this.closed = true
    callback()
    return this
  }
}

function captureListener() {
  const server = new MemoryServer()
  let listener: http.RequestListener | undefined
  const factory = ((callback: http.RequestListener) => {
    listener = callback
    return server as unknown as http.Server
  }) as typeof http.createServer
  const createServer = spyOn(http, "createServer").mockImplementation(factory)
  return {
    server,
    createServer,
    request(route: string) {
      if (!listener) throw new Error("Expected the gateway to register its request callback")
      let status = 0
      let body = ""
      const headers = new Map<string, string>()
      const response = {
        setHeader(name: string, value: string) { headers.set(name, value) },
        writeHead(value: number) { status = value },
        end(value: string) { body = value },
      }
      listener.call(
        server as unknown as http.Server,
        { method: "GET", url: route, headers: {} } as http.IncomingMessage,
        response as unknown as http.ServerResponse,
      )
      return { status, body, headers }
    },
  }
}

let restoreHttp: (() => void) | undefined

beforeEach(async () => {
  await stopGateway()
  for (const name of settingNames) delete process.env[name]
  fs.mkdirSync(path.dirname(settingsFile), { recursive: true })
  fs.writeFileSync(settingsFile, JSON.stringify({
    localGatewayEnabled: false,
    localGatewayPort: configuredPort,
    localGatewayApiKey: fixtureKey,
    localGatewayModel: "",
  }, null, 2))
})

afterEach(async () => {
  await stopGateway()
  restoreHttp?.()
  restoreHttp = undefined
  for (const [name, value] of originalEnvironment) {
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
  }
  expect(guard!.attempts).toEqual([])
})

describe("CatHorizon gateway model separation", () => {
  test.each(["XiNgChI", "FrEeGg", "AgEnTrOuTeR", "AgEnTrOuTeR-GeMiNi"])(
    "keeps the private provider %s out even with an otherwise public endpoint",
    (providerID) => {
      expect(gatewayModelAllowed(providerID)).toBe(false)
      expect(gatewayModelAllowed(providerID, "https://openrouter.ai/api/v1")).toBe(false)
    },
  )

  test("the gateway cannot catalog itself under a different provider ID case", () => {
    for (const providerID of ["cathorizon-local", "CATHORIZON-LOCAL", "CatHorizon-Local"]) {
      expect(gatewayModelAllowed(providerID, "https://openrouter.ai/api/v1")).toBe(false)
      expect(gatewayModelAllowed(providerID)).toBe(false)
    }
  })

  test.each(["127.0.0.1", "LOCALHOST", "[::1]"])(
    "renaming a private proxy account does not expose its endpoint through %s",
    (host) => {
      const endpoint = `http://${host}:8787/v1`
      expect(gatewayModelAllowed("public-account-alias", endpoint)).toBe(false)
      expect(gatewayModelAllowed("second-independent-account", endpoint)).toBe(false)
      expect(gatewayModelAllowed("public-account-alias", "https://openrouter.ai/api/v1")).toBe(true)
    },
  )

  test("recognizes equivalent IPv4 loopback spellings without relying on the account name", () => {
    for (const endpoint of ["http://127.1:8787/v1", "http://2130706433:8787/v1"]) {
      expect(gatewayModelAllowed("fixture-free-provider", endpoint)).toBe(false)
    }
  })

  test("rejects IPv4-mapped loopback gateway and private proxy endpoints while keeping Ollama available", () => {
    const gatewayPort = 4199
    for (const host of ["[::ffff:127.0.0.1]", "[::ffff:7f00:1]"]) {
      expect(new URL(`http://${host}:${gatewayPort}/v1`).hostname).toBe("[::ffff:7f00:1]")
      for (const port of [gatewayPort, 8787]) {
        expect(gatewayModelAllowed("renamed-private-account", `http://${host}:${port}/v1`, gatewayPort)).toBe(false)
      }
      expect(gatewayModelAllowed("ollama", `http://${host}:11434/v1`, gatewayPort)).toBe(true)
    }
  })

  test("rejects configured and explicit gateway ports but permits a separate local model service", () => {
    expect(Settings.resolved().localGatewayPort).toBe(configuredPort)
    for (const host of ["127.0.0.1", "localhost", "[::1]"]) {
      expect(gatewayModelAllowed("fixture-provider", `http://${host}:${configuredPort}/v1`, explicitPort)).toBe(false)
      expect(gatewayModelAllowed("fixture-provider", `http://${host}:${explicitPort}/v1`, explicitPort)).toBe(false)
      expect(gatewayModelAllowed("ollama", `http://${host}:11434/v1`, explicitPort)).toBe(true)
    }
  })

  test("a persisted gateway port change updates recursion protection without changing provider accounts", () => {
    const oldEndpoint = `http://127.0.0.1:${configuredPort}/v1`
    const newPort = 43719
    const newEndpoint = `http://127.0.0.1:${newPort}/v1`
    expect(gatewayModelAllowed("unchanged-account", oldEndpoint, explicitPort)).toBe(false)
    expect(gatewayModelAllowed("unchanged-account", newEndpoint, explicitPort)).toBe(true)
    Settings.set({ localGatewayPort: newPort })
    expect(gatewayModelAllowed("unchanged-account", oldEndpoint, explicitPort)).toBe(true)
    expect(gatewayModelAllowed("unchanged-account", newEndpoint, explicitPort)).toBe(false)
  })

  test("server key changes leave private aliases excluded and independent public accounts available", () => {
    const before = fs.readFileSync(settingsFile, "utf8")
    expect(gatewayModelAllowed("account-one", "http://127.0.0.1:8787/v1")).toBe(false)
    expect(gatewayModelAllowed("account-two", "https://api.groq.com/openai/v1")).toBe(true)
    expect(fs.readFileSync(settingsFile, "utf8")).toBe(before)
    Settings.set({ localGatewayApiKey: "different-server-fixture-key-placeholder" })
    expect(gatewayModelAllowed("account-one", "http://127.0.0.1:8787/v1")).toBe(false)
    expect(gatewayModelAllowed("account-two", "https://api.groq.com/openai/v1")).toBe(true)
  })

  test("keeps other free providers and remote HTTPS ports available", () => {
    for (const [providerID, endpoint] of [
      ["openrouter-free", "https://openrouter.ai/api/v1"],
      ["groq-free", "https://api.groq.com/openai/v1"],
      ["other-free-account", "https://openrouter.ai:8787/api/v1"],
      ["other-account", `https://openrouter.ai:${configuredPort}/api/v1`],
    ]) {
      expect(gatewayModelAllowed(providerID!, endpoint!)).toBe(true)
    }
    expect(gatewayModelAllowed("provider-with-runtime-default-endpoint")).toBe(true)
  })

  test.each(["not a URL", "http://", "//localhost:8787/v1", "http://[::1"])(
    "rejects malformed endpoint %s without changing the settings fixture",
    (endpoint) => {
      const before = fs.readFileSync(settingsFile, "utf8")
      expect(gatewayModelAllowed("fixture-account", endpoint)).toBe(false)
      expect(fs.readFileSync(settingsFile, "utf8")).toBe(before)
    },
  )

  test("a disabled gateway stays stopped without a listener or model runtime", async () => {
    const captured = captureListener()
    restoreHttp = () => captured.createServer.mockRestore()
    const before = fs.readFileSync(settingsFile, "utf8")
    const status = await syncGateway()
    expect(status).toMatchObject({ enabled: false, running: false, port: configuredPort })
    expect(captured.createServer).not.toHaveBeenCalled()
    expect(await listGatewayModels()).toEqual([])
    expect(fs.readFileSync(settingsFile, "utf8")).toBe(before)
  })

  test("active port recursion is excluded and an unready bridge still returns 503", async () => {
    const captured = captureListener()
    restoreHttp = () => captured.createServer.mockRestore()
    Settings.set({ localGatewayEnabled: true })
    const runningPort = 42531
    const status = await startGateway(runningPort)
    expect(status.running).toBe(true)
    expect(captured.server.listens).toEqual([{ port: runningPort, host: "127.0.0.1" }])
    for (const host of ["127.0.0.1", "localhost", "[::1]"]) {
      expect(gatewayModelAllowed("renamed-server-route", `http://${host}:${runningPort}/v1`)).toBe(false)
    }
    for (const route of ["/health", "/v1/models"]) {
      const response = captured.request(route)
      expect(response.status).toBe(503)
      expect(JSON.parse(response.body).error.type).toBe("service_unavailable")
    }
    await stopGateway()
    expect(captured.server.closed).toBe(true)
    expect(getGatewayStatus().running).toBe(false)
  })
})
