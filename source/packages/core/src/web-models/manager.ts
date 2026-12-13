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
  inspectWebModelQuota,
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
import { WebModelAccountStore, accountId, availableAccounts, DEFAULT_ACCOUNT_ID } from "./accounts.js"
import { WebModelBrowserStore } from "./browser.js"
import {
  buildWebAgentPrompt,
  buildWebContinuationPrompt,
  buildWebRolloverPrompt,
  computeWebSessionKey,
  extractLatestTurnImages,
  parseWebModelToolCalls,
} from "./tool-bridge.js"

const WEB_MODELS_ROOT = path.join(Global.Path.data, "web-models")
const HEADLESS_IDLE_TTL_MS = 10 * 60_000
const accounts = new WebModelAccountStore(WEB_MODELS_ROOT)
const browserSettings = new WebModelBrowserStore(WEB_MODELS_ROOT)

interface RunningBrowser {
  providerId: WebModelProviderId
  slotId: string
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
  closing?: boolean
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

const activeLoginBrowsers = new Map<string, RunningBrowser>()
const warmHeadlessBrowsers = new Map<WebModelProviderId, RunningBrowser>()
const providerLocks = new Map<WebModelProviderId, Promise<void>>()

/** Fronteira de I/O substituível por fixtures; o status não usa CDP nem inicia processos. */
export const webModelRuntime = {
  inspectProviderSession,
  inspectWebModelQuota,
  prepareWarmTurn,
  runChatGptWeb2Api,
  runClaudeWeb2Api,
  runGeminiWeb2Api,
  runGrokWeb2Api,
  waitForProviderHydration,
  pickOrCreatePageTarget,
  findFreeLocalPort,
  connect: (url: string, timeout: number) => CdpClient.connect(url, timeout),
  spawn: (args: string[]) => Bun.spawn(args, { stdout: "ignore", stderr: "ignore" }),
  isCdpWindowAlive,
  pause: (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
}

function browserKey(id: WebModelProviderId, slotId: string): string {
  return `${id}:${accountId(slotId)}`
}

export function getProviderProfileDir(id: WebModelProviderId, slotId = accounts.get(id).id): string {
  return accounts.profileDirectory(id, slotId)
}

function sessionBackupFile(id: WebModelProviderId, slotId: string): string {
  return path.join(getProviderProfileDir(id, slotId), "gb-session-backup.json")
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

async function saveSessionBackup(cdp: CdpClient, id: WebModelProviderId, slotId: string, current: () => boolean = () => true): Promise<string | undefined> {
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

    const localStorage: Record<string, string> = Object.create(null)
    if (ls && typeof ls === "object") {
      for (const [key, value] of Object.entries(ls)) {
        if (typeof value === "string") localStorage[key] = value
      }
    }

    const backup: SessionBackup = {
      savedAt: new Date().toISOString(),
      userAgent: cleanUa,
      origin: spec.origin,
      cookies,
      localStorage,
    }
    if (!current()) return undefined
    const file = sessionBackupFile(id, slotId)
    const tmp = `${file}.tmp`
    fs.writeFileSync(tmp, JSON.stringify(backup), "utf8")
    fs.renameSync(tmp, file)
    return cleanUa
  } catch {
    return undefined
  }
}

async function restoreSessionBackupIfNeeded(cdp: CdpClient, id: WebModelProviderId, slotId: string): Promise<boolean> {
  try {
    const file = sessionBackupFile(id, slotId)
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

function patchAccount(id: WebModelProviderId, slotId: string, patch: Partial<WebModelAccountRecord>): WebModelAccountRecord {
  return accounts.update(id, slotId, patch)
}

function revalidatedQuota(id: WebModelProviderId, slotId: string) {
  const quota = accounts.get(id, slotId).quota
  if (quota?.status === "auth_error" || quota?.status === "challenge")
    return { status: "unknown" as const, checkedAt: new Date().toISOString(), source: "estimated" as const, note: "Autenticação revalidada; quota ainda não consultada." }
  return quota
}

export interface DetectedBrowser {
  name: string
  path: string
}

export function detectIntegratedBrowser(): DetectedBrowser | undefined {
  return browserSettings.current()
}

async function stopRunningBrowser(entry: RunningBrowser | undefined): Promise<void> {
  if (!entry) return
  entry.closing = true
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
  let graceTimer: ReturnType<typeof setTimeout> | undefined
  const exitedGracefully = await Promise.race([
    entry.proc.exited.then(() => true).catch(() => true),
    new Promise<boolean>((r) => { graceTimer = setTimeout(() => r(false), 2_500) }),
  ]).finally(() => { if (graceTimer) clearTimeout(graceTimer) })
  if (!exitedGracefully) {
    entry.proc.kill()
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      await Promise.race([
        entry.proc.exited,
        new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("Não foi possível encerrar o navegador próprio.")), 3000) }),
      ])
    } finally { if (timer) clearTimeout(timer) }
  }
}

async function closeWarmHeadless(id: WebModelProviderId, slotId?: string): Promise<void> {
  const existing = warmHeadlessBrowsers.get(id)
  if (!existing || (slotId && existing.slotId !== slotId)) return
  await stopRunningBrowser(existing)
  if (warmHeadlessBrowsers.get(id) === existing) warmHeadlessBrowsers.delete(id)
}

async function closeLoginBrowserInternal(id: WebModelProviderId, slotId: string): Promise<void> {
  const key = browserKey(id, slotId)
  const existing = activeLoginBrowsers.get(key)
  if (!existing) return
  await stopRunningBrowser(existing)
  if (activeLoginBrowsers.get(key) === existing) activeLoginBrowsers.delete(key)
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
  const browser = browserSettings.current()
  const availableBrowsers = browserSettings.list()
  const store = accounts.read()
  return {
    browserFound: Boolean(browser),
    browserName: browser?.name,
    browserPath: browser?.path,
    selectedBrowserPath: browserSettings.selected(),
    availableBrowsers,
    storageDir: WEB_MODELS_ROOT,
    providers: WEB_MODEL_PROVIDERS.map((spec) => {
      const pool = store[spec.id]
      const { connected, ready, nextResetAt } = availableAccounts(pool)
      const acc = pool.slots.find((slot) => slot.id === pool.activeAccountId) ?? connected[0]
      const slots = pool.slots.map((slot, index) => ({
        id: slot.id, index: index + 1, connected: slot.connected,
        isActive: slot.id === pool.activeAccountId,
        loginWindowOpen: activeLoginBrowsers.has(browserKey(spec.id, slot.id)),
        headlessWarm: warmHeadlessBrowsers.get(spec.id)?.slotId === slot.id,
        accountLabel: slot.accountLabel, connectedAt: slot.connectedAt, lastCheckedAt: slot.lastCheckedAt,
        lastUsedAt: slot.lastUsedAt, lastError: slot.lastError, planTier: slot.planTier,
        cooldownUntil: slot.cooldownUntil, quota: slot.quota,
        profileDir: accounts.profileDirectory(spec.id, slot.id, false),
      }))
      return {
        id: spec.id,
        name: spec.name,
        siteName: spec.siteName,
        loginUrl: spec.loginUrl,
        repoSource: spec.repoSource,
        description: spec.description,
        accent: spec.accent,
        connected: connected.length > 0,
        loginWindowOpen: slots.some((slot) => slot.loginWindowOpen),
        headlessWarm: warmHeadlessBrowsers.has(spec.id),
        accountLabel: acc?.accountLabel,
        connectedAt: acc?.connectedAt,
        lastCheckedAt: acc?.lastCheckedAt,
        lastError: acc?.lastError,
        profileDir: accounts.profileDirectory(spec.id, acc?.id ?? DEFAULT_ACCOUNT_ID, false),
        activeAccountId: pool.activeAccountId,
        accounts: slots,
        slots,
        readyAccountsCount: ready.length,
        totalAccountsCount: connected.length,
        poolExhausted: connected.length > 0 && ready.length === 0,
        nextResetAt,
        browser,
        availableBrowsers,
        models: spec.models,
      }
    }),
  }
}

export async function getWebModelsStatusFresh(): Promise<WebModelsStatusPayload> {
  // A leitura inicial não verifica sessão, quota ou janela por rede/CDP.
  return getWebModelsStatus()
}

export async function selectWebModelBrowser(value: string, options: { installChromium?: boolean } = {}) {
  if (options.installChromium) return { ok: false, error: "Instalação automática não disponível; selecione um Chromium existente.", status: getWebModelsStatus() }
  browserSettings.select(value)
  for (const provider of WEB_MODEL_PROVIDERS) await withProviderLock(provider.id, async () => {
    for (const slot of accounts.read()[provider.id].slots) await closeLoginBrowserInternal(provider.id, slot.id)
    await closeWarmHeadless(provider.id)
  })
  return { ok: true, status: getWebModelsStatus() }
}

export async function closeWebModelBrowsers(): Promise<void> {
  for (const provider of WEB_MODEL_PROVIDERS) await withProviderLock(provider.id, async () => {
    for (const browser of [...activeLoginBrowsers.values()]) {
      if (browser.providerId === provider.id) await closeLoginBrowserInternal(provider.id, browser.slotId)
    }
    await closeWarmHeadless(provider.id)
  })
}

export async function selectWebModelAccount(id: WebModelProviderId, slotId: string) {
  return withProviderLock(id, async () => {
    if (!accounts.read()[id].slots.some((slot) => slot.id === accountId(slotId) && slot.connected))
      return { ok: false, status: getWebModelsStatus() }
    accounts.select(id, slotId)
    const warm = warmHeadlessBrowsers.get(id)
    if (warm && warm.slotId !== slotId) await closeWarmHeadless(id)
    return { ok: true, status: getWebModelsStatus() }
  })
}

export function resetWebModelCooldown(id: WebModelProviderId, slotId?: string) {
  if (slotId && !accounts.read()[id].slots.some((slot) => slot.id === accountId(slotId)))
    return { ok: false, localOnly: true, status: getWebModelsStatus() }
  accounts.resetCooldown(id, slotId)
  return { ok: true, localOnly: true, status: getWebModelsStatus() }
}

export async function startWebModelLogin(
  id: WebModelProviderId,
  options: { accountId?: string; addNew?: boolean } = {},
): Promise<{ ok: boolean; accountId?: string; error?: string; status: WebModelsStatusPayload }> {
  return withProviderLock(id, () => startLogin(id, options))
}

async function startLogin(id: WebModelProviderId, options: { accountId?: string; addNew?: boolean }) {
  const browser = detectIntegratedBrowser()
  if (!browser) {
    return {
      ok: false,
      error: "Nenhum navegador Chromium (Chrome, Edge ou Brave) encontrado no Windows.",
      status: getWebModelsStatus(),
    }
  }

  const spec = getWebModelProviderSpec(id)
  const slotId = accounts.create(id, options)
  const key = browserKey(id, slotId)
  await closeWarmHeadless(id)
  await closeLoginBrowserInternal(id, slotId)

  const profileDir = getProviderProfileDir(id, slotId)
  const port = await webModelRuntime.findFreeLocalPort()

  const proc = webModelRuntime.spawn(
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
  )

  const running: RunningBrowser = { proc, port, mode: "login", providerId: id, slotId, startedAt: Date.now() }
  activeLoginBrowsers.set(key, running)
  patchAccount(id, slotId, { lastError: undefined })

  const handleLoginWindowClosed = async () => {
    const shouldVerify = await withProviderLock(id, async () => {
      if (activeLoginBrowsers.get(key) !== running || running.closing) return false
      activeLoginBrowsers.delete(key)
      await stopRunningBrowser(running)
      return !accounts.get(id, slotId).connected
    })
    // If the user closed the window right after finishing login, run a quick background verify
    if (shouldVerify) {
      void verifyWebModelLogin(id, slotId).catch(() => undefined)
    }
  }

  void proc.exited.then(() => {
    void handleLoginWindowClosed()
  })

  // Background watcher: detects login automatically (and closes window once authenticated)
  // AND detects manual window close even if Chrome keeps helper processes briefly alive.
  let pollBusy = false
  running.pollTimer = setInterval(() => {
    if (pollBusy || running.closing || activeLoginBrowsers.get(key) !== running) return
    pollBusy = true
    void (async () => {
      try {
        const alive = await webModelRuntime.isCdpWindowAlive(port)
        if (!alive) {
          if (running.everConnectedCdp || Date.now() - running.startedAt > 5_000) {
            await handleLoginWindowClosed()
          }
          return
        }
        running.everConnectedCdp = true
        if (!running.cdp || !running.cdp.isOpen()) {
          const target = await webModelRuntime.pickOrCreatePageTarget(port, spec.loginUrl)
          if (!target.webSocketDebuggerUrl) return
          running.cdp = await webModelRuntime.connect(target.webSocketDebuggerUrl, 5_000)
          await running.cdp.enableCoreDomains()
        }
        const check = await webModelRuntime.inspectProviderSession(running.cdp, id)
        if (check.authenticated && !running.closing && activeLoginBrowsers.get(key) === running) {
          const committed = await withProviderLock(id, async () => {
            if (running.closing || activeLoginBrowsers.get(key) !== running || !running.cdp) return false
            const cleanUa = await saveSessionBackup(running.cdp, id, slotId, () => !running.closing && activeLoginBrowsers.get(key) === running)
            if (running.closing || activeLoginBrowsers.get(key) !== running) return false
            patchAccount(id, slotId, {
              connected: true,
              accountLabel: check.accountLabel,
              connectedAt: accounts.get(id, slotId).connectedAt ?? new Date().toISOString(),
              lastCheckedAt: new Date().toISOString(),
              lastError: undefined,
              cookiesCount: check.cookiesCount,
              planTier: check.planTier,
              quota: revalidatedQuota(id, slotId),
              ...(cleanUa ? { userAgent: cleanUa } : {}),
            })
            return true
          })
          if (!committed) return
          // Give Chrome 2s to flush SQLite cookies/localStorage cleanly, then gracefully Browser.close
          await webModelRuntime.pause(2000)
          await withProviderLock(id, async () => {
            if (activeLoginBrowsers.get(key) === running) {
              await closeLoginBrowserInternal(id, slotId)
            }
          })
        }
      } catch {
        /* user may still be navigating/logging in */
      } finally {
        pollBusy = false
      }
    })()
  }, 1500)

  return { ok: true, accountId: slotId, status: getWebModelsStatus() }
}

export async function verifyWebModelLogin(
  id: WebModelProviderId,
  requestedAccountId?: string,
): Promise<{ ok: boolean; connected: boolean; accountLabel?: string; error?: string; status: WebModelsStatusPayload }> {
  return withProviderLock(id, () => verifyLogin(id, requestedAccountId))
}

async function verifyLogin(id: WebModelProviderId, requestedAccountId?: string) {
  const slotId = accountId(requestedAccountId ?? accounts.get(id).id)
  if (!accounts.read()[id].slots.some((slot) => slot.id === slotId)) throw new Error("Conta Web Model não encontrada.")
  const key = browserKey(id, slotId)
  const spec = getWebModelProviderSpec(id)
  const loginWin = activeLoginBrowsers.get(key)

  if (loginWin) {
    const alive = await webModelRuntime.isCdpWindowAlive(loginWin.port)
    if (!alive) {
      // Browser was manually closed — clean stale handle and fall through to headless profile check
      activeLoginBrowsers.delete(key)
      await stopRunningBrowser(loginWin)
    } else {
      try {
        if (!loginWin.cdp || !loginWin.cdp.isOpen()) {
          const target = await webModelRuntime.pickOrCreatePageTarget(loginWin.port, spec.loginUrl)
          if (!target.webSocketDebuggerUrl) throw new Error("Aba de login indisponível.")
          loginWin.cdp = await webModelRuntime.connect(target.webSocketDebuggerUrl, 6_000)
          await loginWin.cdp.enableCoreDomains()
        }
        const check = await webModelRuntime.inspectProviderSession(loginWin.cdp, id)
        if (check.authenticated) {
          const cleanUa = await saveSessionBackup(loginWin.cdp, id, slotId)
          patchAccount(id, slotId, {
            connected: true,
            accountLabel: check.accountLabel,
            connectedAt: accounts.get(id, slotId).connectedAt ?? new Date().toISOString(),
            lastCheckedAt: new Date().toISOString(),
            lastError: undefined,
            cookiesCount: check.cookiesCount,
            planTier: check.planTier,
            quota: revalidatedQuota(id, slotId),
            ...(cleanUa ? { userAgent: cleanUa } : {}),
          })
          await webModelRuntime.pause(1500)
          await closeLoginBrowserInternal(id, slotId)
          return {
            ok: true,
            connected: true,
            accountLabel: check.accountLabel,
            status: getWebModelsStatus(),
          }
        }
        const errMsg = `Login no ${spec.name} ainda não detectado.`
        patchAccount(id, slotId, { lastCheckedAt: new Date().toISOString(), lastError: errMsg })
        return {
          ok: false,
          connected: false,
          error: errMsg,
          status: getWebModelsStatus(),
        }
      } catch {
        // Window closed mid-check — clean up and fall through to saved profile check
        activeLoginBrowsers.delete(key)
        await stopRunningBrowser(loginWin)
      }
    }
  }

  // No login window open — probe saved persistent profile headlessly
  return await (async () => {
    try {
      const { cdp, running } = await acquireHeadlessCdp(id, { forceReload: true }, slotId)
      const check = await webModelRuntime.inspectProviderSession(cdp, id)
      if (check.authenticated) {
        running.lastVerifiedAt = Date.now()
        patchAccount(id, slotId, {
          connected: true,
          accountLabel: check.accountLabel,
          connectedAt: accounts.get(id, slotId).connectedAt ?? new Date().toISOString(),
          lastCheckedAt: new Date().toISOString(),
          lastError: undefined,
          cookiesCount: check.cookiesCount,
          planTier: check.planTier,
          quota: revalidatedQuota(id, slotId),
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
        : `Nenhuma sessão ativa encontrada para ${spec.name}.`
      // Never wipe a previously connected account automatically — only explicit Disconnect clears it.
      patchAccount(id, slotId, {
        lastCheckedAt: new Date().toISOString(),
        lastError: msg,
      })
      return { ok: false, connected: accounts.get(id, slotId).connected, error: msg, status: getWebModelsStatus() }
    } catch {
      const msg = "Não foi possível verificar a sessão Web Model."
      return { ok: false, connected: false, error: msg, status: getWebModelsStatus() }
    }
  })()
}

export async function closeWebModelLogin(
  id: WebModelProviderId,
  requestedAccountId?: string,
): Promise<{ ok: boolean; status: WebModelsStatusPayload }> {
  return withProviderLock(id, () => closeLogin(id, requestedAccountId))
}

async function closeLogin(id: WebModelProviderId, requestedAccountId?: string) {
  const slotId = accountId(requestedAccountId ?? accounts.get(id).id)
  if (!accounts.read()[id].slots.some((slot) => slot.id === slotId)) return { ok: false, status: getWebModelsStatus() }
  const loginWin = activeLoginBrowsers.get(browserKey(id, slotId))
  if (loginWin) {
    try {
      if (!loginWin.cdp || !loginWin.cdp.isOpen()) {
        const target = await webModelRuntime.pickOrCreatePageTarget(loginWin.port).catch(() => undefined)
        if (target?.webSocketDebuggerUrl) {
          loginWin.cdp = await webModelRuntime.connect(target.webSocketDebuggerUrl, 4_000)
          await loginWin.cdp.enableCoreDomains()
        }
      }
      if (loginWin.cdp?.isOpen()) {
        const check = await webModelRuntime.inspectProviderSession(loginWin.cdp, id).catch(() => undefined)
        if (check?.authenticated) {
          patchAccount(id, slotId, {
            connected: true,
            accountLabel: check.accountLabel,
            connectedAt: accounts.get(id, slotId).connectedAt ?? new Date().toISOString(),
            lastCheckedAt: new Date().toISOString(),
            lastError: undefined,
            cookiesCount: check.cookiesCount,
            planTier: check.planTier,
            quota: revalidatedQuota(id, slotId),
          })
        }
      }
    } catch {
      /* ignore */
    }
    await closeLoginBrowserInternal(id, slotId)
  }
  return { ok: true, status: getWebModelsStatus() }
}

export async function disconnectWebModel(
  id: WebModelProviderId,
  requestedAccountId?: string,
): Promise<{ ok: boolean; status: WebModelsStatusPayload }> {
  return withProviderLock(id, async () => {
    const slotId = accountId(requestedAccountId ?? accounts.get(id).id)
    if (!accounts.read()[id].slots.some((slot) => slot.id === slotId)) return { ok: false, status: getWebModelsStatus() }
    await closeLoginBrowserInternal(id, slotId)
    await closeWarmHeadless(id, slotId)
    const profileDir = accounts.profileDirectory(id, slotId, false)
    // Falha de remoção permanece falha; não anunciar desconexão com cookies ainda presentes.
    fs.rmSync(profileDir, { recursive: true, force: true })
    accounts.remove(id, slotId)
    return { ok: true, status: getWebModelsStatus() }
  })
}

function scheduleHeadlessReap(id: WebModelProviderId, running: RunningBrowser): void {
  if (running.idleTimer) clearTimeout(running.idleTimer)
  running.idleTimer = setTimeout(() => {
    void withProviderLock(id, async () => {
      if (warmHeadlessBrowsers.get(id) === running) await closeWarmHeadless(id)
    }).catch(() => undefined)
  }, HEADLESS_IDLE_TTL_MS)
}

async function acquireHeadlessCdp(
  id: WebModelProviderId,
  options: { forceReload?: boolean; keepContext?: boolean } = {},
  slotId = accounts.get(id).id,
): Promise<{ cdp: CdpClient; running: RunningBrowser; wasWarm: boolean }> {
  const spec = getWebModelProviderSpec(id)
  if (activeLoginBrowsers.has(browserKey(id, slotId))) {
    throw new Error(
      `A janela de login do ${spec.name} ainda está aberta. Clique em "Verificar conexão" ou feche a janela em Configurações → Web Models.`,
    )
  }

  let running = warmHeadlessBrowsers.get(id)
  if (running?.closing) await closeWarmHeadless(id)
  running = warmHeadlessBrowsers.get(id)
  if (running && running.slotId !== slotId) {
    await closeWarmHeadless(id)
    running = undefined
  }
  if (running && running.cdp?.isOpen()) {
    scheduleHeadlessReap(id, running)
    if (options.forceReload) {
      running.activeSessionKey = undefined
      await running.cdp.navigate(spec.loginUrl, 900)
    } else {
      // Zero full-page reload on warm tabs:
      // keepContext=true stays inside the live chat thread (0ms overhead);
      // keepContext=false starts a fresh chat cleanly.
      const prepared = await webModelRuntime.prepareWarmTurn(running.cdp, id, spec.loginUrl, Boolean(options.keepContext))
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

  const profileDir = getProviderProfileDir(id, slotId)
  const port = await webModelRuntime.findFreeLocalPort()
  const savedUa =
    accounts.get(id, slotId).userAgent ||
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36"

  // Safe ultra-low-RAM / low-CPU Chromium flags (fast even on weak PCs!) + exact non-Headless User-Agent!
  const proc = webModelRuntime.spawn(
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
  )

  running = { proc, port, mode: "headless", providerId: id, slotId, startedAt: Date.now() }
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
    const target = await webModelRuntime.pickOrCreatePageTarget(port, spec.loginUrl)
    if (!target.webSocketDebuggerUrl) throw new Error("Navegador headless sem alvo CDP.")
    const cdp = await webModelRuntime.connect(target.webSocketDebuggerUrl, 12_000)
    await cdp.enableCoreDomains()
    await cdp.enableLightweightBlocking()
    await cdp.waitForDocumentReady(18_000)
    await webModelRuntime.waitForProviderHydration(cdp, id, 12_000)
    running.cdp = cdp
    scheduleHeadlessReap(id, running)
    return { cdp, running, wasWarm: false }
  } catch (err) {
    warmHeadlessBrowsers.delete(id)
    await stopRunningBrowser(running)
    throw err
  }
}

export interface WebModelExecutionOptions {
  accountId?: string
  sessionKey?: string
  continuationPrompt?: string
  rolloverPrompt?: string
  effort?: WebEffortLevel
  images?: WebImageAttachment[]
  signal?: AbortSignal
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
  if (options?.signal?.aborted) throw new WebModelError(499, "Requisição cancelada.")
  const providerSpec = getWebModelProviderSpec(spec.provider)
  return await withProviderLock(spec.provider, async () => {
    if (options?.signal?.aborted) throw new WebModelError(499, "Requisição cancelada.")
    const pool = accounts.read()[spec.provider]
    const { connected, ready, nextResetAt } = availableAccounts(pool)
    if (!connected.length) throw new WebModelError(400, `O modelo Web "${providerSpec.name}" ainda não está configurado.`)
    const explicit = options?.accountId ? accountId(options.accountId) : undefined
    if (explicit && !connected.some((slot) => slot.id === explicit)) throw new WebModelError(400, "Conta Web Model não encontrada ou desconectada.")
    const candidates = explicit ? ready.filter((slot) => slot.id === explicit) : ready
    if (!candidates.length) throw new WebModelError(429, `Nenhuma conta Web Model está disponível agora.${nextResetAt ? ` Próxima janela: ${nextResetAt}.` : " Verifique quota, autenticação ou desafio no provedor."}`)
    let emitted = false
    const guardedCallbacks: Web2ApiStreamCallbacks = {
      onTextDelta: (delta) => { if (delta) emitted = true; callbacks?.onTextDelta?.(delta) },
      onReasoningDelta: (delta) => { if (delta) emitted = true; callbacks?.onReasoningDelta?.(delta) },
    }
    let lastError: unknown
    for (const account of candidates) {
      if (activeLoginBrowsers.has(browserKey(spec.provider, account.id))) {
        lastError = new WebModelError(409, "Feche a janela de login desta conta antes de usar o modelo.")
        continue
      }
      let result: Web2ApiCompletionResult
      let running: RunningBrowser
      try {
        const existingWarm = warmHeadlessBrowsers.get(spec.provider)
        const wantsContinue = Boolean(options?.sessionKey && options.continuationPrompt &&
          existingWarm?.slotId === account.id && existingWarm.cdp?.isOpen() &&
          existingWarm.activeSessionKey === options.sessionKey)
        const acquired = await acquireHeadlessCdp(spec.provider, { forceReload: false, keepContext: wantsContinue }, account.id)
        const { cdp, wasWarm } = acquired
        running = acquired.running

        // Cache auth check for 5 minutes on warm tabs -> saves 1-2s network roundtrip on every single turn!
        if (!wasWarm || !running.lastVerifiedAt || Date.now() - running.lastVerifiedAt > 300_000) {
          let sessionCheck = await webModelRuntime.inspectProviderSession(cdp, spec.provider)
          // If SPA wasn't authenticated yet, restore saved local session backup (cookies + localStorage) and reload once
          if (!sessionCheck.authenticated && !sessionCheck.challengeDetected) {
            running.activeSessionKey = undefined
            await restoreSessionBackupIfNeeded(cdp, spec.provider, account.id)
            await cdp.navigate(providerSpec.loginUrl, 350)
            await webModelRuntime.waitForProviderHydration(cdp, spec.provider, 10_000)
            sessionCheck = await webModelRuntime.inspectProviderSession(cdp, spec.provider)
          }
          if (!sessionCheck.authenticated || sessionCheck.challengeDetected) {
            // NEVER auto-disconnect (`connected: false`) — keep the user's account slot intact so they never lose it!
            const challenge = sessionCheck.challengeDetected === true
            patchAccount(spec.provider, account.id, {
              lastCheckedAt: new Date().toISOString(),
              lastError: challenge ? "Verificação manual necessária no navegador." : "Sessão precisa ser revalidada no navegador.",
              quota: { status: challenge ? "challenge" : "auth_error", source: "live_api", checkedAt: new Date().toISOString() },
            })
            throw new WebModelError(401, `Revalide a conta do ${providerSpec.name} no navegador em Configurações → Web Models.`)
          }
          running.lastVerifiedAt = Date.now()
          await saveSessionBackup(cdp, spec.provider, account.id)
          patchAccount(spec.provider, account.id, {
            lastCheckedAt: new Date().toISOString(), accountLabel: sessionCheck.accountLabel || account.accountLabel,
            planTier: sessionCheck.planTier || account.planTier, lastError: undefined,
          })
        }

        const canActuallyContinue = Boolean(wasWarm && wantsContinue && running.activeSessionKey === options?.sessionKey)
        const switched = account.id !== pool.activeAccountId || account.id !== candidates[0]!.id
        const activePrompt = canActuallyContinue ? options!.continuationPrompt! : switched ? options?.rolloverPrompt || prompt : prompt
        const effort: WebEffortLevel = options?.effort ?? "default"
        const turnImages: readonly WebImageAttachment[] = options?.images ?? []
        const runOnce = async (textToSend: string, keepCtx: boolean): Promise<Web2ApiCompletionResult> => {
          const sig = options?.signal
          if (sig?.aborted) throw new WebModelError(499, "Requisição cancelada.")
          const work =
            spec.provider === "claude"
              ? webModelRuntime.runClaudeWeb2Api(cdp, textToSend, spec, effort, guardedCallbacks, keepCtx, turnImages)
              : spec.provider === "gemini"
                ? webModelRuntime.runGeminiWeb2Api(cdp, textToSend, spec, effort, guardedCallbacks, keepCtx, turnImages)
                : spec.provider === "grok"
                  ? webModelRuntime.runGrokWeb2Api(cdp, textToSend, spec, effort, guardedCallbacks, keepCtx, turnImages)
                  : webModelRuntime.runChatGptWeb2Api(cdp, textToSend, spec, effort, guardedCallbacks, turnImages)
          if (!sig) return work
          return new Promise<Web2ApiCompletionResult>((resolve, reject) => {
            const onAbort = () => {
              running.activeSessionKey = undefined
              try {
                running.cdp?.close()
              } catch {
                /* ignore */
              }
              reject(new WebModelError(499, "Requisição cancelada."))
            }
            sig.addEventListener("abort", onAbort, { once: true })
            work.then(
              (val) => {
                sig.removeEventListener("abort", onAbort)
                resolve(val)
              },
              (err) => {
                sig.removeEventListener("abort", onAbort)
                reject(err)
              },
            )
          })
        }
        try {
          result = await runOnce(activePrompt, canActuallyContinue)
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error)
          const limit = error instanceof WebLimitError || isWebLimitErrorMessage(message)
          const accountLimit = error instanceof WebLimitError ? error.isAccountQuotaLimit : /http 429|too many requests|rate limit|free plan limit/i.test(message)
          if (!limit || accountLimit || emitted) throw error
          // Automatic new-chat rollover on free-plan / thread-length limit:
          // open a fresh chat and send the compact important-context handoff once.
          running.activeSessionKey = undefined
          const openedFresh = await webModelRuntime.prepareWarmTurn(cdp, spec.provider, providerSpec.loginUrl, false)
          if (!openedFresh) await webModelRuntime.waitForProviderHydration(cdp, spec.provider, 10_000)
          else await webModelRuntime.pause(150)
          result = await runOnce(options?.rolloverPrompt || prompt, false)
        }
        if (!result.text.trim()) throw new WebModelError(502, "O Web Model retornou uma resposta vazia.")
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        let failure: unknown = error
        if (error instanceof WebLimitError && error.isAccountQuotaLimit) {
          patchAccount(spec.provider, account.id, {
            cooldownUntil: error.resetAt, lastError: "Quota da conta atingida; confirme a próxima janela no provedor.",
            quota: { status: "exhausted", remaining: 0, resetAt: error.resetAt, checkedAt: new Date().toISOString(), source: "passive_429" },
          })
          failure = new WebModelError(429, "Quota da conta Web Model atingida.")
        } else if (error instanceof WebPlanRequiredError || isWebPlanRequiredErrorMessage(message)) {
          failure = new WebModelError(403, `O plano desta conta não permite usar o modelo ${spec.name}.`)
        }
        const warm = warmHeadlessBrowsers.get(spec.provider)
        if (warm?.slotId === account.id) warm.activeSessionKey = undefined
        if (emitted) throw failure
        lastError = failure
        // Nenhuma retentativa cega: somente quota confirmada ou erro de plano/autenticação
        // pode selecionar outra conta legítima antes de emitir qualquer delta.
        if (!(failure instanceof WebModelError) || ![401, 403, 429].includes(failure.status)) throw failure
        await closeWarmHeadless(spec.provider, account.id)
        continue
      }
      // Falha ao persistir metadados após resposta não pode reenviar uma geração já concluída.
      running.activeSessionKey = options?.sessionKey
      accounts.recordUsage(spec.provider, account.id)
      accounts.select(spec.provider, account.id)
      return result
    }
    throw lastError ?? new WebModelError(429, "Nenhuma conta Web Model disponível.")
  })
}

export async function refreshWebModelQuota(id: WebModelProviderId, requestedAccountId?: string) {
  return withProviderLock(id, async () => {
    const selected = requestedAccountId ? accountId(requestedAccountId) : undefined
    const slots = accounts.read()[id].slots.filter((slot) => slot.connected && (!selected || slot.id === selected))
    if (!slots.length) return { ok: false, error: "Nenhuma conta conectada para consultar quota.", status: getWebModelsStatus() }
    let failed = false
    for (const slot of slots) {
      try {
        const { cdp, running } = await acquireHeadlessCdp(id, {}, slot.id)
        const check = await webModelRuntime.inspectProviderSession(cdp, id)
        if (!check.authenticated) {
          failed = true
          patchAccount(id, slot.id, { quota: { status: check.challengeDetected ? "challenge" : "auth_error", source: "live_api", checkedAt: new Date().toISOString() } })
          continue
        }
        running.lastVerifiedAt = Date.now()
        const quota = await webModelRuntime.inspectWebModelQuota(cdp, id)
        if (!quota || quota.status === "unknown") {
          failed = true
          patchAccount(id, slot.id, { lastError: "Quota indisponível; observação anterior preservada." })
          continue
        }
        patchAccount(id, slot.id, { quota, planTier: check.planTier || slot.planTier, lastError: undefined,
          lastCheckedAt: new Date().toISOString(), cooldownUntil: quota.status === "exhausted" ? quota.resetAt : undefined })
      } catch {
        failed = true
        patchAccount(id, slot.id, { lastError: "Não foi possível consultar a quota desta conta." })
      }
    }
    return { ok: !failed, ...(failed ? { error: "Uma ou mais quotas não puderam ser verificadas." } : {}), status: getWebModelsStatus() }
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
  requestedAccountId?: string,
): Promise<{ ok: boolean; reply?: string; error?: string; status: WebModelsStatusPayload }> {
  const provider = getWebModelProviderSpec(id)
  const model = provider.models[0]!
  try {
    const result = await executeWebModelCompletion(model, "Responda apenas com a palavra: OK", undefined, { accountId: requestedAccountId })
    return {
      ok: true,
      reply: result.text.slice(0, 180),
      status: getWebModelsStatus(),
    }
  } catch (err) {
    const msg = "Falha no teste Web Model; verifique conta e quota no provedor."
    return {
      ok: false,
      error: msg,
      status: getWebModelsStatus(),
    }
  }
}

let localBridgeServer: ReturnType<typeof Bun.serve> | undefined
let localBridgeInfo: { baseURL: string; token: string } | undefined
let bridgeOwners = 0
let bridgeTransition: Promise<void> = Promise.resolve()

function withBridgeTransition<T>(operation: () => Promise<T> | T): Promise<T> {
  const result = bridgeTransition.then(operation)
  bridgeTransition = result.then(() => undefined, () => undefined)
  return result
}

/** A última instância do plugin fecha somente o bridge e browsers pertencentes a este gerenciador. */
export async function acquireWebModelsScope() {
  return withBridgeTransition(() => {
    const bridge = ensureWebModelsLocalServer()
    bridgeOwners++
    let release: Promise<void> | undefined
    return {
      bridge,
      release(): Promise<void> {
        return release ??= withBridgeTransition(async () => {
          bridgeOwners--
          if (bridgeOwners) return
          const server = localBridgeServer
          localBridgeServer = undefined
          localBridgeInfo = undefined
          try { await server?.stop(true) } finally { await closeWebModelBrowsers() }
        })
      },
    }
  })
}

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
      signal: init?.signal ?? undefined,
    }

    // Immediate unconfigured guard BEFORE opening SSE stream so error is HTTP 400 JSON on first attempt
    const requestedAccountId = reqHeaders.get("x-gb-account-id")
    if (requestedAccountId) execOpts.accountId = accountId(requestedAccountId)
    const available = accounts.read()[found.model.provider]
    const pool = availableAccounts(available)
    if (!pool.connected.length) {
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
    if (execOpts.accountId && !pool.connected.some((slot) => slot.id === execOpts.accountId))
      throw new WebModelError(400, "Conta Web Model não encontrada ou desconectada.")
    if (!pool.ready.some((slot) => !execOpts.accountId || slot.id === execOpts.accountId))
      throw new WebModelError(429, "Nenhuma conta disponível; verifique quota ou autenticação no provedor.")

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
    let closed = false
    let keepalive: ReturnType<typeof setInterval> | undefined
    const streamAbort = new AbortController()
    const onReqAbort = () => {
      closed = true
      if (keepalive !== undefined) {
        clearInterval(keepalive)
        keepalive = undefined
      }
      streamAbort.abort(init?.signal?.reason)
    }
    init?.signal?.addEventListener("abort", onReqAbort, { once: true })
    if (init?.signal?.aborted) onReqAbort()
    const cleanupStream = () => {
      if (keepalive !== undefined) {
        clearInterval(keepalive)
        keepalive = undefined
      }
      init?.signal?.removeEventListener("abort", onReqAbort)
    }

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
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
          cleanupStream()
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

        keepalive = setInterval(() => {
          safeEnqueue(": keepalive\n\n")
        }, 4000)

        let streamedProseLen = 0
        let rawBuffer = ""
        let toolHoldback = false
        let streamedAnyReasoning = false

        const callbacks: Web2ApiStreamCallbacks = {
          onReasoningDelta: (delta) => {
            if (!delta || closed) return
            streamedAnyReasoning = true
            sendDelta({ reasoning_content: delta })
          },
          onTextDelta: (delta) => {
            if (!delta || closed) return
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

        void executeWebModelCompletion(found.model, prompt, callbacks, { ...execOpts, signal: streamAbort.signal })
          .then((result) => {
            cleanupStream()
            if (closed) return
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
            cleanupStream()
            if (closed || streamAbort.signal.aborted) return
            const msg = err instanceof WebModelError ? err.message : "Falha de comunicação com o Web Model."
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
      cancel(reason) {
        closed = true
        cleanupStream()
        streamAbort.abort(reason)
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
    const message = err instanceof WebModelError ? err.message : "Não foi possível concluir a requisição Web Model."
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
