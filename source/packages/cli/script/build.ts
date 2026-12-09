#!/usr/bin/env bun

import { $ } from "bun"
import { createHash } from "node:crypto"
import { brotliDecompressSync } from "node:zlib"
import { mkdir, realpath, rm } from "fs/promises"
import path from "path"
import { Script } from "@opencode/script"
import { embed } from "@opencode/script/highlights"
import { createSolidTransformPlugin } from "@opentui/solid/bun-plugin"
import type { BunPlugin } from "bun"
import pkg from "../package.json"
import { discoverPluginRuntimeSpecifiers, pluginRuntimeLoaderCode } from "@opencode/plugin/runtime-modules"
import { buildAppArchive } from "./app-assets"
import { verifyArtifact, verifySimulationGraph } from "./verify-artifact"
import { resolveOpencodePty } from "./opencode-pty"
import { NativeArch } from "../../../script/native-arch"
import { bundledModelsSnapshot, modelsSnapshotPlugin } from "../../core/script/models-snapshot"
import { AppArchive } from "../src/app-archive"

const dir = path.resolve(import.meta.dirname, "..")
const sourceRoot = path.resolve(dir, "../..")
const binary = "opencode"
const outdir = path.resolve(
  dir,
  process.argv.find((arg) => arg.startsWith("--outdir="))?.slice("--outdir=".length) ?? "dist",
)
if (outdir === dir) throw new Error("--outdir must not be the package directory")
process.chdir(dir)

await rm(outdir, { recursive: true, force: true })

const singleFlag = process.argv.includes("--single")
const baselineFlag = process.argv.includes("--baseline")
const requestedTarget = process.env.OPENCODE_TARGET
const skipInstall = process.argv.includes("--skip-install")
const skipWebUi = process.argv.includes("--skip-web-ui")
const webAssets = process.argv.find((arg) => arg.startsWith("--web-assets="))?.slice("--web-assets=".length) ?? "source"
if (webAssets !== "source" && webAssets !== "v5") throw new Error(`Unknown --web-assets variant: ${webAssets}`)
const solidPlugin = createSolidTransformPlugin()
// These recovered files already contain the OpenTUI JSX transform. Loading
// them as TypeScript preserves that output instead of transforming it twice.
const currentIntegration = await Bun.file(path.join(sourceRoot, "packages/v5-recovery/current-integration.json")).json()
const transformedSources = new Set<string>(currentIntegration.transformed_jsx_files)
const restoredJsxSources = new Map([
  [
    "packages/cli/src/services/update-preflight.tsx",
    "Restore the editable CatHorizon TSX implementation; Solid transforms its 22 JSX nodes during this build.",
  ],
])
for (const relative of restoredJsxSources.keys()) {
  if (!transformedSources.delete(relative)) throw new Error(`Expected transformed JSX source is missing: ${relative}`)
}
const sourceInputs = new Map<string, { sha256: string; bytes: number }>()
const documentationInputs = new Map<string, { sha256: string; bytes: number }>()
async function recordSource(relative: string) {
  const bytes = await Bun.file(path.join(sourceRoot, relative)).bytes()
  const record = { sha256: createHash("sha256").update(bytes).digest("hex"), bytes: bytes.length }
  const previous = sourceInputs.get(relative)
  if (previous && previous.sha256 !== record.sha256) throw new Error(`Source changed while collecting inputs: ${relative}`)
  sourceInputs.set(relative, record)
  return { bytes, record }
}
// Builder configuration and text inputs also affect the executable, even when
// they do not pass through the JavaScript module loader.
for (const relative of [
  "VERSION", "package.json", "bun.lock",
  "packages/cli/script/build.ts", "packages/cli/script/opencode-pty.ts",
  "packages/cli/script/app-assets.ts", "packages/cli/script/v5-web-assets.ts",
  "packages/core/script/models-snapshot.ts", "packages/core/src/models-dev/snapshot.txt",
  "packages/v5-recovery/current-integration.json", "packages/v5-web/provenance.json",
  "script/native-arch.ts",
]) await recordSource(relative)
for (const pattern of ["packages/*/package.json", "packages/plugins/*/package.json", "packages/data/*/package.json"])
  for await (const relative of new Bun.Glob(pattern).scan({ cwd: sourceRoot })) await recordSource(relative.replaceAll("\\", "/"))
const recoveredSourcePlugin: BunPlugin = {
  name: "cathorizon-current-source-representation",
  setup(build) {
    build.onLoad({ filter: /(?:\.[cm]?[jt]sx?|\.(?:txt|md|wasm|bin|json))$/ }, async ({ path: filename }) => {
      const canonical = await realpath(filename)
      const relative = path.relative(sourceRoot, canonical).replaceAll("\\", "/")
      // This generated container is checked separately against the exact
      // decompressed web inputs; it is intentionally absent from the Source ZIP.
      if (relative === "packages/cli/.cache/bun-app-archive.bin") return
      if (relative.startsWith("packages/") || /httpApi(?:Scalar|Swagger)\.js$/.test(relative)) {
        const { bytes, record } = relative.startsWith("packages/")
          ? await recordSource(relative)
          : await (async () => {
              const bytes = await Bun.file(canonical).bytes()
              return { bytes, record: { sha256: createHash("sha256").update(bytes).digest("hex"), bytes: bytes.length } }
            })()
        if (!relative.startsWith("packages/")) {
          if (bytes.length < 1_000_000 || Buffer.from(bytes).includes(Buffer.from("Scalar/Swagger UI assets are not bundled")))
            throw new Error(`Incomplete documentation asset: ${relative}`)
          documentationInputs.set(path.basename(relative), record)
        }
        if (transformedSources.has(relative)) return { contents: Buffer.from(bytes).toString("utf8"), loader: "ts" }
      }
    })
  },
}
const highlights = Script.preview ? undefined : embed(process.env.OPENCODE_RELEASE_NOTES)
const releaseAssets = new Map<string, Promise<Map<string, string>>>()
const modelsSnapshotText = await bundledModelsSnapshot()
if (webAssets === "v5" && createHash("sha256").update(modelsSnapshotText).digest("hex") !== sourceInputs.get("packages/core/src/models-dev/snapshot.txt")?.sha256)
  throw new Error("The V5 build requires its model snapshot to match the source distribution")
const modelsSnapshot = modelsSnapshotPlugin(modelsSnapshotText)

const allTargets: {
  os: string
  arch: "arm64" | "x64"
  abi?: "musl"
  avx2?: false
}[] = [
  { os: "linux", arch: "arm64" },
  { os: "linux", arch: "x64" },
  { os: "linux", arch: "x64", avx2: false },
  { os: "linux", arch: "arm64", abi: "musl" },
  { os: "linux", arch: "x64", abi: "musl" },
  { os: "linux", arch: "x64", abi: "musl", avx2: false },
  { os: "darwin", arch: "arm64" },
  { os: "darwin", arch: "x64" },
  { os: "darwin", arch: "x64", avx2: false },
  { os: "win32", arch: "arm64" },
  { os: "win32", arch: "x64" },
  { os: "win32", arch: "x64", avx2: false },
]

const targets =
  requestedTarget !== undefined
    ? allTargets.filter((item) => targetName(item) === `${binary}-${requestedTarget}`)
    : singleFlag
      ? allTargets.filter((item) => {
          if (item.os !== process.platform || item.arch !== process.arch) return false
          if (item.avx2 === false) return baselineFlag
          return item.abi === undefined
        })
      : allTargets
if (!targets.length) throw new Error(`Unknown build target: ${requestedTarget}`)

// Bun 1.4.4 skips native packages for the other libc by default, but the musl targets need them.
if (!skipInstall)
  await $`bun install --os="*" --cpu="*" --libc="*" @opentui/core@${pkg.dependencies["@opentui/core"]} @opencode/pty@${pkg.dependencies["@opencode/pty"]}`
const appArchive = path.join(dir, ".cache", "bun-app-archive.bin")
const archiveBytes = await buildAppArchive(Script.channel, Script.version, { skipBuild: skipWebUi, variant: webAssets })
const archiveSha256 = createHash("sha256").update(archiveBytes).digest("hex")
const webInputs = webAssets === "v5" ? Object.entries(AppArchive.decode(archiveBytes)).map(([relative, compressed]) => {
  const bytes = brotliDecompressSync(compressed)
  return { path: `packages/v5-web/assets/${relative}`, sha256: createHash("sha256").update(bytes).digest("hex"), bytes: bytes.length }
}) : []
await Bun.write(appArchive, archiveBytes)
const appAssetsPlugin: BunPlugin = {
  name: "opencode-app-assets",
  setup(build) {
    build.onResolve({ filter: /^virtual:opencode-app-assets$/ }, () => ({
      path: "opencode-app-assets",
      namespace: "opencode",
    }))
    build.onLoad({ filter: /^opencode-app-assets$/, namespace: "opencode" }, () => ({
      loader: "js",
      // Embedded as a file, not a string: its bytes go into the executable once and unencoded.
      contents: `import { readFileSync } from "node:fs"
import archive from ${JSON.stringify(appArchive.replaceAll("\\", "/"))} with { type: "file" }
export default () => readFileSync(archive)`,
    }))
  },
}
const pluginRuntimeEntries = discoverPluginRuntimeSpecifiers()
const pluginRuntimeModulesSource = [
  "export const resolveHostPackageRoots = () => []",
  "const modules = {",
  ...[...pluginRuntimeEntries.keys()].map(
    (specifier) => `  ${JSON.stringify(specifier)}: ${pluginRuntimeLoaderCode(specifier, pluginRuntimeEntries)},`,
  ),
  "}",
  "export const loadRuntimeModules = () => modules",
].join("\n")
const pluginRuntimePlugin: BunPlugin = {
  name: "opencode-plugin-runtime",
  setup(build) {
    build.onLoad({ filter: /plugin[/\\]src[/\\]runtime-modules\.ts$/ }, () => ({
      contents: pluginRuntimeModulesSource,
      loader: "ts",
    }))
  },
}
// Bun drops `export * from "ws"` in this sideEffects-free module, leaving NodeWS.WebSocketServer undefined and
// failing every WebSocket upgrade in the compiled binary. Bun's built-in ws has no PerMessageDeflate.
const wsReexportPlugin: BunPlugin = {
  name: "ws-named-reexports",
  setup(build) {
    build.onLoad({ filter: /platform-node-shared[/\\]dist[/\\]NodeWS\.js$/ }, () => ({
      contents:
        'export { createWebSocketStream, extension, Receiver, Sender, subprotocol, WebSocket, WebSocketServer } from "ws"',
      loader: "js",
    }))
  },
}

for (const item of targets) {
  const opencodePty = await resolveOpencodePty({
    platform: item.os,
    arch: item.arch,
    ...(item.os === "linux" ? { libc: item.abi ?? "glibc" } : {}),
  })
  const opencodePtyPlugin: BunPlugin = {
    name: "opencode-pty-binary",
    setup(build) {
      build.onLoad({ filter: /persistent-pty[/\\]pty-binding\.ts$/ }, () => ({
        loader: "js",
        contents: opencodePty
          ? `import file from ${JSON.stringify(opencodePty.source)} with { type: "file" }
export default { path: file, version: ${JSON.stringify(opencodePty.version)}, sha256: ${JSON.stringify(opencodePty.sha256)} }`
          : "export default undefined",
      }))
    },
  }
  const simulationInputs = new Set<string>()
  const simulationGraphPlugin: BunPlugin = {
    name: "opencode-simulation-graph",
    setup(build) {
      build.onLoad(
        {
          filter:
            /(packages[/\\]simulation|@opencode[/\\]simulation)[/\\]src[/\\](frontend[/\\](simulation|server)|control-server)\.ts$/,
        },
        (args) => void simulationInputs.add(args.path),
      )
    },
  }
  const parcelWatcherPackage = `@parcel/watcher-${item.os}-${item.arch}${item.os === "linux" ? `-${item.abi ?? "glibc"}` : ""}`
  const parcelWatcherPlugin: BunPlugin = {
    name: "parcel-watcher-binding",
    setup(build) {
      build.onLoad({ filter: /filesystem[/\\]watcher-binding\.ts$/ }, () => ({
        contents: `export default () => require(${JSON.stringify(parcelWatcherPackage)})`,
        loader: "js",
      }))
    },
  }
  const target = targetName(item)
  const name = target.replace(binary, "cli")
  const executablePath = await compileExecutable(item)
  console.log(`building ${name}`)
  const result = await Bun.build({
    root: sourceRoot,
    entrypoints: ["./src/index.ts", "./src/photon-worker.ts"],
    tsconfig: "./tsconfig.json",
    plugins: [
      appAssetsPlugin,
      recoveredSourcePlugin,
      solidPlugin,
      parcelWatcherPlugin,
      opencodePtyPlugin,
      pluginRuntimePlugin,
      wsReexportPlugin,
      simulationGraphPlugin,
      modelsSnapshot,
    ],
    external: ["node-gyp"],
    format: "esm",
    minify: true,
    bytecode: true,
    sourcemap:
      process.env.LARPCODE_RELEASE === "1"
        ? "none"
        : Script.channel === "dev" || Script.channel === "local"
          ? "inline"
          : "none",
    splitting: true,
    compile: {
      autoloadBunfig: false,
      autoloadDotenv: false,
      autoloadTsconfig: true,
      autoloadPackageJson: true,
      target: target.replace(binary, "bun") as Bun.Build.CompileTarget,
      ...(executablePath ? { executablePath } : {}),
      outfile: path.join(outdir, name, "bin", binary),
      execArgv: [
        "--smol",
        `--user-agent=larpcode/${Script.channel}/${Script.version}/cli`,
        "--use-system-ca",
        "--no-warnings",
        "--",
      ],
      windows: {
        icon: path.resolve(import.meta.dirname, "../../../../assets/cathorizon.ico"),
        title: "CatHorizon CLI",
        publisher: "CatHorizon",
        version: Script.version.replace(/[-+].*$/, ""),
        description: "CatHorizon command-line engine",
      },
    },
    define: {
      OPENCODE_VERSION: `'${Script.version}'`,
      OPENCODE_CLI_NAME: "'cathorizon'",
      OPENCODE_PHOTON_WORKER_PATH: JSON.stringify("./packages/cli/src/photon-worker.js"),
      ...(process.env.LARPCODE_CLI_DISTRIBUTION === "1"
        ? { LARPCODE_CLI_DISTRIBUTION: "'1'" }
        : process.env.LARPCODE_DESKTOP_DISTRIBUTION === "1"
          ? { LARPCODE_DESKTOP_DISTRIBUTION: "'1'" }
          : {}),
      OPENCODE_CHANNEL: `'${Script.channel}'`,
      OPENCODE_ARTIFACT: `'cli'`,
      ...(highlights ? { OPENCODE_RELEASE_HIGHLIGHTS: JSON.stringify(highlights) } : {}),
      OPENCODE_LIBC: item.os === "linux" ? `'${item.abi ?? "glibc"}'` : "undefined",
      // FFF_LIBC selects the fff native lib variant: "musl" or "gnu".
      FFF_LIBC: item.os === "linux" ? `'${item.abi ?? "gnu"}'` : "undefined",
      ...(item.os === "linux" ? { "process.env.OPENTUI_LIBC": JSON.stringify(item.abi ?? "glibc") } : {}),
    },
  })

  if (!result.success) {
    for (const log of result.logs) console.error(log)
    process.exit(1)
  }
  verifySimulationGraph(simulationInputs)
  for (const [relative, record] of sourceInputs) {
    const actual = createHash("sha256").update(await Bun.file(path.join(sourceRoot, relative)).bytes()).digest("hex")
    if (actual !== record.sha256) throw new Error(`Source changed during compilation: ${relative}`)
  }
  for (const record of webInputs) {
    const actual = createHash("sha256").update(await Bun.file(path.join(sourceRoot, record.path)).bytes()).digest("hex")
    if (actual !== record.sha256) throw new Error(`Web source differs from the compiled archive: ${record.path}`)
  }
  if (createHash("sha256").update(await Bun.file(appArchive).bytes()).digest("hex") !== archiveSha256)
    throw new Error("Web archive changed during compilation")
  if (!documentationInputs.has("httpApiScalar.js") || !documentationInputs.has("httpApiSwagger.js"))
    throw new Error("The complete Scalar and Swagger assets were not observed by the bundler")
  const enginePath = path.join(outdir, name, "bin", item.os === "win32" ? `${binary}.exe` : binary)
  await NativeArch.verify(enginePath, item.arch)
  const engineHash = createHash("sha256")
  let engineBytes = 0
  for await (const chunk of Bun.file(enginePath).stream()) { engineHash.update(chunk); engineBytes += chunk.length }
  await Bun.write(path.join(outdir, name, "cathorizon-source-inputs.json"), JSON.stringify({
    schema_version: 1,
    version: Script.version,
    source_root: "source",
    variant: webAssets,
    engine: { sha256: engineHash.digest("hex"), bytes: engineBytes },
    recovered_transformed_jsx_files: currentIntegration.transformed_jsx_files.toSorted(),
    transformed_jsx_files: [...transformedSources].sort(),
    restored_jsx_sources: [...restoredJsxSources].map(([path, reason]) => ({ path, reason })),
    photon_worker: "./packages/cli/src/photon-worker.js",
    source_inputs: [...sourceInputs].sort(([a], [b]) => a.localeCompare(b)).map(([path, record]) => ({ path, ...record })),
    web_inputs: webInputs.toSorted((a, b) => a.path.localeCompare(b.path)),
    web_archive: { sha256: archiveSha256, bytes: archiveBytes.length },
    complete_documentation_assets: Object.fromEntries(documentationInputs),
    runtime_parity_verified: false,
  }, null, 2) + "\n")

  await Bun.write(
    path.join(outdir, name, "package.json"),
    JSON.stringify(
      {
        name: `@opencode/${name}`,
        version: Script.version,
        license: "MIT",
        repository: { type: "git", url: "git+https://github.com/anomalyco/opencode.git" },
        os: [item.os],
        cpu: [item.arch],
      },
      null,
      2,
    ),
  )
  await verifyArtifact(path.join(outdir, name))
}

async function compileExecutable(item: (typeof allTargets)[number]) {
  const release = process.env.BUN_COMPILE_RELEASE
  if (!release) return

  const platform = item.os === "win32" ? "windows" : item.os
  const name = [
    "bun",
    platform,
    item.arch === "arm64" ? "aarch64" : item.arch,
    item.abi,
    item.avx2 === false ? "baseline" : undefined,
  ]
    .filter(Boolean)
    .join("-")
  const cache = path.join(outdir, ".bun", release)
  const executable = path.join(cache, name, item.os === "win32" ? "bun.exe" : "bun")
  if (await Bun.file(executable).exists()) return executable

  await mkdir(cache, { recursive: true })
  const archive = path.join(cache, `${name}.zip`)
  const assets = await compileReleaseAssets(release)
  const url = assets.get(`${name}.zip`)
  if (!url) throw new Error(`Bun release ${release} does not include ${name}.zip`)
  const sumsUrl = assets.get("SHASUMS256.txt")
  if (!sumsUrl) throw new Error(`Bun release ${release} does not include SHASUMS256.txt`)
  const token = process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN
  const headers = { Accept: "application/octet-stream", ...(token ? { Authorization: `Bearer ${token}` } : {}) }
  const [response, sums] = await Promise.all([fetch(url, { headers }), fetch(sumsUrl, { headers })])
  if (!response.ok) throw new Error(`Failed to download ${name} from Bun release ${release}: ${response.status}`)
  if (!sums.ok) throw new Error(`Failed to download Bun release ${release} checksums: ${sums.status}`)
  const expected = (await sums.text())
    .split("\n")
    .find((line) => line.trimEnd().endsWith(`  ${name}.zip`))
    ?.split(/\s+/)[0]
  if (!expected) throw new Error(`Missing checksum for ${name}.zip in Bun release ${release}`)
  // Stream to disk instead of `Bun.write(archive, response)`: passing the Response object
  // hangs forever if it gets GC'd mid-download (https://github.com/oven-sh/bun/issues/40278).
  const hash = createHash("sha256")
  const sink = Bun.file(archive).writer()
  for await (const chunk of response.body!) {
    hash.update(chunk)
    await sink.write(chunk)
  }
  await sink.end()
  if (hash.digest("hex") !== expected) {
    await rm(archive)
    throw new Error(`Checksum mismatch for ${name}.zip in Bun release ${release}`)
  }
  await $`unzip -oq ${archive} -d ${cache}`
  await rm(archive)
  return executable
}

function compileReleaseAssets(release: string) {
  const existing = releaseAssets.get(release)
  if (existing) return existing
  const token = process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN
  // Beta builds each CLI in its own job; authenticated requests avoid the per-IP limit on shared runners.
  const pending = fetch(`https://api.github.com/repos/oven-sh/bun/releases/tags/${release}?cache=${Date.now()}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
    .then(async (response) => {
      if (!response.ok) throw new Error(`Failed to resolve Bun release ${release}: ${response.status}`)
      const data: unknown = await response.json()
      if (typeof data !== "object" || data === null || !("assets" in data) || !Array.isArray(data.assets)) {
        throw new Error(`Bun release ${release} returned invalid metadata`)
      }
      return new Map(
        data.assets
          .filter(
            (asset): asset is { name: string; url: string } =>
              typeof asset === "object" &&
              asset !== null &&
              "name" in asset &&
              typeof asset.name === "string" &&
              "url" in asset &&
              typeof asset.url === "string",
          )
          .map((asset) => [asset.name, asset.url]),
      )
    })
    .catch((error) => {
      releaseAssets.delete(release)
      throw error
    })
  releaseAssets.set(release, pending)
  return pending
}

function targetName(item: (typeof allTargets)[number]) {
  return [
    binary,
    item.os === "win32" ? "windows" : item.os,
    item.arch,
    item.avx2 === false ? "baseline" : undefined,
    item.abi,
  ]
    .filter(Boolean)
    .join("-")
}
