import { afterEach, expect, test } from "bun:test"
import { Effect, Layer, Option } from "effect"
import { HttpRouter, HttpServer } from "effect/http"
import { MAX_INPUT_BYTES, MigrationError, type ImportResult } from "@opencode/core/cathorizon-session-migration"
import { makeSessionMigrationLayer, SessionMigrationRoute } from "../src/handlers/cathorizon-session-migration"
import { ServerAuth } from "../src/auth"

if (!process.env.XDG_CONFIG_HOME || !process.env.XDG_DATA_HOME || !process.env.OPENCODE_TEST_HOME)
  throw new Error("Session migration tests require explicit temporary XDG and HOME isolation")

const disposals: Array<() => Promise<void>> = []
afterEach(async () => { for (const dispose of disposals.splice(0)) await dispose() })
function web(configured = true, error?: MigrationError, maxBodyBytes = MAX_INPUT_BYTES) {
  const inputs: unknown[] = []
  const result: ImportResult = { sessionID: "ses_fixture_copy", imported: true, alreadyImported: false,
    counts: { messages: 2, toolResults: 0, inlineAttachments: 0, unavailableAttachments: 0 }, warnings: [] }
  const layer = makeSessionMigrationLayer((input) => { inputs.push(input); return error ? Effect.fail(error) : Effect.succeed(result) }, maxBodyBytes).pipe(
    Layer.provide(Layer.succeed(ServerAuth.Config, { username: "opencode", password: configured ? Option.some("fixture") : Option.none() })),
    Layer.provide(HttpServer.layerServices),
  )
  const server = HttpRouter.toWebHandler(layer, { disableLogger: true })
  disposals.push(() => server.dispose())
  const request = (body: string | ReadableStream<Uint8Array> = "{}", headers: Record<string, string> = {}, host = "127.0.0.1") =>
    server.handler(new Request(`http://${host}${SessionMigrationRoute}`, { method: "POST", body,
      headers: { host, authorization: "Basic " + btoa("opencode:fixture"), "content-type": "application/json", ...headers } }))
  return { request, inputs, result }
}

test("requires canonical auth, local management and the same browser origin", async () => {
  const f = web()
  expect((await f.request("{}", { authorization: "" })).status).toBe(401)
  expect((await f.request("{}", { origin: "https://other.invalid" })).status).toBe(403)
  expect((await f.request("{}", { "sec-fetch-site": "cross-site" })).status).toBe(403)
  expect((await f.request("{}", {}, "remote.invalid")).status).toBe(403)
  expect((await web(false).request()).status).toBe(503)
  expect(f.inputs).toEqual([])
  expect((await f.request("{}", { origin: "http://127.0.0.1" })).status).toBe(200)
})

test("canonical signed session cookies authorize only the same browser origin", async () => {
  const f = web()
  const token = ServerAuth.issueSession({ username: "opencode", password: Option.some("fixture") })!
  const headers = { authorization: "", cookie: `${ServerAuth.sessionCookieName("127.0.0.1")}=${token}`,
    origin: "http://127.0.0.1" }
  expect((await f.request("{}", headers)).status).toBe(200)
  expect((await f.request("{}", { ...headers, origin: "http://127.0.0.1:12345" })).status).toBe(401)
  expect((await f.request("{}", { ...headers, cookie: headers.cookie + "invalid" })).status).toBe(401)
  expect(f.inputs).toHaveLength(1)
})

test("returns only the import result, without transcript, auth or configuration", async () => {
  const f = web(), input = { transcript: { privateFixture: "never-return-history" } }
  const response = await f.request(JSON.stringify(input))
  expect(response.status).toBe(200)
  expect(response.headers.get("cache-control")).toBe("no-store")
  const text = await response.text()
  expect(JSON.parse(text)).toEqual(f.result)
  expect(text).not.toContain("never-return-history")
  expect(f.inputs).toEqual([input])
})

test("invalid JSON/content type and declared excessive size do not reach the importer", async () => {
  const f = web()
  expect((await f.request("{invalid")).status).toBe(400)
  expect((await f.request("{}", { "content-type": "text/plain" })).status).toBe(415)
  expect((await f.request("{}", { "content-length": String(MAX_INPUT_BYTES + 1) })).status).toBe(413)
  expect(f.inputs).toEqual([])
})

test("an actual streamed body above the injected fixture limit is cancelled before any write or extra body read", async () => {
  expect(MAX_INPUT_BYTES).toBe(64 * 1024 * 1024)
  const limit = 1024, f = web(true, undefined, limit)
  let pulls = 0, cancelled = false
  const body = new ReadableStream<Uint8Array>({ pull(controller) {
    pulls++
    if (pulls === 1) controller.enqueue(new Uint8Array(limit).fill(32))
    else if (pulls === 2) controller.enqueue(new Uint8Array([32]))
    else throw new Error("Read exceeded the bounded fixture")
  }, cancel() { cancelled = true } }, { highWaterMark: 0 })
  const response = await f.request(body)
  expect(response.status).toBe(413)
  expect(pulls).toBe(2)
  expect(cancelled).toBe(true)
  expect(f.inputs).toEqual([])
})

test("provided JSON exactly at the fixture limit is accepted without reducing its history", async () => {
  const f = web(true, undefined, 1024), text = '{"transcript":{"text":"synthetic history"}}'
  const response = await f.request(text + " ".repeat(1024 - text.length))
  expect(response.status).toBe(200)
  expect(f.inputs[0]).toEqual(JSON.parse(text))
})

test("changed source reports explicit conflict and errors do not echo private payloads", async () => {
  const f = web(true, new MigrationError("source_changed"))
  const response = await f.request('{"private":"sensitive-fixture"}')
  expect(response.status).toBe(409)
  expect(await response.text()).not.toContain("sensitive-fixture")
})
