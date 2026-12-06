// Records a completed source build. This does not execute the product or package a release.
import fs from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import { execFileSync, spawnSync } from "node:child_process"

const root = path.resolve(import.meta.dirname, "..")
const project = path.dirname(root)
const resultFile = path.resolve(process.argv[2] ?? "")
const read = (file) => JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""))
const build = read(resultFile)
if (build.success !== true || build.version !== fs.readFileSync(path.join(root, "VERSION"), "utf8").trim() || build.variant !== "V5") throw new Error("Expected a successful CatHorizon source build matching VERSION")
const provenance = read(path.join(root, "packages/v5-recovery/provenance.json"))
const web = read(path.join(root, "packages/v5-web/provenance.json"))
const resources = read(path.join(root, "packages/v5-recovery/resources.json"))
const semantic = read(path.join(root, ".cathorizon-build/v5-review/semantic-comparison.json"))
const recovery = read(path.join(project, "analysis/engine-recovery.json"))
const sha = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex")
async function fileHash(file) {
  const hash = crypto.createHash("sha256")
  for await (const bytes of fs.createReadStream(file)) hash.update(bytes)
  return hash.digest("hex")
}
const git = (...args) => execFileSync("git", ["-c", "core.safecrlf=false", ...args], { cwd: root, maxBuffer: 64 * 1024 * 1024 })
const cli = build.artifacts.find((item) => item.path.endsWith("\\cathorizon.exe"))
if (!cli || (await fileHash(cli.path)).toUpperCase() !== cli.sha256 || fs.statSync(cli.path).size !== cli.bytes) throw new Error("Compiled CLI does not match its build result")
const smoke = read(path.join(path.dirname(resultFile), "cli-smoke.json"))
if (smoke.length !== 2 || smoke.some((item) => item.exitCode !== 0 || item.stderr) || smoke.find((item) => item.mode === "Version")?.stdout[0] !== `cathorizon v${build.version}`) throw new Error("Final CLI version/help smoke evidence is missing or failed")
const fd = fs.openSync(cli.path, "r")
const dos = Buffer.alloc(64)
fs.readSync(fd, dos, 0, dos.length, 0)
const pe = Buffer.alloc(26)
fs.readSync(fd, pe, 0, pe.length, dos.readUInt32LE(0x3c))
fs.closeSync(fd)
if (dos.toString("ascii", 0, 2) !== "MZ" || pe.toString("ascii", 0, 4) !== "PE\0\0" || pe.readUInt16LE(4) !== 0x8664 || pe.readUInt16LE(24) !== 0x20b) throw new Error("Expected a PE32+ AMD64 product CLI")
const files = new Set(git("ls-files", "-z", "--cached", "--others", "--exclude-standard").toString().split("\0"))
const excludedDirectories = new Set([".git", "node_modules", "target", "dist", "out", "__pycache__", ".cache", ".cathorizon-build"])
const changedTsx = semantic.filter((item) => item.path.endsWith(".tsx") && !item.equalAfterTrustedTransform).map((item) => item.path)
const manual = [...new Set([...changedTsx, "packages/tui/src/logo.ts", "packages/tui/src/context/larpcode.tsx", "packages/tui/src/util/presentation.ts", "packages/server/package.json", "bun.lock", "packages/cli/script/build.ts", "packages/cli/script/app-assets.ts", "packages/cli/script/v5-web-assets.ts"])]
const sourceOrigins = new Map(recovery.sources.filter((item) => item.public_path).map((item) => [item.public_path, item]))
const required = [...new Set([...provenance.changes.map((item) => item.path), ...resources.resources.map((item) => item.path), ...web.files.map((item) => "packages/v5-web/assets/" + item.path), ...manual, "packages/v5-web/provenance.json", "packages/v5-recovery/provenance.json", "packages/v5-recovery/resources.json", "script/smoke-v5.ps1", "script/check-v5.mjs", "LICENSE"])]
const missing = required.filter((file) => !files.has(file) || file.split("/").some((part) => excludedDirectories.has(part.toLowerCase())))
if (missing.length) throw new Error(`Essential inputs missing from source archive selection: ${missing.join(", ")}`)
for (const item of provenance.changes) {
  if (sha(fs.readFileSync(path.join(project, "recovered/engine-sources", item.recoveredPath))) !== item.recoveredSha256) throw new Error(`Recovered input changed: ${item.recoveredPath}`)
}
for (const item of web.files) {
  if (sha(fs.readFileSync(path.join(root, "packages/v5-web/assets", item.path))) !== item.sha256) throw new Error(`Versioned web asset changed: ${item.path}`)
  if (sha(fs.readFileSync(path.join(project, "recovered/engine-sources", item.sourcePath))) !== item.sourceSha256) throw new Error(`Recovered web input changed: ${item.sourcePath}`)
}
for (const item of resources.resources) {
  if (sha(fs.readFileSync(path.join(project, "recovered/engine-sources", item.recoveredPath))) !== item.sourceSha256) throw new Error(`Recovered resource changed: ${item.recoveredPath}`)
}
const bindings = ["packages/plugin/src/runtime-modules.ts", "packages/core/src/filesystem/watcher-binding.ts", "packages/core/src/persistent-pty/pty-binding.ts"]
if (git("diff", "--name-only", "--", "LICENSE", ...bindings).length) throw new Error("The public license or generated binding source was unexpectedly modified")
const integration = {
  version: build.version, upstreamVersion: provenance.upstreamVersion ?? "5.0.0", buildRevision: path.basename(path.dirname(resultFile)),
  sourceModules: provenance.changes.map((item) => ({ ...item, finalSha256: sha(fs.readFileSync(path.join(root, item.path))) })),
  manualAdaptations: manual.map((file) => {
    const origin = sourceOrigins.get(file)
    return { path: file, sha256: sha(fs.readFileSync(path.join(root, file))), recoveredPath: origin?.recovered_path, recoveredSha256: origin?.output_sha256, moduleIndex: origin?.module_index, sourceMapExecutableOffset: origin?.sourcemap_executable_offset, reason: file.endsWith(".tsx") ? "Adapted legitimate source and retained CatHorizon rebranding; transformed recovered TSX was not copied" : "Build, branding, workspace dependency or original-source layout adaptation" }
  }),
  comparison: { differingSources: 214, equalAstAfterTrustedTransform: semantic.filter((item) => item.equalAfterTrustedTransform).length, transformedTsxNotCopied: 136, transformedTsxWithManualChanges: changedTsx.length, generatedBindingsPreserved: bindings },
  sourceArchive: { requiredInputFiles: required.length, missingOrExcluded: missing, externalRecoveredTreeRequiredForBuild: false },
  securityDelta: {
    finding: "FIND-NATIVE-HOST",
    path: "packages/server/src/middleware/authorization.ts",
    change: "Removed only the environment/Host prefix branch that returned authorized without a credential. Standard Basic, signed session token and cookie verification remain.",
    nativeEnvironmentNoLongerAuthenticatesRequests: true,
    preservedOriginalRecovery: true,
    regressionBefore: ".cathorizon-build/v5-check-2026-12-06T16-43-49-475Z/results.json",
    regressionAfter: ".cathorizon-build/v5-check-2026-12-06T16-44-03-578Z/results.json",
    hosts: ["localhost", "127.0.0.1", "[::1]", "127.0.0.1.evil"],
    anonymousAndWrongPasswordStatus: 401,
    validBasicPairingTokenAndCookieStatus: 200,
  },
  recoveredInputsVerifiedUnchanged: provenance.changes.length + web.files.length + resources.resources.length,
  runtimeUsed: "Bun 1.4.4", referenceRuntimeObserved: "Bun 1.4.5", originalExecutableUsedAsProduct: false,
}
fs.writeFileSync(path.join(root, "packages/v5-recovery/integration.json"), JSON.stringify(integration, null, 2) + "\n")
fs.writeFileSync(path.join(root, "packages/v5-recovery/semantic-comparison.json"), JSON.stringify(semantic.map((item) => {
  const origin = sourceOrigins.get(item.path)
  return { ...item, recoveredSha256: origin?.output_sha256, publicBaseSha256: origin?.comparison.public_head_sha256, sourceMapOccurrence: origin?.sourcemap_occurrence_id }
}), null, 2) + "\n")
const evidenceRoot = path.dirname(resultFile)
let patch = git("diff", "--binary", "--", ".", ":(exclude)packages/core/src/models-dev/snapshot.txt")
for (const file of git("ls-files", "--others", "--exclude-standard").toString().split(/\r?\n/).filter(Boolean)) {
  if (file.startsWith("packages/v5-web/") || !/\.(?:ts|tsx|mjs|cjs|ps1)$/.test(file)) continue
  const diff = spawnSync("git", ["diff", "--no-index", "--", "NUL", file], { cwd: root, maxBuffer: 16 * 1024 * 1024 })
  if (diff.status !== 0 && diff.status !== 1) throw new Error(`Cannot record new source diff: ${file}`)
  patch = Buffer.concat([patch, diff.stdout])
}
const patchFile = path.join(evidenceRoot, "v5-source-modules.patch")
fs.writeFileSync(patchFile, patch)
const first = read(path.join(root, ".cathorizon-build/20261206-130204-ea2ffd/build-result.json"))
const firstCli = first.artifacts.find((item) => item.path.endsWith("\\cathorizon.exe"))
if ((await fileHash(firstCli.path)).toUpperCase() !== firstCli.sha256) throw new Error("The first known-good public-source build changed")
const firstTestsPath = path.join(root, ".cathorizon-build/v5-check-2026-12-06T16-31-05-219Z/results.json")
const tuiTestsPath = path.join(root, ".cathorizon-build/v5-check-2026-12-06T16-34-50-711Z/results.json")
const authTestsPath = path.join(root, ".cathorizon-build/v5-check-2026-12-06T16-44-03-578Z/results.json")
const successfulChecks = [...read(firstTestsPath).filter((item) => item.suite !== "tui"), ...read(tuiTestsPath), ...read(authTestsPath)]
if (successfulChecks.length !== 6 || successfulChecks.some((item) => item.exitCode !== 0 || item.timedOut)) throw new Error("The selected local validation results are incomplete or failed")
const checks = successfulChecks.map((item) => {
  const text = fs.readFileSync(item.stderr, "utf8")
  const passed = Number(text.match(/^\s*(\d+) pass\s*$/m)?.[1])
  if (!passed || !/^\s*0 fail\s*$/m.test(text)) throw new Error(`Cannot confirm successful test summary: ${item.suite}`)
  return { suite: item.suite, pass: passed, skip: Number(text.match(/^\s*(\d+) skip\s*$/m)?.[1] ?? 0), result: item.stderr }
})
const report = {
  status: "source-built-v5", version: build.version, variant: "V5", buildRevision: integration.buildRevision,
  baseSource: { repository: recovery.public_comparison.remote, commit: recovery.public_comparison.commit, license: "MIT" },
  referenceArtifact: recovery.artifact, reconstruction: "Integrated stored V5 engine sources plus readable reconstructed web deployment assets; original frontend TSX unavailable",
  artifacts: build.artifacts, buildResult: resultFile, cli: { ...cli, format: "PE32+", machine: "AMD64 / 0x8664", versionExitCode: 0, versionStdout: `cathorizon v${build.version}`, helpExitCode: 0 },
  inputs: { sourceProvenance: "source/packages/v5-recovery/provenance.json", finalIntegration: "source/packages/v5-recovery/integration.json", resourceProvenance: "source/packages/v5-recovery/resources.json", webProvenance: "source/packages/v5-web/provenance.json", webAssetFiles: web.files.length, webAssetBytes: web.files.reduce((sum, item) => sum + item.bytes, 0), displayLiteralReplacements: web.files.reduce((sum, item) => sum + item.displayReplacements, 0), originalFrontendTsxRecovered: false, originalExecutableIncludedAsSource: false },
  integration: { storedModules: 76, newModules: 24, existingModules: 52, textResourcesVerified: resources.resources.length, textResourcesUpdated: resources.resources.filter((item) => item.action.startsWith("integrated")).length, ...integration.comparison, sourceArchive: integration.sourceArchive },
  securityDelta: integration.securityDelta,
  toolchain: { bun: "1.4.4", referenceBunObserved: "1.4.5", bun144BuildAndLocalChecksSucceeded: true, allExternalProviderBehaviorVerified: false, workspaceManifestVersionsChanged: false, newWorkspaceDependency: "@opencode/server -> @opencode/ai workspace:*", dependencyInstall: "bun install --frozen-lockfile --ignore-scripts", postinstallExecuted: false },
  tests: { pass: checks.reduce((sum, item) => sum + item.pass, 0), skip: checks.reduce((sum, item) => sum + item.skip, 0), fail: 0, suites: checks, coreProfilesVoiceConfiguration: 14, localGateway: 2, cliAcpStats: 21, tui: 39, app: 38, firstResults: "source/.cathorizon-build/v5-check-2026-12-06T16-31-05-219Z/results.json", correctedTuiResults: "source/.cathorizon-build/v5-check-2026-12-06T16-34-50-711Z/results.json", externalProviderCalls: false, modelCalls: false, vpnOrMsiStarted: false, whisperStarted: false, fullServeIntegrationPerformedHere: false },
  smoke: { helper: "source/script/smoke-v5.ps1", versionAndHelpExecuted: true, serveRecipeExecutedHere: false, serveArgs: ["serve", "--hostname", "127.0.0.1", "--port", "0"], authUser: "opencode", authPasswordEnvironment: "OPENCODE_PASSWORD", nativeRustAuthBypassVariableNotInherited: true, rpcDisabledBy: "LARPCODE_RICH_PRESENCE=0", secondaryGatewayDisabledBy: "GAMBIARRA_GATEWAY_ENABLED=0", startupPluginsExcludedOnlyForSmoke: ["larpcode.spoof.user-agent", "gambiarra.provider.beaverai", "larpcode.provider.puter", "opencode.provider.ollama", "opencode.provider.lmstudio", "opencode.provider.vllm"], networkCapturePerformed: false },
  evidence: { moduleDiff: patchFile, moduleDiffSha256: sha(patch), largeSnapshotDiffOmittedButHashedInResourceManifest: true, recoveredInputsVerifiedUnchanged: integration.recoveredInputsVerifiedUnchanged },
  preservedPreviousBuild: { buildResult: path.join(root, ".cathorizon-build/20261206-130204-ea2ffd/build-result.json"), path: firstCli.path, sha256: firstCli.sha256, unchanged: true },
  limitations: ["The original frontend TSX and native runtime sources were not recovered.", "Bun 1.4.4 compiled this reconstruction; the reference showed Bun 1.4.5.", "Whisper speech inference needs whisper-cli.exe or whisper-server.exe and a model under deps/whisper; inference was not run.", "External marketplace, model, image and Discord availability were not exercised.", "Host runtime, installer, signing and final release integration belong to the main task.", "Previous Electron bundles contain the public-source build and are not the V5 product output.", "Inherited update feeds and service URLs retain their real upstream addresses."]
}
report.preservedOriginalFindings = [
  { id: "FIND-JB-REMOVE", status: "Original behavior retained", detail: "Removing an installed profile can leave the raw saved jb:<slug> selection because selection() already falls back to auto; reinstalling the slug can restore it." },
  { id: "FIND-JB-EMPTY", status: "Original behavior retained", detail: "An empty custom persona still yields the contract in systemParts(), while AutoAgents can return early; gateway and session hook behavior differ for this case." },
]
fs.writeFileSync(path.join(project, "analysis/v5-source-build.json"), JSON.stringify(report, null, 2) + "\n")
fs.writeFileSync(resultFile, JSON.stringify({ ...build, provenance: "Public MIT base plus recovered V5 source integration; per-file origins are versioned in sourceProvenance.", reconstruction: report.reconstruction, buildRevision: report.buildRevision, finalIntegration: path.join(root, "packages/v5-recovery/integration.json"), metadataFinalizedAt: new Date().toISOString() }, null, 2) + "\n")
fs.writeFileSync(path.join(evidenceRoot, "verification.json"), JSON.stringify({ format: report.cli.format, machine: report.cli.machine, sha256: cli.sha256, bytes: cli.bytes, versionExitCode: 0, versionStdout: report.cli.versionStdout, helpExitCode: 0, smokeHelper: "script/smoke-v5.ps1", fullServeStarted: false, networkCapturePerformed: false }, null, 2) + "\n")
const oldPath = path.join(project, "analysis/source-build.json")
const previous = read(oldPath)
const current = { ...report, detailsReport: "analysis/v5-source-build.md", previousPublicBuild: previous.previousPublicBuild ?? previous }
fs.writeFileSync(oldPath, JSON.stringify(current, null, 2) + "\n")
console.log(JSON.stringify({ report: "analysis/v5-source-build.json", cli: report.cli, inputFilesIncludedInSourceArchive: required.length, tests: report.tests.pass, firstKnownGoodBuildPreserved: true }, null, 2))
