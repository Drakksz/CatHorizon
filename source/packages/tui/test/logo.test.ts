import { expect, test } from "bun:test"
import { catRows, centerLine, wordmark } from "../src/logo"
import { stringWidth } from "../src/util/string-width"

test.each([8, 10, 12, 18, 20, 22, 32, 39, 40, 41, 80, 89, 90, 91, 92, 119, 120, 161])(
  "the pixel cat fits and centers in %i terminal cells",
  (width) => {
    for (const height of [4, 6, 8, 16]) {
      const rows = catRows(width, height)
      expect(rows.length).toBeGreaterThan(0)
      expect(rows.length).toBeLessThanOrEqual(height)
      for (const row of rows) {
        expect(row).toMatch(/^[▀▄█][▀▄█ ]*[▀▄█]$/)
        const line = centerLine(row, width)
        const left = line.length - line.trimStart().length
        const right = width - stringWidth(line)
        expect(right).toBeGreaterThanOrEqual(0)
        expect(Math.abs(left - right)).toBeLessThanOrEqual(1)
      }
    }
  },
)

test("no partial logo in unusable spaces; the wordmark stays unbroken", () => {
  expect(catRows(7, 24)).toEqual([])
  expect(catRows(80, 3)).toEqual([])
  expect(wordmark).toBe("CatHorizon")
})

test("alignment counts terminal cells, not code units or SGR sequences", () => {
  const input = "\x1b[1m猫e\u0301█\x1b[0m"
  expect(centerLine(input, 10)).toBe("   " + input)
})
