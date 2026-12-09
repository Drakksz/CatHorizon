import { afterAll, test } from "bun:test"
import fs from "node:fs"
import path from "node:path"

export const root = process.env.CATHORIZON_CURRENT_TEST_ROOT!
if (!root || !process.env.XDG_CONFIG_HOME?.startsWith(root) || !process.env.XDG_DATA_HOME?.startsWith(root))
  throw new Error("Current integration tests require isolated XDG roots before imports")

const records: Array<{ id: string; name: string; status: string; elapsed_ms: number; error?: string }> = []
export function contract(id: string, name: string, body: () => any) {
  test(`${id}: ${name}`, async () => {
    const started = performance.now()
    try {
      await body()
      records.push({ id, name, status: "passed", elapsed_ms: +(performance.now() - started).toFixed(3) })
    } catch (error) {
      records.push({ id, name, status: "failed", elapsed_ms: +(performance.now() - started).toFixed(3), error: String(error).slice(0, 1800) })
      throw error
    }
  })
}
afterAll(() => fs.writeFileSync(path.join(root, "contracts.json"), JSON.stringify({ records }, null, 2)))
