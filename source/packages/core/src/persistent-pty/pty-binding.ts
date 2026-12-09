import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { createRequire } from "node:module"

// Source runs resolve the locked helper locally. The CLI builder replaces this
// module with a verified embedded file for its selected compilation target.
const requireCore = createRequire(import.meta.url)
const requirePty = createRequire(requireCore.resolve("@opencode/pty/package.json"))
const platform = process.platform
const architecture = process.arch
const supported = ["win32", "darwin", "linux"].includes(platform) && ["x64", "arm64"].includes(architecture)

function resolveAsset() {
  if (!supported) return undefined
  const report = platform === "linux" ? process.report.getReport() as { header?: { glibcVersionRuntime?: string } } : undefined
  const libc = platform === "linux" ? `-${report?.header?.glibcVersionRuntime ? "gnu" : "musl"}` : ""
  const name = `@opencode/pty-${platform}-${architecture}${libc}`
  const file = requirePty.resolve(`${name}/bin/${platform === "win32" ? "opencode-pty.exe" : "opencode-pty"}`)
  const metadata = JSON.parse(readFileSync(requirePty.resolve(`${name}/package.json`), "utf8")) as { version: string }
  return { path: file, version: metadata.version, sha256: createHash("sha256").update(readFileSync(file)).digest("hex") }
}

export default resolveAsset()
