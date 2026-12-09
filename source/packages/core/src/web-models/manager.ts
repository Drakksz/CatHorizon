import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { Global } from "@opencode/util/global"
import { CdpClient, findFreeLocalPort, pickOrCreatePageTarget } from "./cdp.js"
import {
  inspectProviderSession,
  isWebLimitErrorMessage,
  isWebPlanRequiredErrorMessage,
  prepareWarmTurn,
  runChatGptWeb2Api,
  runClaudeWeb2Api,
  runGeminiWeb2Api,
  runGrokWeb2Api,
  waitForProviderHydration,
  WebLimitError,
  WebPlanRequiredError,
  type Web2ApiCompletionResult,
  type Web2ApiStreamCallbacks,
} from "./adapters.js"
import {
  findWebModelSpec,
  getWebModelProviderSpec,
  WEB_MODEL_PROVIDERS,
  type WebEffortLevel,
  type WebImageAttachment,
  type WebModelAccountRecord,
  type WebModelProviderId,
  type WebModelSpec,
  type WebModelsStatusPayload,
} from "./types.js"
import {
  buildWebAgentPrompt,
  buildWebContinuationPrompt,
  buildWebRolloverPrompt,
  computeWebSessionKey,
  extractLatestTurnImages,
  parseWebModelToolCalls,
  type ParsedWebToolCall,
} from "./tool-bridge.js"

const WEB_MODELS_ROOT = path.join(Global.Path.data, "web-models")
const WEB_MODELS_BROWSER_DIR = path.join(WEB_MODELS_ROOT, "browser")
const WEB_MODELS_PROFILES_DIR = path.join(WEB_MODELS_ROOT, "profiles")
const WEB_MODELS_ACCOUNTS_FILE = path.join(WEB_MODELS_ROOT, "accounts.json")
const HEADLESS_IDLE_TTL_MS = 10 * 60_000

type AccountsStore = Record<WebModelProviderId, WebModelAccountRecord>

interface RunningBrowser {
  proc: ReturnType<typeof Bun.spawn>
  port: number
  mode: "login" | "headless"
  startedAt: number
  everConnectedCdp?: boolean
  lastVerifiedAt?: number
  activeSessionKey?: string
  cdp?: CdpClient
  idleTimer?: ReturnType<typeof setTimeout>
  pollTimer?: ReturnType<typeof setInterval>
}

async function isCdpWindowAlive(port: number): Promise<boolean> {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/json/list`, {
      signal: AbortSignal.timeout(1200),
    })
    if (!res.ok) return false
    const list = (await res.json()) as Array<{ type?: string }>
    return Array.isArray(list) && list.some((t) => t.type === "page")
  } catch {
    return false
  }
}

const activeLoginBrowsers = new Map<WebModelProviderId, RunningBrowser>()
const warmHeadlessBrowsers = new Map<WebModelProviderId, RunningBrowser>()
const providerLocks = new Map<WebModelProviderId, Promise<void>>()

function ensureDirs(): void {
  fs.mkdirSync(WEB_MODELS_ROOT, { recursive: true })
  fs.mkdirSync(WEB_MODELS_BROWSER_DIR, { recursive: true })
  fs.mkdirSync(WEB_MODELS_PROFILES_DIR, { recursive: true })
}

export function getProviderProfileDir(id: WebModelProviderId): string {
  ensureDirs()
  const dir = path.join(WEB_MODELS_PROFILES_DIR, id)
  fs.mkdirSync(dir, { recursive: true })
  return dir
}

function sessionBackupFile(id: WebModelProviderId): string {
  return path.join(getProviderProfileDir(id), "gb-session-backup.json")
}

interface SessionBackup {
  savedAt: string
  userAgent?: string
  origin: string
  cookies: Array<{
    name: string
    value: string
    domain: string
    path: string
    expires: number
    httpOnly: boolean
    secure: boolean
  }>
  localStorage: Record<string, string>
}

async function saveSessionBackup(cdp: CdpClient, id: WebModelProviderId): Promise<string | undefined> {
  try {
    const spec = getWebModelProviderSpec(id)
    const cookies = await cdp.getCookies()
    const ua = await cdp.evalValue<string>("navigator.userAgent", 4_000).catch(() => undefined)
    const cleanUa = typeof ua === "string" ? ua.replace(/HeadlessChrome/gi, "Chrome") : undefined
    const ls = await cdp
      .evalValue<Record<string, string>>(
        `(() => {
          const out = {};
          try {
            for (let i = 0; i < localStorage.length; i++) {
              const k = localStorage.key(i);
              if (k) out[k] = String(localStorage.getItem(k) ?? "");
            }
          } catch {}
          return out;
        })()`,
        5_000,
      )
      .catch(() => ({}))

    const backup: SessionBackup = {
      savedAt: new Date().toISOString(),
      userAgent: cleanUa,
      origin: spec.origin,
      cookies,
      localStorage: ls && typeof ls === "object" ? ls : {},
    }
    const file = sessionBackupFile(id)
    const tmp = `${file}.tmp`
    fs.writeFileSync(tmp, JSON.stringify(backup), "utf8")
    fs.renameSync(tmp, file)
    return cleanUa
  } catch {
    return undefined
  }
}

async function restoreSessionBackupIfNeeded(cdp: CdpClient, id: WebModelProviderId): Promise<boolean> {
  try {
    const file = sessionBackupFile(id)
    if (!fs.existsSync(file)) return false
    const backup = JSON.parse(fs.readFileSync(file, "utf8")) as SessionBackup
    if (!backup || (!backup.cookies?.length && !Object.keys(backup.localStorage || {}).length)) return false
    if (Array.isArray(backup.cookies) && backup.cookies.length > 0) {
      await cdp.setCookies(backup.cookies)
    }
    const entries = Object.entries(backup.localStorage || {})
    if (entries.length > 0) {
      await cdp
        .evalValue(
          `(() => {
            const entries = ${JSON.stringify(entries)};
            for (const [k, v] of entries) {
              try { localStorage.setItem(k, v); } catch {}
            }
            return true;
          })()`,
          5_000,
        )
        .catch(() => undefined)
    }
    return true
  } catch {
    return false
  }
}

function defaultAccounts(): AccountsStore {
  return {
    chatgpt: { connected: false },
    claude: { connected: false },
    gemini: { connected: false },
    grok: { connected: false },
  }
}

function readAccounts(): AccountsStore {
  ensureDirs()
  const base = defaultAccounts()
  try {
    if (!fs.existsSync(WEB_MODELS_ACCOUNTS_FILE)) return base
    const raw = JSON.parse(fs.readFileSync(WEB_MODELS_ACCOUNTS_FILE, "utf8")) as Partial<AccountsStore>
    for (const spec of WEB_MODEL_PROVIDERS) {
      const entry = raw[spec.id]
      if (entry && typeof entry === "object") {
        base[spec.id] = {
          connected: Boolean(entry.connected),
          accountLabel: typeof entry.accountLabel === "string" ? entry.accountLabel : undefined,
          connectedAt: typeof entry.connectedAt === "string" ? entry.connectedAt : undefined,
          lastCheckedAt: typeof entry.lastCheckedAt === "string" ? entry.lastCheckedAt : undefined,
          lastError: typeof entry.lastError === "string" ? entry.lastError : undefined,
          cookiesCount: typeof entry.cookiesCount === "number" ? entry.cookiesCount : undefined,
          userAgent: typeof entry.userAgent === "string" ? entry.userAgent : undefined,
        }
      }
    }
  } catch {
    /* fallback to defaults */
  }
  return base
}

function writeAccounts(store: AccountsStore): void {
  ensureDirs()
  const tmp = `${WEB_MODELS_ACCOUNTS_FILE}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2), "utf8")
  fs.renameSync(tmp, WEB_MODELS_ACCOUNTS_FILE)
}

function patchAccount(id: WebModelProviderId, patch: Partial<WebModelAccountRecord>): WebModelAccountRecord {
  const store = readAccounts()
  store[id] = { ...store[id], ...patch }
  writeAccounts(store)
  return store[id]
}

export interface DetectedBrowser {
  name: string
  path: string
}

export function detectIntegratedBrowser(): DetectedBrowser | undefined {
  ensureDirs()
  const pf = process.env.ProgramFiles || "C:\\Program Files"
  const pf86 = process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)"
  const local = process.env.LOCALAPPDATA || ""

  const candidates: DetectedBrowser[] = [
    { name: "Chromium Integrado (Pasta do App)", path: path.join(WEB_MODELS_BROWSER_DIR, "chrome.exe") },
    { name: "Chromium Integrado (Pasta do App)", path: path.join(WEB_MODELS_BROWSER_DIR, "msedge.exe") },
    { name: "Google Chrome", path: path.join(pf, "Google", "Chrome", "Application", "chrome.exe") },
    { name: "Google Chrome", path: path.join(pf86, "Google", "Chrome", "Application", "chrome.exe") },
    ...(local
      ? [{ name: "Google Chrome", path: path.join(local, "Google", "Chrome", "Application", "chrome.exe") }]
      : []),
    { name: "Microsoft Edge", path: path.join(pf86, "Microsoft", "Edge", "Application", "msedge.exe") },
    { name: "Microsoft Edge", path: path.join(pf, "Microsoft", "Edge", "Application", "msedge.exe") },
    { name: "Brave Browser", path: path.join(pf, "BraveSoftware", "Brave-Browser", "Application", "brave.exe") },
    ...(local
      ? [
          {
            name: "Brave Browser",
            path: path.join(local, "BraveSoftware", "Brave-Browser", "Application", "brave.exe"),
          },
        ]
      : []),
  ]

  for (const item of candidates) {
    try {
      if (item.path && fs.existsSync(item.path)) return item
    } catch {
      /* continue */
    }
  }
  return undefined
}

async function stopRunningBrowser(entry: RunningBrowser | undefined): Promise<void> {
  if (!entry) return
  if (entry.idleTimer) clearTimeout(entry.idleTimer)
  if (entry.pollTimer) clearInterval(entry.pollTimer)
  // Ask Chrome to close gracefully via CDP so SQLite Cookies + LocalStorage flush 100% to disk!
  try {
    if (entry.cdp?.isOpen()) {
      await entry.cdp.send("Browser.close", {}, 2_500).catch(() => undefined)
    }
  } catch {}
  try {
    entry.cdp?.close()
  } catch {}
  // Give Chrome up to 2.5s to flush profile data and exit cleanly before falling back to hard kill
  const exitedGracefully = await Promise.race([
    entry.proc.exited.then(() => true).catch(() => true),
    new Promise<boolean>((r) => setTimeout(() => r(false), 2_500)),
  ])
  if (!exitedGracefully) {
    try {
      entry.proc.kill()
    } catch {}
    await new Promise((r) => setTimeout(r, 350))
  }
}

async function closeWarmHeadless(id: WebModelProviderId): Promise<void> {
  const existing = warmHeadlessBrowsers.get(id)
  if (!existing) return
  warmHeadlessBrowsers.delete(id)
  await stopRunningBrowser(existing)
}

async function closeLoginBrowserInternal(id: WebModelProviderId): Promise<void> {
  const existing = activeLoginBrowsers.get(id)
  if (!existing) return
  activeLoginBrowsers.delete(id)
  await stopRunningBrowser(existing)
}

async function withProviderLock<T>(id: WebModelProviderId, fn: () => Promise<T>): Promise<T> {
  const prev = providerLocks.get(id) ?? Promise.resolve()
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  const tail = prev.then(() => gate)
  providerLocks.set(id, tail)
  await prev
  try {
    return await fn()
  } finally {
    release()
    if (providerLocks.get(id) === tail) {
      providerLocks.delete(id)
    }
  }
}

export function getWebModelsStatus(): WebModelsStatusPayload {
  const browser = detectIntegratedBrowser()
  const accounts = readAccounts()
  return {
    browserFound: Boolean(browser),
    browserName: browser?.name,
    browserPath: browser?.path,
    storageDir: WEB_MODELS_ROOT,
    providers: WEB_MODEL_PROVIDERS.map((spec) => {
      const acc = accounts[spec.id]
      return {
        id: spec.id,
        name: spec.name,
        siteName: spec.siteName,
        loginUrl: spec.loginUrl,
        repoSource: spec.repoSource,
        description: spec.description,
        accent: spec.accent,
        connected: acc.connected,
        loginWindowOpen: activeLoginBrowsers.has(spec.id),
        headlessWarm: warmHeadlessBrowsers.has(spec.id),
        accountLabel: acc.accountLabel,
        connectedAt: acc.connectedAt,
        lastCheckedAt: acc.lastCheckedAt,
        lastError: acc.lastError,
        profileDir: getProviderProfileDir(spec.id),
        models: spec.models,
      }
    }),
  }
}

export async function getWebModelsStatusFresh(): Promise<WebModelsStatusPayload> {
  for (const [id, entry] of Array.from(activeLoginBrowsers.entries())) {
    if (entry.everConnectedCdp || Date.now() - entry.startedAt > 5_000) {
      const alive = await isCdpWindowAlive(entry.port)
      if (!alive && activeLoginBrowsers.get(id) === entry) {
        activeLoginBrowsers.delete(id)
        await stopRunningBrowser(entry)
      }
    }
  }
  return getWebModelsStatus()
}

export async function startWebModelLogin(
  id: WebModelProviderId,
): Promise<{ ok: boolean; error?: string; status: WebModelsStatusPayload }> {
  const browser = detectIntegratedBrowser()
  if (!browser) {
    return {
      ok: false,
      error: "Nenhum navegador Chromium (Chrome, Edge ou Brave) encontrado no Windows.",
      status: getWebModelsStatus(),
    }
  }

  const spec = getWebModelProviderSpec(id)
  await closeWarmHeadless(id)
  await closeLoginBrowserInternal(id)

  const profileDir = getProviderProfileDir(id)
  const port = await findFreeLocalPort()

  const proc = Bun.spawn(
    [
      browser.path,
      `--user-data-dir=${profileDir}`,
      `--remote-debugging-port=${port}`,
      `--app=${spec.loginUrl}`,
      "--window-size=1100,760",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-background-mode",
      "--no-service-autorun",
      "--disable-sync",
      "--disable-background-timer-throttling",
    ],
    {
      stdout: "ignore",
      stderr: "ignore",
    },
  )

  const running: RunningBrowser = { proc, port, mode: "login", startedAt: Date.now() }
  activeLoginBrowsers.set(id, running)
  patchAccount(id, { lastError: undefined })

  const handleLoginWindowClosed = async () => {
    if (activeLoginBrowsers.get(id) !== running) return
    activeLoginBrowsers.delete(id)
    await stopRunningBrowser(running)
    // If the user closed the window right after finishing login, run a quick background verify
    if (!readAccounts()[id].connected) {
      void verifyWebModelLogin(id).catch(() => undefined)
    }
  }

  void proc.exited.then(() => {
    void handleLoginWindowClosed()
  })

  // Background watcher: detects login automatically (and closes window once authenticated)
  // AND detects manual window close even if Chrome keeps helper processes briefly alive.
  let pollBusy = false
  running.pollTimer = setInterval(() => {
    if (pollBusy || activeLoginBrowsers.get(id) !== running) return
    pollBusy = true
    void (async () => {
      try {
        const alive = await isCdpWindowAlive(port)
        if (!alive) {
          if (running.everConnectedCdp || Date.now() - running.startedAt > 5_000) {
            await handleLoginWindowClosed()
          }
          return
        }
        running.everConnectedCdp = true
        if (!running.cdp || !running.cdp.isOpen()) {
          const target = await pickOrCreatePageTarget(port, spec.loginUrl)
          if (!target.webSocketDebuggerUrl) return
          running.cdp = await CdpClient.connect(target.webSocketDebuggerUrl, 5_000)
          await running.cdp.enableCoreDomains()
        }
        const check = await inspectProviderSession(running.cdp, id)
        if (check.authenticated) {
          const cleanUa = await saveSessionBackup(running.cdp, id)
          patchAccount(id, {
            connected: true,
            accountLabel: check.accountLabel,
            connectedAt: readAccounts()[id].connectedAt ?? new Date().toISOString(),
            lastCheckedAt: new Date().toISOString(),
            lastError: undefined,
            cookiesCount: check.cookiesCount,
            ...(cleanUa ? { userAgent: cleanUa } : {}),
          })
          // Give Chrome 2s to flush SQLite cookies/localStorage cleanly, then gracefully Browser.close
          await new Promise((r) => setTimeout(r, 2000))
          if (activeLoginBrowsers.get(id) === running) {
            await closeLoginBrowserInternal(id)
          }
        }
      } catch {
        /* user may still be navigating/logging in */
      } finally {
        pollBusy = false
      }
    })()
  }, 1500)

  return { ok: true, status: getWebModelsStatus() }
}

export async function verifyWebModelLogin(
  id: WebModelProviderId,
): Promise<{ ok: boolean; connected: boolean; accountLabel?: string; error?: string; status: WebModelsStatusPayload }> {
  const spec = getWebModelProviderSpec(id)
  const loginWin = activeLoginBrowsers.get(id)

  if (loginWin) {
    const alive = await isCdpWindowAlive(loginWin.port)
    if (!alive) {
      // Browser was manually closed — clean stale handle and fall through to headless profile check
      activeLoginBrowsers.delete(id)
      await stopRunningBrowser(loginWin)
    } else {
      try {
        if (!loginWin.cdp || !loginWin.cdp.isOpen()) {
          const target = await pickOrCreatePageTarget(loginWin.port, spec.loginUrl)
          if (!target.webSocketDebuggerUrl) throw new Error("Aba de login indisponível.")
          loginWin.cdp = await CdpClient.connect(target.webSocketDebuggerUrl, 6_000)
          await loginWin.cdp.enableCoreDomains()
        }
        const check = await inspectProviderSession(loginWin.cdp, id)
        if (check.authenticated) {
          const cleanUa = await saveSessionBackup(loginWin.cdp, id)
          patchAccount(id, {
            connected: true,
            accountLabel: check.accountLabel,
            connectedAt: readAccounts()[id].connectedAt ?? new Date().toISOString(),
            lastCheckedAt: new Date().toISOString(),
            lastError: undefined,
            cookiesCount: check.cookiesCount,
            ...(cleanUa ? { userAgent: cleanUa } : {}),
          })
          await new Promise((r) => setTimeout(r, 1500))
          await closeLoginBrowserInternal(id)
          return {
            ok: true,
            connected: true,
            accountLabel: check.accountLabel,
            status: getWebModelsStatus(),
          }
        }
        const errMsg = check.reason || `Login no ${spec.name} ainda não detectado.`
        patchAccount(id, { lastCheckedAt: new Date().toISOString(), lastError: errMsg })
        return {
          ok: false,
          connected: false,
          error: errMsg,
          status: getWebModelsStatus(),
        }
      } catch {
        // Window closed mid-check — clean up and fall through to saved profile check
        activeLoginBrowsers.delete(id)
        await stopRunningBrowser(loginWin)
      }
    }
  }

  // No login window open — probe saved persistent profile headlessly
  return await withProviderLock(id, async () => {
    try {
      const { cdp, running } = await acquireHeadlessCdp(id, { forceReload: true })
      const check = await inspectProviderSession(cdp, id)
      if (check.authenticated) {
        running.lastVerifiedAt = Date.now()
        patchAccount(id, {
          connected: true,
          accountLabel: check.accountLabel,
          connectedAt: readAccounts()[id].connectedAt ?? new Date().toISOString(),
          lastCheckedAt: new Date().toISOString(),
          lastError: undefined,
          cookiesCount: check.cookiesCount,
        })
        return {
          ok: true,
          connected: true,
          accountLabel: check.accountLabel,
          status: getWebModelsStatus(),
        }
      }
      const msg = check.challengeDetected
        ? `Verificação manual necessária no ${spec.name}. Clique em "Abrir navegador" para concluir.`
        : check.reason || `Nenhuma sessão ativa encontrada para ${spec.name}.`
      // Never wipe a previously connected account automatically — only explicit Disconnect clears it.
      patchAccount(id, {
        lastCheckedAt: new Date().toISOString(),
        lastError: msg,
      })
      return { ok: false, connected: readAccounts()[id].connected, error: msg, status: getWebModelsStatus() }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      return { ok: false, connected: false, error: msg, status: getWebModelsStatus() }
    }
  })
}

export async function closeWebModelLogin(
  id: WebModelProviderId,
): Promise<{ ok: boolean; status: WebModelsStatusPayload }> {
  const loginWin = activeLoginBrowsers.get(id)
  if (loginWin) {
    try {
      if (!loginWin.cdp || !loginWin.cdp.isOpen()) {
        const target = await pickOrCreatePageTarget(loginWin.port).catch(() => undefined)
        if (target?.webSocketDebuggerUrl) {
          loginWin.cdp = await CdpClient.connect(target.webSocketDebuggerUrl, 4_000)
          await loginWin.cdp.enableCoreDomains()
        }
      }
      if (loginWin.cdp?.isOpen()) {
        const check = await inspectProviderSession(loginWin.cdp, id).catch(() => undefined)
        if (check?.authenticated) {
          patchAccount(id, {
            connected: true,
            accountLabel: check.accountLabel,
            connectedAt: readAccounts()[id].connectedAt ?? new Date().toISOString(),
            lastCheckedAt: new Date().toISOString(),
            lastError: undefined,
            cookiesCount: check.cookiesCount,
          })
        }
      }
    } catch {
      /* ignore */
    }
    await closeLoginBrowserInternal(id)
  }
  return { ok: true, status: getWebModelsStatus() }
}

export async function disconnectWebModel(
  id: WebModelProviderId,
): Promise<{ ok: boolean; status: WebModelsStatusPayload }> {
  await closeLoginBrowserInternal(id)
  await closeWarmHeadless(id)
  const profileDir = getProviderProfileDir(id)
  try {
    fs.rmSync(profileDir, { recursive: true, force: true })
  } catch {
    /* ignore locked files */
  }
  patchAccount(id, {
    connected: false,
    accountLabel: undefined,
    connectedAt: undefined,
    lastCheckedAt: new Date().toISOString(),
    lastError: undefined,
    cookiesCount: 0,
  })
  return { ok: true, status: getWebModelsStatus() }
}

function scheduleHeadlessReap(id: WebModelProviderId, running: RunningBrowser): void {
  if (running.idleTimer) clearTimeout(running.idleTimer)
  running.idleTimer = setTimeout(() => {
    if (warmHeadlessBrowsers.get(id) === running) {
      warmHeadlessBrowsers.delete(id)
      void stopRunningBrowser(running)
    }
  }, HEADLESS_IDLE_TTL_MS)
}

async function acquireHeadlessCdp(
  id: WebModelProviderId,
  options: { forceReload?: boolean; keepContext?: boolean } = {},
): Promise<{ cdp: CdpClient; running: RunningBrowser; wasWarm: boolean }> {
  const spec = getWebModelProviderSpec(id)
  if (activeLoginBrowsers.has(id)) {
    throw new Error(
      `A janela de login do ${spec.name} ainda está aberta. Clique em "Verificar conexão" ou feche a janela em Configurações → Web Models.`,
    )
  }

  let running = warmHeadlessBrowsers.get(id)
  if (running && running.cdp?.isOpen()) {
    scheduleHeadlessReap(id, running)
    if (options.forceReload) {
      running.activeSessionKey = undefined
      await running.cdp.navigate(spec.loginUrl, 900)
    } else {
      // Zero full-page reload on warm tabs:
      // keepContext=true stays inside the live chat thread (0ms overhead);
      // keepContext=false starts a fresh chat cleanly.
      const prepared = await prepareWarmTurn(running.cdp, id, spec.loginUrl, Boolean(options.keepContext))
      if (!prepared || !options.keepContext) {
        running.activeSessionKey = undefined
      }
    }
    return { cdp: running.cdp, running, wasWarm: true }
  }

  if (running) {
    warmHeadlessBrowsers.delete(id)
    await stopRunningBrowser(running)
  }

  const browser = detectIntegratedBrowser()
  if (!browser) {
    throw new Error("Nenhum navegador Chromium (Chrome, Edge ou Brave) encontrado no sistema.")
  }

  const profileDir = getProviderProfileDir(id)
  const port = await findFreeLocalPort()
  const savedUa =
    readAccounts()[id].userAgent ||
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36"

  // Safe ultra-low-RAM / low-CPU Chromium flags (fast even on weak PCs!) + exact non-Headless User-Agent!
  const proc = Bun.spawn(
    [
      browser.path,
      "--headless=new",
      `--user-data-dir=${profileDir}`,
      `--remote-debugging-port=${port}`,
      `--user-agent=${savedUa}`,
      "--window-size=1024,720",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-gpu",
      "--disable-software-rasterizer",
      "--disable-dev-shm-usage",
      "--renderer-process-limit=2",
      "--js-flags=--max-old-space-size=384",
      "--disable-extensions",
      "--disable-component-update",
      "--disable-default-apps",
      "--disable-domain-reliability",
      "--no-pings",
      "--disable-background-networking",
      "--disable-background-mode",
      "--no-service-autorun",
      "--disable-sync",
      "--disable-translate",
      "--mute-audio",
      "--blink-settings=imagesEnabled=false",
      "--disable-background-timer-throttling",
      spec.loginUrl,
    ],
    {
      stdout: "ignore",
      stderr: "ignore",
    },
  )

  running = { proc, port, mode: "headless", startedAt: Date.now() }
  warmHeadlessBrowsers.set(id, running)

  void proc.exited.then(() => {
    if (warmHeadlessBrowsers.get(id) === running) {
      if (running.idleTimer) clearTimeout(running.idleTimer)
      try {
        running.cdp?.close()
      } catch {}
      warmHeadlessBrowsers.delete(id)
    }
  })

  try {
    const target = await pickOrCreatePageTarget(port, spec.loginUrl)
    if (!target.webSocketDebuggerUrl) throw new Error("Navegador headless sem alvo CDP.")
    const cdp = await CdpClient.connect(target.webSocketDebuggerUrl, 12_000)
    await cdp.enableCoreDomains()
    await cdp.enableLightweightBlocking()
    await cdp.waitForDocumentReady(18_000)
    await waitForProviderHydration(cdp, id, 12_000)
    running.cdp = cdp
    scheduleHeadlessReap(id, running)
    return { cdp, running, wasWarm: false }
  } catch (err) {
    warmHeadlessBrowsers.delete(id)
    await stopRunningBrowser(running)
    throw err
  }
}

function buildPromptFromOpenAiMessages(rawMessages: unknown): string {
  if (!Array.isArray(rawMessages)) return ""
  const blocks: string[] = []
  for (const item of rawMessages) {
    if (!item || typeof item !== "object") continue
    const msg = item as { role?: unknown; content?: unknown }
    const role = typeof msg.role === "string" ? msg.role : "user"
    let text = ""
    if (typeof msg.content === "string") {
      text = msg.content.trim()
    } else if (Array.isArray(msg.content)) {
      text = msg.content
        .map((part) => {
          if (typeof part === "string") return part
          if (part && typeof part === "object" && typeof (part as { text?: unknown }).text === "string") {
            return (part as { text: string }).text
          }
          return ""
        })
        .filter(Boolean)
        .join("\n")
        .trim()
    }
    if (!text) continue
    if (role === "system") {
      // Keep system context compact so web chat interfaces stay responsive
      blocks.push(`[Instruções do sistema]\n${text.slice(0, 6000)}`)
    } else if (role === "assistant") {
      blocks.push(`[Assistente]\n${text}`)
    } else if (role === "tool") {
      blocks.push(`[Resultado da ferramenta]\n${text.slice(0, 4000)}`)
    } else {
      blocks.push(text)
    }
  }
  const combined = blocks.join("\n\n").trim()
  // Cap at 36k chars for web UI input safety
  return combined.length > 36_000 ? combined.slice(-36_000) : combined
}

export interface WebModelExecutionOptions {
  sessionKey?: string
  continuationPrompt?: string
  rolloverPrompt?: string
  effort?: WebEffortLevel
  images?: WebImageAttachment[]
}

export function resolveWebEffortLevel(headerEffort: string | null | undefined, reasoningEffort: unknown): WebEffortLevel {
  const h = (headerEffort || "").trim().toLowerCase()
  if (h === "fast" || h === "none" || h === "minimal") return "fast"
  if (h === "low") return "low"
  if (h === "default") return "default"
  if (h === "high" || h === "thinking") return "high"
  if (h === "ultra_max" || h === "xhigh" || h === "max") return "ultra_max"

  const r = typeof reasoningEffort === "string" ? reasoningEffort.trim().toLowerCase() : ""
  if (r === "none" || r === "minimal") return "fast"
  if (r === "low") return "default"
  if (r === "medium") return "high"
  if (r === "high" || r === "xhigh" || r === "max") return "ultra_max"
  return "default"
}

export async function executeWebModelCompletion(
  spec: WebModelSpec,
  prompt: string,
  callbacks?: Web2ApiStreamCallbacks,
  options?: WebModelExecutionOptions,
): Promise<Web2ApiCompletionResult> {
  const providerSpec = getWebModelProviderSpec(spec.provider)
  const account = readAccounts()[spec.provider]

  if (!account.connected) {
    throw new WebModelError(
      400,
      `O modelo Web "${providerSpec.name}" ainda não está configurado. Vá em Configurações → Web Models, conecte sua conta do ${providerSpec.name} no navegador integrado e tente novamente.`,
    )
  }

  return await withProviderLock(spec.provider, async () => {
    const existingWarm = warmHeadlessBrowsers.get(spec.provider)
    const wantsContinue = Boolean(
      options?.sessionKey &&
        options?.continuationPrompt &&
        existingWarm?.cdp?.isOpen() &&
        existingWarm.activeSessionKey === options.sessionKey,
    )
    const { cdp, running, wasWarm } = await acquireHeadlessCdp(spec.provider, {
      forceReload: false,
      keepContext: wantsContinue,
    })

    // Cache auth check for 5 minutes on warm tabs -> saves 1-2s network roundtrip on every single turn!
    const needsAuthCheck = !wasWarm || !running.lastVerifiedAt || Date.now() - running.lastVerifiedAt > 300_000
    if (needsAuthCheck) {
      let sessionCheck = await inspectProviderSession(cdp, spec.provider)
      // If SPA wasn't authenticated yet, restore saved local session backup (cookies + localStorage) and reload once
      if (!sessionCheck.authenticated && !sessionCheck.challengeDetected) {
        running.activeSessionKey = undefined
        await restoreSessionBackupIfNeeded(cdp, spec.provider)
        await cdp.navigate(providerSpec.loginUrl, 350)
        await waitForProviderHydration(cdp, spec.provider, 10_000)
        sessionCheck = await inspectProviderSession(cdp, spec.provider)
      }

      if (sessionCheck.challengeDetected) {
        patchAccount(spec.provider, {
          lastCheckedAt: new Date().toISOString(),
          lastError: "Verificação manual necessária no navegador.",
        })
        throw new WebModelError(
          401,
          `O ${providerSpec.name} solicitou verificação humana no navegador. Abra Configurações → Web Models e clique em "Abrir navegador" para concluir a verificação.`,
        )
      }

      if (!sessionCheck.authenticated) {
        // NEVER auto-disconnect (`connected: false`) — keep the user's account slot intact so they never lose it!
        patchAccount(spec.provider, {
          lastCheckedAt: new Date().toISOString(),
          lastError: sessionCheck.reason || "Sessão precisa ser revalidada no navegador.",
        })
        throw new WebModelError(
          401,
          `Não foi possível validar a sessão do ${providerSpec.name} agora (${sessionCheck.reason || "página não autenticada"}). Clique em "Abrir navegador" em Configurações → Web Models se precisar refazer login.`,
        )
      }

      running.lastVerifiedAt = Date.now()
      void saveSessionBackup(cdp, spec.provider).catch(() => undefined)
      patchAccount(spec.provider, {
        lastCheckedAt: new Date().toISOString(),
        accountLabel: sessionCheck.accountLabel || account.accountLabel,
        lastError: undefined,
      })
    }

    const canActuallyContinue = Boolean(
      wasWarm &&
        wantsContinue &&
        options?.sessionKey &&
        options?.continuationPrompt &&
        running.activeSessionKey === options.sessionKey,
    )
    const activePrompt = canActuallyContinue ? options!.continuationPrompt! : prompt
    const effort: WebEffortLevel = options?.effort ?? "default"
    const turnImages: readonly WebImageAttachment[] = options?.images ?? []

    const runOnce = async (textToSend: string, keepCtx: boolean): Promise<Web2ApiCompletionResult> => {
      if (spec.provider === "claude") return await runClaudeWeb2Api(cdp, textToSend, spec, effort, callbacks, keepCtx, turnImages)
      if (spec.provider === "gemini") return await runGeminiWeb2Api(cdp, textToSend, spec, effort, callbacks, keepCtx, turnImages)
      if (spec.provider === "grok") return await runGrokWeb2Api(cdp, textToSend, spec, effort, callbacks, keepCtx, turnImages)
      return await runChatGptWeb2Api(cdp, textToSend, spec, effort, callbacks, turnImages)
    }

    try {
      const res = await runOnce(activePrompt, canActuallyContinue)
      running.activeSessionKey = options?.sessionKey
      return res
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err)
      // Plan-locked model -> surface clear Portuguese error immediately without rollover!
      if (err instanceof WebPlanRequiredError || isWebPlanRequiredErrorMessage(errMsg)) {
        const planErr =
          err instanceof WebPlanRequiredError
            ? err
            : new WebPlanRequiredError(providerSpec.name, spec.name)
        throw new WebModelError(403, planErr.message)
      }
      const isLimit = err instanceof WebLimitError || isWebLimitErrorMessage(errMsg)
      if (!isLimit) {
        if (canActuallyContinue) running.activeSessionKey = undefined
        throw err
      }
      // Automatic new-chat rollover on free-plan / thread-length limit:
      // open a fresh chat and send the compact important-context handoff once.
      running.activeSessionKey = undefined
      const openedFresh = await prepareWarmTurn(cdp, spec.provider, providerSpec.loginUrl, false)
      if (!openedFresh) {
        await waitForProviderHydration(cdp, spec.provider, 10_000)
      } else {
        await new Promise((r) => setTimeout(r, 150))
      }
      const handoffPrompt = options?.rolloverPrompt || prompt
      const res = await runOnce(handoffPrompt, false)
      running.activeSessionKey = options?.sessionKey
      return res
    }
  })
}

export class WebModelError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function testWebModelProvider(
  id: WebModelProviderId,
): Promise<{ ok: boolean; reply?: string; error?: string; status: WebModelsStatusPayload }> {
  const provider = getWebModelProviderSpec(id)
  const model = provider.models[0]!
  try {
    const result = await executeWebModelCompletion(model, "Responda apenas com a palavra: OK")
    return {
      ok: true,
      reply: result.text.slice(0, 180),
      status: getWebModelsStatus(),
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    patchAccount(id, { lastError: msg, lastCheckedAt: new Date().toISOString() })
    return {
      ok: false,
      error: msg,
      status: getWebModelsStatus(),
    }
  }
}

function buildOpenAiSseFrames(
  modelId: string,
  result: Web2ApiCompletionResult,
  cleanText: string,
  toolCalls: readonly ParsedWebToolCall[],
): string {
  const id = `chatcmpl-web-${Date.now()}`
  const created = Math.floor(Date.now() / 1000)
  const frames: string[] = []

  frames.push(
    `data: ${JSON.stringify({
      id,
      object: "chat.completion.chunk",
      created,
      model: modelId,
      choices: [{ index: 0, delta: { role: "assistant" }, finish_reason: null }],
    })}\n\n`,
  )

  if (result.reasoning?.trim()) {
    frames.push(
      `data: ${JSON.stringify({
        id,
        object: "chat.completion.chunk",
        created,
        model: modelId,
        choices: [{ index: 0, delta: { reasoning_content: result.reasoning.trim() }, finish_reason: null }],
      })}\n\n`,
    )
  }

  if (cleanText) {
    frames.push(
      `data: ${JSON.stringify({
        id,
        object: "chat.completion.chunk",
        created,
        model: modelId,
        choices: [{ index: 0, delta: { content: cleanText }, finish_reason: null }],
      })}\n\n`,
    )
  }

  for (let i = 0; i < toolCalls.length; i++) {
    const tc = toolCalls[i]!
    frames.push(
      `data: ${JSON.stringify({
        id,
        object: "chat.completion.chunk",
        created,
        model: modelId,
        choices: [
          {
            index: 0,
            delta: {
              tool_calls: [
                {
                  index: i,
                  id: tc.id,
                  type: "function",
                  function: {
                    name: tc.name,
                    arguments: JSON.stringify(tc.arguments),
                  },
                },
              ],
            },
            finish_reason: null,
          },
        ],
      })}\n\n`,
    )
  }

  frames.push(
    `data: ${JSON.stringify({
      id,
      object: "chat.completion.chunk",
      created,
      model: modelId,
      choices: [{ index: 0, delta: {}, finish_reason: toolCalls.length > 0 ? "tool_calls" : "stop" }],
    })}\n\n`,
  )

  frames.push("data: [DONE]\n\n")
  return frames.join("")
}

let localBridgeServer: ReturnType<typeof Bun.serve> | undefined
let localBridgeInfo: { baseURL: string; token: string } | undefined

/**
 * Starts a loopback-only (127.0.0.1, ephemeral port) OpenAI-compatible HTTP bridge
 * secured with a per-process random bearer token, so `@opencode/ai/providers/openai-compatible`
 * can talk to Web Models over real HTTP without any DNS lookup.
 */
export function ensureWebModelsLocalServer(): { baseURL: string; token: string } {
  if (localBridgeInfo && localBridgeServer) return localBridgeInfo
  const token = `wm_${crypto.randomBytes(24).toString("hex")}`
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    idleTimeout: 255,
    async fetch(req) {
      const auth = req.headers.get("authorization") ?? ""
      if (auth !== `Bearer ${token}`) {
        return new Response(JSON.stringify({ error: { message: "Unauthorized" } }), {
          status: 401,
          headers: { "content-type": "application/json" },
        })
      }
      const url = new URL(req.url)
      if (req.method === "POST" && url.pathname.endsWith("/chat/completions")) {
        const body = await req.text()
        return await handleWebModelOpenAiFetch(req.url, {
          method: "POST",
          headers: req.headers,
          body,
          signal: req.signal,
        })
      }
      return new Response(JSON.stringify({ error: { message: "Not found" } }), {
        status: 404,
        headers: { "content-type": "application/json" },
      })
    },
  })
  localBridgeServer = server
  localBridgeInfo = {
    baseURL: `http://127.0.0.1:${server.port}/v1`,
    token,
  }
  return localBridgeInfo
}

export async function handleWebModelOpenAiFetch(
  _input: Parameters<typeof fetch>[0],
  init?: RequestInit,
): Promise<Response> {
  try {
    const rawBody = typeof init?.body === "string" ? init.body : ""
    const parsed = rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : {}
    const requestedModel = typeof parsed.model === "string" ? parsed.model : ""
    const found = findWebModelSpec(requestedModel)
    if (!found) {
      return new Response(
        JSON.stringify({
          error: {
            message: `Modelo Web "${requestedModel}" não encontrado. Configure um modelo em Configurações → Web Models.`,
            type: "invalid_request_error",
          },
        }),
        { status: 400, headers: { "content-type": "application/json" } },
      )
    }

    const prompt = buildWebAgentPrompt(parsed.messages, parsed.tools)
    if (!prompt) {
      return new Response(
        JSON.stringify({ error: { message: "Mensagem vazia enviada ao Web Model.", type: "invalid_request_error" } }),
        { status: 400, headers: { "content-type": "application/json" } },
      )
    }

    const reqHeaders = new Headers(init?.headers)
    const execOpts: WebModelExecutionOptions = {
      sessionKey: computeWebSessionKey(parsed.messages, found.model.provider),
      continuationPrompt: buildWebContinuationPrompt(parsed.messages, parsed.tools),
      rolloverPrompt: buildWebRolloverPrompt(parsed.messages, parsed.tools),
      effort: resolveWebEffortLevel(reqHeaders.get("x-gb-effort-tier"), parsed.reasoning_effort),
      images: extractLatestTurnImages(parsed.messages),
    }

    // Immediate unconfigured guard BEFORE opening SSE stream so error is HTTP 400 JSON on first attempt
    const account = readAccounts()[found.model.provider]
    if (!account.connected) {
      return new Response(
        JSON.stringify({
          error: {
            message: `O modelo Web "${found.provider.name}" ainda não está configurado. Vá em Configurações → Web Models, conecte sua conta do ${found.provider.name} no navegador integrado e tente novamente.`,
            type: "web_model_not_configured",
          },
        }),
        { status: 400, headers: { "content-type": "application/json" } },
      )
    }

    if (parsed.stream === false) {
      const result = await executeWebModelCompletion(found.model, prompt, undefined, execOpts)
      const { cleanText, toolCalls } = parseWebModelToolCalls(result.text, parsed.tools)
      return new Response(
        JSON.stringify({
          id: `chatcmpl-web-${Date.now()}`,
          object: "chat.completion",
          created: Math.floor(Date.now() / 1000),
          model: found.model.id,
          choices: [
            {
              index: 0,
              message: {
                role: "assistant",
                content: cleanText || (toolCalls.length > 0 ? null : result.text),
                ...(result.reasoning ? { reasoning_content: result.reasoning } : {}),
                ...(toolCalls.length > 0
                  ? {
                      tool_calls: toolCalls.map((tc) => ({
                        id: tc.id,
                        type: "function",
                        function: { name: tc.name, arguments: JSON.stringify(tc.arguments) },
                      })),
                    }
                  : {}),
              },
              finish_reason: toolCalls.length > 0 ? "tool_calls" : "stop",
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      )
    }

    // Stream SSE headers immediately + stream real-time reasoning & prose tokens word-by-word!
    // Holds back automatically if a tool-call tag begins so raw XML never leaks into chat.
    const encoder = new TextEncoder()
    const hasTools = Array.isArray(parsed.tools) && parsed.tools.length > 0
    const TOOL_TAG_MARKERS = [
      "<gb_tool_call",
      "<｜DSML｜",
      "< |",
      "<|",
      "<tool_call",
      "<function_call",
      "<invoke",
      "```tool_call",
      '{"name"',
      '{ "name"',
      '{\n"name"',
      '{\n  "name"',
    ]
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        let closed = false
        const completionId = `chatcmpl-web-${Date.now()}`
        const created = Math.floor(Date.now() / 1000)
        const safeEnqueue = (chunk: string) => {
          if (closed) return
          try {
            controller.enqueue(encoder.encode(chunk))
          } catch {
            closed = true
          }
        }
        const safeClose = () => {
          if (closed) return
          closed = true
          try {
            controller.close()
          } catch {}
        }
        const sendDelta = (delta: Record<string, unknown>, finishReason: string | null = null) => {
          safeEnqueue(
            `data: ${JSON.stringify({
              id: completionId,
              object: "chat.completion.chunk",
              created,
              model: found.model.id,
              choices: [{ index: 0, delta, finish_reason: finishReason }],
            })}\n\n`,
          )
        }

        // Flush headers + assistant role immediately at t=0ms
        safeEnqueue(": web-models-connected\n\n")
        sendDelta({ role: "assistant" })

        const keepalive = setInterval(() => {
          safeEnqueue(": keepalive\n\n")
        }, 4000)

        let streamedProseLen = 0
        let rawBuffer = ""
        let toolHoldback = false
        let streamedAnyReasoning = false

        const callbacks: Web2ApiStreamCallbacks = {
          onReasoningDelta: (delta) => {
            if (!delta) return
            streamedAnyReasoning = true
            sendDelta({ reasoning_content: delta })
          },
          onTextDelta: (delta) => {
            if (!delta) return
            rawBuffer += delta
            if (toolHoldback) return
            if (hasTools) {
              const lower = rawBuffer.toLowerCase()
              for (const marker of TOOL_TAG_MARKERS) {
                const pos = lower.indexOf(marker.toLowerCase())
                if (pos !== -1) {
                  // Flush any safe prose before the tag, then hold back everything from the tag onward
                  if (pos > streamedProseLen) {
                    const safeSlice = rawBuffer.slice(streamedProseLen, pos)
                    if (safeSlice) sendDelta({ content: safeSlice })
                    streamedProseLen = pos
                  }
                  toolHoldback = true
                  return
                }
              }
              // Keep a tiny 20-char lookahead buffer so partial "<gb_tool_..." tags never leak
              const safeEnd = Math.max(streamedProseLen, rawBuffer.length - 20)
              if (safeEnd > streamedProseLen) {
                const slice = rawBuffer.slice(streamedProseLen, safeEnd)
                streamedProseLen = safeEnd
                sendDelta({ content: slice })
              }
            } else {
              streamedProseLen = rawBuffer.length
              sendDelta({ content: delta })
            }
          },
        }

        void executeWebModelCompletion(found.model, prompt, callbacks, execOpts)
          .then((result) => {
            clearInterval(keepalive)
            if (!streamedAnyReasoning && result.reasoning?.trim()) {
              sendDelta({ reasoning_content: result.reasoning.trim() })
            }
            const { cleanText, toolCalls } = parseWebModelToolCalls(result.text, parsed.tools)
            // Flush any remaining prose not yet streamed (e.g. final 20-char lookahead or Gemini direct fetch).
            // When real tool calls were extracted after holdback triggered, avoid streaming hallucinated
            // post-tool completion summaries ("Pronto, acabei de criar!") before the tool even executes.
            if (toolCalls.length === 0 || !toolHoldback) {
              if (cleanText.length > streamedProseLen) {
                const tail = cleanText.slice(streamedProseLen)
                if (tail) sendDelta({ content: tail })
              }
            }
            for (let i = 0; i < toolCalls.length; i++) {
              const tc = toolCalls[i]!
              sendDelta({
                tool_calls: [
                  {
                    index: i,
                    id: tc.id,
                    type: "function",
                    function: {
                      name: tc.name,
                      arguments: JSON.stringify(tc.arguments),
                    },
                  },
                ],
              })
            }
            sendDelta({}, toolCalls.length > 0 ? "tool_calls" : "stop")
            safeEnqueue("data: [DONE]\n\n")
            safeClose()
          })
          .catch((err) => {
            clearInterval(keepalive)
            const msg = err instanceof Error ? err.message : String(err)
            const formatted =
              err instanceof WebPlanRequiredError || isWebPlanRequiredErrorMessage(msg)
                ? `\n\n⚠️ ${msg}`
                : `\n\n⚠️ Erro no Web Model (${found.provider.name}): ${msg}`
            sendDelta({ content: formatted })
            sendDelta({}, "stop")
            safeEnqueue("data: [DONE]\n\n")
            safeClose()
          })
      },
    })

    return new Response(stream, {
      status: 200,
      headers: {
        "content-type": "text/event-stream; charset=utf-8",
        "cache-control": "no-cache",
      },
    })
  } catch (err) {
    const status = err instanceof WebModelError ? err.status : 500
    const message = err instanceof Error ? err.message : String(err)
    return new Response(
      JSON.stringify({
        error: {
          message,
          type:
            status === 400
              ? "web_model_not_configured"
              : status === 403
                ? "web_model_plan_required"
                : "web_model_error",
        },
      }),
      { status, headers: { "content-type": "application/json" } },
    )
  }
}
