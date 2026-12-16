import { expect, test } from "bun:test"
import { epilogue } from "../../src/util/presentation"

const rows = (text: string | undefined) =>
  Bun.stripANSI(text ?? "")
    .split("\n")
    .filter((line) => line.trim() && line.trim() !== "CatHorizon" && !/[▀▄█]/.test(line))

test.each([16, 40, 80, 120])("ANSI banner stays centered at %i columns", (width) => {
  const text = epilogue({ session: { title: "Demo", sessionID: "ses_123" } }, width)!
  const banner = text.split("\n\n")[0]!.split("\n")
  expect(Bun.stripANSI(banner.at(-1)!).trim()).toBe("CatHorizon")
  expect(banner.length).toBeGreaterThan(4)
  for (const row of banner) {
    const left = row.length - row.trimStart().length
    expect(Bun.stringWidth(row) + left).toBe(width)
    expect(Bun.stripANSI(row)).not.toContain("( o.o )")
  }
})

test("prints nothing without a session or update", () => {
  expect(epilogue({})).toBeUndefined()
})

test("formats session continuation summary", () => {
  expect(rows(epilogue({ session: { title: "A session", sessionID: "ses_123" } }))).toEqual([
    "  Session   A session",
    "  Continue  cathorizon -s ses_123",
  ])
})

test("tells the user to start CatHorizon again after an update", () => {
  expect(rows(epilogue({ updatedVersion: "2.0.0" }))).toEqual(["  Run cathorizon to use 2.0.0"])
})

test("keeps the session continuation after an update", () => {
  expect(rows(epilogue({ session: { title: "A session", sessionID: "ses_123" }, updatedVersion: "2.0.0" }))).toEqual([
    "  Run cathorizon to use 2.0.0",
    "  Session   A session",
    "  Continue  cathorizon -s ses_123",
  ])
})
