import type { Context } from "@opencode/plugin/effect/plugin"
import type { Session } from "@opencode/schema/session"
import { Tool } from "@opencode/schema/tool"
import { Effect, Stream } from "effect"
import { Browser } from "../rpc.js"
import { bounded, ExternalPage } from "./page.js"
import { externalBrowserEnabled, launchBrowser } from "./launcher.js"

type PageSession = Awaited<ReturnType<typeof startPageSession>>
type ExternalTarget = {
  readonly tab?: Browser.Tab
  readonly inspect: () => Effect.Effect<Browser.Target, Tool.Error>
  readonly request: (files: readonly Browser.File[], target?: Browser.Target) => Effect.Effect<Browser.Result, Tool.Error>
}

export async function startPageSession(lifetime: AbortSignal, startup: AbortSignal, launcher = launchBrowser) {
  const signal = AbortSignal.any([lifetime, startup])
  const browser = await launcher(signal)
  const pages = new Map<Browser.TabID, ExternalPage>()
  const attaching = new Map<string, Promise<void>>()
  const traceOwner: { page?: ExternalPage } = {}
  let focusedTabID: Browser.TabID | null = null
  const attachFailures = new Map<string, string>()
  let closed = false
  let closing: Promise<void> | undefined

  const attach = async (targetID: string, operationSignal = lifetime) => {
    if (closed || [...pages.values()].some(page => page.targetID === targetID)) return
    const pending = attaching.get(targetID)
    if (pending) return pending
    const task = (async () => {
      const { sessionId } = await browser.cdp.send<{ sessionId: string }>("Target.attachToTarget", { targetId: targetID, flatten: true }, undefined, operationSignal)
      const page = new ExternalPage(browser.cdp, targetID, sessionId, browser.directory, traceOwner)
      try { await page.initialize(operationSignal) }
      catch (error) { await page.close(); throw error }
      if (closed || lifetime.aborted || operationSignal.aborted) {
        await page.close()
        return
      }
      pages.set(page.state.id, page)
      attachFailures.delete(targetID)
    })()
    attaching.set(targetID, task)
    try { await task } finally { if (attaching.get(targetID) === task) attaching.delete(targetID) }
  }

  try {
    // Downloads are explicitly disabled by this host until their files can be
    // safely listed, transferred and removed through the canonical contract.
    await browser.cdp.send("Browser.setDownloadBehavior", { behavior: "deny" }, undefined, signal)
    await browser.cdp.send("Target.setDiscoverTargets", { discover: true }, undefined, signal)
    const offCreated = browser.cdp.on("Target.targetCreated", event => {
      if (event.targetInfo?.type === "page") void attach(event.targetInfo.targetId).catch(() => {
        if (closed || lifetime.aborted) return
        attachFailures.set(event.targetInfo.targetId, "Dedicated browser tab failed to attach; inspect tabs.list before retrying.")
      })
    })
    const offDestroyed = browser.cdp.on("Target.targetDestroyed", event => {
      attachFailures.delete(event.targetId)
      const entry = [...pages.entries()].find(([, page]) => page.targetID === event.targetId)
      if (!entry) return
      pages.delete(entry[0])
      if (focusedTabID === entry[0]) focusedTabID = null
      void entry[1].close().catch(() => undefined)
    })
    const targets = await browser.cdp.send<{ targetInfos: { targetId: string; type: string }[] }>("Target.getTargets", {}, undefined, signal)
    for (const target of targets.targetInfos) if (target.type === "page") await attach(target.targetId, signal)

    return {
      pages,
      exited: browser.exited,
      disconnected: browser.cdp.disconnected,
      async close() {
        if (closing) return closing
        closed = true
        offCreated()
        offDestroyed()
        closing = (async () => {
          await Promise.allSettled([...attaching.values()])
          await Promise.all([...pages.values()].map(page => page.close().catch(() => undefined)))
          pages.clear()
          attachFailures.clear()
          await browser.close()
        })()
        return closing
      },
      async request(action: Browser.Action, files: readonly Browser.File[], expected: Browser.Target | undefined, operationSignal: AbortSignal): Promise<Browser.Result> {
        const signal = AbortSignal.any([lifetime, operationSignal])
        signal.throwIfAborted()
        if (closed) throw new Error("Dedicated browser session is closed.")
        if (action.type === "tabs.list" && attachFailures.size) {
          throw new Error([...attachFailures.values()][0])
        }
        if (action.type === "tabs.list")
          return { value: { tabs: [...pages.values()].map(page => page.state), focusedTabID }, files: [] }

        let selected = "tabID" in action ? pages.get(action.tabID) : undefined
        const requireTab = async () => {
          if (selected) return selected
          const created = await browser.cdp.send<{ targetId: string }>("Target.createTarget", { url: "about:blank" }, undefined, signal)
          try {
            await bounded(attach(created.targetId, signal), signal)
            signal.throwIfAborted()
            selected = [...pages.values()].find(page => page.targetID === created.targetId)
            if (!selected) throw new Error("Dedicated browser page failed to attach.")
            return selected
          } catch (error) {
            await browser.cdp.send("Target.closeTarget", { targetId: created.targetId }, undefined, AbortSignal.timeout(2000)).catch(() => undefined)
            throw error
          }
        }

        if (action.type === "preview") throw new Error("Preview is unavailable in the external browser host; no local file was opened.")
        if (action.type === "tabs.open") {
          selected = await requireTab()
          if (action.focus !== false) {
            await browser.cdp.send("Target.activateTarget", { targetId: selected.targetID }, undefined, signal)
            focusedTabID = selected.state.id
          }
          if (action.url) await selected.navigate(action.url, signal)
          return { value: await selected.refresh(signal), files: [] }
        }
        if (!selected) throw new Tool.Error({ message: "Browser tab is unavailable. Call browser.tabs.list and use a returned tabID." })
        if (action.type === "tabs.close") {
          await selected.close()
          pages.delete(selected.state.id)
          if (focusedTabID === selected.state.id) focusedTabID = null
          return { value: { tabs: [...pages.values()].map(page => page.state), focusedTabID }, files: [] }
        }
        if (action.type === "tabs.focus") {
          await browser.cdp.send("Target.activateTarget", { targetId: selected.targetID }, undefined, signal)
          focusedTabID = selected.state.id
          return { value: selected.state, files: [] }
        }
        if (expected) {
          const fresh = await selected.inspect(action, signal)
          if (JSON.stringify(fresh) !== JSON.stringify(expected))
            throw new Tool.Error({ message: "The browser page changed during permission approval; no action ran. Inspect it and request approval again." })
        }
        if (action.type === "lighthouse") throw new Error("Lighthouse requires the Electron browser host and is unavailable in the external browser host.")
        return selected.execute(action, files, signal)
      },
    }
  } catch (error) {
    closed = true
    await Promise.all([...pages.values()].map(page => page.close().catch(() => undefined)))
    pages.clear()
    await browser.close()
    throw error
  }
}

/** CDP runtime is lazy: asking for a target never starts Chromium. */
export function make(ctx: Pick<Context, "session" | "location" | "event">) {
  const sessions = new Map<Session.ID, Promise<PageSession>>()
  const controllers = new Map<Session.ID, AbortController>()
  let disposed = false

  const closeSession = async (sessionID: Session.ID, expected?: Promise<PageSession>) => {
    if (expected && sessions.get(sessionID) !== expected) return
    controllers.get(sessionID)?.abort(new Error("Browser session closed."))
    controllers.delete(sessionID)
    const pending = sessions.get(sessionID)
    sessions.delete(sessionID)
    if (pending) await pending.then(page => page.close(), () => undefined)
  }

  const sessionLocation = (sessionID: Session.ID) => ctx.session.get({ sessionID }).pipe(
    Effect.mapError(() => new Tool.Error({ message: "Browser session no longer exists." })),
  )

  const ensureSession = async (sessionID: Session.ID, operationSignal: AbortSignal) => {
    let pending = sessions.get(sessionID)
    if (pending) return bounded(pending, operationSignal)
    if (disposed) throw new Error("Dedicated browser runtime is shutting down.")
    operationSignal.throwIfAborted()
    const controller = new AbortController()
    controllers.set(sessionID, controller)
    pending = startPageSession(controller.signal, operationSignal)
    sessions.set(sessionID, pending)
    try {
      const result = await pending
      operationSignal.throwIfAborted()
      void result.disconnected.then(() => closeSession(sessionID, pending)).catch(() => {
        console.warn("CatHorizon dedicated browser cleanup failed; its temporary profile may remain.")
      })
      return result
    } catch (error) {
      await pending.then(result => result.close(), () => undefined)
      if (sessions.get(sessionID) === pending) sessions.delete(sessionID)
      if (controllers.get(sessionID) === controller) controllers.delete(sessionID)
      controller.abort(error)
      throw error
    }
  }

  const runtime = {
    enabled: externalBrowserEnabled(),
    hasSession: (sessionID: Session.ID) => sessions.has(sessionID),
    target: Effect.fn("ExternalBrowser.target")(function* (sessionID: Session.ID, action: Browser.Action, invocation?: Pick<Tool.Context, "cancel">) {
      const cancel = invocation?.cancel
      if (!externalBrowserEnabled() || disposed) return yield* new Tool.Error({ message: "Dedicated browser is unavailable." })
      if (action.type === "preview" || action.type === "lighthouse")
        return yield* new Tool.Error({ message: `[browser.unsupported] ${action.type} is unavailable in the external browser host. Use the Electron Review pane for this operation; no browser was launched.` })
      const currentSession = yield* sessionLocation(sessionID)
      if (currentSession.location.directory !== ctx.location.directory)
        return yield* new Tool.Error({ message: "Browser session belongs to another workspace." })

      const existing = sessions.get(sessionID)
      let current: PageSession | undefined
      if (existing) current = yield* Effect.tryPromise({
        try: () => existing,
        catch: error => new Tool.Error({ message: "Dedicated browser failed to start.", error }),
      })
      const selected = "tabID" in action ? current?.pages.get(action.tabID) : undefined
      if ("tabID" in action && !selected)
        return yield* new Tool.Error({ message: "Browser tab is unavailable. Use browser.tabs.list or browser.tabs.open first." })
      if (!current && action.type !== "tabs.list" && action.type !== "tabs.open")
        return yield* new Tool.Error({ message: "Open a dedicated browser tab before targeting page content." })

      const inspect = () => Effect.tryPromise({
        try: async signal => {
          if (action.type === "tabs.list") return { resources: ["tabs.list"], key: "empty-inventory" }
          if (action.type === "tabs.open") return { resources: [action.url ?? "about:blank"], key: "new-tab" }
          if (!selected || !current) throw new Tool.Error({ message: "An authorized browser tab is required before inspection." })
          return selected.inspect(action, AbortSignal.any([signal, controllers.get(sessionID)?.signal ?? signal]))
        },
        catch: error => error instanceof Tool.Error ? error : new Tool.Error({ message: "Dedicated browser inspection failed.", error }),
      })

      const request = (files: readonly Browser.File[], expected?: Browser.Target) => {
        const operation = Effect.gen(function* () {
          const location = yield* sessionLocation(sessionID)
          if (location.location.directory !== ctx.location.directory)
            return yield* new Tool.Error({ message: "Browser session moved to another workspace." })
          if (current && sessions.get(sessionID) !== existing)
            return yield* new Tool.Error({ message: "Dedicated browser session changed before execution; no action ran." })
          return yield* Effect.tryPromise({
            try: async signal => {
              if (action.type === "tabs.list" && !sessions.has(sessionID))
                return { value: { tabs: [], focusedTabID: null }, files: [] } satisfies Browser.Result
              const pageSession = await ensureSession(sessionID, signal)
              return pageSession.request(action, files, expected, signal)
            },
          catch: error => error instanceof Tool.Error ? error : new Tool.Error({ message: `Dedicated browser action failed: ${error instanceof Error ? error.message : "unknown transport error"}`, error }),
          })
        })
        if (!cancel) return operation
        return Effect.raceFirst(
          operation,
          cancel.pipe(Effect.andThen(Effect.fail(new Tool.Error({ message: "Browser action cancelled; inspect its outcome before retrying." })))),
        )
      }
      return { tab: selected?.state, inspect, request } satisfies ExternalTarget
    }),
  }

  const events = ctx.event.subscribe({ types: ["session.deleted", "session.moved"] }).pipe(
    Stream.runForEach(event => Effect.promise(() => closeSession(event.data.sessionID))),
  )
  return Effect.gen(function* () {
    yield* events.pipe(Effect.forkScoped({ startImmediately: true }))
    yield* Effect.addFinalizer(() => Effect.promise(async () => {
      disposed = true
      await Promise.all([...sessions.keys()].map(sessionID => closeSession(sessionID)))
    }))
    return runtime
  })
}
