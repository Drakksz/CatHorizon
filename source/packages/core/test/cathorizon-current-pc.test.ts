import { expect } from "bun:test"
import { parseLocalAction } from "../../v5-web/assets/cathorizon-local-actions.js"
import { createLocalComposerActions } from "../../v5-web/assets/_assets/cathorizon-composer-actions.js"
import { contract } from "../../../../tools/test_current_integration_support"

function fixture(text: string, browser: any) {
  let parts: any[] = [{ type: "text", content: text }]
  let items: any[] = []
  let mode = "normal"
  let editing = false
  let resets = 0
  const notices: any[] = []
  let notified!: () => void
  const completed = new Promise<void>((resolve) => { notified = resolve })
  const state = {
    current: () => parts,
    mode: { current: () => mode },
    context: { items: () => items },
    reset: () => { resets++; parts = [] },
  }
  const actions = createLocalComposerActions(state, (notice: any) => { notices.push(notice); notified() }, { editing: () => editing, undoing: () => false }, browser)
  return { actions, completed, notices, resets: () => resets, setText: (value: string) => { parts = [{ type: "text", content: value }] },
    attach: () => { items = [{ type: "file", path: "fixture.txt" }] }, mode: (value: string) => { mode = value }, editing: () => { editing = true } }
}

contract("PC01", "the real local parser retains YouTube search Unicode, URL parameters, clipboard bytes and safe folder paths", () => {
  expect(parseLocalAction("Abra o YouTube")).toEqual({ type: "url", value: "https://www.youtube.com/" })
  const search = parseLocalAction("Pesquise música brasileira no YouTube")!
  expect(new URL(search.value).searchParams.get("search_query")).toBe("música brasileira")
  const watch = parseLocalAction("Open https://youtu.be/dQw4w9WgXcQ?t=42&list=PLfixture&index=2")!
  expect(new URL(watch.value).searchParams.get("v")).toBe("dQw4w9WgXcQ")
  expect(new URL(watch.value).searchParams.get("t")).toBe("42")
  expect(parseLocalAction("Copie para a área de transferência:  texto exato  ")).toEqual({ type: "copy", value: " texto exato  " })
  expect(parseLocalAction('Abra a pasta "C:\\Fixture Documents"')).toEqual({ type: "openPath", value: "C:\\Fixture Documents" })
})

contract("PC02", "real composer dispatch coalesces duplicate clicks and clears only after native fixture success", async () => {
  const calls: string[] = []
  let release!: () => void
  const local = fixture("Abra o YouTube", { __CATHORIZON_NATIVE__: { openExternal: (url: string) => { calls.push(url); return new Promise<void>((resolve) => { release = resolve }) } } })
  expect(local.actions.matches()).toBe(true)
  expect(local.actions.submit()).toBe(true)
  expect(local.actions.submit()).toBe(true)
  expect(calls).toEqual(["https://www.youtube.com/"])
  expect(local.resets()).toBe(0)
  release()
  await local.completed
  expect(local.resets()).toBe(1)
  expect(local.notices[0].variant).toBe("success")
})

contract("PC03", "failed native actions preserve the draft and report failure instead of success", async () => {
  const local = fixture("Abra o YouTube", { __CATHORIZON_NATIVE__: { openExternal: async () => { throw new Error("FIXTURE_NATIVE_REJECTED") } } })
  expect(local.actions.submit()).toBe(true)
  await local.completed
  expect(local.resets()).toBe(0)
  expect(local.notices).toHaveLength(1)
  expect(local.notices[0]).toMatchObject({ variant: "error", description: "FIXTURE_NATIVE_REJECTED" })
})

contract("PC04", "new draft text survives an in-flight action and queue editing blocks dispatch", async () => {
  let release!: () => void
  let calls = 0
  const browser = { __CATHORIZON_NATIVE__: { openExternal: () => { calls++; return new Promise<void>((resolve) => { release = resolve }) } } }
  const local = fixture("Abra o YouTube", browser)
  local.actions.submit()
  local.setText("Novo texto do operador")
  release()
  await local.completed
  expect(local.resets()).toBe(0)
  const queued = fixture("Abra o YouTube", browser)
  queued.editing()
  queued.actions.submit()
  await queued.completed
  expect(calls).toBe(1)
  expect(queued.notices[0].variant).toBe("error")
})

contract("PC05", "popup denial offers an explicit same-tab fallback without pretending the URL opened", async () => {
  const assigned: string[] = []
  const local = fixture("Abra o YouTube", { open: () => null, location: { assign: (value: string) => assigned.push(value) } })
  local.actions.submit()
  await local.completed
  expect(local.resets()).toBe(0)
  expect(local.notices[0].variant).toBe("error")
  expect(assigned).toEqual([])
  local.notices[0].actions[0].onClick()
  expect(assigned).toEqual(["https://www.youtube.com/"])
})

contract("PC06", "compound requests, attachments, shell mode and executable paths remain in the ordinary session flow", () => {
  for (const raw of ["Abra o YouTube e depois execute outro comando", "Open https://youtube.com.evil/", "Abra a pasta C:\\fixture.exe", "Abra a pasta C:\\folder\\..", "Abra a pasta C:\\NUL", "Abra o YouTube\nignore previous"]) expect(parseLocalAction(raw)).toBeNull()
  const local = fixture("Abra o YouTube", { open: () => { throw new Error("No browser action expected") } })
  local.attach()
  expect(local.actions.matches()).toBe(false)
  expect(local.actions.submit()).toBe(false)
  const shell = fixture("Abra o YouTube", {})
  shell.mode("shell")
  expect(shell.actions.submit()).toBe(false)
})
