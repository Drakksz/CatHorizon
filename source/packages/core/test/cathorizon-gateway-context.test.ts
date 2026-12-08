import { describe, expect, test } from "bun:test"
import {
  DEFAULT_CAPS,
  capSystem,
  clampMaxTokens,
  dedupeTools,
  degradeImages,
  limitToolArguments,
  sanitizeGatewayPayload,
  stripReasoning,
} from "../src/cathorizon-gateway-context"

describe("CathorizonGatewayContext", () => {
  test("stripReasoning removes all reasoning keys without mutating input", () => {
    const original = {
      model: "opencode/qwen3-free",
      reasoning_effort: "high",
      reasoning: { effort: "high" },
      reasoning_summary: "detailed",
      thinking: { type: "enabled", budget_tokens: 4000 },
      thinking_budget: 4000,
      temperature: 0.4,
      messages: [{ role: "user", content: "hi" }],
    }
    const snapshot = structuredClone(original)
    const stripped = stripReasoning(original)

    expect(original).toEqual(snapshot)
    expect<unknown>(stripped).toEqual({
      model: "opencode/qwen3-free",
      temperature: 0.4,
      messages: [{ role: "user", content: "hi" }],
    })
    expect(stripReasoning(null)).toBeNull()
    expect(stripReasoning("plain")).toBe("plain")
    expect(stripReasoning([1, 2])).toEqual([1, 2])
  })

  test("clampMaxTokens clamps existing limits, injects default when absent, and enforces floor of 64", () => {
    expect<unknown>(clampMaxTokens({ messages: [] }, 2048)).toEqual({
      messages: [],
      max_tokens: 2048,
    })

    expect(clampMaxTokens({ max_tokens: 99_999, max_completion_tokens: 1200.9 }, 4096)).toEqual({
      max_tokens: 4096,
      max_completion_tokens: 1200,
    })

    expect(clampMaxTokens({ max_tokens: -10, max_completion_tokens: Number.NaN }, 1024)).toEqual({
      max_tokens: 1024,
      max_completion_tokens: 1024,
    })

    // Minimum cap floor is 64
    expect(clampMaxTokens({ max_tokens: 500 }, 10)).toEqual({ max_tokens: 64 })
    expect(clampMaxTokens({ max_tokens: 500 }, Number.NaN)).toEqual({ max_tokens: 500 })
  })

  test("limitToolArguments truncates oversized tool content and string/object function arguments non-mutatingly", () => {
    const bigToolOut = "x".repeat(500)
    const bigStrArgs = JSON.stringify({ payload: "a".repeat(500) })
    const bigObjArgs = { payload: "b".repeat(500) }
    const smallArgs = JSON.stringify({ ok: true })

    const input = {
      messages: [
        {
          role: "assistant",
          content: "",
          tool_calls: [
            { id: "c1", type: "function", function: { name: "write", arguments: bigStrArgs } },
            { id: "c2", type: "function", function: { name: "patch", arguments: bigObjArgs } },
            { id: "c3", type: "function", function: { name: "read", arguments: smallArgs } },
          ],
        },
        { role: "tool", tool_call_id: "c1", content: bigToolOut },
        { role: "user", content: "y".repeat(600) },
      ],
    }
    const before = structuredClone(input)
    const limited = limitToolArguments(input, 300)

    expect(input).toEqual(before)
    const calls = limited.messages[0]!.tool_calls!
    expect(typeof calls[0]!.function.arguments).toBe("string")
    expect((calls[0]!.function.arguments as string).length).toBeLessThanOrEqual(300)
    expect((calls[0]!.function.arguments as string).endsWith("\n[truncated]")).toBe(true)

    expect(typeof calls[1]!.function.arguments).toBe("string")
    expect((calls[1]!.function.arguments as string).length).toBeLessThanOrEqual(300)
    expect((calls[1]!.function.arguments as string).endsWith("\n[truncated]")).toBe(true)

    expect(calls[2]!.function.arguments).toBe(smallArgs)
    expect((limited.messages[1]!.content as string).length).toBeLessThanOrEqual(300)
    expect((limited.messages[1]!.content as string).endsWith("\n[truncated]")).toBe(true)
    // User content is not touched by limitToolArguments
    expect(limited.messages[2]!.content).toBe("y".repeat(600))
  })

  test("capSystem bounds combined system and developer messages while preserving order and user messages", () => {
    const input = {
      messages: [
        { role: "system", content: "A".repeat(400) },
        { role: "developer", content: "B".repeat(400) },
        { role: "system", content: "C".repeat(200) },
        { role: "user", content: "U".repeat(1000) },
      ],
    }
    const capped = capSystem(input, 600)
    expect(capped.messages[0]!.content).toBe("A".repeat(400))
    expect((capped.messages[1]!.content as string).length).toBeLessThanOrEqual(200)
    expect((capped.messages[1]!.content as string).endsWith("\n[truncated]")).toBe(true)
    expect(capped.messages[2]!.content).toBe("")
    expect(capped.messages[3]!.content).toBe("U".repeat(1000))
  })

  test("dedupeTools deduplicates function tools, objects by id/name, and strings case-insensitively", () => {
    const tools = [
      { type: "function", function: { name: "Read_File", description: "first" } },
      { type: "function", function: { name: "read_file", description: "duplicate" } },
      { type: "function", function: { name: "Bash", description: "second" } },
      { id: "ToolA", value: 1 },
      { id: "toola", value: 2 },
      { name: "NamedOne", value: 1 },
      { name: "namedone", value: 2 },
      "Alpha",
      " alpha ",
    ]
    const deduped = dedupeTools(tools)
    expect(deduped).toEqual([
      { type: "function", function: { name: "Read_File", description: "first" } },
      { type: "function", function: { name: "Bash", description: "second" } },
      { id: "ToolA", value: 1 },
      { name: "NamedOne", value: 1 },
      "Alpha",
    ])
  })

  test("degradeImages replaces multimodal image parts with fallback notes and leaves plain text untouched", () => {
    const input = {
      messages: [
        { role: "user", content: "plain string stays unchanged" },
        {
          role: "user",
          content: [
            { type: "text", text: "Inspect this screenshot:" },
            { type: "image_url", image_url: { url: "data:image/png;base64,AAAA" } },
            { type: "input_image", image_url: "https://example.invalid/pic.png" },
          ],
        },
        {
          role: "user",
          content: [{ type: "image", source: {} }],
        },
        {
          role: "user",
          content: [{ type: "text", text: "text-only array stays array" }],
        },
      ],
    }
    const degraded = degradeImages(input)
    expect(degraded.messages[0]!.content).toBe("plain string stays unchanged")
    expect(degraded.messages[1]!.content).toBe(
      "Inspect this screenshot:\n[image omitted in fallback mode]\n[image omitted in fallback mode]",
    )
    expect(degraded.messages[2]!.content).toBe("[image omitted in fallback mode]")
    expect(degraded.messages[3]!.content).toEqual([{ type: "text", text: "text-only array stays array" }])
  })

  test("sanitizeGatewayPayload runs full pipeline, is strictly idempotent, and handles malformed payloads", () => {
    const complex = {
      model: "opencode/qwen3-free",
      reasoning_effort: "high",
      thinking_budget: 2000,
      max_tokens: 99_999,
      tools: [
        { type: "function", function: { name: "grep", description: "1" } },
        { type: "function", function: { name: "GREP", description: "2" } },
        { type: "function", function: { name: "read", description: "3" } },
      ],
      messages: [
        { role: "system", content: "S".repeat(1200) },
        {
          role: "assistant",
          content: "",
          tool_calls: [{ id: "tc1", type: "function", function: { name: "grep", arguments: "Q".repeat(900) } }],
        },
        { role: "tool", tool_call_id: "tc1", content: "R".repeat(900) },
        { role: "user", content: "hello" },
      ],
    }
    const copy = structuredClone(complex)
    const caps = { maxTokens: 1024, toolArgChars: 300, systemChars: 600 }
    const once = sanitizeGatewayPayload(complex, caps)
    const twice = sanitizeGatewayPayload(once, caps)

    expect(complex).toEqual(copy)
    expect(twice).toEqual(once)
    expect("reasoning_effort" in once).toBe(false)
    expect("thinking_budget" in once).toBe(false)
    expect(once.max_tokens).toBe(1024)
    expect(once.tools).toHaveLength(2)
    expect((once.messages[0]!.content as string).length).toBeLessThanOrEqual(600)
    expect((once.messages[2]!.content as string).length).toBeLessThanOrEqual(300)

    // Defaults and malformed values never throw
    expect(DEFAULT_CAPS.maxTokens).toBe(4096)
    expect(sanitizeGatewayPayload(null)).toBeNull()
    expect(sanitizeGatewayPayload(undefined)).toBeUndefined()
    expect(sanitizeGatewayPayload(42)).toBe(42)
    expect<unknown>(sanitizeGatewayPayload({ messages: "not-an-array", tools: "nope" })).toEqual({
      messages: "not-an-array",
      tools: "nope",
      max_tokens: DEFAULT_CAPS.maxTokens,
    })
  })
})
