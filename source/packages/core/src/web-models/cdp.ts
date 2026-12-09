import net from "node:net"

export interface CdpTargetInfo {
  id: string
  type: string
  title: string
  url: string
  webSocketDebuggerUrl?: string
}

export interface CdpCookie {
  name: string
  value: string
  domain: string
  path: string
  expires: number
  httpOnly: boolean
  secure: boolean
}

export async function findFreeLocalPort(): Promise<number> {
  return await new Promise<number>((resolve, reject) => {
    const server = net.createServer()
    server.unref()
    server.on("error", reject)
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address()
      const port = typeof addr === "object" && addr ? addr.port : 0
      server.close(() => {
        if (port > 0) resolve(port)
        else reject(new Error("Could not allocate local CDP port"))
      })
    })
  })
}

export async function waitForCdpEndpoint(port: number, timeoutMs = 15_000): Promise<CdpTargetInfo[]> {
  const deadline = Date.now() + timeoutMs
  let lastErr: unknown
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`, {
        signal: AbortSignal.timeout(1200),
      })
      if (res.ok) {
        const list = (await res.json()) as CdpTargetInfo[]
        if (Array.isArray(list)) return list
      }
    } catch (err) {
      lastErr = err
    }
    await new Promise((r) => setTimeout(r, 75))
  }
  throw new Error(`Navegador integrado não respondeu na porta CDP ${port}: ${String(lastErr ?? "timeout")}`)
}

export async function pickOrCreatePageTarget(port: number, initialUrl?: string): Promise<CdpTargetInfo> {
  const targets = await waitForCdpEndpoint(port, 12_000)
  const page = targets.find((t) => t.type === "page" && t.webSocketDebuggerUrl)
  if (page) return page
  const createUrl = `http://127.0.0.1:${port}/json/new${initialUrl ? `?${encodeURIComponent(initialUrl)}` : ""}`
  const created = await fetch(createUrl, { method: "PUT", signal: AbortSignal.timeout(5000) })
    .catch(() => fetch(createUrl, { signal: AbortSignal.timeout(5000) }))
  if (!created.ok) throw new Error("Falha ao abrir aba no navegador integrado")
  const info = (await created.json()) as CdpTargetInfo
  if (!info.webSocketDebuggerUrl) throw new Error("Aba CDP sem WebSocket URL")
  return info
}

export class CdpClient {
  private ws: WebSocket | undefined
  private nextId = 1
  private pending = new Map<
    number,
    { resolve: (val: unknown) => void; reject: (err: Error) => void; timer: ReturnType<typeof setTimeout> }
  >()
  private bindingListeners = new Map<string, Set<(payload: string) => void>>()
  private registeredBindings = new Set<string>()
  private closed = false

  private constructor(ws: WebSocket) {
    this.ws = ws
    ws.addEventListener("message", (event) => {
      try {
        const raw = typeof event.data === "string" ? event.data : new TextDecoder().decode(event.data as ArrayBuffer)
        const msg = JSON.parse(raw) as {
          id?: number
          method?: string
          params?: { name?: string; payload?: string }
          result?: unknown
          error?: { message?: string }
        }
        if (typeof msg.id === "number") {
          const entry = this.pending.get(msg.id)
          if (entry) {
            clearTimeout(entry.timer)
            this.pending.delete(msg.id)
            if (msg.error) {
              entry.reject(new Error(msg.error.message || "CDP command failed"))
            } else {
              entry.resolve(msg.result)
            }
          }
          return
        }
        if (msg.method === "Runtime.bindingCalled" && typeof msg.params?.name === "string") {
          const listeners = this.bindingListeners.get(msg.params.name)
          if (listeners && listeners.size > 0) {
            const payload = typeof msg.params.payload === "string" ? msg.params.payload : ""
            for (const fn of listeners) {
              try {
                fn(payload)
              } catch {
                /* isolate listener errors */
              }
            }
          }
        }
      } catch {
        /* ignore non-JSON frames */
      }
    })
    ws.addEventListener("close", () => {
      this.closed = true
      for (const [, entry] of this.pending) {
        clearTimeout(entry.timer)
        entry.reject(new Error("Conexão com o navegador integrado foi encerrada"))
      }
      this.pending.clear()
      this.bindingListeners.clear()
    })
  }

  static async connect(wsUrl: string, timeoutMs = 10_000): Promise<CdpClient> {
    return await new Promise<CdpClient>((resolve, reject) => {
      const ws = new WebSocket(wsUrl)
      const timer = setTimeout(() => {
        try {
          ws.close()
        } catch {}
        reject(new Error("Timeout ao conectar ao navegador integrado (CDP)"))
      }, timeoutMs)

      ws.addEventListener("open", () => {
        clearTimeout(timer)
        resolve(new CdpClient(ws))
      })
      ws.addEventListener("error", () => {
        clearTimeout(timer)
        reject(new Error("Falha ao abrir WebSocket CDP"))
      })
    })
  }

  isOpen(): boolean {
    return !this.closed && this.ws?.readyState === WebSocket.OPEN
  }

  send<T = Record<string, unknown>>(method: string, params: Record<string, unknown> = {}, timeoutMs = 30_000): Promise<T> {
    if (!this.isOpen() || !this.ws) {
      return Promise.reject(new Error("Navegador integrado desconectado"))
    }
    const id = this.nextId++
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new Error(`Timeout no comando CDP ${method}`))
      }, timeoutMs)
      this.pending.set(id, {
        resolve: (v) => resolve(v as T),
        reject,
        timer,
      })
      try {
        this.ws!.send(JSON.stringify({ id, method, params }))
      } catch (err) {
        clearTimeout(timer)
        this.pending.delete(id)
        reject(err instanceof Error ? err : new Error(String(err)))
      }
    })
  }

  /** Registers an event-driven browser -> Bun push channel (zero polling CPU spin!). */
  async ensureBinding(name: string): Promise<void> {
    if (this.registeredBindings.has(name)) return
    await this.send("Runtime.addBinding", { name }, 6_000).catch(() => undefined)
    this.registeredBindings.add(name)
  }

  onBinding(name: string, listener: (payload: string) => void): () => void {
    let set = this.bindingListeners.get(name)
    if (!set) {
      set = new Set()
      this.bindingListeners.set(name, set)
    }
    set.add(listener)
    return () => {
      set?.delete(listener)
      if (set && set.size === 0) this.bindingListeners.delete(name)
    }
  }

  async enableCoreDomains(): Promise<void> {
    await Promise.all([
      this.send("Page.enable").catch(() => undefined),
      this.send("Runtime.enable").catch(() => undefined),
      this.send("Network.enable").catch(() => undefined),
    ])
  }

  /** Blocks heavy media, fonts, and analytics in headless mode for 3x faster loads & lower RAM/CPU on weak PCs. */
  async enableLightweightBlocking(): Promise<void> {
    await this.send("Network.setBlockedURLs", {
      urls: [
        "*.png",
        "*.jpg",
        "*.jpeg",
        "*.webp",
        "*.gif",
        "*.ico",
        "*.woff",
        "*.woff2",
        "*.ttf",
        "*.otf",
        "*.mp4",
        "*.webm",
        "*.mp3",
        "*.wav",
        "*google-analytics.com*",
        "*googletagmanager.com*",
        "*sentry.io*",
        "*datadoghq.com*",
        "*clarity.ms*",
        "*doubleclick.net*",
        "*segment.io*",
      ],
    }).catch(() => undefined)
  }

  async navigate(url: string, waitUntilSettledMs = 350): Promise<void> {
    await this.send("Page.navigate", { url }, 25_000)
    await this.waitForDocumentReady(18_000)
    if (waitUntilSettledMs > 0) {
      await new Promise((r) => setTimeout(r, waitUntilSettledMs))
    }
  }

  async waitForDocumentReady(timeoutMs = 18_000): Promise<void> {
    const deadline = Date.now() + timeoutMs
    while (Date.now() < deadline) {
      try {
        const state = await this.evalValue<string>("document.readyState", 3_000)
        if (state === "complete" || state === "interactive") return
      } catch {
        /* page might be transitioning */
      }
      await new Promise((r) => setTimeout(r, 60))
    }
  }

  async evalValue<T = unknown>(expression: string, timeoutMs = 120_000): Promise<T> {
    const res = await this.send<{
      result?: { value?: T; type?: string; description?: string }
      exceptionDetails?: { text?: string; exception?: { description?: string } }
    }>(
      "Runtime.evaluate",
      {
        expression,
        awaitPromise: true,
        returnByValue: true,
        userGesture: true,
      },
      timeoutMs,
    )
    if (res.exceptionDetails) {
      const msg =
        res.exceptionDetails.exception?.description ||
        res.exceptionDetails.text ||
        "Erro ao executar script no navegador"
      throw new Error(msg)
    }
    return res.result?.value as T
  }

  async getCookies(urls?: string[]): Promise<CdpCookie[]> {
    try {
      const res = await this.send<{ cookies?: CdpCookie[] }>(
        urls && urls.length > 0 ? "Network.getCookies" : "Network.getAllCookies",
        urls && urls.length > 0 ? { urls } : {},
        10_000,
      )
      return Array.isArray(res.cookies) ? res.cookies : []
    } catch {
      return []
    }
  }

  async setCookies(cookies: readonly CdpCookie[]): Promise<void> {
    if (!cookies.length) return
    try {
      await this.send("Network.setCookies", { cookies: [...cookies] }, 10_000)
    } catch {
      /* best effort */
    }
  }

  close(): void {
    this.closed = true
    try {
      this.ws?.close()
    } catch {}
    this.ws = undefined
  }
}
