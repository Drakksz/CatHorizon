/** Exercise new PC operations only against a disposable WPF fixture. Parent owns a Windows Job. */
import { spawn } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { Effect } from "../source/packages/core/node_modules/effect/dist/index.js"
import { Agent } from "../source/packages/schema/src/agent"
import { Session } from "../source/packages/schema/src/session"
import { SessionMessage } from "../source/packages/schema/src/session-message"
import { Tool } from "../source/packages/schema/src/tool"
import { PcTool } from "../source/packages/core/src/tool/plugin/pc"
import { WindowsPc } from "../source/packages/core/src/pc/windows"

const root = process.env.CATHORIZON_CURRENT_TEST_ROOT!
if (process.platform !== "win32" || !root || !process.env.CATHORIZON_070_PC_OWNED_JOB)
  throw Error("Private Windows Job and disposable environment required")
const fixture = String.raw`
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=New-Object Text.UTF8Encoding($false)
Add-Type -AssemblyName PresentationFramework
Add-Type -AssemblyName WindowsBase
function Emit($value){[Console]::WriteLine(($value|ConvertTo-Json -Compress));[Console]::Out.Flush()}
$form=[Windows.Markup.XamlReader]::Parse(@'
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation" xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml" Title="CatHorizon 0.7.0 private PC fixture" Width="420" Height="620" Left="80" Top="80" ShowActivated="False" ShowInTaskbar="False">
<StackPanel Margin="20">
<TextBox x:Name="FixtureInput" AutomationProperties.Name="Fixture input" Height="30" />
<Button x:Name="FixtureButton" AutomationProperties.Name="Fixture invoke" Content="Invoke fixture" Height="35" Margin="0,10,0,0" />
<PasswordBox x:Name="FixturePassword" AutomationProperties.Name="Private password" Height="30" Margin="0,10,0,0" />
<TextBox x:Name="FixtureScroll" AutomationProperties.Name="Fixture scroll" AcceptsReturn="True" VerticalScrollBarVisibility="Visible" Height="80" Margin="0,10,0,0" />
<TreeView x:Name="FixtureDepth" Height="260" VirtualizingStackPanel.IsVirtualizing="False" />
</StackPanel></Window>
'@)
$inputBox=$form.FindName('FixtureInput');$button=$form.FindName('FixtureButton');$scroll=$form.FindName('FixtureScroll')
$tree=$form.FindName('FixtureDepth');$parent=$tree
foreach($depth in 1..15){$item=New-Object Windows.Controls.TreeViewItem;$item.Header="Synthetic depth $depth";$item.IsExpanded=$true;[void]$parent.Items.Add($item);$parent=$item}
$scroll.Text=((1..80)|ForEach-Object{"Line $_"}) -join [Environment]::NewLine
$inputBox.add_TextChanged({Emit @{event='text';value=$inputBox.Text}})
$button.add_Click({Emit @{event='invoke'}})
$form.add_StateChanged({Emit @{event='state';value=$form.WindowState.ToString()}})
$form.add_ContentRendered({$handle=([Windows.Interop.WindowInteropHelper]::new($form)).Handle;Emit @{event='ready';pid=$PID;windowID=('0x'+$handle.ToInt64().ToString('x'));scrollID=('0x'+$handle.ToInt64().ToString('x'))}})
$timer=New-Object Windows.Threading.DispatcherTimer;$timer.Interval=[TimeSpan]::FromSeconds(55)
$timer.add_Tick({$form.Close()});$timer.Start()
try {[void]$form.ShowDialog()} finally {$timer.Stop()}
`
const powershell = path.join(process.env.SystemRoot!, "System32/WindowsPowerShell/v1.0/powershell.exe")
const child = spawn(powershell, ["-NoLogo", "-NoProfile", "-NonInteractive", "-Sta", "-EncodedCommand",
  Buffer.from(fixture, "utf16le").toString("base64")], { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] })
const events: Record<string, any>[] = []
let buffer = "", errors = ""
child.stdout.on("data", chunk => {
  buffer += chunk.toString("utf8")
  const rows = buffer.split(/\r?\n/); buffer = rows.pop()!
  for (const row of rows) if (row.trim()) events.push(JSON.parse(row))
})
child.stderr.on("data", chunk => { errors = (errors + chunk.toString("utf8")).slice(-2000) })
async function waitFor(predicate: () => boolean) {
  const deadline = Date.now() + 12000
  while (!predicate()) {
    if (child.exitCode !== null || Date.now() > deadline) throw Error("Private fixture did not respond: " + errors)
    await new Promise(resolve => setTimeout(resolve, 40))
  }
}
const report: Record<string, any> = { version: "0.7.0", success: false, checks: [],
  user_apps_targeted: false, clipboard_accessed: false, global_input_used: false, external_network: false }
const check = (name: string, condition: unknown) => {
  report.checks.push({ name, passed: !!condition })
  if (!condition) throw Error(name)
}
const context: Tool.Context = { sessionID: Session.ID.make("ses_pc_update_fixture"), agent: Agent.ID.make("build"),
  messageID: SessionMessage.ID.make("msg_pc_update_fixture"), id: Tool.CallID.make("call_pc_update_fixture"), progress: () => Effect.void }
try {
  await waitFor(() => events.some(row => row.event === "ready"))
  const owned = events.find(row => row.event === "ready")!
  check("fixture_pid_is_direct_child", owned.pid === child.pid)
  const target = { windowID: owned.windowID, pid: owned.pid }
  const call = (input: WindowsPc.Input) => Effect.runPromise(PcTool.execute(input, context,
    { assert: request => Effect.sync(() => {
      if (request.action !== "computer" || request.resources[0] !== WindowsPc.resource(input)) throw Error("Invalid canonical permission")
      if (!("windowID" in input) || input.windowID !== target.windowID || input.pid !== target.pid) throw Error("Only own fixture can be targeted")
    }) }))
  const inspected = await call({ ...target, operation: "inspect_ui" })
  const elements = inspected.output.elements as any[]
  fs.writeFileSync(path.join(root, "fixture-uia.json"), JSON.stringify(elements, null, 2))
  check("uia_metadata_excludes_password_values", inspected.output.values_read === false && Array.isArray(elements)
    && !elements.some(row => /Private password/.test(row.name)) && !elements.some(row => "value" in row))
  check("uia_depth_limit_reports_truncation", inspected.output.truncated === true
    && elements.every(row => row.elementPath.length <= 12))
  const field = elements.find(row => row.name === "Fixture input")
  const button = elements.find(row => row.name === "Fixture invoke")
  check("uia_finds_owned_invoke_and_value_controls", field && button && field.patterns.includes("ValuePatternIdentifiers.Pattern")
    && button.patterns.includes("InvokePatternIdentifiers.Pattern"))
  await call({ ...target, operation: "set_ui_value", elementPath: field.elementPath, value: "CatHorizon UIA fixture" })
  await waitFor(() => events.some(row => row.event === "text" && row.value === "CatHorizon UIA fixture"))
  check("uia_value_changes_owned_control", true)
  await call({ ...target, operation: "invoke_ui", elementPath: button.elementPath })
  await waitFor(() => events.some(row => row.event === "invoke"))
  check("uia_invoke_reaches_owned_button", true)
  const scroll = await call({ ...target, operation: "scroll", controlID: owned.scrollID, direction: "down", steps: 3 })
  check("scroll_messages_bound_to_owned_control", scroll.output.dispatched === true && scroll.output.controlID === owned.scrollID
    && scroll.output.global_input === false)
  await call({ ...target, operation: "window_state", state: "minimize" })
  await waitFor(() => events.some(row => row.event === "state" && row.value === "Minimized"))
  check("window_minimize_observed", true)
  await call({ ...target, operation: "window_state", state: "restore" })
  await waitFor(() => events.some(row => row.event === "state" && row.value === "Normal"))
  check("minimized_target_can_be_restored", true)
  let rejected = false
  try { await call({ ...target, operation: "invoke_ui", elementPath: [199] }) } catch { rejected = true }
  check("stale_uia_path_refused", rejected)
  report.success = true
} catch (error) { report.error = error instanceof Error ? error.message : String(error) }
finally {
  const closed = new Promise<void>(resolve => child.once("close", () => resolve()))
  if (child.exitCode === null && child.signalCode === null) { child.kill(); await closed }
  report.fixture_stopped = child.exitCode !== null || child.signalCode !== null
  fs.writeFileSync(path.join(root, "pc-result.json"), JSON.stringify(report, null, 2) + "\n")
}
console.log(JSON.stringify({ success: report.success, checks: report.checks.length, error: report.error }))
if (!report.success || !report.fixture_stopped) process.exitCode = 1
