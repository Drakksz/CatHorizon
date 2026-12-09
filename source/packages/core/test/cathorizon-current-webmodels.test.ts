import { expect } from "bun:test"
import fs from "node:fs"
import { Layer } from "effect"
import { HttpRouter, HttpServer } from "effect/http"
import { ALL_WEB_MODELS, WEB_MODEL_PROVIDERS, findWebModelSpec, isWebModelProviderId } from "../src/web-models/types"
import { buildWebAgentPrompt, computeWebSessionKey, extractLatestTurnImages, parseWebModelToolCalls } from "../src/web-models/tool-bridge"
import { GambiarraWebModelsLayer } from "../../server/src/handlers/gambiarra-web-models"
import { contract, root } from "../../../../tools/test_current_integration_support"

contract("WEB01", "runtime Web Model definitions retain every declared reference ID with distinct provider namespaces", () => {
  const file = process.env.CATHORIZON_REFERENCE_CATALOG
  if (!file) throw new Error("The static reference catalog must be generated before these tests")
  const catalog = JSON.parse(fs.readFileSync(file, "utf8"))
  const expected = catalog.files.find((entry: any) => entry.path === "packages/core/src/web-models/types.ts").reference.entries
    .filter((entry: any) => entry.kind === "declared_model_record").map((entry: any) => entry.id).sort()
  expect(ALL_WEB_MODELS.map((model) => model.id).sort()).toEqual(expected)
  expect(new Set(ALL_WEB_MODELS.map((model) => model.id)).size).toBe(ALL_WEB_MODELS.length)
  expect(WEB_MODEL_PROVIDERS.map((provider) => provider.id)).toEqual(["chatgpt", "claude", "gemini", "grok"])
  for (const model of ALL_WEB_MODELS) expect(findWebModelSpec(model.id)?.model).toBe(model)
  expect(isWebModelProviderId("discord")).toBe(false)
  expect(findWebModelSpec("unsupported-fixture")).toBeUndefined()
})

contract("WEB02", "the real web tool parser normalizes declared aliases and arguments without executing any action", () => {
  const tools = [{ type: "function", function: { name: "read", parameters: { type: "object", properties: { path: { type: "string" }, limit: { type: "integer" } }, required: ["path"] } } }]
  const raw = 'Prefácio. <gb_tool_call>{"name":"functions.read_file","arguments":{"file_path":"C:\\\\Fixture\\\\ação.ts","max_lines":"12"}}</gb_tool_call>'
  const parsed = parseWebModelToolCalls(raw, tools)
  expect(parsed.toolCalls).toHaveLength(1)
  expect(parsed.toolCalls[0]).toMatchObject({ name: "read", arguments: { path: "C:\\Fixture\\ação.ts", limit: 12 } })
  expect(parsed.cleanText).toBe("Prefácio.")
  expect(parseWebModelToolCalls('<gb_tool_call>{"name":"unavailable","arguments":{}}</gb_tool_call>', tools).toolCalls).toEqual([])
})

contract("WEB03", "web prompts retain the actual tool catalog, exact PC environment and matching tool results", () => {
  const tools = [{ type: "function", function: { name: "read", description: "Read a fixture", parameters: { properties: { path: { type: "string" } }, required: ["path"] } } }]
  const messages = [{ role: "system", content: "x".repeat(4300) + "<env>\nWorking directory: C:\\Fixture Space\nPlatform: win32\n</env>" }, { role: "user", content: "Leia ação.ts sem editar nada. 6065" }, { role: "tool", name: "read", content: "RESULT_SENTINEL_19" }]
  const prompt = buildWebAgentPrompt(messages, tools)
  for (const token of ["C:\\Fixture Space", "win32", "ação.ts", "6065", "RESULT_SENTINEL_19", "read(path:"]) expect(prompt).toContain(token)
  const key = computeWebSessionKey(messages, "chatgpt")
  expect(computeWebSessionKey([...messages, { role: "user", content: "Continue nesta sessão" }], "chatgpt")).toBe(key)
  expect(computeWebSessionKey(messages, "claude")).not.toBe(key)
})

contract("WEB04", "only inline images from the current user turn enter Web Model attachments", () => {
  const image = { type: "image_url", image_url: { url: "data:image/png;base64,AQID" } }
  const messages = [{ role: "user", content: [image] }, { role: "assistant", content: "Previous turn" }, { role: "user", content: [image, { type: "image_url", image_url: { url: "https://example.invalid/private-image" } }] }]
  expect(extractLatestTurnImages(messages)).toEqual([{ filename: "image_1.png", mimeType: "image/png", base64: "AQID" }])
})

contract("WEB05", "real Web Models HTTP exposes an isolated disconnected catalog and rejects malformed actions before native dispatch", async () => {
  const server = HttpRouter.toWebHandler(GambiarraWebModelsLayer.pipe(Layer.provide(HttpServer.layerServices)))
  try {
    const status = await server.handler(new Request("http://127.0.0.1/_larpcode/web-models/status"))
    expect(status.status).toBe(200)
    const body: any = await status.json()
    expect(body.providers).toHaveLength(4)
    expect(body.storageDir.startsWith(root)).toBe(true)
    for (const provider of body.providers) expect(provider).toMatchObject({ connected: false, loginWindowOpen: false, headlessWarm: false })
    for (const action of ["login", "verify", "close-browser", "disconnect", "test"]) {
      const response = await server.handler(new Request(`http://127.0.0.1/_larpcode/web-models/${action}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ provider: "discord" }) }))
      expect(response.status).toBe(400)
      expect(await response.json()).toMatchObject({ ok: false, error: { code: "invalid_provider" } })
    }
  } finally { await server.dispose() }
})
