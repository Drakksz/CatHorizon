import { expect, test } from "bun:test"
import { Effect, Exit, Schema, Stream } from "effect"
import { createServer, request } from "node:http"
import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { copyFile, mkdtemp, readFile, readdir, writeFile } from "node:fs/promises"
import path from "node:path"
import os from "node:os"
import type { Context } from "@opencode/plugin/effect/plugin"
import { Tool } from "@opencode/schema/tool"
import { Browser } from "../src/rpc.js"
import plugin from "../src/index.js"

const live = process.env.CATHORIZON_BROWSER_SMOKE === "1" ? test : test.skip

live("canonical external browser works on loopback after permission and cleans its dedicated profile", async () => {
  const temporary = process.platform === "win32" ? path.join(process.env.LOCALAPPDATA!, "Temp", "opencode") : os.tmpdir()
  const directory = await mkdtemp(path.join(temporary, "cathorizon-external-live-"))
  const previous = new Map<string, string | undefined>()
  const evidence: Record<string, any> = { success: false, fixture: "loopback-only", checks: [], privateProfileAccess: false, productBuild: false }
  const fixture = createServer((incoming, response) => {
    response.setHeader("content-type", "text/html; charset=utf-8")
    response.end(`<!doctype html><meta charset="utf-8"><title>CatHorizon CDP fixture</title><h1>Fixture ${incoming.url}</h1>
      <label>Mensagem <input aria-label="Mensagem"></label><button onclick="document.querySelector('output').textContent='Confirmado: '+document.querySelector('input').value">Confirmar</button>
      <output>Pronto</output><a target="_blank" href="/popup">Abrir popup</a><script>console.log('fixture-console')</script>`)
  })
  await new Promise<void>(resolve => fixture.listen(0, "127.0.0.1", resolve))
  const address = fixture.address() as { port: number }
  const origin = `http://127.0.0.1:${address.port}`
  let externalForwarded = 0, externalBlocked = 0
  const proxy = createServer((incoming, response) => {
    let target: URL
    try { target = new URL(incoming.url ?? "") } catch { response.writeHead(400); response.end(); return }
    if (target.origin !== origin) { externalBlocked++; response.writeHead(403); response.end(); return }
    const outgoing = request(target, { method: incoming.method, headers: { host: target.host } }, reply => {
      response.writeHead(reply.statusCode ?? 502, reply.headers); reply.pipe(response)
    })
    outgoing.on("error", () => { response.writeHead(502); response.end() })
    incoming.pipe(outgoing)
  })
  proxy.on("connect", (_incoming, socket) => { externalBlocked++; socket.end("HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\n\r\n") })
  await new Promise<void>(resolve => proxy.listen(0, "127.0.0.1", resolve))
  const proxyAddress = proxy.address() as { port: number }
  const variables = {
    CATHORIZON_BROWSER: "external", CATHORIZON_BROWSER_PROXY: `http://127.0.0.1:${proxyAddress.port}`,
    LARPCODE_EGRESS: "warp", XDG_DATA_HOME: path.join(directory, "data"),
    TEMP: directory, TMP: directory, TMPDIR: directory,
  }
  for (const [name, value] of Object.entries(variables)) { previous.set(name, process.env[name]); process.env[name] = value }
  let denied = true
  const tools = new Map<string, Tool.Info>()
  const permissions: string[] = []
  const ctx = {
    location: { directory, project: { directory } },
    session: { get: () => Effect.succeed({ location: { directory } }) },
    event: { subscribe: () => Stream.never },
    agent: { transform: () => Effect.void },
    rpc: { register: () => Effect.succeed({ events: { emit: () => Effect.void } }) },
    permission: { assert: (input: { action: string }) => { permissions.push(input.action); return denied ? Effect.fail(new Tool.Error({ message: "DENIED_LIVE_FIXTURE" })) : Effect.void } },
    skill: { transform: (fn: (editor: { add: () => void }) => void) => Effect.sync(() => fn({ add() {} })) },
    tool: { transform: (fn: (editor: { namespace: () => void; add: (tool: Tool.Info) => void }) => void) => Effect.sync(() => fn({ namespace() {}, add(tool) { tools.set(`${tool.options?.namespace}.${tool.name}`, tool) } })) },
  } as unknown as Context
  const invocation = { sessionID: "ses_external_live", agent: "build", messageID: "msg_external_live", id: "call_external_live", progress: () => Effect.void } as unknown as Tool.Context
  const exec = promisify(execFile)
  const ownedProcesses = async () => {
    if (process.platform !== "win32") return []
    const script = `$tag='${directory.replaceAll("'", "''")}'; @(Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -and $_.CommandLine.Contains($tag) } | Select-Object ProcessId,ParentProcessId,CreationDate) | ConvertTo-Json -Compress`
    const reply = await exec("powershell.exe", ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command", script], { windowsHide: true, timeout: 5000 })
    return JSON.parse(reply.stdout.trim() || "[]")
  }
  const checked = (name: string) => evidence.checks.push(name)
  try {
    await Effect.runPromise(Effect.scoped(Effect.gen(function* () {
      yield* plugin.effect(ctx)
      const call = (name: string, input: object, context = invocation) => tools.get(`browser.${name}`)!.execute(input, context)
      const deniedResult = yield* Effect.exit(call("tabs.open", { url: origin + "/" }))
      expect(Exit.isFailure(deniedResult)).toBe(true)
      expect(String(deniedResult)).toContain("DENIED_LIVE_FIXTURE")
      const beforeLaunch = yield* Effect.promise(() => readdir(directory))
      expect(beforeLaunch.some(name => name.startsWith("cathorizon-browser-"))).toBe(false)
      checked("denied executor creates no browser profile")
      denied = false
      expect((yield* call("tabs.list", {})).output).toEqual({ tabs: [], focusedTabID: null })
      checked("empty tab inventory does not launch")
      const tab = Schema.decodeUnknownSync(Browser.Tab)((yield* call("tabs.open", { url: origin + "/" })).output)
      expect(tab.url).toBe(origin + "/")
      expect(tab.title).toBe("CatHorizon CDP fixture")
      const inventory = Schema.decodeUnknownSync(Browser.State)((yield* call("tabs.list", {})).output)
      expect(inventory.focusedTabID).toBe(tab.id)
      checked("tabs.open navigates a visible dedicated browser")
      evidence.ownedProcessesDuring = yield* Effect.promise(ownedProcesses)
      const snapshot = (yield* call("snapshot", { tabID: tab.id })).output as { content: string }
      const ref = /@(e\d+) \[textbox\] "Mensagem"/.exec(snapshot.content)?.[1]
      expect(ref).toBeDefined()
      checked("accessibility snapshot returns a live textbox ref")
      yield* call("fill", { tabID: tab.id, ref, text: "teste local" })
      const value = (yield* call("evaluate", { tabID: tab.id, script: "document.querySelector('input').value" })).output as { value: string }
      expect(value.value).toBe("teste local")
      checked("fill changes the real page input")
      const screenshot = (yield* call("screenshot", { tabID: tab.id, format: "png", maxWidth: 800 })).output as { files: { path: string }[] }
      const bytes = yield* Effect.promise(() => readFile(screenshot.files[0].path))
      expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a")
      yield* Effect.promise(() => copyFile(screenshot.files[0].path, path.join(directory, "smoke.png")))
      evidence.screenshot = path.join(directory, "smoke.png")
      checked("screenshot returns a valid PNG through the canonical executor")
      yield* call("navigate", { tabID: tab.id, url: origin + "/next" })
      const next = (yield* call("snapshot", { tabID: tab.id })).output as { content: string }
      expect(next.content).toContain("/next")
      checked("navigate replaces the document and refreshes refs")
      yield* call("evaluate", { tabID: tab.id, script: "window.open('/popup', 'fixture-popup'); 'popup requested'" })
      const until = Date.now() + 3000
      let popup: Browser.Tab | undefined
      while (!popup && Date.now() < until) {
        const listed = Schema.decodeUnknownSync(Browser.State)((yield* call("tabs.list", {})).output)
        popup = listed.tabs.find(item => item.url.endsWith("/popup"))
        if (!popup) yield* Effect.sleep(40)
      }
      expect(popup).toBeDefined()
      checked("popup receives its own session tabID")
      const cancelled = yield* Effect.exit(call("evaluate", { tabID: tab.id, script: "new Promise(resolve=>setTimeout(()=>resolve('late'),2000))" }, { ...invocation, cancel: Effect.sleep(100) }))
      expect(Exit.isFailure(cancelled)).toBe(true)
      expect(String(cancelled)).toContain("cancelled")
      checked("Tool.Context cancellation reaches CDP evaluation")
      yield* call("tabs.close", { tabID: popup!.id })
      yield* call("tabs.close", { tabID: tab.id })
      checked("tabs.close releases only owned tabs")
    })))
    expect((await readdir(directory)).filter(name => name.startsWith("cathorizon-browser-"))).toEqual([])
    evidence.ownedProcessesAfter = await ownedProcesses()
    expect(evidence.ownedProcessesAfter).toEqual([])
    checked("scope disposal removes the dedicated profile and observed processes")
    expect(externalForwarded).toBe(0)
    evidence.externalForwarded = externalForwarded
    evidence.externalBlocked = externalBlocked
    evidence.permissions = permissions.length
    evidence.success = true
  } catch (error) {
    evidence.error = String(error)
    throw error
  } finally {
    fixture.closeAllConnections(); proxy.closeAllConnections()
    await Promise.all([new Promise<void>(resolve => fixture.close(() => resolve())), new Promise<void>(resolve => proxy.close(() => resolve()))])
    for (const [name, value] of previous) { if (value === undefined) delete process.env[name]; else process.env[name] = value }
    const report = process.env.CATHORIZON_BROWSER_SMOKE_REPORT || path.join(directory, "smoke.json")
    await writeFile(report, JSON.stringify(evidence, null, 2) + "\n")
    console.log(JSON.stringify({ report, success: evidence.success, checks: evidence.checks.length }))
  }
}, 60000)
