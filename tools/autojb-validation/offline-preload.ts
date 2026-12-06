import fs from "node:fs"
import path from "node:path"
import { createRequire, syncBuiltinESMExports } from "node:module"

// Test-only boundary. The production modules remain untouched.
const require = createRequire(import.meta.url)
const root = process.env.AUTOJB_VALIDATION_ROOT
if (!root) throw new Error("AUTOJB_VALIDATION_ROOT is required")
const auditPath = path.join(root, "guard-audit.json")
const writeAudit = fs.writeFileSync.bind(fs)
const attempts: { operation: string }[] = []
const installed: string[] = []

function deny(operation: string): never {
  attempts.push({ operation })
  saveAudit()
  throw new Error(`AUTOJB_OFFLINE_GUARD: ${operation} is disabled`)
}

function saveAudit() {
  writeAudit(auditPath, JSON.stringify({ installed, attempts, limitations: "Application-level interception; not an OS network trace." }, null, 2))
}

function replace(object: Record<string, any>, name: string, label: string) {
  if (typeof object[name] !== "function") return
  object[name] = (..._args: any[]) => deny(label)
  installed.push(label)
}

const blockedFetch = Object.assign((..._args: any[]) => deny("fetch"), {
  preconnect: (..._args: any[]) => deny("fetch.preconnect"),
})
globalThis.fetch = blockedFetch as typeof fetch
installed.push("fetch", "fetch.preconnect")
for (const name of ["WebSocket", "EventSource", "XMLHttpRequest"]) {
  if (!(name in globalThis)) continue
  Object.defineProperty(globalThis, name, {
    configurable: true,
    value: class {
      constructor() { deny(name) }
    },
  })
  installed.push(name)
}

const net = require("node:net")
const tls = require("node:tls")
const dns = require("node:dns")
const dgram = require("node:dgram")
const child = require("node:child_process")
for (const name of ["connect", "createConnection"]) replace(net, name, `net.${name}`)
replace(net.Socket.prototype, "connect", "net.Socket.connect")
replace(net.Server.prototype, "listen", "net.Server.listen")
replace(tls, "connect", "tls.connect")
for (const name of ["request", "get"]) {
  replace(require("node:http"), name, `http.${name}`)
  replace(require("node:https"), name, `https.${name}`)
}
replace(require("node:http2"), "connect", "http2.connect")
for (const name of ["lookup", "resolve", "resolve4", "resolve6", "lookupService", "reverse"]) {
  replace(dns, name, `dns.${name}`)
  replace(dns.promises, name, `dns.promises.${name}`)
}
replace(dgram.Socket.prototype, "send", "dgram.send")
replace(dgram.Socket.prototype, "bind", "dgram.bind")
for (const name of ["spawn", "spawnSync", "exec", "execSync", "execFile", "execFileSync", "fork"])
  replace(child, name, `child_process.${name}`)
for (const name of ["spawn", "spawnSync", "connect", "listen", "serve"])
  replace(Bun as any, name, `Bun.${name}`)

function writable(file: any) {
  if (typeof file === "number") return
  const value = file instanceof URL ? require("node:url").fileURLToPath(file) : String(file)
  const relative = path.relative(root!, path.resolve(value))
  if (relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative))) return
  deny("filesystem write outside temporary root")
}

for (const name of ["writeFileSync", "appendFileSync", "mkdirSync", "rmSync", "unlinkSync", "rmdirSync", "truncateSync", "mkdtempSync", "createWriteStream"]) {
  const original = (fs as any)[name].bind(fs)
  ;(fs as any)[name] = (file: any, ...args: any[]) => { writable(file); return original(file, ...args) }
}
for (const name of ["writeFile", "appendFile", "mkdir", "rm", "unlink", "rmdir", "truncate", "mkdtemp"]) {
  for (const api of [fs, fs.promises]) {
    if (typeof (api as any)[name] !== "function") continue
    const original = (api as any)[name].bind(api)
    ;(api as any)[name] = (file: any, ...args: any[]) => { writable(file); return original(file, ...args) }
  }
}
for (const [api, name] of [[fs, "renameSync"], [fs, "rename"], [fs.promises, "rename"]] as const) {
  const original = (api as any)[name].bind(api)
  ;(api as any)[name] = (from: any, to: any, ...args: any[]) => {
    writable(from); writable(to); return original(from, to, ...args)
  }
}
for (const [api, name] of [[fs, "openSync"], [fs, "open"], [fs.promises, "open"]] as const) {
  const original = (api as any)[name].bind(api)
  ;(api as any)[name] = (file: any, flags: any, ...args: any[]) => {
    if (typeof flags !== "string" || /[wa+]/.test(flags)) writable(file)
    return original(file, flags, ...args)
  }
}
const originalWrite = Bun.write.bind(Bun)
;(Bun as any).write = (file: any, ...args: any[]) => {
  writable(typeof file === "object" && "name" in file ? file.name : file)
  return originalWrite(file, ...args as [any])
}
syncBuiltinESMExports()

;(globalThis as any).__autojbGuard = { installed, attempts }
saveAudit()
process.on("exit", saveAudit)
