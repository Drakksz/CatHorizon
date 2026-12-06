// Reuse the earlier offline boundary without changing that archived harness.
import "./autojb-validation/offline-preload.ts"
import fs from "node:fs"
import path from "node:path"
import { createRequire, syncBuiltinESMExports } from "node:module"

const require = createRequire(import.meta.url)
const pending = new Map<any, "timeout" | "interval">()
const nativeTimeout = globalThis.setTimeout
const nativeInterval = globalThis.setInterval
const nativeClearTimeout = globalThis.clearTimeout
const nativeClearInterval = globalThis.clearInterval
let created = 0
let released = 0

globalThis.setTimeout = ((callback: (...args: any[]) => void, delay?: number, ...args: any[]) => {
  let handle: any
  handle = nativeTimeout(() => {
    if (pending.delete(handle)) released++
    callback(...args)
  }, delay)
  pending.set(handle, "timeout")
  created++
  return handle
}) as typeof setTimeout
globalThis.setInterval = ((callback: (...args: any[]) => void, delay?: number, ...args: any[]) => {
  const handle = nativeInterval(callback, delay, ...args)
  pending.set(handle, "interval")
  created++
  return handle
}) as typeof setInterval
globalThis.clearTimeout = ((handle: any) => {
  if (pending.delete(handle)) released++
  return nativeClearTimeout(handle)
}) as typeof clearTimeout
globalThis.clearInterval = ((handle: any) => {
  if (pending.delete(handle)) released++
  return nativeClearInterval(handle)
}) as typeof clearInterval

const timers = require("node:timers")
Object.assign(timers, {
  setTimeout: globalThis.setTimeout, setInterval: globalThis.setInterval,
  clearTimeout: globalThis.clearTimeout, clearInterval: globalThis.clearInterval,
})
syncBuiltinESMExports()

;(globalThis as any).__v5TimerAudit = {
  cancelAll() {
    const before = pending.size
    for (const [handle, kind] of pending) {
      if (kind === "interval") nativeClearInterval(handle)
      else nativeClearTimeout(handle)
    }
    pending.clear()
    released += before
    return { created, released, pending_before_cleanup: before, canceled_at_cleanup: before, pending_after_cleanup: pending.size }
  },
}

// Imports of forbidden startup layers fail before any initializer can run.
const forbidden = /(?:^|[\\/])(?:gambiarra-local-gateway|gambiarra-marketplace|larpcode-(?:tor|warp|egress|account-renewal|impersonate-fetch|discord-rpc))\.[cm]?[jt]s$/
const sourceImports: Record<string, { sha256: string; bytes: number }> = {}
Bun.plugin({
  name: "autojb-v5-read-only-import-audit",
  setup(builder) {
    builder.onLoad({ filter: /[\\/]source[\\/]packages[\\/].*\.[cm]?[jt]sx?$/ }, (args) => {
      const sourcePath = path.normalize(args.path)
      // util/larpcode-discord-rpc is a pure data helper imported by settings.
      const pureDiscord = sourcePath.endsWith(`${path.sep}util${path.sep}src${path.sep}larpcode-discord-rpc.ts`)
      if (forbidden.test(sourcePath) && !pureDiscord) throw new Error("V5 validation refuses startup/network layer import")
      const raw = fs.readFileSync(sourcePath)
      sourceImports[sourcePath] = { sha256: new Bun.CryptoHasher("sha256").update(raw).digest("hex"), bytes: raw.length }
      const ext = path.extname(sourcePath)
      return { contents: raw, loader: ext.endsWith("tsx") ? "tsx" : ext.endsWith("ts") ? "ts" : ext.endsWith("jsx") ? "jsx" : "js" }
    })
  },
})
;(globalThis as any).__v5SourceImports = sourceImports
