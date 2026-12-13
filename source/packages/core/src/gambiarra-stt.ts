export * as GambiarraStt from "./gambiarra-stt.js"

import { execFile, spawn, type ChildProcess } from "node:child_process"
import fs from "node:fs"
import net from "node:net"
import os from "node:os"
import path from "node:path"
import { promisify } from "node:util"

const execFileAsync = promisify(execFile)

function resolveWhisperPaths(): { dir: string; cli: string; server: string | null; model: string } | null {
  const localAppData = process.env.LOCALAPPDATA || ""
  const candidates = [
    process.env.GAMBIARRA_WHISPER_DIR || "",
    path.join(process.cwd(), "installer", "deps", "whisper"),
    path.join(process.cwd(), "deps", "whisper"),
    path.join(path.dirname(process.execPath), "..", "..", "..", "deps", "whisper"),
    path.join(path.dirname(process.execPath), "..", "..", "deps", "whisper"),
    path.join(path.dirname(process.execPath), "..", "deps", "whisper"),
    path.join(path.dirname(process.execPath), "deps", "whisper"),
    path.join(localAppData, "Programs", "GambiarraCode", "deps", "whisper"),
    path.join(localAppData, "Programs", "GambiarraInfinite", "deps", "whisper"),
    path.join(localAppData, "Programs", "LarpCode", "deps", "whisper"),
  ]
  for (const dir of candidates) {
    if (!dir) continue
    const cli = path.join(dir, "whisper-cli.exe")
    const serverExe = path.join(dir, "whisper-server.exe")
    const smallQ5 = path.join(dir, "ggml-small-q5_1.bin")
    const base = path.join(dir, "ggml-base.bin")
    const tiny = path.join(dir, "ggml-tiny.bin")
    const model = fs.existsSync(smallQ5) ? smallQ5 : fs.existsSync(base) ? base : fs.existsSync(tiny) ? tiny : ""
    if ((fs.existsSync(cli) || fs.existsSync(serverExe)) && model) {
      return { dir, cli, server: fs.existsSync(serverExe) ? serverExe : null, model }
    }
  }
  return null
}

let serverProc: ChildProcess | null = null
let serverPort: number | null = null
let serverReadyPromise: Promise<number | null> | null = null
let exitHookRegistered = false

function registerCleanupHook() {
  if (exitHookRegistered) return
  exitHookRegistered = true
  process.once("exit", () => {
    try {
      serverProc?.kill()
    } catch {
      /* ignore */
    }
  })
}

function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer()
    srv.unref()
    srv.on("error", reject)
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address()
      const port = typeof addr === "object" && addr ? addr.port : 0
      srv.close(() => resolve(port))
    })
  })
}

function getOptimalThreads(): string {
  const logical = os.cpus().length
  return String(Math.max(4, Math.min(8, logical)))
}

function normalizeLanguage(language?: string): string {
  const raw = (language || "").trim().toLowerCase()
  if (!raw || raw === "auto") return "pt"
  const base = raw.split(/[-_]/)[0]
  return base || "pt"
}

async function ensureWhisperServer(paths: { dir: string; server: string | null; model: string }): Promise<number | null> {
  if (!paths.server) return null
  if (serverProc && !serverProc.killed && serverProc.exitCode === null && serverPort) return serverPort
  if (serverReadyPromise) return serverReadyPromise

  serverReadyPromise = (async () => {
    try {
      registerCleanupHook()
      const port = await findFreePort()
      const threads = getOptimalThreads()
      // Strict -bs 1 -bo 1 -mc 0 -l pt keeps latency at ~230ms and prevents multilingual KV-cache drift into Russian/Cyrillic
      const proc = spawn(
        paths.server!,
        [
          "-m",
          paths.model,
          "--host",
          "127.0.0.1",
          "--port",
          String(port),
          "-t",
          threads,
          "-bs",
          "1",
          "-bo",
          "1",
          "-mc",
          "0",
          "-et",
          "2.0",
          "-nf",
          "-sns",
          "-l",
          "pt",
        ],
        { cwd: paths.dir, windowsHide: true, stdio: "ignore" },
      )
      proc.unref()
      let spawnFailed = false
      proc.on("error", () => {
        spawnFailed = true
        if (serverProc === proc) {
          serverProc = null
          serverPort = null
        }
      })
      proc.once("exit", () => {
        if (serverProc === proc) {
          serverProc = null
          serverPort = null
        }
      })

      for (let i = 0; i < 60; i++) {
        if (spawnFailed || proc.exitCode !== null) return null
        try {
          const r = await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(400) })
          if (r.status < 500) {
            serverProc = proc
            serverPort = port
            return port
          }
        } catch {
          /* wait for whisper-server to finish loading model and bind */
        }
        await new Promise((r) => setTimeout(r, 120))
      }
      try {
        proc.kill()
      } catch {
        /* ignore */
      }
      return null
    } catch {
      return null
    } finally {
      serverReadyPromise = null
    }
  })()

  return serverReadyPromise
}

export function getStatus() {
  const paths = resolveWhisperPaths()
  return {
    available: Boolean(paths),
    engine: paths ? "whisper.cpp" : null,
    warm: Boolean(serverProc && !serverProc.killed && serverProc.exitCode === null && serverPort),
  }
}

export async function warmup(): Promise<boolean> {
  const paths = resolveWhisperPaths()
  if (!paths) return false
  const port = await ensureWhisperServer(paths)
  return Boolean(port)
}

function prepareSafeWav16k(inputWav: Buffer): { wav: Buffer; audioCtx: number; silent: boolean } {
  let pcmOffset = 44
  let pcmLength = Math.max(0, inputWav.length - 44)
  const dataIdx = inputWav.indexOf("data", 12, "ascii")
  if (dataIdx >= 12 && dataIdx + 8 <= inputWav.length) {
    const declared = inputWav.readUInt32LE(dataIdx + 4)
    pcmOffset = dataIdx + 8
    pcmLength = Math.min(declared, inputWav.length - pcmOffset)
  }
  pcmLength -= pcmLength % 2
  if (pcmLength < 1600) {
    return { wav: inputWav, audioCtx: 128, silent: true }
  }

  const sampleCount = pcmLength / 2
  let peak = 0
  let sumSq = 0
  for (let i = 0; i < sampleCount; i++) {
    const s = inputWav.readInt16LE(pcmOffset + i * 2)
    const abs = s < 0 ? -s : s
    if (abs > peak) peak = abs
    sumSq += s * s
  }
  const rms = Math.sqrt(sumSq / sampleCount)
  // After frontend normalization, true speech has peak >= 1200 and rms >= 180; anything below is ambient mic hiss
  if (peak < 800 || rms < 110) {
    return { wav: inputWav, audioCtx: 128, silent: true }
  }

  const minTotalBytes = 32000
  const minPadBytes = 8000
  const padBytes = Math.max(minPadBytes, minTotalBytes - pcmLength)
  const totalPcmBytes = pcmLength + padBytes

  const out = Buffer.allocUnsafe(44 + totalPcmBytes)
  out.write("RIFF", 0, "ascii")
  out.writeUInt32LE(36 + totalPcmBytes, 4)
  out.write("WAVE", 8, "ascii")
  out.write("fmt ", 12, "ascii")
  out.writeUInt32LE(16, 16)
  out.writeUInt16LE(1, 20)
  out.writeUInt16LE(1, 22)
  out.writeUInt32LE(16000, 24)
  out.writeUInt32LE(32000, 28)
  out.writeUInt16LE(2, 32)
  out.writeUInt16LE(16, 34)
  out.write("data", 36, "ascii")
  out.writeUInt32LE(totalPcmBytes, 40)

  inputWav.copy(out, 44, pcmOffset, pcmOffset + pcmLength)
  out.fill(0, 44 + pcmLength)

  const fadeSamples = Math.min(240, sampleCount)
  const fadeStart = sampleCount - fadeSamples
  for (let i = 0; i < fadeSamples; i++) {
    const byteIdx = 44 + (fadeStart + i) * 2
    const val = out.readInt16LE(byteIdx)
    const scale = 1 - i / fadeSamples
    out.writeInt16LE(Math.round(val * scale), byteIdx)
  }

  const durationSec = totalPcmBytes / 32000
  const rawCtx = Math.ceil((durationSec * 50 + 20) / 32) * 32
  const audioCtx = Math.min(1500, Math.max(128, rawCtx))

  return { wav: out, audioCtx, silent: false }
}

// Reject any non-Latin scripts (Cyrillic/Russian, CJK, Arabic, Hebrew, Hangul, Thai, Devanagari)
const NON_LATIN_SCRIPT_REGEX = /[\u0400-\u052F\u0590-\u06FF\u0900-\u0E7F\u2E80-\u9FFF\uAC00-\uD7AF]/

const HALLUCINATION_PATTERNS = [
  /^legendas?\s+pela\s+comunidade.*$/i,
  /^obrigad[oa]\s+por\s+assistir[.!]*$/i,
  /^subtitles?\s+by.*$/i,
  /^amara\.org.*$/i,
  /^inscreva-se\s+no\s+canal[.!]*$/i,
  /^thank(?:s|\s+you)(?:\s+for\s+watching)?[.!]*$/i,
  /^you[.!]*$/i,
  /^mbc.*$/i,
  /^[\s.,!?;:\-…]+$/,
]

/**
 * Corrects Brazilian-accented phonetic transcriptions of common English gaming, reverse-engineering,
 * AI, and software development terms back into their canonical spelling while keeping the text in Portuguese.
 */
const TECH_PHONETIC_RULES: Array<[RegExp, string | ((match: string) => string)]> = [
  // Informal PT-BR & Dev contractions
  [/\bfazum\b/gi, "faz um"],
  [/\bcriaum\b/gi, "cria um"],

  // Gaming & Cheats (cheat, free, Fortnite, etc.)
  [
    /\b(?:fort\s*nite|fort\s*night|forte\s*night|forte\s*noite|forte\s*nite|forte\s*naite|fortinite|fortinaite|fortinait|for\s*night|fornite|forty\s*night|forte\s*norte)\b/gi,
    "Fortnite",
  ],
  [/\b(?:chite|chit|xite|xit|cheet|shite|chiti|xiti)\b/gi, "cheat"],
  [/\b(?:chites|chits|xites|xits|cheets)\b/gi, "cheats"],
  [/\b(um|o|pro|do|de|esse|meu|no|faz\s+um|cria\s+um)\s+(?:tite|titi|sheet|fit|kit)\b/gi, "$1 cheat"],
  [/\b(?:tite|titi|sheet)\s+(?:free|fri|frí|frio|pro|de|do|no)\b/gi, (m) => m.replace(/^(?:tite|titi|sheet)/i, "cheat")],
  [
    /\b(cheat|versão|modo|acesso|jogo|plano|teste|bot|script|conta|download|tá|é|100%|totalmente|de\s+graça)\s+(?:fri|frí|frio)\b/gi,
    "$1 free",
  ],
  [/\b(?:fri|frí)\b/gi, "free"],
  [/\b(?:aim\s*bot|eimbot|einbot|aimbote|eimbote|em\s*bot)\b/gi, "aimbot"],
  [/\b(?:trigger\s*bot|trigerbot|triger\s*bot)\b/gi, "triggerbot"],
  [/\b(?:wall\s*hack|ualhack|uolhack|wall\s*rack)\b/gi, "wallhack"],
  [/\b(?:over\s*lei|overlei|ouverlei|over\s*lay)\b/gi, "overlay"],
  [/\b(?:im\s*gui|imgui|in\s*gui)\b/gi, "ImGui"],
  [/\b(?:bai\s*pass|baipass|baipás|by\s*pass)\b/gi, "bypass"],
  [/\b(?:ofisset|ofset|off\s*set|oficete)\b/gi, "offset"],
  [/\b(?:ofissets|ofsets|off\s*sets)\b/gi, "offsets"],
  [/\b(?:espufer|ispufer|spufer|spooffer)\b/gi, "spoofer"],
  [/\b(?:ruque|huque|huk)\b/gi, "hook"],
  [/\b(?:no\s+ricoil|no\s+recoio|no\s+recoil|ricoil)\b/gi, "recoil"],
  [/\b(?:valorante)\b/gi, "Valorant"],
  [/\b(?:roblóquis|roblocs|roblocks)\b/gi, "Roblox"],
  [/\b(?:mainecraft|maine\s*craft|mine\s*craft)\b/gi, "Minecraft"],
  [/\b(?:uarzone|war\s*zone)\b/gi, "Warzone"],
  [/\b(?:five\s*m|faive\s*m|faivem)\b/gi, "FiveM"],

  // AI Models & Tools (Claude, ChatGPT, Gemini, OpenAI, Gambiarra Infinite)
  [/\b(?:claudie|claudi|claud|cl[áa]udio|cloude)\b/gi, "Claude"],
  [/\b(o|no|pro|do|com|pelo|usa|usar)\s+cloud\b/gi, "$1 Claude"],
  [/\b(?:chat\s*gpt|xat\s*gpt|cha\s*gpt|chatgpt)\b/gi, "ChatGPT"],
  [/\b(?:open\s*ai|open\s*ia|openai)\b/gi, "OpenAI"],
  [/\b(?:geminai|gêmini|gemini)\b/gi, "Gemini"],
  [/\b(?:dip\s*sik|deep\s*seek|dipsik)\b/gi, "DeepSeek"],
  [/\b(?:gambiarra\s+infinit[eiy]|gambiarra\s+infinte)\b/gi, "Gambiarra Infinite"],

  // Programming & Dev keywords (create, script, build, etc.)
  [/\b(?:crieite|crieit|criate|krieit|crie-te|criei-te|crie\s+ti|criei\s+ti|crie\s+it)\b/gi, "create"],
  [/\b(?:escript|iscript|escripte|iscripti)\b/gi, "script"],
  [/\b(?:escripts|iscripts|escriptes)\b/gi, "scripts"],
  [/\b(?:biuld|biulde|bilde)\b/gi, "build"],
  [/\b(?:taipe\s*script|taipescript|type\s*script)\b/gi, "TypeScript"],
  [/\b(?:java\s*script)\b/gi, "JavaScript"],
  [/\b(?:riact|riect)\b/gi, "React"],
  [/\b(?:paiton|páiton|payton)\b/gi, "Python"],
  [/\b(?:prômpti|prompte|pronpt)\b/gi, "prompt"],
  [/\b(?:deplói|diploi)\b/gi, "deploy"],
  [/\b(?:comite|comit)\b/gi, "commit"],
  [/\b(?:dibug|de\s*bug)\b/gi, "debug"],
  [/\b(?:dilei|delei|delêi)\b/gi, "delay"],
  [/\b(?:fronte?\s*end|front-end)\b/gi, "frontend"],
  [/\b(?:beque\s*end|back\s*end|back-end)\b/gi, "backend"],
  [/\b(?:draiver|draive)\b/gi, "driver"],
  [/\b(?:quernel|cernel)\b/gi, "kernel"],
  [/\b(?:git\s*hub|guithub|guit\s*hub)\b/gi, "GitHub"],
]

export function applySmartTechDictionary(text: string): string {
  let out = text
  for (const [pattern, replacement] of TECH_PHONETIC_RULES) {
    out = typeof replacement === "string"
      ? out.replace(pattern, replacement)
      : out.replace(pattern, replacement)
  }
  return out
}

function collapseRepetitions(text: string): string {
  return text
    .replace(/\b(\S+(?:\s+\S+){0,5}?)[,.!?]?(?:\s+\1[,.!?]?){3,}/gi, "$1")
    .replace(/\s+/g, " ")
    .trim()
}

export function cleanWhisperText(raw: string): string {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !/^\[.*\]$/.test(line) && !/^\(.*\)$/.test(line) && !/^\*.*\*$/.test(line))

  // Strip any words containing non-Latin scripts (such as Russian/Cyrillic, CJK, Arabic)
  const latinWords = lines
    .join(" ")
    .replace(/\[[^\]]*\]/g, " ")
    .split(/\s+/)
    .filter((word) => word && !NON_LATIN_SCRIPT_REGEX.test(word))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()

  if (!latinWords) return ""
  for (const pat of HALLUCINATION_PATTERNS) {
    if (pat.test(latinWords)) return ""
  }
  return applySmartTechDictionary(collapseRepetitions(latinWords))
}

let activeInferencePromise: Promise<string> | null = null
let latestQueuedJob: {
  run: () => Promise<string>
  resolve: (val: string) => void
  reject: (err: unknown) => void
} | null = null

function scheduleSerializedInference(run: () => Promise<string>): Promise<string> {
  if (!activeInferencePromise) {
    const p = run().finally(() => {
      activeInferencePromise = null
      if (latestQueuedJob) {
        const next = latestQueuedJob
        latestQueuedJob = null
        scheduleSerializedInference(next.run).then(next.resolve, next.reject)
      }
    })
    activeInferencePromise = p
    return p
  }

  return new Promise<string>((resolve, reject) => {
    if (latestQueuedJob) {
      latestQueuedJob.resolve("")
    }
    latestQueuedJob = { run, resolve, reject }
  })
}

export async function transcribeWavBase64(wavBase64: string, language = "pt", _contextHint = ""): Promise<string> {
  const paths = resolveWhisperPaths()
  if (!paths) {
    throw new Error("Local Whisper STT engine not found in deps/whisper")
  }
  const cleanB64 = wavBase64.replace(/^data:audio\/[^;]+;base64,/, "").trim()
  if (!cleanB64) return ""
  const rawBuf = Buffer.from(cleanB64, "base64")
  if (rawBuf.length < 44) return ""

  const { wav, audioCtx, silent } = prepareSafeWav16k(rawBuf)
  if (silent) return ""

  const lang = normalizeLanguage(language)

  return scheduleSerializedInference(async () => {
    const port = await ensureWhisperServer(paths)
    if (port) {
      try {
        const form = new FormData()
        form.append("file", new Blob([new Uint8Array(wav)], { type: "audio/wav" }), "audio.wav")
        form.append("language", lang)
        form.append("response_format", "json")
        form.append("temperature", "0.0")
        form.append("temperature_inc", "0.0")
        form.append("audio_ctx", String(audioCtx))
        form.append("no_timestamps", "false")
        const res = await fetch(`http://127.0.0.1:${port}/inference`, {
          method: "POST",
          body: form,
          signal: AbortSignal.timeout(8_000),
        })
        if (res.ok) {
          const json = (await res.json().catch(() => null)) as { text?: string } | null
          if (typeof json?.text === "string") {
            return cleanWhisperText(json.text)
          }
        }
      } catch {
        /* fallback to whisper-cli.exe */
      }
    }

    const tmpFile = path.join(
      os.tmpdir(),
      `gb-stt-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.wav`,
    )
    fs.writeFileSync(tmpFile, wav)
    try {
      const threads = getOptimalThreads()
      const args = [
        "-m",
        paths.model,
        "-f",
        tmpFile,
        "-np",
        "-t",
        threads,
        "-bs",
        "1",
        "-bo",
        "1",
        "-mc",
        "0",
        "-et",
        "2.0",
        "-nf",
        "-sns",
        "-ac",
        String(audioCtx),
        "-l",
        lang,
      ]
      const { stdout } = await execFileAsync(paths.cli, args, {
        timeout: 12_000,
        windowsHide: true,
        maxBuffer: 1024 * 1024,
      })
      return cleanWhisperText(stdout)
    } finally {
      try {
        fs.unlinkSync(tmpFile)
      } catch {
        /* ignore */
      }
    }
  })
}
