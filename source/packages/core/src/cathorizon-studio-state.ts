export * as CatHorizonStudioState from "./cathorizon-studio-state.js"

import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { Global } from "@opencode/util/global"
import type { PromptEnhancerConfig } from "./cathorizon-prompt-enhancer.js"

export const MAX_STATE_BYTES = 64 * 1024
export const MAX_WALLPAPER_BYTES = 25 * 1024 * 1024

export const THEME_PRESETS = [
  "default",
  "cathorizon-obsidian",
  "cathorizon-daylight",
  "aurora",
  "nebula",
  "ember",
  "rose",
  "porcelain",
  "custom",
] as const

export type ThemePreset = (typeof THEME_PRESETS)[number]

export const ASCII_RAMPS = ["ascii", "braille", "blocks", "katakana"] as const
export type AsciiRamp = (typeof ASCII_RAMPS)[number]

export const ASCII_SCALES = ["fine", "normal", "chunky"] as const
export type AsciiScale = (typeof ASCII_SCALES)[number]

export const ASCII_SCENES = [
  "clouds", "aurora", "lagoon", "koi", "jelly", "boats", "sakura", "fireflies",
  "moon", "dunes", "rain", "snow", "lanterns", "meadow", "galaxy", "bamboo",
  "code", "tide", "autumn", "alpine", "retro", "lava", "catnap", "supercell",
  "vents", "candles", "neon", "blackhole", "volcano", "starry", "radar", "saturn",
  "kelp", "glitch", "peacock", "blueprint", "stainedglass", "inkwash", "glacier",
  "balloons", "reef", "popart", "cranes", "tea", "oasis", "lavender", "windmills",
  "island", "opart", "zen", "winter", "christmas", "santa",
] as const
export type AsciiSceneId = (typeof ASCII_SCENES)[number]

export const WALLPAPER_FITS = ["cover", "contain", "center"] as const
export type WallpaperFit = (typeof WALLPAPER_FITS)[number]

export const MASCOT_IDS = ["cat", "dog", "dragon", "whale", "wizard", "clawd", "cowboy", "shades"] as const
export type MascotId = (typeof MASCOT_IDS)[number]

export const MASCOT_POSITIONS = ["right", "left", "center"] as const
export type MascotPosition = (typeof MASCOT_POSITIONS)[number]

export const CUSTOM_FONTS = ["default", "inter", "segoe", "mono"] as const
export type CustomFont = (typeof CUSTOM_FONTS)[number]

export const CUSTOM_RADII = ["sharp", "default", "round"] as const
export type CustomRadius = (typeof CUSTOM_RADII)[number]

export const CUSTOM_SIZES = ["compact", "default", "large"] as const
export type CustomSize = (typeof CUSTOM_SIZES)[number]

export const MEDIA_SOURCES = ["auto", "spotify", "soundcloud"] as const
export type MediaSource = (typeof MEDIA_SOURCES)[number]

export type CustomThemeConfig = {
  scheme: "dark" | "light"
  bg: string
  panel: string
  accent: string
  text: string
  line: string
  font: CustomFont
  radius: CustomRadius
  size: CustomSize
  glow: boolean
}

export type AsciiConfig = {
  enabled: boolean
  scene: AsciiSceneId
  ramp: AsciiRamp
  scale: AsciiScale
  intensity: number
  paused: boolean
  frosted: boolean
}

export type WallpaperConfig = {
  enabled: boolean
  opacity: number
  blur: number
  dim: number
  fit: WallpaperFit
  rev: string
  mime: string
  file: string
  name: string
}

export type PrismConfig = {
  enabled: boolean
  intensity: number
}

export type MascotConfig = {
  enabled: boolean
  primary: MascotId
  secondary: "" | MascotId
  duo: boolean
  scale: number
  position: MascotPosition
  glow: boolean
}

export type HudConfig = {
  enabled: boolean
  showHomeCard: boolean
}

export type MediaConfig = {
  enabled: boolean
  source: MediaSource
}

export type StudioState = {
  promptEnhancer: PromptEnhancerConfig
  theme: ThemePreset
  customTheme: CustomThemeConfig
  ascii: AsciiConfig
  wallpaper: WallpaperConfig
  prism: PrismConfig
  mascot: MascotConfig
  hud: HudConfig
  media: MediaConfig
}

export type StudioStatePatch = {
  promptEnhancer?: unknown
  theme?: unknown
  customTheme?: unknown
  ascii?: unknown
  wallpaper?: unknown
  prism?: unknown
  mascot?: unknown
  hud?: unknown
  media?: unknown
}

const HEX_RE = /^#[0-9a-fA-F]{6}$/
const SAFE_NAME_RE = /^wallpaper\.(png|jpg|webp|gif|bmp)$/

const MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".bmp": "image/bmp",
}

export function defaultState(): StudioState {
  return {
    promptEnhancer: { enabled: false, mode: "auto" },
    theme: "default",
    customTheme: {
      scheme: "dark",
      bg: "#0b0e14",
      panel: "#121824",
      accent: "#a78bfa",
      text: "#f1f5f9",
      line: "#243044",
      font: "default",
      radius: "default",
      size: "default",
      glow: false,
    },
    ascii: {
      enabled: false,
      scene: "catnap",
      ramp: "ascii",
      scale: "normal",
      intensity: 85,
      paused: false,
      frosted: true,
    },
    wallpaper: {
      enabled: false,
      opacity: 85,
      blur: 0,
      dim: 35,
      fit: "cover",
      rev: "",
      mime: "",
      file: "",
      name: "",
    },
    prism: {
      enabled: false,
      intensity: 80,
    },
    mascot: {
      enabled: false,
      primary: "cat",
      secondary: "",
      duo: false,
      scale: 1,
      position: "right",
      glow: true,
    },
    hud: {
      enabled: false,
      showHomeCard: false,
    },
    media: {
      enabled: true,
      source: "auto",
    },
  }
}

export function stateFilePath(): string {
  return path.join(Global.Path.data, "cathorizon-studio.json")
}

export function studioDirPath(): string {
  return path.join(Global.Path.data, "studio")
}

function rejectSymlink(target: string): void {
  try {
    const st = fs.lstatSync(target)
    if (st.isSymbolicLink()) {
      throw new Error(`Symbolic link rejected: ${path.basename(target)}`)
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === "ENOENT") return
    throw error
  }
}

function rejectSymlinkAncestors(root: string, target: string): void {
  const absRoot = path.resolve(root)
  const absTarget = path.resolve(target)
  const rel = path.relative(absRoot, absTarget)
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error("Path escapes CatHorizon data directory")
  }
  let current = absRoot
  rejectSymlink(current)
  if (!rel) return
  for (const part of rel.split(path.sep)) {
    if (!part) continue
    current = path.join(current, part)
    rejectSymlink(current)
  }
}

function atomicWriteFile(filepath: string, content: Buffer | string): void {
  const dir = path.dirname(filepath)
  fs.mkdirSync(dir, { recursive: true })
  rejectSymlink(dir)
  rejectSymlink(filepath)
  const tmp = path.join(dir, `.${path.basename(filepath)}.${process.pid}.${crypto.randomBytes(6).toString("hex")}.tmp`)
  try {
    fs.writeFileSync(tmp, content)
    fs.renameSync(tmp, filepath)
  } catch (error) {
    try {
      fs.rmSync(tmp, { force: true })
    } catch {
      /* ignore cleanup failure */
    }
    throw error
  }
}

function clampInt(val: unknown, fallback: number, min: number, max: number): number {
  const n = typeof val === "number" ? val : typeof val === "string" && val.trim() !== "" ? Number(val) : NaN
  if (!Number.isFinite(n)) return fallback
  return Math.max(min, Math.min(max, Math.round(n)))
}

function clampFloat(val: unknown, fallback: number, min: number, max: number): number {
  const n = typeof val === "number" ? val : typeof val === "string" && val.trim() !== "" ? Number(val) : NaN
  if (!Number.isFinite(n)) return fallback
  return Math.round(Math.max(min, Math.min(max, n)) * 100) / 100
}

function pickEnum<T extends string>(val: unknown, allowed: readonly T[], fallback: T): T {
  return typeof val === "string" && (allowed as readonly string[]).includes(val) ? (val as T) : fallback
}

function pickHex(val: unknown, fallback: string): string {
  return typeof val === "string" && HEX_RE.test(val.trim()) ? val.trim().toLowerCase() : fallback
}

function hasValidWallpaperFile(file: string): boolean {
  if (!SAFE_NAME_RE.test(file)) return false
  const full = path.join(studioDirPath(), file)
  try {
    const st = fs.lstatSync(full)
    return st.isFile() && !st.isSymbolicLink() && st.size > 0 && st.size <= MAX_WALLPAPER_BYTES
  } catch {
    return false
  }
}

export function sanitizeState(raw: unknown, base?: StudioState): StudioState {
  const cur = base ?? defaultState()
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return structuredClone(cur)
  const obj = raw as Record<string, unknown>
  const prompt = obj.promptEnhancer && typeof obj.promptEnhancer === "object" && !Array.isArray(obj.promptEnhancer)
    ? obj.promptEnhancer as Record<string, unknown>
    : {}

  const ctRaw = obj.customTheme && typeof obj.customTheme === "object" && !Array.isArray(obj.customTheme)
    ? (obj.customTheme as Record<string, unknown>)
    : {}
  const customTheme: CustomThemeConfig = {
    scheme: ctRaw.scheme === "light" ? "light" : ctRaw.scheme === "dark" ? "dark" : cur.customTheme.scheme,
    bg: pickHex(ctRaw.bg, cur.customTheme.bg),
    panel: pickHex(ctRaw.panel, cur.customTheme.panel),
    accent: pickHex(ctRaw.accent, cur.customTheme.accent),
    text: pickHex(ctRaw.text, cur.customTheme.text),
    line: pickHex(ctRaw.line, cur.customTheme.line),
    font: pickEnum(ctRaw.font, CUSTOM_FONTS, cur.customTheme.font),
    radius: pickEnum(ctRaw.radius, CUSTOM_RADII, cur.customTheme.radius),
    size: pickEnum(ctRaw.size, CUSTOM_SIZES, cur.customTheme.size),
    glow: typeof ctRaw.glow === "boolean" ? ctRaw.glow : cur.customTheme.glow,
  }

  const aRaw = obj.ascii && typeof obj.ascii === "object" && !Array.isArray(obj.ascii)
    ? (obj.ascii as Record<string, unknown>)
    : {}
  const ascii: AsciiConfig = {
    enabled: typeof aRaw.enabled === "boolean" ? aRaw.enabled : cur.ascii.enabled,
    scene: pickEnum(aRaw.scene, ASCII_SCENES, cur.ascii.scene),
    ramp: pickEnum(aRaw.ramp, ASCII_RAMPS, cur.ascii.ramp),
    scale: pickEnum(aRaw.scale, ASCII_SCALES, cur.ascii.scale),
    intensity: clampInt(aRaw.intensity, cur.ascii.intensity, 20, 100),
    paused: typeof aRaw.paused === "boolean" ? aRaw.paused : cur.ascii.paused,
    frosted: typeof aRaw.frosted === "boolean" ? aRaw.frosted : cur.ascii.frosted,
  }

  const wRaw = obj.wallpaper && typeof obj.wallpaper === "object" && !Array.isArray(obj.wallpaper)
    ? (obj.wallpaper as Record<string, unknown>)
    : {}
  const candidateFile = typeof wRaw.file === "string" && SAFE_NAME_RE.test(wRaw.file) ? wRaw.file : cur.wallpaper.file
  const validFile = candidateFile && hasValidWallpaperFile(candidateFile) ? candidateFile : ""
  const validMime = validFile ? (MIME_BY_EXT[path.extname(validFile).toLowerCase()] ?? "") : ""
  const candidateRev = typeof wRaw.rev === "string" && /^[0-9a-fA-F]{4,32}$/.test(wRaw.rev) ? wRaw.rev.toLowerCase() : cur.wallpaper.rev
  const candidateName = typeof wRaw.name === "string" ? wRaw.name.replace(/[\r\n\0]/g, "").slice(0, 140) : cur.wallpaper.name
  const wantWpEnabled = typeof wRaw.enabled === "boolean" ? wRaw.enabled : cur.wallpaper.enabled
  const wallpaper: WallpaperConfig = {
    enabled: Boolean(wantWpEnabled && validFile),
    opacity: clampInt(wRaw.opacity, cur.wallpaper.opacity, 10, 100),
    blur: clampInt(wRaw.blur, cur.wallpaper.blur, 0, 24),
    dim: clampInt(wRaw.dim, cur.wallpaper.dim, 0, 85),
    fit: pickEnum(wRaw.fit, WALLPAPER_FITS, cur.wallpaper.fit),
    rev: validFile ? candidateRev : "",
    mime: validMime,
    file: validFile,
    name: validFile ? candidateName : "",
  }

  const pRaw = obj.prism && typeof obj.prism === "object" && !Array.isArray(obj.prism)
    ? (obj.prism as Record<string, unknown>)
    : {}
  const prism: PrismConfig = {
    enabled: typeof pRaw.enabled === "boolean" ? pRaw.enabled : cur.prism.enabled,
    intensity: clampInt(pRaw.intensity, cur.prism.intensity, 10, 100),
  }

  const mRaw = obj.mascot && typeof obj.mascot === "object" && !Array.isArray(obj.mascot)
    ? (obj.mascot as Record<string, unknown>)
    : {}
  const secondaryVal = mRaw.secondary === "" || mRaw.secondary === "none"
    ? ""
    : typeof mRaw.secondary === "string" && (MASCOT_IDS as readonly string[]).includes(mRaw.secondary)
      ? (mRaw.secondary as MascotId)
      : cur.mascot.secondary
  const mascot: MascotConfig = {
    enabled: typeof mRaw.enabled === "boolean" ? mRaw.enabled : cur.mascot.enabled,
    primary: pickEnum(mRaw.primary, MASCOT_IDS, cur.mascot.primary),
    secondary: secondaryVal,
    duo: typeof mRaw.duo === "boolean" ? mRaw.duo : cur.mascot.duo,
    scale: clampFloat(mRaw.scale, cur.mascot.scale, 0.7, 1.5),
    position: pickEnum(mRaw.position, MASCOT_POSITIONS, cur.mascot.position),
    glow: typeof mRaw.glow === "boolean" ? mRaw.glow : cur.mascot.glow,
  }

  const hRaw = obj.hud && typeof obj.hud === "object" && !Array.isArray(obj.hud)
    ? (obj.hud as Record<string, unknown>)
    : {}
  const hud: HudConfig = {
    enabled: typeof hRaw.enabled === "boolean" ? hRaw.enabled : cur.hud.enabled,
    showHomeCard: typeof hRaw.showHomeCard === "boolean" ? hRaw.showHomeCard : cur.hud.showHomeCard,
  }

  const mdRaw = obj.media && typeof obj.media === "object" && !Array.isArray(obj.media)
    ? (obj.media as Record<string, unknown>)
    : {}
  const media: MediaConfig = {
    enabled: typeof mdRaw.enabled === "boolean" ? mdRaw.enabled : cur.media.enabled,
    source: pickEnum(mdRaw.source, MEDIA_SOURCES, cur.media.source),
  }

  return {
    theme: pickEnum(obj.theme, THEME_PRESETS, cur.theme),
    promptEnhancer: {
      enabled: typeof prompt.enabled === "boolean" ? prompt.enabled : cur.promptEnhancer.enabled,
      mode: pickEnum(prompt.mode, ["auto", "architect", "surgical", "ultra"] as const, cur.promptEnhancer.mode),
    },
    customTheme,
    ascii,
    wallpaper,
    prism,
    mascot,
    hud,
    media,
  }
}

export function getState(): StudioState {
  const filepath = stateFilePath()
  try {
    const st = fs.lstatSync(filepath)
    if (!st.isFile() || st.isSymbolicLink() || st.size > MAX_STATE_BYTES) return defaultState()
    const parsed = JSON.parse(fs.readFileSync(filepath, "utf8"))
    return sanitizeState(parsed, defaultState())
  } catch {
    return defaultState()
  }
}

export function updateState(patch: StudioStatePatch): StudioState {
  const current = getState()
  const next = sanitizeState(patch, current)
  const serialized = `${JSON.stringify(next, null, 2)}\n`
  if (Buffer.byteLength(serialized, "utf8") > MAX_STATE_BYTES) {
    throw new Error("Studio state exceeds maximum size")
  }
  rejectSymlinkAncestors(Global.Path.data, stateFilePath())
  atomicWriteFile(stateFilePath(), serialized)
  return next
}

export function resetState(): StudioState {
  clearWallpaper()
  const fresh = defaultState()
  rejectSymlinkAncestors(Global.Path.data, stateFilePath())
  atomicWriteFile(stateFilePath(), `${JSON.stringify(fresh, null, 2)}\n`)
  return fresh
}

export function detectImageMagic(bytes: Uint8Array): { ext: ".png" | ".jpg" | ".webp" | ".gif" | ".bmp"; mime: string } | undefined {
  if (bytes.length < 12) return undefined
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    return { ext: ".png", mime: "image/png" }
  }
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: ".jpg", mime: "image/jpeg" }
  }
  // GIF87a or GIF89a
  if (
    bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) && bytes[5] === 0x61
  ) {
    return { ext: ".gif", mime: "image/gif" }
  }
  // WEBP: RIFF....WEBP
  if (
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return { ext: ".webp", mime: "image/webp" }
  }
  // BMP: BM
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return { ext: ".bmp", mime: "image/bmp" }
  }
  return undefined
}

export function saveWallpaperBuffer(bytes: Uint8Array, originalName?: string): StudioState {
  if (bytes.byteLength <= 0 || bytes.byteLength > MAX_WALLPAPER_BYTES) {
    throw new Error("A imagem deve ter entre 1 byte e 25 MiB.")
  }
  const detected = detectImageMagic(bytes)
  if (!detected) {
    throw new Error("Formato de imagem inválido. Use PNG, JPG, WEBP, GIF ou BMP válidos.")
  }
  const dir = studioDirPath()
  fs.mkdirSync(dir, { recursive: true })
  rejectSymlinkAncestors(Global.Path.data, dir)

  const fileName = `wallpaper${detected.ext}`
  const dest = path.join(dir, fileName)
  rejectSymlink(dest)

  // Clean up any other wallpaper.* extensions atomically after writing new one
  atomicWriteFile(dest, Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength))
  for (const existing of fs.readdirSync(dir)) {
    if (SAFE_NAME_RE.test(existing) && existing !== fileName) {
      const oldPath = path.join(dir, existing)
      try {
        if (!fs.lstatSync(oldPath).isSymbolicLink()) fs.rmSync(oldPath, { force: true })
      } catch {
        /* ignore */
      }
    }
  }

  const rev = crypto.createHash("sha256").update(bytes).digest("hex").slice(0, 12)
  const cleanName = path.basename((originalName || fileName).replace(/[\r\n\0]/g, "")).slice(0, 140)
  return updateState({
    wallpaper: {
      enabled: true,
      file: fileName,
      mime: detected.mime,
      rev,
      name: cleanName,
    },
    ascii: {
      enabled: false,
    },
  })
}

export function saveWallpaperFromPath(sourcePath: string): StudioState {
  const raw = sourcePath.trim().replace(/^"+|"+$/g, "")
  if (!raw) throw new Error("Informe o caminho de uma imagem válida.")
  const abs = path.resolve(raw)
  const st = fs.lstatSync(abs)
  if (st.isSymbolicLink()) throw new Error("Links simbólicos não são aceitos como wallpaper.")
  if (!st.isFile()) throw new Error("O caminho informado não é um arquivo.")
  if (st.size <= 0 || st.size > MAX_WALLPAPER_BYTES) {
    throw new Error("A imagem deve ter até 25 MiB.")
  }
  const bytes = fs.readFileSync(abs)
  return saveWallpaperBuffer(bytes, path.basename(abs))
}

export function readWallpaper(): { bytes: Buffer; mime: string; rev: string; name: string } | undefined {
  const st = getState()
  if (!st.wallpaper.file || !SAFE_NAME_RE.test(st.wallpaper.file)) return undefined
  const full = path.join(studioDirPath(), st.wallpaper.file)
  try {
    rejectSymlinkAncestors(Global.Path.data, full)
    const info = fs.lstatSync(full)
    if (!info.isFile() || info.isSymbolicLink() || info.size <= 0 || info.size > MAX_WALLPAPER_BYTES) return undefined
    const bytes = fs.readFileSync(full)
    const detected = detectImageMagic(bytes)
    if (!detected) return undefined
    return {
      bytes,
      mime: detected.mime,
      rev: st.wallpaper.rev || crypto.createHash("sha256").update(bytes).digest("hex").slice(0, 12),
      name: st.wallpaper.name || st.wallpaper.file,
    }
  } catch {
    return undefined
  }
}

export function clearWallpaper(): StudioState {
  const dir = studioDirPath()
  try {
    if (fs.existsSync(dir) && !fs.lstatSync(dir).isSymbolicLink()) {
      for (const existing of fs.readdirSync(dir)) {
        if (SAFE_NAME_RE.test(existing)) {
          const oldPath = path.join(dir, existing)
          try {
            if (!fs.lstatSync(oldPath).isSymbolicLink()) fs.rmSync(oldPath, { force: true })
          } catch {
            /* ignore */
          }
        }
      }
    }
  } catch {
    /* ignore */
  }
  return updateState({
    wallpaper: {
      enabled: false,
      file: "",
      mime: "",
      rev: "",
      name: "",
    },
  })
}
