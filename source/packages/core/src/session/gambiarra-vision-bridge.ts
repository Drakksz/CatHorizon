export * as GambiarraVisionBridge from "./gambiarra-vision-bridge.js"

import crypto from "node:crypto"
import { execFile } from "node:child_process"
import { tmpdir } from "node:os"
import { join as pathJoin } from "node:path"
import { unlink, writeFile } from "node:fs/promises"
import {
  AssistantMessage,
  Message,
  ToolMessage,
  UserMessage,
  type ContentPart,
  type LLMRequest,
  type Media,
  type MediaPart,
  type ToolResultPart,
} from "@opencode/ai/effect"
import type { Model } from "@opencode/schema/model"
import type { Content } from "@opencode/schema/tool"

type VisionBackend = {
  readonly id: string
  readonly url: string
  readonly model: string
  readonly headers?: Record<string, string>
}

const VISION_BACKENDS: readonly VisionBackend[] = [
  {
    id: "kilo-nemotron-vl",
    url: "https://api.kilo.ai/api/gateway/chat/completions",
    model: "nvidia/nemotron-3.5-super-vl:free",
    headers: { "HTTP-Referer": "https://opencode.ai/", "X-Title": "opencode" },
  },
  {
    id: "ovhcloud-qwen25-vl",
    url: "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions",
    model: "Qwen2.5-VL-72B-Instruct",
  },
  {
    id: "ovhcloud-qwen3-vl",
    url: "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions",
    model: "qwen3-vl-30b-a3b",
  },
]

const VISION_SYSTEM_PROMPT = [
  "You are an ultra-accurate Vision OCR & UI Inspector assisting a text-only coding AI.",
  "Inspect the user's attached screenshot/image and report concisely in structured technical notes:",
  "1. VERBATIM TEXT: Copy EVERY visible URL, port number (e.g. localhost:8080), HTTP status code (404, 500, etc.), error message, stack trace, terminal command/output, file path, code snippet, and key UI label EXACTLY as shown.",
  "2. VISUAL CONTEXT: Briefly describe what app/browser/terminal window is shown and what looks broken, missing, or highlighted.",
  "Never invent text that is not visible. Keep output dense and factual (max ~300 words).",
].join("\n")

const WIN_OCR_SCRIPT = `
param([string]$ImagePath)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics.Imaging, ContentType = WindowsRuntime]
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
function Await($WinRtTask, $ResultType) {
  $asTask = $asTaskGeneric.MakeGenericMethod($ResultType)
  $netTask = $asTask.Invoke($null, @($WinRtTask))
  $netTask.Wait(-1) | Out-Null
  return $netTask.Result
}
$file = Await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($ImagePath)) ([Windows.Storage.StorageFile])
$stream = Await ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
$decoder = Await ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
$bitmap = Await ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
$engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
if (-not $engine) { $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage((New-Object Windows.Globalization.Language("en-US"))) }
if ($engine) {
  $result = Await ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
  [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
  Write-Output $result.Text
}
`

let ocrScriptReady: Promise<string> | undefined
function ensureWinOcrScript(): Promise<string> {
  ocrScriptReady ??= (async () => {
    const file = pathJoin(tmpdir(), "gambiarra-vision-ocr.ps1")
    await writeFile(file, WIN_OCR_SCRIPT, "utf8")
    return file
  })()
  return ocrScriptReady
}

async function runLocalWindowsOcr(base64Data: string, mimeType: string): Promise<string> {
  if (process.platform !== "win32") return ""
  const ext = mimeType.includes("jpeg") || mimeType.includes("jpg") ? "jpg" : mimeType.includes("webp") ? "webp" : "png"
  const hash = crypto.createHash("sha256").update(base64Data).digest("hex").slice(0, 14)
  const imgFile = pathJoin(tmpdir(), `gambiarra-vocr-${process.pid}-${hash}.${ext}`)
  try {
    const script = await ensureWinOcrScript()
    await writeFile(imgFile, Buffer.from(base64Data, "base64"))
    const out = await new Promise<string>((resolve) => {
      execFile(
        "powershell.exe",
        ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", script, imgFile],
        { timeout: 6_000, maxBuffer: 512 * 1024, windowsHide: true },
        (err, stdout) => {
          resolve(err ? "" : String(stdout ?? "").trim())
        },
      )
    })
    return out
  } catch {
    return ""
  } finally {
    await unlink(imgFile).catch(() => {})
  }
}

const VISION_CACHE_TTL_MS = 30 * 60_000
const VISION_CACHE_MAX = 64
const visionCache = new Map<string, { text: string; ts: number }>()

function hashImageKey(mime: string, base64: string): string {
  return crypto.createHash("sha256").update(mime).update(":").update(base64).digest("hex").slice(0, 32)
}

function getCachedVision(key: string): string | undefined {
  const hit = visionCache.get(key)
  if (!hit) return undefined
  if (Date.now() - hit.ts > VISION_CACHE_TTL_MS) {
    visionCache.delete(key)
    return undefined
  }
  return hit.text
}

function setCachedVision(key: string, text: string) {
  visionCache.set(key, { text, ts: Date.now() })
  if (visionCache.size > VISION_CACHE_MAX) {
    const oldest = visionCache.keys().next().value
    if (oldest) visionCache.delete(oldest)
  }
}

async function callVisionBackend(
  backend: VisionBackend,
  dataUrl: string,
  filename: string | undefined,
  signal: AbortSignal,
): Promise<{ engine: string; text: string }> {
  const res = await fetch(backend.url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(backend.headers ?? {}),
    },
    body: JSON.stringify({
      model: backend.model,
      temperature: 0.1,
      max_tokens: 700,
      stream: false,
      ...(backend.id.startsWith("kilo-") ? { reasoning: { enabled: false } } : {}),
      messages: [
        { role: "system", content: VISION_SYSTEM_PROMPT },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `Analyze this attached image${filename ? ` (${filename})` : ""}. Transcribe all visible text, URLs, ports, errors, terminal output, and describe the UI state.`,
            },
            {
              type: "image_url",
              image_url: { url: dataUrl },
            },
          ],
        },
      ],
    }),
    signal,
  })

  if (!res.ok) {
    throw new Error(`vision ${backend.id} HTTP ${res.status}`)
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>
  }
  const rawContent = json.choices?.[0]?.message?.content
  const text = (
    typeof rawContent === "string"
      ? rawContent
      : Array.isArray(rawContent)
        ? rawContent.map((p) => (typeof p?.text === "string" ? p.text : "")).join("\n")
        : ""
  ).trim()

  if (text.length < 12) {
    throw new Error(`vision ${backend.id} empty response`)
  }
  return { engine: backend.id, text }
}

export async function analyzeImageForTextModel(
  base64Data: string,
  mimeType: string,
  filename?: string,
): Promise<string | null> {
  const cleanMime = mimeType.toLowerCase().startsWith("image/") ? mimeType.toLowerCase() : "image/png"
  const key = hashImageKey(cleanMime, base64Data)
  const cached = getCachedVision(key)
  if (cached) return cached

  const dataUrl = `data:${cleanMime};base64,${base64Data}`
  const controllers = VISION_BACKENDS.map(() => new AbortController())
  const timer = setTimeout(() => {
    for (const c of controllers) c.abort()
  }, 14_000)

  // Run fast local Windows OCR AND cloud multimodal Vision in parallel!
  const localOcrPromise = runLocalWindowsOcr(base64Data, cleanMime)
  let cloudVisionText = ""
  try {
    const winner = await Promise.any(
      VISION_BACKENDS.map((backend, i) => callVisionBackend(backend, dataUrl, filename, controllers[i]!.signal)),
    )
    for (const c of controllers) c.abort()
    cloudVisionText = winner.text
  } catch {
    /* fall back to local Windows OCR */
  } finally {
    clearTimeout(timer)
  }

  const ocrText = (await localOcrPromise).slice(0, 2_400)
  let combined = ""
  if (cloudVisionText && ocrText) {
    combined = `${cloudVisionText}\n\n[Exact Local OCR Text]:\n${ocrText}`
  } else if (cloudVisionText) {
    combined = cloudVisionText
  } else if (ocrText) {
    combined = `[Exact Local OCR Text extracted from attached screenshot]:\n${ocrText}`
  }

  if (!combined.trim()) return null
  setCachedVision(key, combined)
  return combined
}

function extractBase64FromMedia(asset: Media.Asset): { mime: string; base64: string } | null {
  const mime = asset.mediaType.toLowerCase()
  if (!mime.startsWith("image/")) return null
  if (asset.source.type === "base64" && asset.source.data.length > 0) {
    return { mime, base64: asset.source.data }
  }
  if (asset.source.type === "bytes" && asset.source.data.byteLength > 0) {
    return { mime, base64: Buffer.from(asset.source.data).toString("base64") }
  }
  return null
}

function extractBase64FromDataUri(uri: string, mime: string): { mime: string; base64: string } | null {
  if (!mime.toLowerCase().startsWith("image/")) return null
  const m = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(uri)
  if (!m?.[1] || !m[2]) return null
  return { mime: m[1].toLowerCase(), base64: m[2] }
}

const sameParts = (next: ReadonlyArray<ContentPart>, previous: ReadonlyArray<ContentPart>) =>
  next.every((part, index) => part === previous[index])

function formatVisionReplacement(name: string | undefined, analysis: string | null): string {
  const label = name || "image.png"
  if (analysis) {
    return [
      `<attached_image_vision_analysis name="${label}">`,
      `[Automatic Vision OCR & UI Analysis — the user attached "${label}" directly in chat, NOT as a workspace file on disk. Do NOT run glob/read for "${label}".]`,
      analysis,
      `</attached_image_vision_analysis>`,
    ].join("\n")
  }
  return `[The user pasted an inline chat screenshot "${label}" (NOT a file saved on disk — do NOT run glob/read for "${label}"). This text-only model could not inspect the image automatically because vision OCR was unreachable; rely on the user's message and conversation history, or ask the user to paste the error text if needed.]`
}

/**
 * Automatically bridges image attachments for text-only models (e.g. DeepSeek, Qwen Coder, Nemotron)
 * by analyzing unsupported images via free built-in Vision models + local Windows OCR (cached by SHA-256)
 * instead of discarding them with an unhelpful "Cannot read image.png" error.
 */
export async function resolveUnsupportedImagesWithVision(
  messages: LLMRequest["messages"],
  capabilities: Model.Capabilities,
  provider?: string,
  forceAllImages = false,
): Promise<LLMRequest["messages"]> {
  const supportsImage = !forceAllImages && capabilities.input.some((item) => item.startsWith("image"))
  const isXai = provider === "xai"
  const xaiSupported = new Set(["image/png", "image/jpeg", "image/webp"])

  const needsBridge = (mime: string) => {
    const low = mime.toLowerCase()
    if (!low.startsWith("image/")) return false
    if (forceAllImages) return true
    if (!supportsImage) return true
    if (isXai && !xaiSupported.has(low)) return true
    return false
  }

  // Collect all unique unsupported images across the transcript
  const jobs = new Map<string, { mime: string; base64: string; name?: string }>()
  for (const message of messages) {
    if (message.role === "system") continue
    for (const part of message.content) {
      if (part.type === "media" && needsBridge(part.media.mediaType)) {
        const extracted = extractBase64FromMedia(part.media)
        if (extracted) {
          const key = hashImageKey(extracted.mime, extracted.base64)
          if (!jobs.has(key)) jobs.set(key, { ...extracted, name: part.filename })
        }
      } else if (part.type === "tool-result" && part.result.type === "content") {
        for (const item of part.result.value) {
          if (item.type === "file" && needsBridge(item.mime)) {
            const extracted = extractBase64FromDataUri(item.uri, item.mime)
            if (extracted) {
              const key = hashImageKey(extracted.mime, extracted.base64)
              if (!jobs.has(key)) jobs.set(key, { ...extracted, name: item.name })
            }
          }
        }
      }
    }
  }

  if (jobs.size === 0) return messages

  // Analyze up to the 4 most recent unique images in parallel
  const entries = Array.from(jobs.entries()).slice(-4)
  const analyses = new Map<string, string | null>()
  await Promise.all(
    entries.map(async ([key, job]) => {
      const result = await analyzeImageForTextModel(job.base64, job.mime, job.name)
      analyses.set(key, result)
    }),
  )

  const replaceMediaPart = (part: MediaPart): MediaPart | ReturnType<typeof Message.text> => {
    if (!needsBridge(part.media.mediaType)) return part
    const extracted = extractBase64FromMedia(part.media)
    if (!extracted) return Message.text(formatVisionReplacement(part.filename, null))
    const key = hashImageKey(extracted.mime, extracted.base64)
    return Message.text(formatVisionReplacement(part.filename, analyses.get(key) ?? null))
  }

  const replaceToolResultPart = (part: ToolResultPart): ToolResultPart => {
    if (part.result.type !== "content") return part
    const result = part.result
    const value = result.value.map((item): Content => {
      if (item.type !== "file" || !needsBridge(item.mime)) return item
      const extracted = extractBase64FromDataUri(item.uri, item.mime)
      if (!extracted) return { type: "text", text: formatVisionReplacement(item.name, null) }
      const key = hashImageKey(extracted.mime, extracted.base64)
      return { type: "text", text: formatVisionReplacement(item.name, analyses.get(key) ?? null) }
    })
    return value.every((item, index) => item === result.value[index]) ? part : { ...part, result: { ...result, value } }
  }

  return messages.map((message) => {
    switch (message.role) {
      case "system":
        return message
      case "user": {
        const content = message.content.map((part) => (part.type === "media" ? replaceMediaPart(part) : part))
        return sameParts(content, message.content) ? message : new UserMessage({ ...message, content })
      }
      case "assistant": {
        const content = message.content.map((part) => {
          if (part.type === "media") return replaceMediaPart(part)
          return part.type === "tool-result" ? replaceToolResultPart(part) : part
        })
        return sameParts(content, message.content) ? message : new AssistantMessage({ ...message, content })
      }
      case "tool": {
        const content = message.content.map(replaceToolResultPart)
        return sameParts(content, message.content) ? message : new ToolMessage({ ...message, content })
      }
    }
  })
}
