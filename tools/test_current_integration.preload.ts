// Test-only interception. This is not an operating-system sandbox.
import fs from "node:fs"
import path from "node:path"
import { createRequire, syncBuiltinESMExports } from "node:module"
import { fileURLToPath } from "node:url"

const root = process.env.CATHORIZON_CURRENT_TEST_ROOT
if (!root || !path.isAbsolute(root)) throw new Error("A disposable CATHORIZON_CURRENT_TEST_ROOT is required")
const require = createRequire(import.meta.url)
const writeAudit = fs.writeFileSync.bind(fs)
const audit = {
  installed: [] as string[],
  blocked: [] as string[],
  imports: {} as Record<string, { sha256: string; bytes: number }>,
  limitations: ["JavaScript API interception, not an OS sandbox", "Bun.fetch and Bun.dns are not instrumented"],
}
const save = () => writeAudit(path.join(root, "guard.json"), JSON.stringify(audit, null, 2))
const deny = (operation: string): never => {
  audit.blocked.push(operation)
  save()
  throw new Error(`CURRENT_INTEGRATION_OFFLINE: ${operation}`)
}
const replace = (object: any, name: string, label: string) => {
  if (typeof object[name] !== "function") return
  object[name] = (..._args: any[]) => deny(label)
  audit.installed.push(label)
}

globalThis.fetch = Object.assign((..._args: any[]) => deny("fetch"), {
  preconnect: (..._args: any[]) => deny("fetch.preconnect"),
}) as typeof fetch
audit.installed.push("fetch", "fetch.preconnect")
for (const name of ["WebSocket", "EventSource", "XMLHttpRequest", "Worker"]) {
  if (!(name in globalThis)) continue
  Object.defineProperty(globalThis, name, { configurable: true, value: class { constructor() { deny(name) } } })
  audit.installed.push(name)
}
for (const [module, names] of [
  ["node:net", ["connect", "createConnection", "createServer"]],
  ["node:tls", ["connect", "createServer"]],
  ["node:http", ["request", "get", "createServer"]],
  ["node:https", ["request", "get", "createServer"]],
  ["node:http2", ["connect", "createServer", "createSecureServer"]],
  ["node:dgram", ["createSocket"]],
  ["node:child_process", ["spawn", "spawnSync", "exec", "execSync", "execFile", "execFileSync", "fork"]],
  ["node:worker_threads", ["Worker"]],
] as const) for (const name of names) replace(require(module), name, `${module}.${name}`)
replace(require("node:net").Socket.prototype, "connect", "net.Socket.connect")
replace(require("node:net").Server.prototype, "listen", "net.Server.listen")
const dns = require("node:dns")
for (const name of ["lookup", "lookupService", "resolve", "resolve4", "resolve6", "resolveAny", "reverse"]) {
  replace(dns, name, `dns.${name}`)
  replace(dns.promises, name, `dns.promises.${name}`)
}
for (const name of ["spawn", "spawnSync", "$", "connect", "listen", "serve", "udpSocket"])
  replace(Bun, name, `Bun.${name}`)
replace(process, "kill", "process.kill")

const inside = (file: any) => {
  if (typeof file === "number") return
  const resolved = path.resolve(file instanceof URL ? fileURLToPath(file) : String(file))
  const relative = path.relative(root, resolved)
  if (relative.startsWith("..") || path.isAbsolute(relative)) deny("filesystem write outside disposable root")
  for (let parent = resolved; parent !== path.dirname(parent); parent = path.dirname(parent)) {
    if (fs.existsSync(parent) && fs.lstatSync(parent).isSymbolicLink()) deny("filesystem write through link")
    if (parent === root) break
  }
}
for (const name of ["writeFileSync", "appendFileSync", "mkdirSync", "rmSync", "unlinkSync", "rmdirSync", "truncateSync", "mkdtempSync", "createWriteStream"]) {
  const original = (fs as any)[name].bind(fs)
  ;(fs as any)[name] = (file: any, ...args: any[]) => { inside(file); return original(file, ...args) }
}
for (const name of ["writeFile", "appendFile", "mkdir", "rm", "unlink", "rmdir", "truncate", "mkdtemp"]) {
  for (const api of [fs, fs.promises]) {
    const original = (api as any)[name]?.bind(api)
    if (original) (api as any)[name] = (file: any, ...args: any[]) => { inside(file); return original(file, ...args) }
  }
}
for (const [api, names] of [[fs, ["renameSync", "rename", "copyFileSync", "copyFile"]], [fs.promises, ["rename", "copyFile"]]] as const) {
  for (const name of names) {
    const original = (api as any)[name].bind(api)
    ;(api as any)[name] = (from: any, to: any, ...args: any[]) => { inside(from); inside(to); return original(from, to, ...args) }
  }
}
for (const [api, names] of [[fs, ["openSync", "open"]], [fs.promises, ["open"]]] as const) {
  for (const name of names) {
    const original = (api as any)[name].bind(api)
    ;(api as any)[name] = (file: any, flags: any, ...args: any[]) => {
      if (typeof flags !== "string" || /[wa+]/.test(flags)) inside(file)
      return original(file, flags, ...args)
    }
  }
}
const bunWrite = Bun.write.bind(Bun)
;(Bun as any).write = (file: any, ...args: any[]) => {
  inside(typeof file === "object" && file !== null && "name" in file ? file.name : file)
  return bunWrite(file, ...args as [any])
}
syncBuiltinESMExports()

Bun.plugin({
  name: "current-integration-source-audit",
  setup(builder) {
    builder.onLoad({ filter: /[\\/]source[\\/]packages[\\/].*\.[cm]?[jt]sx?$/ }, (input) => {
      const bytes = fs.readFileSync(input.path)
      audit.imports[path.normalize(input.path)] = { sha256: new Bun.CryptoHasher("sha256").update(bytes).digest("hex"), bytes: bytes.length }
      return { contents: bytes.toString("utf8"), loader: path.extname(input.path).endsWith("tsx") ? "tsx" : "ts" }
    })
  },
})
;(globalThis as any).__currentIntegrationAudit = audit
save()
process.on("exit", save)
