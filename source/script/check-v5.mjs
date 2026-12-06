// Targeted contracts only. No provider credentials, VPN helpers or external endpoints are used.
import fs from "node:fs"
import path from "node:path"
import { spawn } from "node:child_process"

const root = path.resolve(import.meta.dirname, "..")
const bun = process.argv[2]
if (!bun || !fs.existsSync(bun)) throw new Error("Pass the absolute Bun 1.4.4 executable path")
const output = path.join(root, ".cathorizon-build", `v5-check-${new Date().toISOString().replace(/[:.]/g, "-")}`)
fs.mkdirSync(output, { recursive: true })
const cases = [
  ["core-v5", "packages/core", ["test", "--isolate", "test/larpcode-abliterated.test.ts", "test/v5-local-features.test.ts", "--timeout", "30000"]],
  ["server-gateway", "packages/server", ["test", "test/v5-local-gateway.test.ts", "--timeout", "30000"]],
  ["server-auth", "packages/server", ["test", "test/auth.test.ts", "--timeout", "30000"]],
  ["cli", "packages/cli", ["test", "test/acp/session.test.ts", "test/acp/error.test.ts", "test/stats.test.ts", "--timeout", "30000"]],
  ["tui", "packages/tui", ["test", "test/larpcode-settings.test.tsx", "test/app-lifecycle.test.tsx", "--timeout", "30000"]],
  ["app", "packages/app", ["test", "--conditions=solid", "--preload", "../ui/test/solid-jsx.ts", "--preload", "./happydom.ts", "src/composer/model-label.test.ts", "src/providers/catalog/console.test.ts", "src/runtime/i18n/language.test.ts", "src/runtime/i18n/desktop-native.test.ts"]],
].filter(([name]) => !process.argv[3] || process.argv[3] === name)
const allowed = new Set(["SYSTEMROOT", "WINDIR", "COMSPEC", "PATHEXT", "NUMBER_OF_PROCESSORS", "PROCESSOR_ARCHITECTURE", "SYSTEMDRIVE"])
const basic = Object.fromEntries(Object.entries(process.env).filter(([name]) => allowed.has(name.toUpperCase())))
async function run([name, directory, args]) {
  const folder = path.join(output, name)
  fs.mkdirSync(folder)
  const env = { ...basic, PATH: `${path.dirname(bun)};${path.join(process.env.SystemRoot, "System32")}`,
    OPENCODE_DB: ":memory:", OPENCODE_DISABLE_MODELS_FETCH: "1", OPENCODE_DISABLE_AUTOUPDATE: "1", OPENCODE_CONFIG_PROJECT_DISABLE: "1", OPENCODE_DISABLE_CLAUDE_CODE: "1", LARPCODE_RICH_PRESENCE: "0", LARPCODE_WARP_ROTATE: "0", LARPCODE_AUTO_ROTATE: "0", LARPCODE_FREE_FALLBACK: "0", LARPCODE_FORCE_TOR: "0", LARPCODE_CURL_IMPERSONATE: "none", GAMBIARRA_GATEWAY_ENABLED: "0", DO_NOT_TRACK: "1", CI: "1", NO_PROXY: "127.0.0.1,localhost,::1", no_proxy: "127.0.0.1,localhost,::1",
    OPENCODE_CONFIG_CONTENT: JSON.stringify({ plugins: ["-larpcode.spoof.user-agent", "-gambiarra.provider.beaverai", "-larpcode.provider.puter", "-opencode.provider.ollama", "-opencode.provider.lmstudio", "-opencode.provider.vllm"] }) }
  for (const variable of ["XDG_DATA_HOME", "XDG_CONFIG_HOME", "XDG_CACHE_HOME", "XDG_STATE_HOME", "OPENCODE_CONFIG_DIR", "OPENCODE_TEST_HOME", "USERPROFILE", "LOCALAPPDATA", "APPDATA", "TEMP", "TMP"]) {
    env[variable] = path.join(folder, variable.toLowerCase())
    fs.mkdirSync(env[variable])
  }
  const stdout = path.join(folder, "stdout.log")
  const stderr = path.join(folder, "stderr.log")
  const out = fs.openSync(stdout, "w")
  const err = fs.openSync(stderr, "w")
  const child = spawn(bun, args, { cwd: path.join(root, directory), env, stdio: ["ignore", out, err], windowsHide: true })
  let timedOut = false
  const timer = setTimeout(() => { timedOut = true; child.kill() }, 115000)
  const exitCode = await new Promise((resolve, reject) => { child.once("error", reject); child.once("close", resolve) }).finally(() => { clearTimeout(timer); fs.closeSync(out); fs.closeSync(err) })
  return { suite: name, exitCode, timedOut, arguments: args, cwd: directory, stdout, stderr, tail: fs.readFileSync(stderr, "utf8").split(/\r?\n/).slice(-14) }
}
// Two workers keep native TUI tests from contending with all the other suites.
const results = []
for (let index = 0; index < cases.length; index += 2) results.push(...await Promise.all(cases.slice(index, index + 2).map(run)))
fs.writeFileSync(path.join(output, "results.json"), JSON.stringify(results, null, 2) + "\n")
console.log(JSON.stringify({ output, results }, null, 2))
if (results.some((result) => result.exitCode !== 0)) process.exitCode = 1
