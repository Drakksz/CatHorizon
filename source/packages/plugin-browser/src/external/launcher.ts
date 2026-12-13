import { execFile, spawn, type ChildProcess } from "node:child_process"
import { access, mkdtemp, readFile, rm } from "node:fs/promises"
import { constants } from "node:fs"
import { createConnection } from "node:net"
import os from "node:os"
import path from "node:path"
import type { Readable, Writable } from "node:stream"
import { createPipe } from "./cdp.js"

export function externalBrowserEnabled() {
  if (process.env.CATHORIZON_BROWSER === "off") return false
  return process.env.CATHORIZON_BROWSER === "external" ||
    (process.platform === "win32" && process.env.OPENCODE_CLIENT === "CatHorizon")
}

async function proxyIsListening(proxy: string) {
  try {
    const url = new URL(proxy)
    const socket = createConnection({ host: url.hostname.replace(/^\[|\]$/g, ""), port: Number(url.port || (/^socks5h?:$/.test(url.protocol) ? 1080 : url.protocol === "https:" ? 443 : 80)) })
    return await new Promise<boolean>(resolve => {
      const finish = (ready: boolean) => { socket.destroy(); resolve(ready) }
      socket.setTimeout(300)
      socket.once("connect", () => finish(true))
      socket.once("timeout", () => finish(false))
      socket.once("error", () => finish(false))
    })
  } catch { return false }
}

export function resolveEgress(
  settings?: { egress?: unknown; forceTor?: unknown } | null,
  env: NodeJS.ProcessEnv = process.env,
): "warp" | "tor" {
  const selected = (env.LARPCODE_EGRESS ?? "").trim().toLowerCase()
  if (selected === "warp" || selected === "tor") return selected
  const forced = (env.LARPCODE_FORCE_TOR ?? "").trim().toLowerCase()
  if (forced === "1" || forced === "true" || forced === "yes" || forced === "on") return "tor"
  if (forced === "0" || forced === "false" || forced === "no" || forced === "off") return "warp"
  if (typeof settings?.egress === "string" && (settings.egress === "warp" || settings.egress === "tor")) {
    return settings.egress
  }
  if (settings?.forceTor === true) return "tor"
  return "warp"
}

function normalizeProxyUrl(raw: string) {
  const url = new URL(raw)
  if (!(["http:", "https:", "socks5:", "socks5h:"].includes(url.protocol)) || url.username || url.password || !url.hostname)
    throw new Error("Dedicated browser proxy must use HTTP(S) or SOCKS5 and cannot include credentials.")
  const protocol = url.protocol === "socks5h:" ? "socks5:" : url.protocol
  const defaultPort = protocol === "socks5:" ? "1080" : protocol === "https:" ? "443" : "80"
  return `${protocol}//${url.hostname}:${url.port || defaultPort}`
}

export async function browserProxy(): Promise<string | undefined> {
  const configured = process.env.CATHORIZON_BROWSER_PROXY || process.env.HTTPS_PROXY || process.env.https_proxy ||
    process.env.HTTP_PROXY || process.env.http_proxy || process.env.ALL_PROXY || process.env.all_proxy
  let settings: { egress?: unknown; forceTor?: unknown } | null = null
  try {
    const data = process.env.XDG_DATA_HOME || path.join(os.homedir(), ".local", "share")
    settings = JSON.parse(await readFile(path.join(data, "opencode", "larpcode-settings.json"), "utf8"))
  } catch { settings = null }
  const egress = resolveEgress(settings)
  const proxy = configured || (egress === "tor" ? process.env.LARPCODE_TOR_PROXY || process.env.CATHORIZON_TOR_PROXY || "socks5://127.0.0.1:9150" : undefined)
  if (proxy) {
    const normalized = normalizeProxyUrl(proxy)
    if (!(await proxyIsListening(normalized))) throw new Error("Selected browser proxy is unavailable; refusing direct-network fallback.")
    return normalized
  }
  if (egress === "tor") throw new Error("Tor is selected but its SOCKS proxy is unavailable; refusing direct-network fallback.")
  // WARP system-wide mode already routes child processes. WarpProxy mode is an
  // explicit per-process proxy and is used only when its local listener answers.
  const warp = process.env.LARPCODE_WARP_PROXY || process.env.CATHORIZON_WARP_PROXY || "socks5://127.0.0.1:40000"
  if (egress === "warp") {
    const normalized = normalizeProxyUrl(warp)
    if (await proxyIsListening(normalized)) return normalized
  }
}

/** Discovery reads executable paths only, never browser databases or personal profiles. */
export async function findBrowser(): Promise<string> {
  const configured = process.env.CATHORIZON_BROWSER_EXECUTABLE
  const candidates = configured ? [configured] : process.platform === "win32"
    ? [process.env["PROGRAMFILES(X86)"], process.env.ProgramFiles, process.env.LOCALAPPDATA]
      .filter((root): root is string => !!root)
      .flatMap(root => [path.join(root, "Microsoft", "Edge", "Application", "msedge.exe"), path.join(root, "Google", "Chrome", "Application", "chrome.exe")])
    : process.platform === "darwin"
      ? ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"]
      : ["/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome", "/opt/google/chrome/chrome"]
  for (const file of candidates) {
    try { await access(file, constants.F_OK); return file } catch { /* Try the next installed browser. */ }
  }
  throw new Error("No installed Edge/Chrome found. Install a Chromium browser or set CATHORIZON_BROWSER_EXECUTABLE to its executable.")
}

/** Launch is called only by an already authorized browser operation. */
export async function launchBrowser(signal: AbortSignal) {
  signal.throwIfAborted()
  const executable = await findBrowser()
  const proxy = await browserProxy()
  signal.throwIfAborted()
  const directory = await mkdtemp(path.join(os.tmpdir(), "cathorizon-browser-"))
  const args = [
    "--remote-debugging-pipe", `--user-data-dir=${directory}`, "--no-first-run", "--no-default-browser-check",
    "--disable-background-networking", "--disable-component-update", "--disable-sync", "--disable-default-apps",
    "--metrics-recording-only", "--password-store=basic", "--disable-features=MediaRouter,OptimizationHints,AutofillServerCommunication,msEdgeSidebarV2,msImplicitSignin",
    "--disable-quic", "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
    "--disable-extensions", "--disable-session-crashed-bubble", "--disable-search-engine-choice-screen",
    "--homepage=about:blank", "about:blank",
  ]
  if (proxy) {
    const host = new URL(proxy).hostname
    args.unshift(`--proxy-server=${proxy}`, "--proxy-bypass-list=<-loopback>", `--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE ${host}`)
  }
  const child = spawn(executable, args, { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"], windowsHide: false })
  const input = child.stdio[3] as Writable | null
  const output = child.stdio[4] as Readable | null
  if (!input || !output) {
    await terminateOwnedTree(child)
    await rm(directory, { recursive: true, force: true })
    throw new Error("Chromium did not create private CDP pipes.")
  }
  const cdp = createPipe(input, output)
  let exited = false
  const exit = new Promise<void>(resolve => {
    const finish = () => { exited = true; resolve() }
    child.once("exit", finish)
    child.once("error", finish)
  })
  child.once("error", error => cdp.close(error))
  child.once("exit", () => cdp.close())
  let closing: Promise<void> | undefined
  const close = () => closing ??= (async () => {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      await Promise.race([cdp.send("Browser.close").catch(() => undefined), new Promise(resolve => { timer = setTimeout(resolve, 1000) })])
    } finally { clearTimeout(timer) }
    const finished = await settledWithin(exit, 1500)
    if (!finished && process.platform === "win32" && child.pid && !exited) {
      // Only target the exact Chromium process this launcher created, plus its descendants.
      // A Windows Job Object is stronger; the host coordinator should provide one for a hard guarantee.
      await terminateOwnedTree(child)
    } else if (!finished && !exited) {
      child.kill("SIGKILL")
    }
    if (!exited) await settledWithin(exit, 3000)
    if (!exited) throw new Error("Dedicated browser process tree did not exit; its temporary profile was retained.")
    cdp.close()
    input.destroy()
    output.destroy()
    // This directory was created by this launch. Never remove another profile.
    await rm(directory, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 })
  })()
  const cancel = () => { void close().catch(() => undefined) }
  signal.addEventListener("abort", cancel, { once: true })
  try {
    await cdp.send("Browser.getVersion", {}, undefined, signal)
    signal.throwIfAborted()
    return { cdp, directory, executable, pid: child.pid!, exited: exit, close }
  } catch (error) {
    await close()
    throw error
  } finally { signal.removeEventListener("abort", cancel) }
}

async function settledWithin(promise: Promise<void>, milliseconds: number) {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([promise.then(() => true), new Promise<boolean>(resolve => {
      timer = setTimeout(() => resolve(false), milliseconds)
    })])
  } finally { clearTimeout(timer) }
}

async function terminateOwnedTree(child: ChildProcess) {
  if (child.exitCode !== null || child.signalCode !== null || !child.pid) return
  if (process.platform !== "win32") { child.kill("SIGKILL"); return }
  const taskkill = path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "taskkill.exe")
  await new Promise<void>((resolve, reject) => {
    execFile(taskkill, ["/PID", String(child.pid), "/T", "/F"], { windowsHide: true, timeout: 3000 }, error => {
      if (error && child.exitCode === null && child.signalCode === null)
        reject(new Error("Could not terminate the owned Chromium process tree; temporary profile retained."))
      else resolve()
    })
  })
}
