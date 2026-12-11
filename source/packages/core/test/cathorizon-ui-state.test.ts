import { afterAll, afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test"
import fs from "node:fs"
import path from "node:path"
import { Layer, Option } from "effect"
import { HttpRouter, HttpServer } from "effect/http"
import { Global } from "@opencode/util/global"
import { CatHorizonUiState as Ui } from "../src/cathorizon-ui-state"
import { CatHorizonUiStateLayer } from "../../server/src/handlers/cathorizon-ui-state"
import { ServerAuth } from "../../server/src/auth"

const disposable = process.env.CATHORIZON_CURRENT_TEST_ROOT
if (!disposable || !path.isAbsolute(disposable) || !process.env.XDG_DATA_HOME
  || !Global.Path.data.startsWith(path.resolve(process.env.XDG_DATA_HOME) + path.sep)
  || !path.resolve(process.env.XDG_DATA_HOME).startsWith(path.resolve(disposable) + path.sep))
  throw new Error("UI state tests require helper-created disposable XDG roots before imports")

const suite = fs.mkdtempSync(path.join(disposable, "ui-state-"))
const originalData = Global.Path.data
const origin = "http://127.0.0.1:45678"
const authorization = "Basic " + btoa("opencode:synthetic-ui-state-password")
const api = HttpRouter.toWebHandler(CatHorizonUiStateLayer.pipe(
  Layer.provide(Layer.succeed(ServerAuth.Config, { username: "opencode", password: Option.some("synthetic-ui-state-password") })),
  Layer.provide(HttpServer.layerServices),
), { disableLogger: true })
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jKhQAAAAASUVORK5CYII=", "base64")
let fixture: string

beforeEach(() => {
  fixture = fs.mkdtempSync(path.join(suite, "case-"))
  Global.Path.data = path.join(fixture, "data")
})
afterEach(() => { Global.Path.data = originalData })
afterAll(async () => {
  await api.dispose()
  Global.Path.data = originalData
  fs.rmSync(suite, { recursive: true, force: true })
})

function request(route: "ui-state" | "ui-wallpaper", init: RequestInit = {}) {
  const headers = new Headers(init.headers)
  if (!headers.has("authorization")) headers.set("authorization", authorization)
  return api.handler(new Request(origin + "/_larpcode/" + route, { ...init, headers }))
}
const post = (state: unknown) => request("ui-state", {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ state }),
})
function put(file: string, bytes: string | Uint8Array) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, bytes)
}

describe("0.7.0 reference-compatible UI state", () => {
  test("fresh GETs and OPTIONS do not create state or wallpaper files", async () => {
    const state = await request("ui-state")
    expect(state.status).toBe(200)
    expect(await state.json()).toEqual({ ok: true, state: {} })
    expect(state.headers.get("cache-control")).toBe("no-store")
    expect((await request("ui-wallpaper")).status).toBe(404)
    const preflight = await request("ui-wallpaper", { method: "OPTIONS", headers: { authorization: "", origin } })
    expect(preflight.status).toBe(204)
    expect(preflight.headers.get("access-control-allow-origin")).toBe(origin)
    expect(fs.existsSync(Global.Path.data)).toBe(false)
  })

  test("round-trips real glass, matrix, theme and lite-mode keys without applying their values", async () => {
    const theme = JSON.stringify({ preset: "obsidian-violet", surfaceBlur: 10, surfaceOpacity: 0.86,
      backgroundMode: "default", showMatrix: false, matrixOpacity: 0.78, unknownFutureField: { enabled: false } })
    const state = {
      "gambiarracode:custom-theme": theme,
      "gambiarra.lite_mode": "1",
      "settings.v3": JSON.stringify({ appearance: { reduceMotion: "on" }, future: false }),
      "opencode-theme-id": "cathorizon-obsidian",
      "opencode-color-scheme": "dark",
      "gb.ascii": JSON.stringify({ enabled: false, scene: "catnap" }),
      "future:unknown-pref": "0",
    }
    expect(await (await post(state)).json()).toEqual({ ok: true, count: 7 })
    expect(await (await request("ui-state")).json()).toEqual({ ok: true, state })
    expect(fs.existsSync(path.join(Global.Path.data, "cathorizon-studio.json"))).toBe(false)
    expect(fs.existsSync(path.join(Global.Path.data, "larpcode-abliterated.json"))).toBe(false)
  })

  test("partial updates retain unknown strings, empty strings and saved OFF; null removes only its key", async () => {
    Ui.updateState({ "theme": "default", "unknown:field": "keep", "gb.effect": "false", "gb.empty": "" })
    expect(await (await post({ theme: null, "gb.new": "yes", ignored: false, other: { field: "ignored" } })).json())
      .toEqual({ ok: true, count: 4 })
    expect(Ui.getState()).toEqual({ "unknown:field": "keep", "gb.effect": "false", "gb.empty": "", "gb.new": "yes" })
  })

  test("filters sensitive and prototype keys without exposing supplied values", async () => {
    const state = JSON.parse('{"__proto__":"synthetic-secret","constructor":"synthetic-secret","prototype":"synthetic-secret",'
      + '"auth_token":"synthetic-secret","session-token":"synthetic-secret","oauth":"synthetic-secret",'
      + '"password":"synthetic-secret","apiKey":"synthetic-secret","credentials":"synthetic-secret",'
      + '"private_key":"synthetic-secret","access-token":"synthetic-secret","cookie":"synthetic-secret","theme":"dark"}')
    const response = await post(state)
    expect(await response.json()).toEqual({ ok: true, count: 1 })
    expect(Ui.getState()).toEqual({ theme: "dark" })
    expect(fs.readFileSync(Ui.stateFilePath(), "utf8")).not.toContain("synthetic-secret")
    expect(Object.getPrototypeOf(Ui.getState())).toBeNull()
  })

  test.each([null, [], "string", 1, true])("rejects non-object state %j without writes", async (value) => {
    const response = await post(value)
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ ok: false, error: { code: "invalid_body" } })
    expect(fs.existsSync(Global.Path.data)).toBe(false)
  })

  test("rejects malformed JSON and invalid UTF-8 without returning request bytes", async () => {
    for (const body of ['{"state":synthetic-private-payload', Buffer.from([0xff, 0xfe, 0x7b])]) {
      const response = await request("ui-state", { method: "POST", body })
      expect(response.status).toBe(400)
      const text = await response.text()
      expect(text).not.toContain("synthetic-private-payload")
      expect(text).not.toContain(fixture)
    }
    expect(fs.existsSync(Global.Path.data)).toBe(false)
  })

  test("accepts exact per-key/value limits and ignores unsupported entries", () => {
    const key = "k".repeat(Ui.MAX_KEY_LENGTH)
    const value = "é".repeat(Ui.MAX_VALUE_LENGTH)
    Ui.updateState({ [key]: value, [key + "x"]: "ignored", tooLong: value + "x", "bad\nkey": "ignored" })
    expect(Ui.getState()).toEqual({ [key]: value })
  })

  test("aggregate limits preserve existing bytes instead of silently dropping unknown preferences", () => {
    const state: Record<string, string> = {}
    for (let i = 0; i < 8; i++) state[`k${i}`] = "é".repeat(i === 7 ? Ui.MAX_VALUE_LENGTH - 16 : Ui.MAX_VALUE_LENGTH)
    Ui.updateState(state)
    const before = fs.readFileSync(Ui.stateFilePath())
    expect(before.length).toBeGreaterThan(Ui.MAX_STATE_LENGTH)
    expect(Ui.getState()).toEqual(state)
    expect(() => Ui.updateState({ extra: "x" })).toThrow("aggregate size limit")
    expect(fs.readFileSync(Ui.stateFilePath()).equals(before)).toBe(true)
  })

  test("rejects declared and streamed oversized JSON before any file is written", async () => {
    expect((await request("ui-state", { method: "POST", headers: { "content-length": String(Ui.MAX_JSON_BYTES + 1) }, body: "{}" })).status).toBe(413)
    const chunks = [Buffer.alloc(Ui.MAX_JSON_BYTES / 2 + 1), Buffer.alloc(Ui.MAX_JSON_BYTES / 2 + 1)]
    const body = new ReadableStream<Uint8Array>({ pull(controller) {
      const chunk = chunks.shift()
      if (chunk) controller.enqueue(chunk)
      else controller.close()
    } })
    expect((await request("ui-state", { method: "POST", body })).status).toBe(413)
    expect(fs.existsSync(Global.Path.data)).toBe(false)
  })

  test.each(['{invalid-owned-json', '[]', '{"future":{"doNotLose":true}}'])("keeps unreadable/noncanonical state intact: %s", async (raw) => {
    put(Ui.stateFilePath(), raw)
    const response = await post({ theme: "new" })
    expect(response.status).toBe(409)
    expect(fs.readFileSync(Ui.stateFilePath(), "utf8")).toBe(raw)
    expect((await request("ui-state")).status).toBe(200)
  })

  test("GET redacts legacy sensitive keys, and mutation refuses to discard legacy values", async () => {
    const raw = '{"theme":"dark","password":"synthetic-owned-value"}'
    put(Ui.stateFilePath(), raw)
    expect(await (await request("ui-state")).json()).toEqual({ ok: true, state: { theme: "dark" } })
    expect((await post({ theme: "light" })).status).toBe(409)
    expect(fs.readFileSync(Ui.stateFilePath(), "utf8")).toBe(raw)
  })

  test("failed atomic publication preserves the prior file and cleans only its temporary", () => {
    Ui.updateState({ theme: "old", "future:field": "keep" })
    const previous = fs.readFileSync(Ui.stateFilePath())
    const rename = spyOn(fs, "renameSync").mockImplementation(() => { throw new Error("synthetic-private-os-path") })
    try { expect(() => Ui.updateState({ theme: "new" })).toThrow("previous file was preserved") }
    finally { rename.mockRestore() }
    expect(fs.readFileSync(Ui.stateFilePath()).equals(previous)).toBe(true)
    expect(fs.readdirSync(Global.Path.data)).toEqual(["ui-state.json"])
  })

  test("detects a concurrent replacement before rename and preserves the other writer", () => {
    Ui.updateState({ theme: "old" })
    const originalSync = fs.fsyncSync.bind(fs)
    const sync = spyOn(fs, "fsyncSync").mockImplementation((fd) => {
      originalSync(fd)
      fs.writeFileSync(Ui.stateFilePath(), '{"theme":"concurrent","unknown":"keep"}')
    })
    try { expect(() => Ui.updateState({ theme: "new" })).toThrow("current file was preserved") }
    finally { sync.mockRestore() }
    expect(Ui.getState()).toEqual({ theme: "concurrent", unknown: "keep" })
    expect(fs.readdirSync(Global.Path.data)).toEqual(["ui-state.json"])
  })

  test("refuses hard-linked state and wallpaper files, including reads and deletes", async () => {
    const original = path.join(fixture, "owned-original")
    put(original, png)
    fs.mkdirSync(Global.Path.data)
    fs.linkSync(original, Ui.wallpaperFilePath())
    expect((await request("ui-wallpaper")).status).toBe(409)
    expect((await request("ui-wallpaper", { method: "DELETE" })).status).toBe(409)
    fs.unlinkSync(Ui.wallpaperFilePath())
    fs.writeFileSync(original, '{"theme":"old"}')
    fs.linkSync(original, Ui.stateFilePath())
    expect((await post({ theme: "new" })).status).toBe(409)
    expect(fs.readFileSync(original, "utf8")).toBe('{"theme":"old"}')
  })

  test("refuses a profile ancestor junction before reading or creating files", async () => {
    const target = path.join(fixture, "junction-target")
    fs.mkdirSync(target)
    const link = path.join(fixture, "junction")
    fs.symlinkSync(target, link, process.platform === "win32" ? "junction" : "dir")
    Global.Path.data = path.join(link, "not-created")
    expect((await request("ui-state")).status).toBe(409)
    expect((await post({ theme: "new" })).status).toBe(409)
    expect((await request("ui-wallpaper", { method: "POST", headers: { "content-type": "image/png" }, body: png })).status).toBe(409)
    expect(fs.readdirSync(target)).toEqual([])
  })

  test("management requires the configured password for every data operation", async () => {
    for (const [route, method] of [["ui-state", "GET"], ["ui-state", "POST"], ["ui-wallpaper", "GET"],
      ["ui-wallpaper", "POST"], ["ui-wallpaper", "DELETE"]] as const) {
      for (const authorization of ["", "Basic " + btoa("opencode:wrong")]) {
        const response = await request(route, { method, headers: { authorization }, body: method === "POST" ? "{}" : undefined })
        expect(response.status).toBe(401)
      }
    }
    expect(fs.existsSync(Global.Path.data)).toBe(false)
  })

  test("refuses untrusted origins and cross-site requests even with valid authentication", async () => {
    const cases: Record<string, string>[] = [{ origin: "https://outside.invalid" }, { "sec-fetch-site": "cross-site" }]
    for (const headers of cases) {
      expect((await request("ui-state", { headers })).status).toBe(403)
    }
    expect((await request("ui-wallpaper", { method: "OPTIONS", headers: { origin: "https://outside.invalid", authorization: "" } })).status).toBe(403)
    expect(fs.existsSync(Global.Path.data)).toBe(false)
  })
})

describe("0.7.0 independent UI wallpaper", () => {
  test("raw upload, GET and idempotent DELETE use the reference envelopes and derived MIME", async () => {
    const response = await request("ui-wallpaper", { method: "POST", headers: { "content-type": "image/png; charset=binary" }, body: png })
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true, size: png.length })
    const get = await request("ui-wallpaper")
    expect(get.status).toBe(200)
    expect(get.headers.get("content-type")).toBe("image/png")
    expect(get.headers.get("cache-control")).toBe("no-store")
    expect(get.headers.get("x-content-type-options")).toBe("nosniff")
    expect(Buffer.from(await get.arrayBuffer()).equals(png)).toBe(true)
    for (let i = 0; i < 2; i++) expect(await (await request("ui-wallpaper", { method: "DELETE" })).json()).toEqual({ ok: true })
    expect((await request("ui-wallpaper")).status).toBe(404)
  })

  test.each([
    ["image/jpeg", Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1])],
    ["image/gif", Buffer.from("GIF89a\x01\x00\x01\x00\x00\x00\x00;", "binary")],
    ["image/webp", Buffer.from("RIFF0000WEBPVP8 ")],
    ["image/bmp", Buffer.from("BM000000000000")],
  ])("reuses Studio magic detection for %s without writing Studio state", (mime, bytes) => {
    Ui.saveWallpaper(bytes, mime)
    expect(Ui.readWallpaper()?.mime).toBe(mime)
    expect(Ui.readWallpaper()?.bytes.equals(bytes)).toBe(true)
    expect(fs.existsSync(path.join(Global.Path.data, "cathorizon-studio.json"))).toBe(false)
  })

  test("spoofed, mismatched, active SVG and oversized uploads preserve the previous image", async () => {
    Ui.saveWallpaper(png)
    for (const [contentType, body] of [["image/png", Buffer.from("MZsynthetic-private-payload")],
      ["image/gif", png], ["image/svg+xml", Buffer.from('<svg onload="alert(1)"/>')], ["text/plain", png]] as const) {
      const response = await request("ui-wallpaper", { method: "POST", headers: { "content-type": contentType }, body })
      expect(response.status).toBe(400)
      expect(await response.text()).not.toContain("synthetic-private-payload")
      expect(Ui.readWallpaper()?.bytes.equals(png)).toBe(true)
    }
    const tooLarge = Buffer.alloc(Ui.MAX_WALLPAPER_BYTES + 1)
    png.copy(tooLarge)
    expect(() => Ui.saveWallpaper(tooLarge)).toThrow("20 MiB")
    expect((await request("ui-wallpaper", { method: "POST", headers: { "content-type": "image/png",
      "content-length": String(Ui.MAX_WALLPAPER_BYTES + 1) }, body: png })).status).toBe(413)
    expect(Ui.readWallpaper()?.bytes.equals(png)).toBe(true)
    expect((await request("ui-wallpaper", { method: "POST", headers: { "content-type": "image/png" }, body: new Uint8Array() })).status).toBe(400)
  })

  test("a failed wallpaper rename preserves the old image and does not leave a temporary", () => {
    Ui.saveWallpaper(png)
    const rename = spyOn(fs, "renameSync").mockImplementation(() => { throw new Error("synthetic filesystem failure") })
    try {
      expect(() => Ui.saveWallpaper(png)).toThrow("previous file was preserved")
      try { Ui.saveWallpaper(png) } catch (error) {
        expect(error).toMatchObject({ status: 500, code: "wallpaper_write_failed" })
      }
    }
    finally { rename.mockRestore() }
    expect(Ui.readWallpaper()?.bytes.equals(png)).toBe(true)
    expect(fs.readdirSync(Global.Path.data)).toEqual(["custom-wallpaper.bin"])
  })

  test("accepts the exact 20 MiB boundary and rejects the next streamed byte", async () => {
    const boundary = Buffer.alloc(Ui.MAX_WALLPAPER_BYTES)
    png.copy(boundary)
    const saved = await request("ui-wallpaper", { method: "POST", headers: { "content-type": "image/png" }, body: boundary })
    expect(saved.status).toBe(200)
    expect(await saved.json()).toEqual({ ok: true, size: Ui.MAX_WALLPAPER_BYTES })
    const chunks = [boundary, Uint8Array.of(0)]
    const stream = new ReadableStream<Uint8Array>({ pull(controller) {
      const chunk = chunks.shift()
      if (chunk) controller.enqueue(chunk)
      else controller.close()
    } })
    expect((await request("ui-wallpaper", { method: "POST", headers: { "content-type": "image/png" }, body: stream })).status).toBe(413)
    expect(Ui.readWallpaper()?.bytes.equals(boundary)).toBe(true)
  })

  test("all compatibility operations preserve Studio, OFF, JB, JSONC and unknown legacy metadata bytes", async () => {
    const protectedFiles = new Map<string, string | Buffer>([
      [path.join(Global.Path.data, "cathorizon-studio.json"), '{"wallpaper":{"enabled":false},"ascii":{"enabled":false},"unknown":"keep"}'],
      [path.join(Global.Path.data, "studio/wallpaper.png"), png],
      [path.join(Global.Path.data, "larpcode-abliterated.json"), '{"enabled":false,"profile":"jb:owned"}'],
      [path.join(Global.Path.data, "jb/owned.md"), "Synthetic owned body; keep exact bytes.\n"],
      [path.join(fixture, "config/opencode.jsonc"), '// keep comments\n{"provider":"synthetic"}\n'],
      [path.join(Global.Path.data, "custom-wallpaper.meta.json"), '{"contentType":"text/html","future":"keep"}'],
    ])
    for (const [file, content] of protectedFiles) put(file, content)
    expect((await post({ "gambiarra.lite_mode": "1", "gb.ascii": '{"enabled":false}' })).status).toBe(200)
    expect((await request("ui-wallpaper", { method: "POST", headers: { "content-type": "image/png" }, body: png })).status).toBe(200)
    expect((await request("ui-wallpaper")).headers.get("content-type")).toBe("image/png")
    expect((await request("ui-wallpaper", { method: "DELETE" })).status).toBe(200)
    for (const [file, content] of protectedFiles) expect(fs.readFileSync(file).equals(Buffer.from(content))).toBe(true)
    expect(Ui.getState()).toEqual({ "gambiarra.lite_mode": "1", "gb.ascii": '{"enabled":false}' })
  })
})
