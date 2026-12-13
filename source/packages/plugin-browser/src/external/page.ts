import { gzipSync, gunzipSync } from "node:zlib"
import { mkdir, rm, writeFile } from "node:fs/promises"
import path from "node:path"
import { Browser } from "../rpc.js"
import { captureName } from "../files.js"
import type { Cdp } from "./cdp.js"
import { analyzeCpu, analyzeTrace, parseHeap } from "./analysis.js"

type Element = { backendID: number; frameID: string; sessionID: string }
type Frame = { id: string; parentID?: string; url: string; name: string; sessionID: string }
type Capture = { id: Browser.FileID; name: string; mime: string; data: Uint8Array; resources: string[] }
type Network = { info: Browser.NetworkRequest; sessionID: string; requestHeaders: { name: string; value: string }[];
  responseHeaders: { name: string; value: string }[]; postData?: string; mime: string }

export function webURL(input: string) {
  const url = new URL(input)
  if ((url.href !== "about:blank" && !/^https?:$/.test(url.protocol)) || url.username || url.password)
    throw new Error("Only HTTP, HTTPS and about:blank without credentials are supported.")
  return url.href
}

export class ExternalPage {
  readonly refs = new Map<string, Element>()
  readonly captures = new Map<string, Capture>()
  readonly frames = new Map<string, Frame>()
  readonly contexts = new Map<string, { id: number; sessionID: string }>()
  readonly network = new Map<string, Network>()
  readonly console: Browser.ConsoleEntry[] = []
  readonly sessions = new Set<string>()
  private readonly cleanup: (() => void)[] = []
  private readonly lifecycle = new AbortController()
  private refSequence = 0
  private revision = 0
  private consoleDropped = 0
  private networkDropped = 0
  private dialog: { type: string; message: string; defaultValue: string } | null = null
  private cpu?: { started: number; timer: ReturnType<typeof setTimeout>; done?: Promise<{ file: Capture; durationMs: number }> }
  private trace?: { started: number; timer: ReturnType<typeof setTimeout>; done?: Promise<{ file: Capture; durationMs: number; incomplete: boolean }> }
  private closed = false
  private closing?: Promise<void>
  private mainFrame = ""
  private readonly uploads = new Map<string, number>()
  state: Browser.Tab

  constructor(readonly cdp: Cdp, readonly targetID: string, readonly sessionID: string,
    readonly directory: string, readonly traceOwner: { page?: ExternalPage }) {
    this.sessions.add(sessionID)
    this.state = { id: Browser.TabID.make(`tab_${crypto.randomUUID()}`), url: "about:blank", title: "", loading: false,
      canGoBack: false, canGoForward: false, generation: 0 }
    const on = (name: string, fn: (event: any, session: string) => void) => this.cleanup.push(cdp.on(name, (event, session) => {
      if (session && this.sessions.has(session)) fn(event, session)
    }))
    on("Page.frameNavigated", (event, session) => {
      const frame = event.frame
      if (!frame.parentId && session === this.sessionID) {
        this.mainFrame = frame.id
        this.state = { ...this.state, url: frame.url, generation: this.state.generation + 1 }
        this.revision++
        this.refs.clear(); this.frames.clear(); this.contexts.clear(); this.network.clear(); this.console.length = 0
        this.consoleDropped = 0; this.networkDropped = 0
      }
      this.frames.set(frame.id, { id: frame.id, parentID: frame.parentId, url: frame.url, name: frame.name ?? "", sessionID: session })
    })
    on("Page.navigatedWithinDocument", event => {
      if (event.frameId === this.mainFrame) { this.state = { ...this.state, url: event.url }; this.revision++; this.refs.clear() }
    })
    on("Page.frameStartedLoading", event => { if (event.frameId === this.mainFrame) this.state = { ...this.state, loading: true } })
    on("Page.frameStoppedLoading", event => { if (event.frameId === this.mainFrame) this.state = { ...this.state, loading: false } })
    on("Page.frameDetached", event => {
      this.frames.delete(event.frameId)
      this.contexts.delete(event.frameId)
      for (const [ref, element] of this.refs) if (element.frameID === event.frameId) this.refs.delete(ref)
      this.revision++
    })
    on("Runtime.executionContextCreated", (event, session) => {
      if (event.context.auxData?.isDefault && event.context.auxData.frameId)
        this.contexts.set(event.context.auxData.frameId, { id: event.context.id, sessionID: session })
    })
    on("Runtime.executionContextDestroyed", event => {
      for (const [frame, context] of this.contexts) if (context.id === event.executionContextId) this.contexts.delete(frame)
    })
    on("Runtime.executionContextsCleared", (_event, session) => {
      for (const [frame, context] of this.contexts) if (context.sessionID === session) this.contexts.delete(frame)
    })
    on("Runtime.consoleAPICalled", event => this.log(event.type === "error" ? "error" : event.type === "warning" ? "warning" : event.type === "debug" ? "debug" : "info",
      event.args.map((item: any) => item.value === undefined ? item.description ?? item.type : typeof item.value === "string" ? item.value : JSON.stringify(item.value)).join(" "), event.timestamp))
    on("Runtime.exceptionThrown", event => this.log("error", event.exceptionDetails.exception?.description ?? event.exceptionDetails.text, event.timestamp))
    on("Page.javascriptDialogOpening", event => { this.dialog = { type: event.type, message: event.message.slice(0, Browser.MAX_TEXT), defaultValue: (event.defaultPrompt ?? "").slice(0, 2048) }; this.revision++ })
    on("Page.javascriptDialogClosed", () => { this.dialog = null; this.revision++ })
    on("Network.requestWillBeSent", (event, session) => {
      if (this.network.size >= 500) { this.network.delete(this.network.keys().next().value!); this.networkDropped++ }
      this.network.set(event.requestId, { sessionID: session, info: { id: event.requestId, url: event.request.url.slice(0, Browser.MAX_TEXT),
        method: event.request.method.slice(0, 2048), resourceType: resourceType(event.type), timestampMs: event.timestamp * 1000,
        state: "pending" }, requestHeaders: headerList(event.request.headers), responseHeaders: [], postData: event.request.postData?.slice(0, 100_000), mime: "" })
    })
    on("Network.responseReceived", (event, session) => {
      const item = this.network.get(event.requestId)
      if (item && item.sessionID === session) { item.info = { ...item.info, statusCode: Math.max(0, Math.floor(event.response.status)) }; item.responseHeaders = headerList(event.response.headers); item.mime = event.response.mimeType }
    })
    on("Network.loadingFinished", (event, session) => {
      const item = this.network.get(event.requestId)
      if (item && item.sessionID === session) item.info = { ...item.info, state: "completed", durationMs: Math.max(0, event.timestamp * 1000 - item.info.timestampMs) }
    })
    on("Network.loadingFailed", (event, session) => {
      const item = this.network.get(event.requestId)
      if (item && item.sessionID === session) item.info = { ...item.info, state: "failed", durationMs: Math.max(0, event.timestamp * 1000 - item.info.timestampMs), failure: event.errorText.slice(0, 2048) }
    })
    this.cleanup.push(cdp.on("Target.attachedToTarget", (event, parent) => {
      if (!parent || !this.sessions.has(parent)) return
      if (event.targetInfo.type === "iframe") {
        this.sessions.add(event.sessionId)
        void this.enable(event.sessionId).finally(() => cdp.send("Runtime.runIfWaitingForDebugger", {}, event.sessionId).catch(() => undefined)).catch(() => undefined)
      } else { void cdp.send("Runtime.runIfWaitingForDebugger", {}, event.sessionId).catch(() => undefined) }
    }))
    this.cleanup.push(cdp.on("Target.detachedFromTarget", event => {
      if (event.sessionId && event.sessionId !== this.sessionID && this.sessions.delete(event.sessionId)) {
        for (const [frame, context] of this.contexts) if (context.sessionID === event.sessionId) this.contexts.delete(frame)
        for (const [ref, element] of this.refs) if (element.sessionID === event.sessionId) this.refs.delete(ref)
      }
    }))
  }

  async initialize(signal: AbortSignal) {
    await this.enable(this.sessionID, signal)
    await this.refresh(signal)
  }

  private async enable(session: string, signal?: AbortSignal) {
    for (const domain of ["Page.enable", "Runtime.enable", "Accessibility.enable"])
      await this.cdp.send(domain, {}, session, signal)
    await this.cdp.send("Network.enable", { maxTotalBufferSize: 5 * 1024 * 1024, maxResourceBufferSize: 1024 * 1024, maxPostDataSize: 100_000 }, session, signal)
    await this.cdp.send("Target.setAutoAttach", { autoAttach: true, waitForDebuggerOnStart: true, flatten: true }, session, signal)
  }

  send<T = Record<string, any>>(method: string, params: object = {}, signal?: AbortSignal, session = this.sessionID) {
    if (this.closed) return Promise.reject(new Error("Browser tab closed. Use tabs.list to choose another tab."))
    return this.cdp.send<T>(method, params, session, signal ? AbortSignal.any([signal, this.lifecycle.signal]) : this.lifecycle.signal)
  }

  async refresh(signal: AbortSignal) {
    await this.frameList(signal)
    const history = await this.send("Page.getNavigationHistory", {}, signal)
    this.state = { ...this.state, canGoBack: history.currentIndex > 0, canGoForward: history.currentIndex < history.entries.length - 1 }
    if (!this.dialog) {
      const title = await this.send("Runtime.evaluate", { expression: "document.title", returnByValue: true }, signal)
      this.state = { ...this.state, title: String(title.result.value ?? "").slice(0, 2048) }
    }
    return this.state
  }

  async frameList(signal: AbortSignal): Promise<Frame[]> {
    const { frameTree } = await this.send("Page.getFrameTree", {}, signal)
    const visit = (tree: any, parentID?: string) => {
      const frame = tree.frame
      const old = this.frames.get(frame.id)
      this.frames.set(frame.id, { id: frame.id, parentID, url: frame.url, name: frame.name ?? "", sessionID: old?.sessionID ?? this.sessionID })
      if (!parentID) this.mainFrame = frame.id
      for (const child of tree.childFrames ?? []) visit(child, frame.id)
    }
    visit(frameTree)
    const live = new Set<string>()
    const mark = (tree: any) => { live.add(tree.frame.id); for (const child of tree.childFrames ?? []) mark(child) }
    mark(frameTree)
    for (const id of this.frames.keys()) if (!live.has(id)) { this.frames.delete(id); this.contexts.delete(id) }
    const main = this.frames.get(this.mainFrame)
    if (main) this.state = { ...this.state, url: main.url }
    return [...this.frames.values()]
  }

  async inspect(action: Browser.Action, signal: AbortSignal): Promise<Browser.Target> {
    const fileIDs = action.type === "heap.compare" ? [action.before, action.after] : "fileID" in action ? [action.fileID] : []
    if (fileIDs.length) return { resources: [...new Set(fileIDs.flatMap(id => this.capture(id).resources))].sort(), key: JSON.stringify(fileIDs) }
    if (action.type === "dialog") return { resources: [this.state.url], key: JSON.stringify([this.state.generation, this.revision, this.dialog]) }
    if (action.type === "network.get") {
      const request = this.network.get(action.id)
      if (!request) throw new Error("Network request ID expired. Use network.list for this tab.")
      return { resources: [request.info.url], key: JSON.stringify([this.state.generation, action.id]) }
    }
    const frames = await this.frameList(signal)
    const refs = action.type === "drag" ? [action.from, action.to] : action.type === "fill_form" ? action.fields.map(field => field.ref) : "ref" in action && action.ref ? [action.ref] : []
    const elements = refs.map(ref => this.element(ref))
    const ids = elements.length ? elements.map(item => item.frameID) : "frameID" in action && action.frameID ? [action.frameID] : []
    const resources = action.type === "navigate" ? [webURL(action.url)] : ["screenshot", "trace.start", "cpu.start", "heap.snapshot", "lighthouse"].includes(action.type)
      ? frames.map(frame => frame.url) : ids.length ? ids.map(id => {
        const frame = frames.find(frame => frame.id === id)
        if (!frame) throw new Error("Frame expired. Use frames and snapshot again.")
        return frame.url
      }) : [this.state.url]
    return { resources: [...new Set(resources)].sort(), key: JSON.stringify([this.state.generation, this.revision, elements]) }
  }

  private element(ref: string): Element {
    const entry = this.refs.get(ref.replace(/^@/, ""))
    if (!entry) throw new Error("Element reference expired or belongs to another tab. Take a fresh snapshot.")
    return entry
  }

  private async call(element: Element, declaration: string, args: any[], signal: AbortSignal) {
    const { object } = await this.send("DOM.resolveNode", { backendNodeId: element.backendID }, signal, element.sessionID)
    try {
      const response = await this.send("Runtime.callFunctionOn", { objectId: object.objectId, functionDeclaration: declaration,
        arguments: args.map(value => ({ value })), returnByValue: true, awaitPromise: true, userGesture: true }, signal, element.sessionID)
      if (response.exceptionDetails) throw new Error(String(response.exceptionDetails.exception?.description ?? response.exceptionDetails.text).slice(0, 800))
      return response.result.value
    } finally { await this.send("Runtime.releaseObject", { objectId: object.objectId }, undefined, element.sessionID).catch(() => undefined) }
  }

  private async rect(element: Element, signal: AbortSignal, scroll = true) {
    if (scroll) await this.send("DOM.scrollIntoViewIfNeeded", { backendNodeId: element.backendID }, signal, element.sessionID)
    const { model } = await this.send("DOM.getBoxModel", { backendNodeId: element.backendID }, signal, element.sessionID)
    const points: number[] = model.border
    const x = Math.min(points[0], points[2], points[4], points[6]), y = Math.min(points[1], points[3], points[5], points[7])
    return { x, y, width: Math.max(points[0], points[2], points[4], points[6]) - x,
      height: Math.max(points[1], points[3], points[5], points[7]) - y }
  }

  private async point(element: Element, signal: AbortSignal) {
    const box = await this.rect(element, signal)
    if (box.width <= 0 || box.height <= 0) throw new Error("Element has no visible area.")
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  }

  private async snapshot(action: Extract<Browser.Action, { type: "snapshot" | "find" }>, signal: AbortSignal) {
    const frames = await this.frameList(signal)
    const selected = action.type === "snapshot" && action.ref ? this.element(action.ref) : undefined
    const frameID = selected?.frameID ?? action.frameID ?? this.mainFrame
    const frame = frames.find(frame => frame.id === frameID)
    if (!frame) throw new Error("Frame unavailable. Use frames for a current frameID.")
    const depth = action.type === "snapshot" ? action.depth ?? 8 : 8
    const { nodes } = await this.send("Accessibility.getFullAXTree", { frameId: frameID, depth }, signal, frame.sessionID)
    const byID = new Map<string, any>(nodes.map((node: any) => [node.nodeId, node]))
    const root = selected ? nodes.find((node: any) => node.backendDOMNodeId === selected.backendID) : nodes[0]
    if (!root) throw new Error("Element absent from accessibility tree. Snapshot without ref.")
    this.refs.clear(); this.revision++
    const lines: string[] = []
    let truncated = false
    const walk = async (node: any, level: number) => {
      if (level > depth || lines.length >= 500) { truncated = true; return }
      const role = String(node.role?.value ?? "node").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40)
      const properties = new Map<string, any>((node.properties ?? []).map((entry: any) => [entry.name, entry.value.value]))
      if (!node.ignored) {
        const actionable = role !== "RootWebArea" && (properties.get("focusable") || /^(button|link|textbox|combobox|checkbox|radio|option|searchbox)$/.test(role))
        const ref = actionable && node.backendDOMNodeId ? `e${++this.refSequence}` : ""
        const element = { backendID: node.backendDOMNodeId, frameID, sessionID: frame.sessionID }
        if (ref) this.refs.set(ref, element)
        const flags = ["checked", "disabled", "expanded", "selected"].filter(name => properties.has(name)).map(name => `${name}=${properties.get(name)}`)
        const box = action.type === "snapshot" && action.boxes && ref ? await this.rect(element, signal, false).catch(() => undefined) : undefined
        lines.push(`${"  ".repeat(level)}${ref ? `@${ref} ` : ""}[${role}] ${JSON.stringify(String(node.name?.value ?? "").replace(/\s+/g, " ").slice(0, 300))} ${flags.join(" ")}${box ? ` box=${JSON.stringify(box)}` : ""}`)
      }
      if (/^(textbox|searchbox)$/.test(role) || properties.get("editable")) return
      for (const id of node.childIds ?? []) { const child = byID.get(id); if (child) await walk(child, level + 1) }
    }
    await walk(root, 0)
    const content = (action.type === "find" ? lines.filter(line => line.toLowerCase().includes(action.text.toLowerCase())) : lines).join("\n")
    return { tab: this.state, content: content.slice(0, Browser.MAX_TEXT), truncated: truncated || content.length > Browser.MAX_TEXT }
  }

  private log(level: Browser.ConsoleEntry["level"], text: string, timestampMs: number) {
    if (this.console.length >= 500) { this.console.shift(); this.consoleDropped++ }
    this.console.push({ id: crypto.randomUUID(), timestampMs, level, text: text.slice(0, Browser.MAX_TEXT), textTruncated: text.length > Browser.MAX_TEXT })
  }

  save(name: string, mime: string, data: Uint8Array, resources = [this.state.url]): Capture {
    if (data.byteLength > Browser.MAX_FILE_BYTES) throw new Error("Capture exceeds 5 MiB. Reduce width, quality or capture duration.")
    if (this.captures.size >= 24) this.captures.delete(this.captures.keys().next().value!)
    const file = { id: Browser.FileID.make(`file_${crypto.randomUUID()}`), name: captureName(name), mime, data, resources }
    this.captures.set(file.id, file)
    return file
  }

  capture(id: string): Capture {
    const file = this.captures.get(id)
    if (!file) throw new Error("Capture ID is not retained by this tab. Use files.list.")
    return file
  }

  private async data(id: string) {
    const file = this.capture(id)
    if (/gzip/.test(file.mime)) return JSON.parse(gunzipSync(file.data, { maxOutputLength: 128 * 1024 * 1024 }).toString("utf8"))
    return JSON.parse(Buffer.from(file.data).toString("utf8"))
  }

  async navigate(url: string, signal: AbortSignal) {
    const stop = () => { void this.cdp.send("Page.stopLoading", {}, this.sessionID, AbortSignal.timeout(1000)).catch(() => undefined) }
    signal.addEventListener("abort", stop, { once: true })
    try {
      const response = await this.send("Page.navigate", { url: webURL(url) }, signal)
      if (response.errorText) throw new Error(String(response.errorText).slice(0, 800))
      await this.waitLoaded(signal)
      return await this.refresh(signal)
    } finally { signal.removeEventListener("abort", stop) }
  }

  private async waitLoaded(signal: AbortSignal) {
    await waitFor(async () => {
      if (this.dialog) return true
      const value = await this.send("Runtime.evaluate", { expression: "document.readyState", returnByValue: true }, signal)
      return value.result.value === "complete" || value.result.value === "interactive"
    }, signal, 30_000)
    this.state = { ...this.state, loading: false }
  }

  async execute(action: Browser.Action, uploads: readonly Browser.File[], signal: AbortSignal): Promise<Browser.Result> {
    signal.throwIfAborted()
    const result = (value: object, files: readonly Capture[] = []): Browser.Result => ({ value: value as Browser.Result["value"], files })
    switch (action.type) {
      case "navigate": return result(await this.navigate(action.url, signal))
      case "reload": await this.send("Page.reload", {}, signal); await this.waitLoaded(signal); return result(await this.refresh(signal))
      case "stop": await this.send("Page.stopLoading", {}, signal); return result(await this.refresh(signal))
      case "back": case "forward": {
        const history = await this.send("Page.getNavigationHistory", {}, signal)
        const entry = history.entries[history.currentIndex + (action.type === "back" ? -1 : 1)]
        if (entry) { await this.send("Page.navigateToHistoryEntry", { entryId: entry.id }, signal); await this.waitLoaded(signal) }
        return result(await this.refresh(signal))
      }
      case "frames": return result({ tab: this.state, frames: (await this.frameList(signal)).map(({ sessionID: _session, ...frame }) => frame) })
      case "snapshot": case "find": return result(await this.snapshot(action, signal))
      case "evaluate": {
        if (action.ref && action.frameID) throw new Error("Pass ref or frameID, never both.")
        let value: any
        if (action.ref) {
          value = await this.call(this.element(action.ref), `function() { return (${action.script})(this); }`, [], signal)
        } else {
          const context = action.frameID ? this.contexts.get(action.frameID) : undefined
          if (action.frameID && !context) throw new Error("Frame execution context unavailable. Use frames again.")
          const reply = await this.send("Runtime.evaluate", { expression: action.script, contextId: context?.id, returnByValue: true, awaitPromise: true, userGesture: true }, signal, context?.sessionID)
          if (reply.exceptionDetails) throw new Error(String(reply.exceptionDetails.exception?.description ?? reply.exceptionDetails.text).slice(0, 800))
          value = reply.result.value
        }
        const json = value ?? null
        if (JSON.stringify(json).length > Browser.MAX_TEXT) throw new Error("Evaluation exceeds 100000 characters. Return a smaller JSON value.")
        return result({ tab: this.state, value: json })
      }
      case "click": case "hover": {
        const element = this.element(action.ref)
        const position = await this.point(element, signal)
        if (action.type === "hover") { await this.send("Input.dispatchMouseEvent", { type: "mouseMoved", ...position }, signal, element.sessionID); break }
        const modifiers = (action.modifiers ?? []).reduce((n, key) => n | ({ Alt: 1, Control: 2, Meta: 4, Shift: 8 }[key]), 0)
        for (let count = 1; count <= (action.count ?? 1); count++) {
          for (const type of ["mousePressed", "mouseReleased"]) await this.send("Input.dispatchMouseEvent", { type, ...position, button: action.button ?? "left", clickCount: count, modifiers }, signal, element.sessionID)
        }
        break
      }
      case "drag": {
        const source = this.element(action.from), target = this.element(action.to)
        if (source.sessionID !== target.sessionID) throw new Error("Cross-frame drag between isolated iframes is not supported.")
        const from = await this.point(source, signal), to = await this.point(target, signal)
        await this.send("Input.dispatchMouseEvent", { type: "mouseMoved", ...from }, signal, source.sessionID)
        await this.send("Input.dispatchMouseEvent", { type: "mousePressed", ...from, button: "left", buttons: 1, clickCount: 1 }, signal, source.sessionID)
        try {
          for (let step = 1; step <= 10; step++) await this.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: from.x + (to.x - from.x) * step / 10, y: from.y + (to.y - from.y) * step / 10, buttons: 1 }, signal, source.sessionID)
        } finally { await this.send("Input.dispatchMouseEvent", { type: "mouseReleased", ...to, button: "left", clickCount: 1 }, undefined, source.sessionID).catch(() => undefined) }
        break
      }
      case "fill": await this.fill(this.element(action.ref), action.text, signal); break
      case "fill_form":
        for (const field of action.fields) {
          if (field.type === "text") await this.fill(this.element(field.ref), field.value, signal)
          else await this.set(this.element(field.ref), field.type === "check" ? field.checked : field.values, signal)
        }
        break
      case "check": await this.set(this.element(action.ref), action.checked, signal); break
      case "select": await this.set(this.element(action.ref), action.values, signal); break
      case "press": await this.press(action.key, signal); break
      case "scroll": {
        const { cssVisualViewport: viewport } = await this.send("Page.getLayoutMetrics", {}, signal)
        await this.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: viewport.clientWidth / 2, y: viewport.clientHeight / 2, deltaX: action.deltaX ?? 0, deltaY: action.deltaY }, signal)
        break
      }
      case "wait": {
        if (action.condition === "load") { await this.waitLoaded(signal); break }
        if (!action.text) throw new Error("wait text/textGone needs nonempty text.")
        const context = action.frameID ? this.contexts.get(action.frameID) : undefined
        if (action.frameID && !context) throw new Error("Frame context unavailable.")
        await waitFor(async () => {
          const reply = await this.send("Runtime.evaluate", { expression: `document.body?.innerText.includes(${JSON.stringify(action.text)}) ?? false`, contextId: context?.id, returnByValue: true }, signal, context?.sessionID)
          return Boolean(reply.result.value) === (action.condition === "text")
        }, signal, action.timeoutMs)
        break
      }
      case "screenshot": {
        if (action.ref && action.fullPage) throw new Error("Choose an element ref or fullPage, never both.")
        await this.send("Page.bringToFront", {}, signal)
        const box = action.ref ? await this.rect(this.element(action.ref), signal) : undefined
        const metrics = await this.send("Page.getLayoutMetrics", {}, signal)
        const viewport = metrics.cssVisualViewport
        const bounds = box ? { ...box, x: box.x + viewport.pageX, y: box.y + viewport.pageY } : action.fullPage ? metrics.cssContentSize : { x: viewport.pageX, y: viewport.pageY, width: viewport.clientWidth, height: viewport.clientHeight }
        const scale = Math.min(1, (action.maxWidth ?? 2000) / bounds.width)
        if (!(bounds.width > 0 && bounds.height > 0) || bounds.width * bounds.height * scale ** 2 > 16_000_000) throw new Error("Screenshot has no area or exceeds 16 megapixels.")
        const format = action.format ?? "jpeg"
        const { data } = await this.send("Page.captureScreenshot", { format, ...(format !== "png" ? { quality: action.quality ?? 80 } : {}), captureBeyondViewport: true, clip: { ...bounds, scale } }, signal)
        return result({ tab: this.state }, [this.save(`screenshot.${format}`, `image/${format}`, Buffer.from(data, "base64"))])
      }
      case "dialog":
        if (action.action !== "get") {
          if (!this.dialog) throw new Error("No JavaScript dialog is open.")
          await this.send("Page.handleJavaScriptDialog", { accept: action.action === "accept", promptText: action.promptText }, signal)
          this.dialog = null
        }
        return result({ tab: this.state, dialog: this.dialog })
      case "files.upload": case "files.drop": {
        if (!uploads.length || uploads.reduce((sum, file) => sum + file.data.byteLength, 0) > Browser.MAX_FILE_BYTES) throw new Error("Upload requires file bytes bounded to 5 MiB.")
        const total = [...this.uploads.values()].reduce((sum, size) => sum + size, 0)
        const incoming = uploads.reduce((sum, file) => sum + file.data.byteLength, 0)
        if (this.uploads.size >= 24 || total + incoming > 50 * 1024 * 1024)
          throw new Error("This tab reached its temporary upload limit. Close it to release files before uploading more.")
        const directory = path.join(this.directory, "uploads", crypto.randomUUID())
        await mkdir(directory, { recursive: true })
        this.uploads.set(directory, incoming)
        try {
          const files = []
          for (const [index, file] of uploads.entries()) {
            const name = path.join(directory, `${index}-${captureName(file.name)}`)
            await writeFile(name, file.data, { flag: "wx", mode: 0o600 }); files.push(name)
          }
          const element = this.element(action.ref)
          if (action.type === "files.upload") await this.send("DOM.setFileInputFiles", { files, backendNodeId: element.backendID }, signal, element.sessionID)
          else { const point = await this.point(element, signal); for (const type of ["dragEnter", "dragOver", "drop"]) await this.send("Input.dispatchDragEvent", { type, ...point, data: { items: [], files, dragOperationsMask: 1 } }, signal, element.sessionID) }
        } catch (error) {
          this.uploads.delete(directory)
          await rm(directory, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 }).catch(() => undefined)
          throw error
        }
        break
      }
      case "files.list": return result({ tab: this.state, files: [...this.captures.values()].map(file => ({ id: file.id, name: file.name, mime: file.mime, bytes: file.data.byteLength, state: "completed" })) })
      case "files.get": return result({ tab: this.state }, [this.capture(action.fileID)])
      case "console": {
        const levels = ["debug", "info", "warning", "error"]
        const messages = this.console.filter(item => levels.indexOf(item.level) >= levels.indexOf(action.level ?? "debug"))
        return result({ tab: this.state, messages: messages.slice(-(action.limit ?? 100)), truncated: messages.length > (action.limit ?? 100), dropped: this.consoleDropped })
      }
      case "network.list": {
        const requests = [...this.network.values()].map(item => item.info).filter(item => (!action.urlContains || item.url.includes(action.urlContains)) && (!action.resourceType || item.resourceType === action.resourceType))
        return result({ tab: this.state, requests: requests.slice(-(action.limit ?? 100)), truncated: requests.length > (action.limit ?? 100), dropped: this.networkDropped })
      }
      case "network.get": {
        const item = this.network.get(action.id)
        if (!item) throw new Error("Request expired. Use network.list.")
        const maximum = action.maxBodyChars ?? 20_000
        const body = (text?: string): Browser.Body => text === undefined ? { state: "unavailable", reason: "notCaptured" } : !text ? { state: "empty" } : { state: "text", text: text.slice(0, maximum), truncated: text.length > maximum }
        let responseBody: Browser.Body = { state: "notRequested" }
        if (action.includeBody) {
          if (item.info.state === "pending") responseBody = { state: "pending" }
          else try { const reply = await this.send("Network.getResponseBody", { requestId: action.id }, signal, item.sessionID); responseBody = reply.base64Encoded ? { state: "unavailable", reason: "binary" } : body(reply.body) }
          catch { responseBody = { state: "unavailable", reason: "backendUnavailable" } }
        }
        return result({ tab: this.state, request: item.info, requestHeaders: item.requestHeaders, responseHeaders: item.responseHeaders, headersTruncated: false,
          requestBody: action.includeBody ? body(item.postData) : { state: "notRequested" }, responseBody })
      }
      case "cpu.start": await this.startCpu(signal); return result({ tab: this.state, recording: true })
      case "cpu.stop": { const value = await this.stopCpu(signal); return result({ tab: this.state, durationMs: value.durationMs }, [value.file]) }
      case "trace.start": await this.startTrace(action.durationMs ?? 30_000, signal); return result({ tab: this.state, recording: true })
      case "trace.stop": { const value = await this.stopTrace(signal); return result({ tab: this.state, durationMs: value.durationMs, incomplete: value.incomplete }, [value.file]) }
      case "heap.snapshot": return result({ tab: this.state }, [await this.heap(signal)])
      case "trace.analyze": return result({ tab: this.state, ...analyzeTrace(await this.data(action.fileID), action.limit) })
      case "cpu.analyze": return result({ tab: this.state, ...analyzeCpu(await this.data(action.fileID), action.limit) })
      case "heap.summary": return result({ tab: this.state, ...parseHeap(await this.data(action.fileID)).summary(action.limit) })
      case "heap.query": return result({ tab: this.state, ...parseHeap(await this.data(action.fileID)).query(action.name, action.limit) })
      case "heap.object": return result({ tab: this.state, ...parseHeap(await this.data(action.fileID)).object(action.id, action.limit) })
      case "heap.compare": {
        const before = parseHeap(await this.data(action.before)).classes, after = parseHeap(await this.data(action.after)).classes
        const classes = [...new Set([...before.keys(), ...after.keys()])].map(name => ({ name, countDelta: (after.get(name)?.count ?? 0) - (before.get(name)?.count ?? 0), bytesDelta: (after.get(name)?.bytes ?? 0) - (before.get(name)?.bytes ?? 0) }))
        return result({ tab: this.state, classes: classes.sort((a, b) => b.bytesDelta - a.bytesDelta).slice(0, action.limit ?? 100) })
      }
      case "lighthouse": {
        throw new Error("[browser.unsupported] Lighthouse is unavailable in the external browser host. No audit was run.")
      }
      default: throw new Error("Tab manager operation cannot run on a page.")
    }
    signal.throwIfAborted()
    return result(this.state)
  }

  private async fill(element: Element, text: string, signal: AbortSignal) {
    await this.call(element, "function() { if (this.disabled || this.readOnly) throw new Error('Input is not editable'); this.focus(); this.select?.(); if (this.isContentEditable) { const range=document.createRange(); range.selectNodeContents(this); const selection=getSelection(); selection.removeAllRanges(); selection.addRange(range); } }", [], signal)
    await this.send("Input.insertText", { text }, signal, element.sessionID)
  }

  private async set(element: Element, value: boolean | readonly string[], signal: AbortSignal) {
    await this.call(element, "function(value) { if (this.disabled) throw new Error('Element disabled'); if (typeof value === 'boolean') { if (!['checkbox','radio'].includes(this.type)) throw new Error('Not a checkbox or radio'); if (this.checked!==value) this.click(); if(this.checked!==value) throw new Error('Checked state did not change'); } else { if(this.tagName!=='SELECT') throw new Error('Not a select'); for(const item of value) if(!Array.from(this.options).some(option=>option.value===item)) throw new Error('Unknown option'); for(const option of this.options) option.selected=value.includes(option.value); this.dispatchEvent(new Event('input',{bubbles:true})); this.dispatchEvent(new Event('change',{bubbles:true})); } }", [value], signal)
  }

  private async press(chord: string, signal: AbortSignal) {
    let parts: string[]
    let key: string
    if (chord === "+") {
      parts = []
      key = "+"
    } else if (chord.endsWith("++")) {
      parts = chord.slice(0, -2).split("+")
      key = "+"
    } else {
      parts = chord.split("+")
      key = parts.pop()!
    }
    const modifiers = parts.reduce((n, value) => { const bit = ({ Alt: 1, Control: 2, Meta: 4, Shift: 8 } as Record<string, number>)[value]; if (!bit) throw new Error("Invalid key modifier."); return n | bit }, 0)
    const codes: Record<string, number> = { Enter: 13, Tab: 9, Escape: 27, Backspace: 8, Delete: 46, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Home: 36, End: 35, PageUp: 33, PageDown: 34, Space: 32, "+": 187 }
    const code = codes[key] ?? (key.length === 1 ? key.toUpperCase().charCodeAt(0) : /^F(?:[1-9]|1[0-2])$/.test(key) ? 111 + Number(key.slice(1)) : undefined)
    if (code === undefined) throw new Error("Unsupported key. Use Enter, Tab, arrows, F1-F12 or one character.")
    const text = key === "Enter" ? "\r" : key === "Space" ? " " : key.length === 1 ? key : undefined
    const params = { key: key === "Space" ? " " : key, windowsVirtualKeyCode: code, modifiers, ...(text !== undefined && !(modifiers & 6) ? { text } : {}) }
    await this.send("Input.dispatchKeyEvent", { ...params, type: "keyDown" }, signal)
    await this.send("Input.dispatchKeyEvent", { ...params, type: "keyUp" }, signal)
  }

  private async startCpu(signal: AbortSignal) {
    if (this.cpu) throw new Error("CPU capture already exists. Stop it before starting another.")
    await this.send("Profiler.enable", {}, signal)
    await this.send("Profiler.start", {}, signal)
    const timer = setTimeout(() => { void this.stopCpu(this.lifecycle.signal).catch(() => undefined) }, 30_000)
    this.cpu = { started: Date.now(), timer }
  }

  private async stopCpu(signal: AbortSignal) {
    const capture = this.cpu
    if (!capture) throw new Error("No CPU recording exists for this tab.")
    clearTimeout(capture.timer)
    const done = capture.done ??= (async () => {
      const { profile } = await this.send("Profiler.stop", {}, signal)
      const file = this.save("profile.cpuprofile", "application/json", Buffer.from(JSON.stringify(profile)))
      return { file, durationMs: Math.max(0, (profile.endTime - profile.startTime) / 1000) }
    })()
    try {
      return await done
    } finally {
      if (signal !== this.lifecycle.signal && this.cpu === capture) this.cpu = undefined
    }
  }

  private async startTrace(duration: number, signal: AbortSignal) {
    if (this.traceOwner.page || this.trace) throw new Error("A trace already exists. Stop the current recording first.")
    this.traceOwner.page = this
    try { await this.send("Tracing.start", { transferMode: "ReturnAsStream", traceConfig: { includedCategories: ["devtools.timeline", "v8.execute", "blink.user_timing"], recordMode: "recordAsMuchAsPossible" } }, signal) }
    catch (error) { this.traceOwner.page = undefined; throw error }
    const timer = setTimeout(() => { void this.stopTrace(this.lifecycle.signal).catch(() => undefined) }, duration)
    this.trace = { started: Date.now(), timer }
  }

  private async stopTrace(signal: AbortSignal) {
    const capture = this.trace
    if (!capture) throw new Error("No trace exists for this tab.")
    clearTimeout(capture.timer)
    const done = capture.done ??= (async () => {
      const complete = Promise.withResolvers<any>()
      const off = this.cdp.on("Tracing.tracingComplete", event => complete.resolve(event))
      try {
        await this.send("Tracing.end", {}, signal)
        const event = await bounded(complete.promise, signal, 20_000)
        const chunks: Buffer[] = []; let size = 0
        try {
          while (true) {
            const part = await this.cdp.send("IO.read", { handle: event.stream, size: 64 * 1024 }, this.sessionID, signal)
            const bytes = Buffer.from(part.data, part.base64Encoded ? "base64" : "utf8")
            size += bytes.length
            if (size > 128 * 1024 * 1024) throw new Error("Trace exceeds 128 MiB analysis bound.")
            chunks.push(bytes)
            if (part.eof) break
          }
        } finally { await this.cdp.send("IO.close", { handle: event.stream }, this.sessionID).catch(() => undefined) }
        return { file: this.save("trace.json.gz", "application/gzip", gzipSync(Buffer.concat(chunks))), durationMs: Date.now() - capture.started, incomplete: !!event.dataLossOccurred }
      } finally { off(); this.traceOwner.page = undefined }
    })()
    try {
      return await done
    } finally {
      if (signal !== this.lifecycle.signal && this.trace === capture) this.trace = undefined
    }
  }

  private async heap(signal: AbortSignal) {
    const chunks: string[] = []; let size = 0, overflow = false
    const off = this.cdp.on("HeapProfiler.addHeapSnapshotChunk", (event, session) => {
      if (session !== this.sessionID) return
      size += Buffer.byteLength(event.chunk)
      if (size > 128 * 1024 * 1024) overflow = true
      else chunks.push(event.chunk)
    })
    try {
      await this.send("HeapProfiler.takeHeapSnapshot", { reportProgress: false }, signal)
      if (overflow) throw new Error("Heap exceeds 128 MiB analysis bound.")
      return this.save("heap.heapsnapshot.gz", "application/gzip", gzipSync(chunks.join("")))
    } finally { off() }
  }

  close(): Promise<void> {
    if (this.closing) return this.closing
    this.closed = true
    this.lifecycle.abort()
    if (this.cpu) { clearTimeout(this.cpu.timer); this.cpu = undefined }
    if (this.trace) { clearTimeout(this.trace.timer); this.trace = undefined }
    this.cleanup.forEach(off => off())
    this.refs.clear(); this.captures.clear(); this.network.clear(); this.console.length = 0
    this.closing = (async () => {
      if (this.traceOwner.page === this) {
        this.traceOwner.page = undefined
        await this.cdp.send("Tracing.end", {}, this.sessionID, AbortSignal.timeout(2000)).catch(() => undefined)
      }
      await this.cdp.send("Target.closeTarget", { targetId: this.targetID }, undefined, AbortSignal.timeout(2000)).catch(() => undefined)
      await Promise.allSettled([...this.uploads.keys()].map(directory => rm(directory, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })))
      this.uploads.clear()
    })()
    return this.closing
  }
}

function resourceType(value: string): Browser.ResourceType {
  const normalized = String(value).toLowerCase()
  return ["document", "stylesheet", "image", "media", "font", "script", "xhr", "fetch", "eventsource", "websocket", "manifest"].includes(normalized) ? normalized as Browser.ResourceType : "other"
}

function headerList(value: Record<string, string>) {
  return Object.entries(value).slice(0, 100).map(([name, value]) => ({ name: name.slice(0, 2048), value: String(value).slice(0, 4096) }))
}

export async function bounded<T>(promise: Promise<T>, signal: AbortSignal, ms = 30_000): Promise<T> {
  signal.throwIfAborted()
  let timer: ReturnType<typeof setTimeout> | undefined
  let abort: () => void = () => {}
  const stopped = new Promise<never>((_resolve, reject) => {
    abort = () => reject(signal.reason ?? new DOMException("Cancelled", "AbortError"))
    signal.addEventListener("abort", abort, { once: true })
    timer = setTimeout(() => reject(new Error("Browser operation timed out; inspect its outcome before retrying.")), ms)
  })
  try { return await Promise.race([promise, stopped]) }
  finally { clearTimeout(timer); signal.removeEventListener("abort", abort) }
}

async function waitFor(check: () => Promise<boolean>, signal: AbortSignal, ms = 10_000) {
  const deadline = Date.now() + ms
  while (Date.now() < deadline) {
    signal.throwIfAborted()
    if (await bounded(check(), signal, Math.max(1, deadline - Date.now()))) return
    await bounded(new Promise<void>(resolve => setTimeout(resolve, 40)), signal, Math.max(1, deadline - Date.now()))
  }
  throw new Error("Browser condition timed out; inspect the page before retrying.")
}
