import { afterAll, expect, test } from "bun:test"
import http from "node:http"
import net from "node:net"
import { getGatewayStatus, startGateway, stopGateway, syncGateway } from "../src/gambiarra-local-gateway"

const originalFetch = globalThis.fetch
globalThis.fetch = (() => { throw new Error("External fetch is forbidden in the local gateway contract") }) as typeof fetch
afterAll(async () => { await stopGateway(); globalThis.fetch = originalFetch })

test("the disabled gateway stays stopped without creating a model runtime", async () => {
  process.env.GAMBIARRA_GATEWAY_ENABLED = "0"
  await syncGateway()
  expect(getGatewayStatus()).toMatchObject({ enabled: false, running: false })
})

test("the loopback listener rejects requests until the real runtime bridge is ready", async () => {
  const reserved = net.createServer()
  await new Promise<void>((resolve) => reserved.listen(0, "127.0.0.1", resolve))
  const address = reserved.address()
  if (!address || typeof address === "string") throw new Error("Expected a local TCP address")
  const port = address.port
  await new Promise<void>((resolve) => reserved.close(() => resolve()))
  const status = await startGateway(port)
  expect(status.running).toBe(true)
  expect(status.baseURL).toBe(`http://127.0.0.1:${port}/v1`)
  try {
    const response = await new Promise<{ status: number; body: string }>((resolve, reject) => {
      http.get(`http://127.0.0.1:${port}/health`, (incoming) => {
        let body = ""
        incoming.setEncoding("utf8")
        incoming.on("data", (chunk) => { body += chunk })
        incoming.on("end", () => resolve({ status: incoming.statusCode ?? 0, body }))
      }).on("error", reject)
    })
    expect(response.status).toBe(503)
    expect(JSON.parse(response.body).error.type).toBe("service_unavailable")
  } finally {
    await stopGateway()
  }
  expect(getGatewayStatus().running).toBe(false)
})
