import { afterAll, afterEach, beforeEach, describe, expect, test } from "bun:test"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { Global } from "@opencode/util/global"
import { CatHorizonStudioState } from "../src/cathorizon-studio-state"

const tempBase =
  process.platform === "win32"
    ? path.join(process.env.LOCALAPPDATA || os.tmpdir(), "Temp", "opencode")
    : os.tmpdir()
fs.mkdirSync(tempBase, { recursive: true })
const suiteRoot = fs.mkdtempSync(path.join(tempBase, "cathorizon-studio-state-test-"))
const savedDataPath = Global.Path.data

let fixtureDir: string

// Valid 1x1 PNG bytes (magic header 89 50 4E 47 0D 0A 1A 0A)
const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
  0xde, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e,
  0x44, 0xae, 0x42, 0x60, 0x82,
])

const VALID_GIF = Buffer.from("GIF89a\x01\x00\x01\x00\x00\x00\x00;", "binary")
const VALID_WEBP = Buffer.concat([Buffer.from("RIFF"), Buffer.from([12, 0, 0, 0]), Buffer.from("WEBP"), Buffer.from("VP8 ")])
const VALID_JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01])

beforeEach(() => {
  fixtureDir = fs.mkdtempSync(path.join(suiteRoot, "profile-"))
  Global.Path.data = fixtureDir
})

afterEach(() => {
  Global.Path.data = savedDataPath
})

afterAll(() => {
  Global.Path.data = savedDataPath
  fs.rmSync(suiteRoot, { recursive: true, force: true })
})

describe("CatHorizonStudioState", () => {
  test("upgrades older settings and preserves the selected prompt mode across partial writes", () => {
    expect(CatHorizonStudioState.sanitizeState({ theme: "nebula" }).promptEnhancer).toEqual({
      enabled: false, mode: "auto",
    })
    CatHorizonStudioState.updateState({ promptEnhancer: { enabled: true, mode: "surgical" } })
    CatHorizonStudioState.updateState({ promptEnhancer: { enabled: false, mode: "unknown" } })
    CatHorizonStudioState.updateState({ hud: { enabled: true } })
    expect(CatHorizonStudioState.getState().promptEnhancer).toEqual({ enabled: false, mode: "surgical" })
  })

  test("returns clean native CatHorizon defaults on fresh profile", () => {
    const st = CatHorizonStudioState.getState()
    expect(st.theme).toBe("default")
    expect(st.ascii.enabled).toBe(false)
    expect(st.ascii.scene).toBe("catnap")
    expect(st.wallpaper.enabled).toBe(false)
    expect(st.prism.enabled).toBe(false)
    expect(st.mascot.enabled).toBe(false)
    expect(st.mascot.primary).toBe("cat")
    expect(st.hud.enabled).toBe(false)
    expect(st.hud.showHomeCard).toBe(false)
    expect(fs.existsSync(CatHorizonStudioState.stateFilePath())).toBe(false)
  })

  test("persists and reloads state atomically while clamping bounds and rejecting disallowed values", () => {
    const updated = CatHorizonStudioState.updateState({
      theme: "nebula",
      ascii: { enabled: true, scene: "aurora", ramp: "braille", scale: "fine", intensity: 999, paused: true, frosted: true },
      prism: { enabled: true, intensity: 5 },
      mascot: { enabled: true, primary: "bloub", secondary: "dragon", duo: true, scale: 9.5, position: "left", glow: false },
      hud: { enabled: true, showHomeCard: true },
      media: { enabled: false, source: "soundcloud" },
    })

    expect(updated.theme).toBe("nebula")
    expect(updated.ascii.enabled).toBe(true)
    expect(updated.ascii.scene).toBe("aurora")
    expect(updated.ascii.ramp).toBe("braille")
    expect(updated.ascii.intensity).toBe(100) // clamped from 999
    expect(updated.prism.intensity).toBe(10) // clamped from 5
    expect(updated.mascot.primary).toBe("cat") // prohibited 'bloub' rejected
    expect(updated.mascot.secondary).toBe("dragon")
    expect(updated.mascot.scale).toBe(1.5) // clamped from 9.5
    expect(updated.mascot.position).toBe("left")
    expect(updated.hud.enabled).toBe(true)
    expect(updated.media.source).toBe("soundcloud")

    // Reload from disk and verify exact round-trip
    const reloaded = CatHorizonStudioState.getState()
    expect(reloaded).toEqual(updated)
  })

  test("validates custom wallpaper magic bytes (PNG/GIF/WEBP/JPG), rejects spoofed files and >25 MiB cap, and clears cleanly", () => {
    // Reject non-image bytes pretending to be PNG
    expect(() =>
      CatHorizonStudioState.saveWallpaperBuffer(Buffer.from("MZ\x90\x00not-a-png-at-all"), "fake.png"),
    ).toThrow(/Formato de imagem inválido/i)

    // Reject oversized buffer (> 25 MiB)
    const oversized = Buffer.alloc(CatHorizonStudioState.MAX_WALLPAPER_BYTES + 1, 0)
    VALID_PNG.copy(oversized, 0)
    expect(() => CatHorizonStudioState.saveWallpaperBuffer(oversized, "huge.png")).toThrow(/25 MiB/i)

    // Verify all allowed magic headers
    expect(CatHorizonStudioState.detectImageMagic(VALID_PNG)?.mime).toBe("image/png")
    expect(CatHorizonStudioState.detectImageMagic(VALID_GIF)?.mime).toBe("image/gif")
    expect(CatHorizonStudioState.detectImageMagic(VALID_WEBP)?.mime).toBe("image/webp")
    expect(CatHorizonStudioState.detectImageMagic(VALID_JPG)?.mime).toBe("image/jpeg")

    // Save valid PNG wallpaper -> turns on wallpaper and disables ASCII
    CatHorizonStudioState.updateState({ ascii: { enabled: true } })
    const afterPng = CatHorizonStudioState.saveWallpaperBuffer(VALID_PNG, "cat-bg.png")
    expect(afterPng.wallpaper.enabled).toBe(true)
    expect(afterPng.wallpaper.file).toBe("wallpaper.png")
    expect(afterPng.wallpaper.mime).toBe("image/png")
    expect(afterPng.wallpaper.rev).toMatch(/^[0-9a-f]{12}$/)
    expect(afterPng.ascii.enabled).toBe(false)

    const loadedPng = CatHorizonStudioState.readWallpaper()
    expect(loadedPng).toBeDefined()
    expect(loadedPng!.mime).toBe("image/png")
    expect(Buffer.compare(loadedPng!.bytes, VALID_PNG)).toBe(0)

    // Replace with GIF -> old wallpaper.png must be removed
    const afterGif = CatHorizonStudioState.saveWallpaperBuffer(VALID_GIF, "animated.gif")
    expect(afterGif.wallpaper.file).toBe("wallpaper.gif")
    expect(afterGif.wallpaper.mime).toBe("image/gif")
    expect(fs.existsSync(path.join(CatHorizonStudioState.studioDirPath(), "wallpaper.png"))).toBe(false)
    expect(fs.existsSync(path.join(CatHorizonStudioState.studioDirPath(), "wallpaper.gif"))).toBe(true)

    // Clear wallpaper removes file and resets wallpaper fields
    const cleared = CatHorizonStudioState.clearWallpaper()
    expect(cleared.wallpaper.enabled).toBe(false)
    expect(cleared.wallpaper.file).toBe("")
    expect(CatHorizonStudioState.readWallpaper()).toBeUndefined()
    expect(fs.existsSync(path.join(CatHorizonStudioState.studioDirPath(), "wallpaper.gif"))).toBe(false)
  })

  test("retains dog and cat selections, placement and scale through disk reloads and unrelated writes", () => {
    const mascot = { enabled: true, primary: "dog", secondary: "cat", duo: true, position: "left", scale: 1.2, glow: false }
    CatHorizonStudioState.updateState({ mascot })
    expect(JSON.parse(fs.readFileSync(CatHorizonStudioState.stateFilePath(), "utf8")).mascot).toEqual(mascot)
    CatHorizonStudioState.updateState({ hud: { enabled: true } })
    expect(CatHorizonStudioState.getState().mascot).toEqual(mascot)
    CatHorizonStudioState.updateState({ mascot: { primary: "cat", secondary: "dog" } })
    expect(CatHorizonStudioState.getState().mascot).toEqual({ ...mascot, primary: "cat", secondary: "dog" })
  })

  test("loads a 0.2 profile without overwriting saved OFF and enables pets only through an explicit patch", () => {
    const mascot = { enabled: false, primary: "cat", secondary: "", duo: false, scale: 1, position: "right", glow: true }
    const legacy = JSON.stringify({ theme: "nebula", mascot, media: { enabled: false, source: "soundcloud" } })
    fs.mkdirSync(path.dirname(CatHorizonStudioState.stateFilePath()), { recursive: true })
    fs.writeFileSync(CatHorizonStudioState.stateFilePath(), legacy)

    expect(CatHorizonStudioState.getState().mascot).toEqual(mascot)
    expect(fs.readFileSync(CatHorizonStudioState.stateFilePath(), "utf8")).toBe(legacy)
    CatHorizonStudioState.updateState({ hud: { enabled: true } })
    expect(CatHorizonStudioState.getState().mascot).toEqual(mascot)
    const before = CatHorizonStudioState.getState()
    const enabled = CatHorizonStudioState.updateState({ mascot: { enabled: true } })
    expect(enabled).toEqual({ ...before, mascot: { ...mascot, enabled: true } })
    CatHorizonStudioState.updateState({ mascot: { enabled: false } })
    expect(CatHorizonStudioState.getState().mascot).toEqual(mascot)
  })

  test("resetState restores defaults and clears wallpaper files", () => {
    CatHorizonStudioState.saveWallpaperBuffer(VALID_PNG, "bg.png")
    CatHorizonStudioState.updateState({ theme: "aurora", prism: { enabled: true }, mascot: { enabled: true } })
    const reset = CatHorizonStudioState.resetState()
    expect(reset).toEqual(CatHorizonStudioState.defaultState())
    expect(CatHorizonStudioState.readWallpaper()).toBeUndefined()
  })
})
