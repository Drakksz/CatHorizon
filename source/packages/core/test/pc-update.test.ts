import { expect, test } from "bun:test"
import { Effect, Exit, Schema } from "effect"
import { Agent } from "@opencode/schema/agent"
import { Session } from "@opencode/schema/session"
import { SessionMessage } from "@opencode/schema/session-message"
import { Tool } from "@opencode/schema/tool"
import { WindowsPc } from "../src/pc/windows"
import { PcTool } from "../src/tool/plugin/pc"

const context: Tool.Context = {
  sessionID: Session.ID.make("ses_pc_update"), agent: Agent.ID.make("build"),
  messageID: SessionMessage.ID.make("msg_pc_update"), id: Tool.CallID.make("call_pc_update"), progress: () => Effect.void,
}
const target = { windowID: "0xAB", pid: 42 }
const operations: WindowsPc.Input[] = [
  { ...target, operation: "focus" },
  { ...target, operation: "window_state", state: "restore" },
  { ...target, operation: "scroll", controlID: "0xAC", direction: "down", steps: 20 },
  { ...target, operation: "inspect_ui" },
  { ...target, operation: "invoke_ui", elementPath: [0, 2] },
  { ...target, operation: "set_ui_value", elementPath: [0, 1], value: "local synthetic value" },
]

test("new PC operations stay bound to the explicit process and window", () => {
  const decode = Schema.decodeUnknownSync(WindowsPc.Input)
  for (const input of operations) {
    expect(decode(input)).toEqual(input)
    expect(WindowsPc.resource(input)).toBe("windows/pid/42/window/0xab")
    const { windowID, ...withoutWindow } = input
    expect(() => decode(withoutWindow)).toThrow()
    const { pid, ...withoutPid } = input
    expect(() => decode(withoutPid)).toThrow()
  }
})

test("UI paths, scroll bounds and window states reject malformed actions", () => {
  const decode = Schema.decodeUnknownSync(WindowsPc.Input)
  for (const input of [
    { ...target, operation: "invoke_ui", elementPath: Array(13).fill(0) },
    { ...target, operation: "invoke_ui", elementPath: [-1] },
    { ...target, operation: "invoke_ui", elementPath: [200] },
    { ...target, operation: "invoke_ui", elementPath: [1.5] },
    { ...target, operation: "invoke_ui", elementPath: "0/1" },
    { ...target, operation: "set_ui_value", elementPath: [], value: "a".repeat(4097) },
    { ...target, operation: "scroll", controlID: "0xAC", direction: "down", steps: 0 },
    { ...target, operation: "scroll", controlID: "0xAC", direction: "up", steps: 21 },
    { ...target, operation: "scroll", controlID: "0xAC", direction: "screen", steps: 1 },
    { ...target, operation: "window_state", state: "close" },
    { operation: "clipboard" }, { operation: "screenshot_desktop" },
  ]) expect(() => decode(input)).toThrow()
})

test("every new PC operation requires canonical permission before its helper", async () => {
  for (const input of operations) {
    let invoked = false
    const denied = await Effect.runPromiseExit(PcTool.execute(input, context,
      { assert: () => Effect.die("declined") }, async () => { invoked = true; return {} }))
    expect(Exit.isFailure(denied)).toBe(true)
    expect(invoked).toBe(false)
    const order: string[] = []
    await Effect.runPromise(PcTool.execute(input, context, { assert: request => Effect.sync(() => {
      order.push("permission")
      expect(request.resources).toEqual(["windows/pid/42/window/0xab"])
      expect(request.sessionID).toBe(context.sessionID)
      expect(JSON.stringify(request.metadata)).not.toContain("local synthetic value")
    }) }, async () => { order.push("helper"); return { dispatched: true } }))
    expect(order).toEqual(["permission", "helper"])
  }
})
