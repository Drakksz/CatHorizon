import { expect, test } from "bun:test"
import fs from "node:fs"
import path from "node:path"

for (const scenario of ["events", "privacy", "coordinator"]) {
  test(`actual egress diagnostic sink emits only fixed safe events: ${scenario}`, async () => {
    const root = process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "Temp", "opencode") : process.cwd()
    const temporary = fs.mkdtempSync(path.join(root, "cathorizon-egress-diag-"))
    try {
      const child = Bun.spawn([process.execPath, path.join(import.meta.dir, "fixtures/cathorizon-egress-diagnostics-child.ts"), scenario], {
        env: { ...process.env, XDG_DATA_HOME: path.join(temporary, "data"), XDG_CONFIG_HOME: path.join(temporary, "config"),
          XDG_STATE_HOME: path.join(temporary, "state"), XDG_CACHE_HOME: path.join(temporary, "cache"),
          LARPCODE_EGRESS: "warp", LARPCODE_FORCE_TOR: "0", LARPCODE_AUTO_ROTATE: "0", LARPCODE_MODE: "normal" },
        stdout: "pipe", stderr: "pipe",
      })
      const [stdout, stderr, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited])
      expect({ code, stderr, stdout }).toMatchObject({ code: 0, stderr: "" })
      const result = JSON.parse(stdout) as { passed: boolean; assertions: number; blockedIO: number }
      expect(result.passed).toBe(true)
      expect(result.assertions).toBeGreaterThan(0)
      expect(result.blockedIO).toBe(0)
    } finally { fs.rmSync(temporary, { recursive: true, force: true }) }
  })
}
