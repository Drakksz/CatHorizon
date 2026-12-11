export * as WindowsPc from "./windows.js"

import { spawn } from "node:child_process"
import path from "node:path"
import { Schema } from "effect"
import { script } from "./windows-script.js"

const Target = {
  windowID: Schema.String.check(Schema.isPattern(/^0x[0-9a-fA-F]{1,16}$/)),
  pid: Schema.Int.check(Schema.isGreaterThan(0)),
}
const Control = { ...Target, controlID: Target.windowID }
const UiElement = { ...Target,
  elementPath: Schema.Array(Schema.Int.check(Schema.isGreaterThanOrEqualTo(0), Schema.isLessThanOrEqualTo(199)))
    .check(Schema.isMaxLength(12)),
}
export const Input = Schema.Union([
  Schema.Struct({ operation: Schema.Literal("status") }),
  Schema.Struct({ operation: Schema.Literal("list_windows"), pid: Schema.optionalKey(Target.pid) }),
  Schema.Struct({ operation: Schema.Literal("inspect"), ...Target }),
  Schema.Struct({ operation: Schema.Literal("screenshot"), ...Target }),
  Schema.Struct({ operation: Schema.Literal("focus"), ...Target }),
  Schema.Struct({ operation: Schema.Literal("window_state"), ...Target,
    state: Schema.Literals(["minimize", "maximize", "restore"]) }),
  Schema.Struct({ operation: Schema.Literal("scroll"), ...Control,
    direction: Schema.Literals(["up", "down", "left", "right"]),
    steps: Schema.Int.check(Schema.isGreaterThan(0), Schema.isLessThanOrEqualTo(20)) }),
  Schema.Struct({ operation: Schema.Literal("inspect_ui"), ...Target }),
  Schema.Struct({ operation: Schema.Literal("invoke_ui"), ...UiElement }),
  Schema.Struct({ operation: Schema.Literal("set_ui_value"), ...UiElement,
    value: Schema.String.check(Schema.isMaxLength(4096)) }),
  Schema.Struct({ operation: Schema.Literal("click"), ...Target, x: Schema.Int, y: Schema.Int }),
  Schema.Struct({ operation: Schema.Literal("type_text"), ...Control, text: Schema.String.check(Schema.isMaxLength(4096)) }),
  Schema.Struct({ operation: Schema.Literal("press_key"), ...Control,
    key: Schema.Literals(["Enter", "Tab", "Escape", "Backspace", "Delete", "Left", "Right", "Up", "Down", "Home", "End", "Space"]) }),
])
export type Input = typeof Input.Type

export function resource(input: Input): string {
  if ("windowID" in input) return `windows/pid/${input.pid}/window/${input.windowID.toLowerCase()}`
  return input.operation === "list_windows" && input.pid !== undefined
    ? `windows/pid/${input.pid}/list_windows`
    : `windows/${input.operation}`
}

export function run(input: Input, signal?: AbortSignal): Promise<Record<string, unknown>> {
  if (process.platform !== "win32") return Promise.resolve({ supported: false, platform: process.platform })
  const bootstrap = "$ErrorActionPreference='Stop';$request=[Console]::In.ReadToEnd()|ConvertFrom-Json;$payload=$request.payload;& ([ScriptBlock]::Create($request.script))"
  return new Promise((resolve, reject) => {
    const child = spawn(path.join(process.env.SystemRoot ?? "C:\\Windows", "System32/WindowsPowerShell/v1.0/powershell.exe"),
      ["-NoLogo", "-NoProfile", "-NonInteractive", "-EncodedCommand", Buffer.from(bootstrap, "utf16le").toString("base64")],
      { windowsHide: true, stdio: ["pipe", "pipe", "pipe"], signal })
    const stdout: Buffer[] = []
    const stderr: Buffer[] = []
    let bytes = 0
    let failure: Error | undefined
    const timeout = setTimeout(() => {
      failure = new Error("PC operation exceeded 15 seconds; only its helper was stopped.")
      child.kill()
    }, 15_000)
    child.stdout.on("data", (chunk: Buffer) => {
      bytes += chunk.length
      if (bytes > 24 * 1024 * 1024) {
        failure = new Error("PC output exceeded 24 MiB.")
        child.kill()
      } else stdout.push(chunk)
    })
    child.stderr.on("data", (chunk: Buffer) => { if (stderr.reduce((sum, value) => sum + value.length, 0) < 8192) stderr.push(chunk) })
    child.on("error", (error) => { clearTimeout(timeout); reject(error) })
    child.on("close", (code) => {
      clearTimeout(timeout)
      if (failure) return reject(failure)
      try {
        const result = JSON.parse(Buffer.concat(stdout).toString("utf8").trim())
        if (code !== 0 || result.ok !== true) throw new Error(result.error ?? "PC operation failed.")
        resolve(result.result)
      } catch (error) {
        reject(error instanceof SyntaxError ? new Error(`PC helper did not return JSON: ${Buffer.concat(stderr).toString("utf8").slice(0, 2000)}`) : error)
      }
    })
    child.stdin.on("error", () => {})
    child.stdin.end(JSON.stringify({ script, payload: input }))
  })
}
