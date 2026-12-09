// Inspect resolution and package metadata only. Never load application or dependency code.
const { createHash } = require("node:crypto")
const fs = require("node:fs")
const { createRequire } = require("node:module")
const path = require("node:path")

const root = path.resolve(__dirname, "..")
const source = path.join(root, "source")
const args = process.argv.slice(2)
if (args.length && (args.length !== 2 || args[0] !== "--report")) {
  throw new Error("Usage: node tools/check_current_dependency_resolution.cjs [--report NEW_PATH]")
}
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex")
const rootPackage = JSON.parse(fs.readFileSync(path.join(source, "package.json"), "utf8"))
const pluginPackage = JSON.parse(fs.readFileSync(path.join(source, "packages/plugin/package.json"), "utf8"))
const expectedEffect = rootPackage.workspaces.catalog.effect
const expectedProvider = pluginPackage.dependencies["@ai-sdk/provider"]
const lock = fs.readFileSync(path.join(source, "bun.lock"))
const lockedProvider = lock.toString("utf8").match(/"packages\/plugin"\s*:\s*\{[\s\S]*?"@ai-sdk\/provider"\s*:\s*"([^"]+)"/)?.[1]
const resolutions = []
const failures = []

function inspect(owner, specifier, expectedName, expectedVersion) {
  try {
    const request = createRequire(path.join(source, "packages", owner, "package.json"))
    const entry = fs.realpathSync(request.resolve(specifier))
    let directory = path.dirname(entry)
    let metadata
    let packagePath
    while (directory !== path.dirname(directory)) {
      const candidate = path.join(directory, "package.json")
      if (fs.existsSync(candidate)) {
        const value = JSON.parse(fs.readFileSync(candidate, "utf8"))
        if (value.name === expectedName) {
          metadata = value
          packagePath = fs.realpathSync(candidate)
          break
        }
      }
      directory = path.dirname(directory)
    }
    if (!metadata) throw new Error("Resolved entry has no matching package metadata")
    const row = { owner, specifier, entry, packagePath, version: metadata.version,
      entrySha256: digest(fs.readFileSync(entry)), expectedVersion, passed: metadata.version === expectedVersion }
    if (expectedName === "@opencode/plugin") {
      row.workspaceIdentity = packagePath === fs.realpathSync(path.join(source, "packages/plugin/package.json"))
      row.passed = row.passed && row.workspaceIdentity
    }
    resolutions.push(row)
    if (!row.passed) failures.push(`${owner}: ${specifier} resolves ${metadata.version}; expected ${expectedVersion}`)
  } catch (error) {
    resolutions.push({ owner, specifier, passed: false, error: error.message })
    failures.push(`${owner}: ${specifier}: ${error.message}`)
  }
}

for (const owner of ["ai", "core", "cli", "plugin"]) inspect(owner, "effect", "effect", expectedEffect)
for (const owner of ["core", "plugin"]) inspect(owner, "@ai-sdk/provider", "@ai-sdk/provider", expectedProvider)
for (const owner of ["core", "cli"]) inspect(owner, "@opencode/plugin/effect", "@opencode/plugin", pluginPackage.version)
const effects = resolutions.filter((row) => row.specifier === "effect")
const providers = resolutions.filter((row) => row.specifier === "@ai-sdk/provider")
const effectIdentity = effects.every((row) => row.passed) && new Set(effects.map((row) => row.packagePath)).size === 1
const providerIdentity = providers.every((row) => row.passed) && new Set(providers.map((row) => row.packagePath)).size === 1
if (!effectIdentity) failures.push("Effect package identity differs between first-party owners")
if (!providerIdentity) failures.push("Provider package identity differs between Core and plugin")
if (lockedProvider !== expectedProvider || expectedProvider !== "3.0.19") failures.push("Plugin lock and manifest require @ai-sdk/provider 3.0.19")
const report = {
  success: failures.length === 0,
  scope: "Read-only resolver/package metadata checks; no application or dependency module executed",
  runtime: { node: process.version, bun: process.versions.bun ?? null },
  lockSha256: digest(lock), expectedProvider, lockedProvider, expectedEffect,
  effectSharedIdentity: effectIdentity, providerSharedIdentity: providerIdentity,
  resolutions, failures, dependenciesInstalled: false, productStarted: false, networkAccessed: false,
}
if (args.length) fs.writeFileSync(path.resolve(args[1]), JSON.stringify(report, null, 2) + "\n", { flag: "wx" })
console.log(JSON.stringify(report, null, 2))
process.exitCode = report.success ? 0 : 1
