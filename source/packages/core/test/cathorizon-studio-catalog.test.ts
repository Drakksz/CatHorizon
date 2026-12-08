import { afterAll, afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { Global } from "@opencode/util/global"
import { CatHorizonStudioCatalog } from "../src/cathorizon-studio-catalog"
import { GambiarraExtensions } from "../src/gambiarra-extensions"

const tempBase =
  process.platform === "win32"
    ? path.join(process.env.LOCALAPPDATA || os.tmpdir(), "Temp", "opencode")
    : os.tmpdir()
fs.mkdirSync(tempBase, { recursive: true })
const suiteRoot = fs.mkdtempSync(path.join(tempBase, "cathorizon-catalog-test-"))
const savedPaths = { config: Global.Path.config, cache: Global.Path.cache, data: Global.Path.data }

let fixtureDir: string
let fakeHome: string
const homeSpy = spyOn(os, "homedir").mockImplementation(() => fakeHome)

beforeEach(() => {
  fixtureDir = fs.mkdtempSync(path.join(suiteRoot, "case-"))
  fakeHome = path.join(fixtureDir, "home")
  Global.Path.config = path.join(fixtureDir, "config")
  Global.Path.cache = path.join(fixtureDir, "cache")
  Global.Path.data = path.join(fixtureDir, "data")
  for (const dir of [fakeHome, Global.Path.config, Global.Path.cache, Global.Path.data]) {
    fs.mkdirSync(dir, { recursive: true })
  }
})

afterEach(() => {
  Global.Path.config = savedPaths.config
  Global.Path.cache = savedPaths.cache
  Global.Path.data = savedPaths.data
})

afterAll(() => {
  homeSpy.mockRestore()
  Global.Path.config = savedPaths.config
  Global.Path.cache = savedPaths.cache
  Global.Path.data = savedPaths.data
  fs.rmSync(suiteRoot, { recursive: true, force: true })
})

async function waitForJobDone(timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    const job = CatHorizonStudioCatalog.getInstallJob()
    if (job && !job.running) return job
    await new Promise((r) => setTimeout(r, 15))
  }
  throw new Error("Catalog install job did not finish in time")
}

describe("CatHorizonStudioCatalog", () => {
  test("curated catalog & static JSON contain zero prohibited offensive, cheat, exploit, Discord or Bloub items", () => {
    expect(CatHorizonStudioCatalog.CURATED_SKILLS.length).toBe(45)
    expect(CatHorizonStudioCatalog.CURATED_MCPS.length).toBe(14)

    const prohibitedRe =
      /\b(fodhelper|hyper-v|spoofer|extreme\s+injector|wearedevs|arescentral|bloub|opennexus|discord\.gg|metasploit|bettercap|hexstrike|decepticon|cheat-engine|osiris|csgosimple|hypervision|evil-twin|mimikatz|cobalt\s*strike|phisher|redteam|keylogger|ransomware)\b/i

    const serializedRuntime = JSON.stringify({
      skills: CatHorizonStudioCatalog.CURATED_SKILLS,
      mcps: CatHorizonStudioCatalog.CURATED_MCPS,
    })
    expect(prohibitedRe.test(serializedRuntime)).toBe(false)

    // Verify shipped static asset JSON matches runtime catalog and is equally clean
    const staticPath = path.resolve(import.meta.dirname, "../../v5-web/assets/_assets/cathorizon-catalog.json")
    const staticRaw = fs.readFileSync(staticPath, "utf8")
    const staticJson = JSON.parse(staticRaw) as ReturnType<typeof CatHorizonStudioCatalog.exportPublicCatalogJson>
    expect(staticJson.skills).toBe(45)
    expect(staticJson.mcps).toBe(14)
    expect(staticJson.entries.length).toBe(59)
    expect(prohibitedRe.test(staticRaw)).toBe(false)
  })

  test("batch install job delegates writes to GambiarraExtensions, updates installed filter, and supports cancel", async () => {
    const before = CatHorizonStudioCatalog.listCatalog()
    expect(before.counts.total).toBe(59)
    expect(before.counts.installed).toBe(0)

    // Install 2 offline skills + 1 MCP with placeholder + 1 ready MCP
    const started = CatHorizonStudioCatalog.startInstallJob([
      "skill:cpp-core",
      "skill:systematic-debugging",
      "mcp:memory-mcp",
      "mcp:filesystem-mcp",
    ])
    expect(started.ok).toBe(true)
    expect(started.job.total).toBe(4)

    const finished = await waitForJobDone()
    expect(finished.running).toBe(false)
    expect(finished.done).toBe(4)
    expect(finished.results.every((r) => r.ok)).toBe(true)

    // Verify real files/config written via GambiarraExtensions inside isolated temp profile
    const ext = GambiarraExtensions.getAll()
    expect(ext.skills.map((s) => s.slug)).toContain("cpp-core")
    expect(ext.skills.map((s) => s.slug)).toContain("systematic-debugging")
    const memMcp = ext.mcps.find((m) => m.name === "memory-mcp")
    const fsMcp = ext.mcps.find((m) => m.name === "filesystem-mcp")
    expect(memMcp?.disabled).toBeFalsy()
    // filesystem-mcp has <DIRETORIO_PERMITIDO> placeholder so it must be saved disabled for safety
    expect(fsMcp?.disabled).toBe(true)

    const after = CatHorizonStudioCatalog.listCatalog()
    expect(after.counts.installed).toBe(4)
    expect(after.items.find((i) => i.id === "skill:cpp-core")?.installed).toBe(true)
    expect(after.items.find((i) => i.id === "mcp:memory-mcp")?.installed).toBe(true)

    // Test cancel signal on a multi-item batch
    CatHorizonStudioCatalog.startInstallJob(["skill:rust-systems", "skill:go-services", "skill:git-workflow"])
    const cancelled = CatHorizonStudioCatalog.cancelInstallJob()
    expect(cancelled.ok).toBe(true)
    const afterCancel = await waitForJobDone()
    expect(afterCancel.running).toBe(false)
  })

  test("masks secret env vars and validates MCP stdio JSON-RPC handshake safely", async () => {
    const masked = CatHorizonStudioCatalog.maskSecretEnvironment({
      GITHUB_PERSONAL_ACCESS_TOKEN: "ghp_super_secret_value",
      VTAI_TOKEN: "vt_secret_123",
      CUSTOM_API_KEY: "sk-1234",
      LOG_LEVEL: "info",
    })
    expect(masked.environment.GITHUB_PERSONAL_ACCESS_TOKEN).toBe("")
    expect(masked.environment.VTAI_TOKEN).toBe("")
    expect(masked.environment.CUSTOM_API_KEY).toBe("")
    expect(masked.environment.LOG_LEVEL).toBe("info")
    expect(masked.preservedSecrets.sort()).toEqual(["CUSTOM_API_KEY", "GITHUB_PERSONAL_ACCESS_TOKEN", "VTAI_TOKEN"])

    // Unresolved placeholder rejected before spawning anything
    const placeholderRes = await CatHorizonStudioCatalog.testMcpHandshake({
      command: ["npx", "-y", "@modelcontextprotocol/server-filesystem", "<DIRETORIO_PERMITIDO>"],
    })
    expect(placeholderRes.ok).toBe(false)
    expect(placeholderRes.message).toContain("< >")

    // Real mock stdio MCP server using current Bun executable
    const mockMcpScript = path.join(fixtureDir, "mock-mcp.mjs")
    fs.writeFileSync(
      mockMcpScript,
      `
      let buf = "";
      process.stdin.setEncoding("utf8");
      process.stdin.on("data", (chunk) => {
        buf += chunk;
        let idx;
        while ((idx = buf.indexOf("\\n")) >= 0) {
          const line = buf.slice(0, idx).trim();
          buf = buf.slice(idx + 1);
          if (!line) continue;
          const msg = JSON.parse(line);
          if (msg.method === "initialize") {
            process.stdout.write(JSON.stringify({
              jsonrpc: "2.0",
              id: msg.id,
              result: {
                protocolVersion: "2024-11-05",
                capabilities: { tools: {} },
                serverInfo: { name: "mock-stdio-mcp", version: "1.0.0" }
              }
            }) + "\\n");
          } else if (msg.method === "tools/list") {
            process.stdout.write(JSON.stringify({
              jsonrpc: "2.0",
              id: msg.id,
              result: { tools: [{ name: "ping" }, { name: "echo" }] }
            }) + "\\n");
          }
        }
      });
      `,
      "utf8",
    )

    const handshake = await CatHorizonStudioCatalog.testMcpHandshake({
      command: [process.execPath, mockMcpScript],
      environment: { MY_SECRET_TOKEN: "top-secret-value", SAFE_FLAG: "1" },
      timeoutMs: 5000,
    })
    expect(handshake.ok).toBe(true)
    expect(handshake.tools).toBe(2)
    expect(handshake.serverInfo?.name).toBe("mock-stdio-mcp")
    expect(handshake.maskedEnv.MY_SECRET_TOKEN).toBe("")
    expect(handshake.maskedEnv.SAFE_FLAG).toBe("1")
    expect(handshake.preservedSecrets).toEqual(["MY_SECRET_TOKEN"])
  })
})
