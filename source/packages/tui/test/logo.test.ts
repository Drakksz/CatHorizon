import { expect, test } from "bun:test"
import { logo } from "../src/logo"

// Block art uses "_" for a shadowed cell, "^" and "~" for half blocks. Decode
// those the way both the splash and the in-app logo render them so the
// assertion reads the same word a person sees.
const decode = (rows: readonly string[]) =>
  rows.map((row) =>
    [...row]
      .map((char) => {
        if (char === "_") return " "
        if (char === "^" || char === "~") return "▀"
        return char
      })
      .join(""),
  )

test("the CatHorizon wordmark fits wide and narrow terminals", () => {
  const left = decode(logo.left)
  const right = decode(logo.right)

  expect(left).toHaveLength(4)
  expect(right).toHaveLength(left.length)
  expect(left.every((line) => line.length === left[0]!.length)).toBe(true)
  expect(right.every((line) => line.length === right[0]!.length)).toBe(true)
  expect(logo.wide).toHaveLength(7)
  expect(logo.wide.every((line) => line.length === 90)).toBe(true)
  expect(logo.wide.join("\n")).toContain("C A T H O R I Z O N")
  expect(logo.wide.join("\n")).toContain("( o.o )")
})
