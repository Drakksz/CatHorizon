// Compile only the Photon fixture and the exact product worker entry.
import { createHash } from "node:crypto"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { createRequire } from "node:module"
import path from "node:path"
import type { BunPlugin } from "bun"

if (Bun.version !== "1.4.4") throw new Error("Bun 1.4.4 required")
const root = path.resolve(import.meta.dirname, "..")
const output = process.argv[2]
if (!output || !path.basename(output).startsWith("cathorizon-photon-")) throw new Error("Pass a new cathorizon-photon-* output directory")
await mkdir(output, { recursive: false })
const requireCore = createRequire(path.join(root, "source/packages/core/package.json"))
const inputs = new Map<string, string>()
const plugin: BunPlugin = {
  name: "isolated-photon-contract",
  setup(build) {
    build.onResolve({ filter: /^effect$/ }, () => ({ path: requireCore.resolve("effect") }))
    build.onLoad({ filter: /[/\\]core[/\\]src[/\\]image\.ts$/ }, async ({ path: filename }) => {
      const original = await readFile(filename, "utf8")
      const errors = original.slice(original.indexOf("export class ResizerUnavailableError"), original.indexOf("export type Limits"))
      if (!errors.includes("export class DecodeError") || !errors.includes("export class SizeError")) throw new Error("Image error source boundary changed")
      // Keep the exact error definitions while excluding unrelated service imports.
      return { contents: 'import { Schema } from "effect"\n' + errors, loader: "ts" }
    })
    build.onLoad({ filter: /\.[cm]?[jt]s$/ }, async ({ path: filename }) => {
      const relative = path.relative(root, filename).replaceAll("\\", "/")
      if (relative.startsWith("source/packages/") || relative.startsWith("tools/check_current_photon")) {
        inputs.set(relative, createHash("sha256").update(await readFile(filename)).digest("hex"))
      }
    })
  },
}
const result = await Bun.build({
  root: path.join(root, "source"),
  entrypoints: [path.join(root, "tools/check_current_photon.runtime.ts"), path.join(root, "source/packages/cli/src/photon-worker.ts")],
  tsconfig: path.join(root, "source/packages/cli/tsconfig.json"),
  plugins: [plugin], format: "esm", splitting: true, bytecode: true, minify: true, sourcemap: "inline",
  define: { OPENCODE_PHOTON_WORKER_PATH: JSON.stringify("./packages/cli/src/photon-worker.js") },
  compile: { target: "bun-windows-x64", outfile: path.join(output, "photon-contract.exe"), autoloadBunfig: false, autoloadDotenv: false, autoloadTsconfig: false, autoloadPackageJson: false },
})
const report = {
  success: result.success, bun: Bun.version,
  inputs: [...inputs].map(([path, sha256]) => ({ path, sha256 })),
  flags: { root: "source", workerPath: "./packages/cli/src/photon-worker.js", format: "esm", splitting: true, bytecode: true },
  fixtureAdaptation: "Exact product image error classes retained without unrelated application service imports",
  logs: result.logs.map((log) => ({ level: log.level, message: log.message })),
}
await writeFile(path.join(output, "compile.json"), JSON.stringify(report, null, 2) + "\n", { flag: "wx" })
if (!result.success) throw new Error(JSON.stringify(report.logs))
console.log(JSON.stringify({ success: true, inputs: inputs.size }))
