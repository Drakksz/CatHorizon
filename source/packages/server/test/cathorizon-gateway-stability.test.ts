import { afterEach, beforeEach, expect, spyOn, test } from "bun:test"
import fs from "node:fs"
import http from "node:http"
import net from "node:net"
import os from "node:os"
import path from "node:path"
import * as Settings from "@opencode/util/larpcode-settings"
import { getGatewayStatus, setGatewayBridgeForTesting, startGateway, stopGateway } from "../src/gambiarra-local-gateway"

const fixtureRoot = process.env.CATHORIZON_HOME
if (!fixtureRoot || !path.resolve(fixtureRoot).startsWith(path.resolve(os.tmpdir()) + path.sep) ||
    !process.env.XDG_CONFIG_HOME || !process.env.XDG_DATA_HOME || !process.env.OPENCODE_CONFIG_DIR ||
    !path.resolve(Settings.filePath()).startsWith(path.resolve(fixtureRoot) + path.sep)) {
  throw new Error("Gateway stability tests require a disposable CATHORIZON_HOME and XDG/config/DB environment.")
}

const key = "cathorizon-gateway-stability-fixture-key"
const servers: http.Server[] = []
let restoreFactory: (() => void) | undefined
const settingsPath = Settings.filePath()
const originalSettings = fs.existsSync(settingsPath) ? fs.readFileSync(settingsPath) : undefined

async function port() {
  const reserved = net.createServer()
  await new Promise<void>((resolve) => reserved.listen(0, "127.0.0.1", resolve))
  const address = reserved.address() as net.AddressInfo
  await new Promise<void>((resolve) => reserved.close(() => resolve()))
  return address.port
}

function within<T>(promise: Promise<T>, milliseconds = 500): Promise<T | "timeout"> {
  let timer: ReturnType<typeof setTimeout>
  return Promise.race([promise, new Promise<"timeout">((resolve) => {
    timer = setTimeout(() => resolve("timeout"), milliseconds)
  })]).finally(() => clearTimeout(timer))
}

beforeEach(async () => {
  await stopGateway()
  Settings.set({ localGatewayEnabled: false, localGatewayApiKey: key, localGatewayFailover: false })
  const createServer = http.createServer
  const spy = spyOn(http, "createServer").mockImplementation(((...args: Parameters<typeof http.createServer>) => {
    const server = createServer(...args)
    servers.push(server)
    return server
  }) as typeof http.createServer)
  restoreFactory = () => spy.mockRestore()
})

afterEach(async () => {
  for (const server of servers.splice(0)) {
    server.closeAllConnections()
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
  await stopGateway()
  setGatewayBridgeForTesting(undefined)
  restoreFactory?.()
  restoreFactory = undefined
  if (originalSettings) fs.writeFileSync(settingsPath, originalSettings)
  else if (fs.existsSync(settingsPath)) fs.unlinkSync(settingsPath)
})

test.each(["chat/completions", "responses", "messages"])("stopping %s aborts an active SSE upstream and completes without client intervention", async (protocol) => {
  const selectedPort = await port()
  let upstreamSignal: AbortSignal | undefined
  setGatewayBridgeForTesting({
    listModels: async () => [{ id: "fixture-public/exact", providerID: "fixture-public", modelID: "exact", name: "Fixture" }],
    streamChat: async (input) => {
      upstreamSignal = input.signal
      input.onDelta({ content: "fixture first chunk" })
      return new Promise((_, reject) => input.signal!.addEventListener("abort", () => reject(new Error("fixture cancelled")), { once: true }))
    },
  })
  await startGateway(selectedPort)
  let client: http.ClientRequest | undefined
  let incoming: http.IncomingMessage | undefined
  try {
    await new Promise<void>((resolve, reject) => {
      client = http.request({ hostname: "127.0.0.1", port: selectedPort, method: "POST", path: "/v1/" + protocol,
        headers: { authorization: `Bearer ${key}`, "content-type": "application/json" } }, (response) => {
        incoming = response
        response.once("data", () => resolve())
        response.on("error", () => {})
      })
      client.on("error", reject)
      client.end(JSON.stringify({ model: "fixture-public/exact", stream: true, messages: [{ role: "user", content: "fixture" }] }))
    })
    const stopped = stopGateway()
    expect(await within(stopped)).toBeUndefined()
    expect(upstreamSignal?.aborted).toBe(true)
    expect(getGatewayStatus().running).toBe(false)
  } finally { incoming?.destroy(); client?.destroy() }
})

test("concurrent starts retain only the latest owned listener and stop releases both ports", async () => {
  const firstPort = await port(), secondPort = await port()
  const [first, second] = await Promise.all([startGateway(firstPort), startGateway(secondPort)])
  expect(first.running).toBe(true)
  expect(second.running).toBe(true)
  expect(servers).toHaveLength(2)
  expect(servers[0]!.listening).toBe(false)
  expect(servers[1]!.listening).toBe(true)
  await stopGateway()
  expect(servers.every((server) => !server.listening)).toBe(true)
})
