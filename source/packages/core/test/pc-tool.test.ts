import { expect, test } from "bun:test"
import { Deferred, Effect, Exit, Fiber, Schema } from "effect"
import { Agent } from "@opencode/schema/agent"
import { Session } from "@opencode/schema/session"
import { SessionMessage } from "@opencode/schema/session-message"
import { Tool } from "@opencode/schema/tool"
import { PcTool } from "../src/tool/plugin/pc"
import { WindowsPc } from "../src/pc/windows"

const context: Tool.Context = {
  sessionID: Session.ID.make("ses_pc"), agent: Agent.ID.make("build"),
  messageID: SessionMessage.ID.make("msg_pc"), id: Tool.CallID.make("call_pc"), progress: () => Effect.void,
}

test("computer permission precedes even status; denial creates no helper", async () => {
  let executed = false
  const exit = await Effect.runPromiseExit(PcTool.execute({ operation: "status" }, context,
    { assert: () => Effect.die("declined") }, async () => { executed = true; return {} }))
  expect(Exit.isFailure(exit)).toBe(true)
  expect(executed).toBe(false)
})

test("computer invocation has canonical requester, target and no secret text in metadata", async () => {
  const calls: string[] = []
  const input = { operation: "type_text", windowID: "0x123", pid: 42, controlID: "0x124", text: "fixture" } as const
  const result = await Effect.runPromise(PcTool.execute(input, context, { assert: (request) => Effect.sync(() => {
    calls.push("permission")
    expect(request).toMatchObject({ action: "computer", resources: ["windows/pid/42/window/0x123"],
      sessionID: context.sessionID, source: { type: "tool", messageID: context.messageID, id: context.id } })
    expect(JSON.stringify(request.metadata)).not.toContain("fixture")
  }) }, async () => { calls.push("helper"); return { sent: 7 } }))
  expect(calls).toEqual(["permission", "helper"])
  expect(result.output).toEqual({ sent: 7 })
})

test("global coordinates, unknown keys and targetless input are rejected by the canonical schema", () => {
  const decode = Schema.decodeUnknownSync(WindowsPc.Input)
  for (const input of [
    { operation: "click", x: 10, y: 10 },
    { operation: "click", windowID: "foreground", pid: 1, x: 10, y: 10 },
    { operation: "press_key", windowID: "0x1", pid: 1, controlID: "0x2", key: "Win+R" },
    { operation: "clipboard" },
  ]) expect(() => decode(input)).toThrow()
})

test("PC capture returns image content and removes base64 from machine metadata", async () => {
  const result = await Effect.runPromise(PcTool.execute({ operation: "screenshot", windowID: "0x1", pid: 1 },
    context, { assert: () => Effect.void }, async () => ({ png: "fixture", width: 1, height: 1 })))
  expect(result.output).not.toHaveProperty("png")
  expect(result.content).toEqual(expect.arrayContaining([expect.objectContaining({ type: "file", mime: "image/png" })]))
})

test("cancelling a PC call aborts only its pending helper", async () => {
  await Effect.runPromise(Effect.gen(function* () {
    const started = yield* Deferred.make<void>()
    const cancel = yield* Deferred.make<void>()
    let stopped = false
    const operation = PcTool.execute({ operation: "status" }, { ...context, cancel: Deferred.await(cancel) },
      { assert: () => Effect.void }, (_input, signal) => new Promise((_resolve, reject) => {
        Effect.runSync(Deferred.succeed(started, undefined))
        signal?.addEventListener("abort", () => { stopped = true; reject(new Error("fixture cancelled")) }, { once: true })
      }))
    const fiber = yield* operation.pipe(Effect.forkScoped)
    yield* Deferred.await(started)
    yield* Deferred.succeed(cancel, undefined)
    const exit = yield* Fiber.await(fiber)
    expect(Exit.isFailure(exit)).toBe(true)
    expect(stopped).toBe(true)
  }).pipe(Effect.scoped))
})
