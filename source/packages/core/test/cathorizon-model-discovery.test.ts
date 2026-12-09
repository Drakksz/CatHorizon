import { expect, test } from "bun:test"
import { probeModels } from "../src/gambiarra-custom-providers"

test("model discovery preserves advertised limits and capabilities from an OpenAI-compatible catalog", async () => {
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      if (new URL(request.url).pathname !== "/v1/models") return new Response(null, { status: 404 })
      return Response.json({
        data: [
          {
            id: "Qwen/Qwen3.8-Flash-Next",
            architecture: { input_modalities: ["text", "image"] },
            context_length: 65_536,
            top_provider: { max_completion_tokens: 3_584 },
            supported_parameters: ["temperature", "tools"],
          },
          { id: "text-only", architecture: { input_modalities: ["text"] }, supported_parameters: [] },
          { id: "minimal" },
        ],
      })
    },
  })
  try {
    const result = await probeModels(new URL("/v1", server.url).href)
    const byID = new Map(result.map((model) => [model.id, model]))
    expect(byID.get("Qwen/Qwen3.8-Flash-Next")).toMatchObject({
      context: 65_536, output: 3_584, tools: true, vision: true,
    })
    expect(byID.get("text-only")).toMatchObject({ tools: false, vision: false })
    expect(JSON.parse(JSON.stringify(byID.get("minimal")))).toEqual({ id: "minimal" })
  } finally {
    await server.stop(true)
  }
})
