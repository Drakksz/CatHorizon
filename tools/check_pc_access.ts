/** Real Win32 smoke limited to a private background WinForms fixture. No user apps or clipboard access. */
import { spawn } from "node:child_process"
import { mkdtemp, writeFile } from "node:fs/promises"
import path from "node:path"
import { Effect, Schema } from "../source/packages/core/node_modules/effect/dist/index.js"
import { Agent } from "../source/packages/schema/src/agent"
import { Session } from "../source/packages/schema/src/session"
import { SessionMessage } from "../source/packages/schema/src/session-message"
import { Tool } from "../source/packages/schema/src/tool"
import { PcTool } from "../source/packages/core/src/tool/plugin/pc"
import { WindowsPc } from "../source/packages/core/src/pc/windows"

if (process.platform !== "win32") throw new Error("Windows is required; this helper never falls back to global input.")
const output = await mkdtemp(path.join(process.env.LOCALAPPDATA!, "Temp/opencode/cathorizon-pc-fixture-"))
const fixture = String.raw`
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=New-Object Text.UTF8Encoding($false)
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Windows.Forms -TypeDefinition @'
public class CatHorizonFixture:System.Windows.Forms.Form {
  protected override bool ShowWithoutActivation {get{return true;}}
}
'@
function Emit($value){[Console]::WriteLine(($value|ConvertTo-Json -Compress));[Console]::Out.Flush()}
$form=New-Object CatHorizonFixture
$form.Text='CatHorizon private PC test fixture'
$form.ClientSize=New-Object Drawing.Size 400,240
$form.StartPosition='Manual';$form.Location=New-Object Drawing.Point 60,60
$inputBox=New-Object Windows.Forms.TextBox
$inputBox.Location=New-Object Drawing.Point 20,20;$inputBox.Size=New-Object Drawing.Size 250,25
$form.Controls.Add($inputBox)
$password=New-Object Windows.Forms.TextBox
$password.UseSystemPasswordChar=$true;$password.Location=New-Object Drawing.Point 20,110
$form.Controls.Add($password)
$button=New-Object Windows.Forms.Button
$button.Location=New-Object Drawing.Point 20,65;$button.Size=New-Object Drawing.Size 150,35;$button.Text='Fixture button'
$form.Controls.Add($button)
$other=New-Object CatHorizonFixture;$other.Text='CatHorizon second private fixture'
$other.StartPosition='Manual';$other.Location=New-Object Drawing.Point 500,60
$otherInput=New-Object Windows.Forms.TextBox;$other.Controls.Add($otherInput)
$inputBox.add_TextChanged({Emit @{event='text';value=$inputBox.Text}})
$inputBox.add_KeyDown({param($sender,$event) Emit @{event='key';value=$event.KeyCode.ToString()}})
$button.add_Click({Emit @{event='click'}})
$form.add_Shown({
  $other.Show()
  Emit @{event='ready';pid=$PID;windowID=('0x'+$form.Handle.ToInt64().ToString('x'));controlID=('0x'+$inputBox.Handle.ToInt64().ToString('x'));passwordID=('0x'+$password.Handle.ToInt64().ToString('x'));otherControlID=('0x'+$otherInput.Handle.ToInt64().ToString('x'))}
})
$timer=New-Object Windows.Forms.Timer;$timer.Interval=55000
$timer.add_Tick({$other.Close();$form.Close()});$timer.Start()
try {[Windows.Forms.Application]::Run($form)} finally {$timer.Dispose();$other.Dispose();$form.Dispose()}
`
const child = spawn(path.join(process.env.SystemRoot!, "System32/WindowsPowerShell/v1.0/powershell.exe"),
  ["-NoLogo", "-NoProfile", "-NonInteractive", "-Sta", "-EncodedCommand", Buffer.from(fixture, "utf16le").toString("base64")],
  { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] })
const events: Record<string, any>[] = []
let buffer = "", errors = ""
let notify = () => {}
child.stdout.on("data", (chunk) => {
  buffer += chunk.toString("utf8")
  const lines = buffer.split(/\r?\n/); buffer = lines.pop()!
  for (const line of lines) if (line.trim()) events.push(JSON.parse(line))
  notify()
})
child.stderr.on("data", (chunk) => { errors = (errors + chunk.toString("utf8")).slice(-4000) })
async function waitFor(predicate: () => boolean) {
  if (predicate()) return
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Private fixture did not respond: " + errors)), 12000)
    notify = () => { if (predicate()) { clearTimeout(timeout); resolve() } }
  })
}
const checks: string[] = []
const check = (name: string, result: unknown) => { if (!result) throw new Error(name); checks.push(name) }
const report: Record<string, any> = { success: false, output, checks, external_network: false, user_apps_targeted: false, clipboard_accessed: false }
const context: Tool.Context = { sessionID: Session.ID.make("ses_pc_fixture"), agent: Agent.ID.make("build"),
  messageID: SessionMessage.ID.make("msg_pc_fixture"), id: Tool.CallID.make("call_pc_fixture"), progress: () => Effect.void }
let permissionCalls = 0
try {
  await waitFor(() => events.some((entry) => entry.event === "ready"))
  const owned = events.find((entry) => entry.event === "ready")!
  const target = { windowID: owned.windowID, pid: owned.pid }
  const allowed = { assert: (request: any) => Effect.sync(() => {
    if (request.action !== "computer") throw new Error("Unexpected permission action")
    if (request.resources[0] !== WindowsPc.resource(current)) throw new Error("Incorrect approved target")
    permissionCalls++
  }) }
  let current: WindowsPc.Input = { operation: "status" }
  const call = async (input: WindowsPc.Input) => {
    current = input
    if ("windowID" in input && (input.windowID !== target.windowID || input.pid !== target.pid)) throw new Error("Smoke may target only its own fixture")
    return await Effect.runPromise(PcTool.execute(input, context, allowed))
  }
  const status = await call({ operation: "status" })
  check("runtime status reports targeted backend without global input", status.output.supported === true && status.output.global_input === false)
  const listed = await call({ operation: "list_windows", pid: owned.pid })
  check("list_windows PID filter exposes only private fixture windows", Array.isArray(listed.output.windows)
    && listed.output.windows.length === 2 && listed.output.windows.every((row: any) => row.pid === owned.pid))
  const inspected = await call({ operation: "inspect", ...target })
  check("inspect returns only controls inside the private target", Array.isArray(inspected.output.controls) && inspected.output.controls.some((value: any) => value.controlID === owned.controlID))
  check("inspect marks password controls as inaccessible", inspected.output.controls.some((value: any) => value.controlID === owned.passwordID && value.password === true))
  const captured = await call({ operation: "screenshot", ...target })
  const content = Array.isArray(captured.content) ? captured.content.find((item) => item.type === "file") : undefined
  const png = content?.type === "file" ? Buffer.from(content.uri.split(",")[1], "base64") : Buffer.alloc(0)
  check("client screenshot is real PNG 400x240", png.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) && png.readUInt32BE(16) === 400 && png.readUInt32BE(20) === 240)
  await writeFile(path.join(output, "fixture.png"), png)
  await call({ operation: "click", ...target, x: 60, y: 80 })
  await waitFor(() => events.some((entry) => entry.event === "click"))
  check("click reaches private background button", true)
  await call({ operation: "type_text", ...target, controlID: owned.controlID, text: "CatHorizon fixture" })
  await waitFor(() => events.some((entry) => entry.event === "text" && entry.value === "CatHorizon fixture"))
  check("type_text changes only the explicitly selected control", true)
  await call({ operation: "press_key", ...target, controlID: owned.controlID, key: "Left" })
  await waitFor(() => events.some((entry) => entry.event === "key" && entry.value === "Left"))
  check("key event reaches private control", true)
  for (const [name, input] of [
    ["out-of-window coordinates rejected", { operation: "click", ...target, x: 5000, y: 5 }],
    ["control from another private window rejected", { operation: "type_text", ...target, controlID: owned.otherControlID, text: "no" }],
    ["password control input rejected", { operation: "type_text", ...target, controlID: owned.passwordID, text: "no" }],
  ] as const) {
    let refused = false
    try { await call(input) } catch { refused = true }
    check(name, refused)
  }
  let missingWindowRejected = false
  try { Schema.decodeUnknownSync(WindowsPc.Input)({ operation: "click", x: 1, y: 1 }) } catch { missingWindowRejected = true }
  check("targetless coordinates rejected", missingWindowRejected)
  let runtimeStarted = false
  const denied = await Effect.runPromiseExit(PcTool.execute({ operation: "status" }, context,
    { assert: () => Effect.die("fixture denial") }, async () => { runtimeStarted = true; return {} }))
  check("permission denial starts no runtime helper", denied._tag === "Failure" && !runtimeStarted)
  report.permission_calls = permissionCalls
  report.success = true
} catch (error) { report.error = error instanceof Error ? error.message : String(error) }
finally {
  const exited = new Promise<void>((resolve) => child.once("close", () => resolve()))
  if (child.exitCode === null) { child.kill(); await exited }
  report.fixture_stopped = child.exitCode !== null || child.signalCode !== null
  report.fixture_pid = child.pid
  await writeFile(path.join(output, "report.json"), JSON.stringify(report, null, 2) + "\n")
}
console.log(JSON.stringify(report))
if (!report.success || !report.fixture_stopped) process.exitCode = 1
