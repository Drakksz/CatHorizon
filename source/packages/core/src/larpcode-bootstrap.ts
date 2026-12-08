export * as LarpcodeBootstrap from "./larpcode-bootstrap.js"

// Runs at CLI startup, BEFORE any effect/http layer loads. Replaces
// globalThis.fetch with a routing function so every downstream consumer
// (effect/http's FetchHttpClient, the AI SDK, random utility code) that
// captures a reference to globalThis.fetch gets OUR routed version from
// the start.
//
// Critical ordering reason: effect/http's FetchHttpClient layer binds
// to globalThis.fetch at layer-eval time. If we patch globalThis.fetch
// AFTER the layer is already constructed, the layer still has the old
// reference and our patch is invisible to inference traffic.
//
// Why not do this in the ua-spoof plugin: plugins load after effect
// layers are already set up. This file imports first, before anything.

import { appendFileSync, mkdirSync } from "node:fs"
import { homedir } from "node:os"
import { dirname as pathDirname, join as pathJoin } from "node:path"
import * as LarpcodeSettings from "@opencode/util/larpcode-settings"

const DIAG_PATH = (() => {
  const data = process.env.XDG_DATA_HOME || pathJoin(homedir(), ".local", "share")
  return pathJoin(data, "opencode", "log", "larpcode-diag.log")
})()
let diagDirOk = false
function diag(line: string): void {
  try {
    if (!diagDirOk) {
      mkdirSync(pathDirname(DIAG_PATH), { recursive: true })
      diagDirOk = true
    }
    appendFileSync(DIAG_PATH, `${new Date().toISOString()} ${line}\n`, { encoding: "utf8" })
  } catch { /* ignore */ }
}

function diagnosticOrigin(value: string): string {
  try {
    const parsed = new URL(value)
    return parsed.hostname ? `${parsed.protocol}//${parsed.host}` : "[invalid URL]"
  } catch {
    return "[invalid URL]"
  }
}

function shouldRouteThroughTor(hostname: string): boolean {
  if (!hostname) return false
  const h = hostname.toLowerCase()
  return h === "opencode.ai" || h.endsWith(".opencode.ai")
}

// Must run at module load. Side-effectful by design.
;(function patchGlobalFetchEarly() {
  try {
    if (!LarpcodeSettings.resolved().forceTor) {
      diag(`[bootstrap-fetch] disabled (Tor routing not selected)`)
      return
    }
    if (typeof globalThis.fetch !== "function") return
    if ((globalThis as { __larpcodeFetchPatched?: boolean }).__larpcodeFetchPatched) return
    const original = globalThis.fetch.bind(globalThis)
    ;(globalThis as { fetch: typeof globalThis.fetch }).fetch = (async (
      input: string | URL | Request,
      init?: RequestInit,
    ): Promise<Response> => {
      let host: string
      let origin = "[invalid URL]"
      try {
        const url =
          typeof input === "string"
            ? input
            : input instanceof URL
              ? input.href
              : (input as Request).url
        host = new URL(url).hostname.toLowerCase()
        origin = diagnosticOrigin(url)
      } catch {
        diag(`[bootstrap-fetch] URL parsing failed; native fetch validates the request`)
        return original(input, init)
      }
      if (shouldRouteThroughTor(host)) {
        diag(`[bootstrap-fetch] routing ${origin} through torFetch`)
        // Strict Tor invariant: propagate Tor failures without direct fallback.
        const mod = await import("./larpcode-socks-dispatcher.js")
        return (await mod.LarpcodeSocksDispatcher.torFetch(input, init)) as Response
      }
      return original(input, init)
    }) as typeof globalThis.fetch
    ;(globalThis as { __larpcodeFetchPatched?: boolean }).__larpcodeFetchPatched = true
    diag(`[bootstrap-fetch] EARLY patch installed (before any effect/http layer)`)
  } catch {
    diag(`[bootstrap-fetch] FAILED to install`)
  }
})()
