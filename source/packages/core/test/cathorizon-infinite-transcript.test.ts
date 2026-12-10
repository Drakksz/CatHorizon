import { describe, expect, test } from "bun:test"
import { LanguageModel } from "@opencode/ai/effect"
import { OpenAIChat } from "@opencode/ai/protocols"
import { Agent } from "@opencode/core/agent"
import { CathorizonInfinite } from "@opencode/core/cathorizon-infinite"
import { Model } from "@opencode/core/model"
import { Provider } from "@opencode/core/provider"
import { SessionMessage } from "@opencode/core/session/message"
import { SessionModelRequest } from "@opencode/core/session/model-request"
import { SessionRunnerModel } from "@opencode/core/session/runner/model"
import { GambiarraBackendContext } from "@opencode/core/session/gambiarra-backend-context"
import { DateTime, Schema } from "effect"

const providerIDs = [
  "opencode", "pollinations", "beaverai", "ovhcloud", "kilo-free",
  "vireonix", "jarvisclaw", "apisfreellm", "miklium",
]
const outside = ["xingchi", "freegg", "agentrouter", "agentrouter-gemini", "custom-free", "puter", "ollama"]
const history: SessionMessage.Info[] = Array.from({ length: 6 }, (_, index) => [
  SessionMessage.User.make({
    id: SessionMessage.ID.make(`msg_user_${index}`), type: "user", text: `Goal ${index}`,
    metadata: { fixture: index }, time: { created: DateTime.makeUnsafe(index * 2) },
  }),
  Schema.decodeUnknownSync(SessionMessage.Assistant)({
    id: SessionMessage.ID.make(`msg_assistant_${index}`), type: "assistant", agent: Agent.defaultID,
    model: { providerID: "opencode", id: "fixture-chat" },
    content: [{ type: "text", text: `Answer ${index}: ${"fixture-detail ".repeat(2000)}` }],
    time: { created: index * 2 + 1, completed: index * 2 + 2 },
  }),
]).flat()

function transcript(providerID: string) {
  // The runtime's canonical provider and free pricing must not opt a custom ID in.
  const resolved = SessionRunnerModel.resolved(
    LanguageModel.make({ id: "fixture-chat", provider: "opencode", route: OpenAIChat.route }),
    { capabilities: { input: ["text"], output: ["text"], tools: true }, cost: [], limit: { context: 200_000, output: 16_000 } },
  )
  return SessionModelRequest.baseTranscript({
    agent: Agent.Info.default(Agent.defaultID),
    model: { ...resolved, ref: Model.Ref.make({ providerID: Provider.ID.make(providerID), id: Model.ID.make("fixture-chat") }) },
    tools: { definitions: [], execute: () => { throw new Error("No tools may execute in this fixture") } },
    initial: [], messages: history,
  })
}

describe("CatHorizon predefined Infinite context", () => {
  test("allows exactly nine predefined identities and denies private, custom and empty IDs", () => {
    expect([...CathorizonInfinite.predefinedProviderIDs]).toEqual(providerIDs)
    for (const id of providerIDs) {
      expect(CathorizonInfinite.isPredefinedProvider(id)).toBe(true)
      expect(CathorizonInfinite.isPredefinedProvider(id.toUpperCase())).toBe(true)
    }
    for (const id of [...outside, "", "custom-opencode", "opencode/custom", " ovhcloud "]) {
      expect(CathorizonInfinite.isPredefinedProvider(id)).toBe(false)
      expect(CathorizonInfinite.isPredefinedProvider(id.toUpperCase())).toBe(false)
    }
  })

  for (const id of outside) {
    test(`${id} preserves all long-history IDs, text and hook metadata without a backend ledger`, () => {
      const before = JSON.stringify(history)
      const result = transcript(id)

      expect(result.messages.map((message) => message.id)).toEqual(history.map((message) => message.id))
      expect(result.messages[0]?.metadata).toBe(history[0]?.metadata)
      expect(JSON.stringify(result.messages)).toContain("Answer 0:")
      expect(JSON.stringify(result.messages)).toContain("fixture-detail ".repeat(2000))
      expect(result.system.some((part) => part.text.includes("<gambiarra-backend-memory-ledger>"))).toBe(false)
      expect(JSON.stringify(history)).toBe(before)
    })
  }

  test("OVH keeps the existing history optimization and ledger without mutating stored history", () => {
    const before = JSON.stringify(history)
    const result = transcript("ovhcloud")

    expect(result.messages.length).toBeLessThan(history.length)
    expect(result.messages.at(-1)?.id).toBe(history.at(-1)?.id)
    expect(result.system.some((part) => part.text.includes("<gambiarra-backend-memory-ledger>"))).toBe(true)
    expect(JSON.stringify(history)).toBe(before)
  })

  test("a capped completed tool result preserves its input, attachments, order and stored history", () => {
    const message = Schema.decodeUnknownSync(SessionMessage.Assistant)({
      id: "msg_tool_result", type: "assistant", agent: Agent.defaultID,
      model: { providerID: "ovhcloud", id: "fixture-chat" },
      content: [{
        type: "tool", id: "call_read_fixture", name: "read",
        state: {
          status: "completed", input: { path: "fixture.txt", content: "input ".repeat(1000) },
          content: [
            { type: "text", text: "START " + "result ".repeat(3000) + " END" },
            { type: "file", uri: "file:///fixture/image.png", mime: "image/png", name: "image.png" },
          ],
          metadata: { fixture: true },
        },
        time: { created: 1, ran: 2, completed: 3 },
      }],
      time: { created: 1, completed: 4 },
    })
    const before = JSON.stringify(message)
    const result = GambiarraBackendContext.optimizeSessionTranscript({ messages: [message] })
    const assistant = result.messages[0]
    expect(assistant?.type).toBe("assistant")
    if (assistant?.type !== "assistant") throw new Error("Expected the retained assistant message")
    const tool = assistant.content[0]
    expect(tool?.type).toBe("tool")
    if (tool?.type !== "tool" || tool.state.status !== "completed") throw new Error("Expected a completed tool")
    expect(tool.state.input).toEqual({ path: "fixture.txt", content: "input ".repeat(1000) })
    expect(tool.state.content).toHaveLength(2)
    expect(tool.state.content[0]).toMatchObject({ type: "text" })
    const text = tool.state.content[0].type === "text" ? tool.state.content[0].text : ""
    expect(text.startsWith("START ")).toBe(true)
    expect(text.endsWith(" END")).toBe(true)
    expect(text.length).toBeLessThan(15000)
    expect(tool.state.content[1]).toEqual({ type: "file", uri: "file:///fixture/image.png", mime: "image/png", name: "image.png" })
    expect(tool.state.metadata).toEqual({ fixture: true })
    expect(JSON.stringify(message)).toBe(before)
  })
})
