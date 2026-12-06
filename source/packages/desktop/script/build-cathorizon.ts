#!/usr/bin/env bun
import { $ } from "bun"
import { existsSync } from "node:fs"
import { copyFile, cp, mkdir } from "node:fs/promises"
import path from "node:path"
import { verifyBundles } from "./verify-bundles"

// Build only with the CLI compiled from this checkout. The upstream desktop
// builder can fetch a published CLI; this entry deliberately requires its input.
const desktop = path.resolve(import.meta.dirname, "..")
const input = process.argv[2]
if (!input) throw new Error("Pass the source-built CLI package directory")
const cli = path.resolve(input)
const manifest = await Bun.file(path.join(cli, "package.json")).json()
if (manifest.version !== process.env.OPENCODE_VERSION)
  throw new Error(`CLI version ${manifest.version} does not match OPENCODE_VERSION ${process.env.OPENCODE_VERSION}`)
if (manifest.os?.[0] !== process.platform || manifest.cpu?.[0] !== process.arch)
  throw new Error("The source-built CLI must match this desktop's platform and architecture")

process.chdir(desktop)
const marker = path.join(desktop, ".cathorizon-desktop-owned")
const resources = path.join(desktop, "resources")
const out = path.join(desktop, "out")
const hasMarker = await Bun.file(marker).exists()
for (const directory of [resources, out]) {
  if (!hasMarker && existsSync(directory))
    throw new Error(`Refusing to replace an existing unowned output: ${directory}`)
}
await Bun.write(marker, "Outputs owned by script/build-cathorizon.ts\n")
await mkdir(resources, { recursive: true })
const channel = process.env.OPENCODE_CHANNEL
const icons = channel === "beta" || channel === "prod" ? channel : "dev"
await cp(path.join(desktop, "icons", icons), path.join(resources, "icons"), { recursive: true })
await copyFile(
  path.join(cli, "bin", process.platform === "win32" ? "opencode.exe" : "opencode"),
  path.join(resources, process.platform === "win32" ? "opencode-cli.exe" : "opencode-cli"),
)
await Bun.write(path.join(resources, "opencode-cli.version"), manifest.version)
await $`bun run script/copy-metainfo.ts`
await $`bun node_modules/electron-vite/bin/electron-vite.js build`
await verifyBundles(out)
console.log(`CatHorizon desktop bundles: ${out}`)
