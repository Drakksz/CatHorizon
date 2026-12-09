export * as GambiarraImage from "./gambiarra-image.js"

import fs from "node:fs"
import path from "node:path"
import { Global } from "@opencode/util/global"

import { renewAllowance } from "@opencode/util/larpcode-account-renewal"

// Dedicated GambiarraImage configuration & generator.
// Kept strictly isolated from OpenCode's text model catalog and Local API Gateway.
const CONFIG_FILE = path.join(Global.Path.data, "gambiarra-images.json")
const CHATS_FILE = path.join(Global.Path.data, "gambiarra-image-chats.json")

export type ImageProviderType =
  | "pollinations-free"
  | "ai-horde-image"
  | "hf-gradio-image"
  | "freeapi-pro"
  | "veida-ai"
  | "kavel-ai"
  | "openai-images"

export type ImageProviderConfig = {
  id: string
  name: string
  type: ImageProviderType
  baseURL: string
  apiKey?: string
  models: string[]
  builtin?: boolean
}

export type ImageSettings = {
  defaultProviderId: string
  defaultModel: string
  defaultWidth: number
  defaultHeight: number
  customProviders: ImageProviderConfig[]
}

export const POLLINATIONS_FREE_PROVIDER: ImageProviderConfig = {
  id: "pollinations-free",
  name: "Pollinations (Free)",
  type: "pollinations-free",
  baseURL: "https://image.pollinations.ai/prompt",
  // Verified keyless models on image.pollinations.ai
  models: ["flux", "sana"],
  builtin: true,
}

export const AI_HORDE_IMAGE_PROVIDER: ImageProviderConfig = {
  id: "ai-horde-image",
  name: "AI Horde (Free · 167+ Models)",
  type: "ai-horde-image",
  baseURL: "https://aihorde.net/api/v2",
  models: [
    "auto-fast",
    "Dreamshaper",
    "Deliberate",
    "AlbedoBase XL (SDXL)",
    "Flux.1-Schnell fp8 (Compact)",
    "Z-Image-Turbo",
    "ICBINP - I Can't Believe It's Not Photography",
    "AbsoluteReality",
  ],
  builtin: true,
}

export const HF_FLUX_DEV_PROVIDER: ImageProviderConfig = {
  id: "hf-flux-dev",
  name: "HF FLUX.1-dev (Free)",
  type: "hf-gradio-image",
  baseURL: "https://black-forest-labs-flux-1-dev.hf.space",
  models: ["FLUX.1-dev"],
  builtin: true,
}

export const HF_SD3_MEDIUM_PROVIDER: ImageProviderConfig = {
  id: "hf-sd3-medium",
  name: "HF SD3 Medium (Free)",
  type: "hf-gradio-image",
  baseURL: "https://stabilityai-stable-diffusion-3-medium.hf.space",
  models: ["stable-diffusion-3-medium"],
  builtin: true,
}

export const HF_HIDREAM_PROVIDER: ImageProviderConfig = {
  id: "hf-hidream",
  name: "HF HiDream-I1-Fast (Free)",
  type: "hf-gradio-image",
  baseURL: "https://hidream-ai-hidream-i1-dev.hf.space",
  models: ["HiDream-I1-Fast"],
  builtin: true,
}

export const HF_SANASPRINT_PROVIDER: ImageProviderConfig = {
  id: "hf-sanasprint",
  name: "HF SanaSprint (Free)",
  type: "hf-gradio-image",
  baseURL: "https://efficient-large-model-sanasprint.hf.space",
  models: ["SanaSprint"],
  builtin: true,
}

export const HF_KOLORS_PROVIDER: ImageProviderConfig = {
  id: "hf-kolors",
  name: "HF Kwai Kolors (Free)",
  type: "hf-gradio-image",
  baseURL: "https://kwai-kolors-kolors.hf.space",
  models: ["Kolors"],
  builtin: true,
}

export const HF_Z_IMAGE_TURBO_PROVIDER: ImageProviderConfig = {
  id: "hf-z-image-turbo",
  name: "HF Z-Image-Turbo (Free)",
  type: "hf-gradio-image",
  baseURL: "https://mrfakename-z-image-turbo.hf.space",
  models: ["Z-Image-Turbo"],
  builtin: true,
}

export const HF_SD35_LARGE_PROVIDER: ImageProviderConfig = {
  id: "hf-sd35-large",
  name: "HF SD 3.5 Large (Free)",
  type: "hf-gradio-image",
  baseURL: "https://stabilityai-stable-diffusion-3-5-large-turbo.hf.space",
  models: ["stable-diffusion-3.5-large-turbo", "stable-diffusion-3.5-large"],
  builtin: true,
}

export const FREEAPI_PRO_PROVIDER: ImageProviderConfig = {
  id: "freeapi-pro",
  name: "FreeAPI.Pro (Flux Dev)",
  type: "freeapi-pro",
  baseURL: "https://freeapi.pro/api/tti",
  models: ["flux_dev"],
  builtin: true,
}

export const VEIDA_AI_PROVIDER: ImageProviderConfig = {
  id: "veida-ai",
  name: "Veida AI (Free)",
  type: "veida-ai",
  baseURL: "https://veida.ai",
  models: ["veida-image-v1"],
  builtin: true,
}

export const KAVEL_AI_PROVIDER: ImageProviderConfig = {
  id: "kavel-ai",
  name: "Kavel AI (Free)",
  type: "kavel-ai",
  baseURL: "https://www.kavel.ai",
  models: ["kavel-image-v1"],
  builtin: true,
}

export const BUILTIN_IMAGE_PROVIDERS: readonly ImageProviderConfig[] = [
  POLLINATIONS_FREE_PROVIDER,
  AI_HORDE_IMAGE_PROVIDER,
  HF_FLUX_DEV_PROVIDER,
  HF_SD3_MEDIUM_PROVIDER,
  HF_HIDREAM_PROVIDER,
  HF_SANASPRINT_PROVIDER,
  HF_KOLORS_PROVIDER,
  HF_Z_IMAGE_TURBO_PROVIDER,
  HF_SD35_LARGE_PROVIDER,
  VEIDA_AI_PROVIDER,
  KAVEL_AI_PROVIDER,
  FREEAPI_PRO_PROVIDER,
]

const BUILTIN_IMAGE_ID_SET = new Set(BUILTIN_IMAGE_PROVIDERS.map((p) => p.id))

const DEFAULTS: ImageSettings = {
  defaultProviderId: POLLINATIONS_FREE_PROVIDER.id,
  defaultModel: "flux",
  defaultWidth: 1024,
  defaultHeight: 1024,
  customProviders: [],
}

function readSettings(): ImageSettings {
  try {
    const raw = JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8")) as Partial<ImageSettings> | null
    if (!raw || typeof raw !== "object") return { ...DEFAULTS, customProviders: [] }
    const customProviders = Array.isArray(raw.customProviders)
      ? raw.customProviders.flatMap((item): ImageProviderConfig[] => {
          if (!item || typeof item !== "object") return []
          const id = typeof item.id === "string" ? item.id.trim() : ""
          const name = typeof item.name === "string" ? item.name.trim() : id
          const baseURL = typeof item.baseURL === "string" ? item.baseURL.trim() : ""
          if (!id || !baseURL) return []
          const models = Array.isArray(item.models)
            ? item.models.filter((m): m is string => typeof m === "string" && m.trim().length > 0).map((m) => m.trim())
            : []
          return [
            {
              id,
              name: name || id,
              type: item.type === "pollinations-free" ? "pollinations-free" : "openai-images",
              baseURL,
              apiKey: typeof item.apiKey === "string" ? item.apiKey : "",
              models: models.length > 0 ? models : ["gpt-image-1"],
            },
          ]
        })
      : []
    return {
      defaultProviderId:
        typeof raw.defaultProviderId === "string" && raw.defaultProviderId.trim()
          ? raw.defaultProviderId.trim()
          : DEFAULTS.defaultProviderId,
      defaultModel:
        typeof raw.defaultModel === "string" && raw.defaultModel.trim() ? raw.defaultModel.trim() : DEFAULTS.defaultModel,
      defaultWidth:
        typeof raw.defaultWidth === "number" && raw.defaultWidth >= 256 && raw.defaultWidth <= 2048
          ? Math.floor(raw.defaultWidth)
          : DEFAULTS.defaultWidth,
      defaultHeight:
        typeof raw.defaultHeight === "number" && raw.defaultHeight >= 256 && raw.defaultHeight <= 2048
          ? Math.floor(raw.defaultHeight)
          : DEFAULTS.defaultHeight,
      customProviders,
    }
  } catch {
    return { ...DEFAULTS, customProviders: [] }
  }
}

function writeSettings(settings: ImageSettings): void {
  fs.mkdirSync(path.dirname(CONFIG_FILE), { recursive: true })
  const tmp = `${CONFIG_FILE}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(settings, null, 2), "utf8")
  fs.renameSync(tmp, CONFIG_FILE)
}

export function getConfig() {
  const settings = readSettings()
  const providers: ImageProviderConfig[] = [
    ...BUILTIN_IMAGE_PROVIDERS,
    ...settings.customProviders.map((p) => ({ ...p, builtin: false })),
  ]
  return {
    ...settings,
    providers,
    configPath: CONFIG_FILE,
  }
}

export function upsertProvider(input: {
  id?: string
  name: string
  baseURL: string
  apiKey?: string
  models: string[]
}): ImageProviderConfig {
  const name = input.name.trim()
  if (!name) throw new Error("Provider name is required")
  const baseURL = input.baseURL.trim().replace(/\/+$/, "")
  if (!baseURL || !URL.canParse(baseURL)) throw new Error("A valid http(s) Base URL is required")
  const slug = (input.id?.trim() || name)
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
  if (!slug || BUILTIN_IMAGE_ID_SET.has(slug)) {
    throw new Error("Invalid custom image provider ID")
  }
  const models = Array.from(new Set(input.models.map((m) => m.trim()).filter(Boolean)))
  if (models.length === 0) throw new Error("At least one model ID is required")

  const provider: ImageProviderConfig = {
    id: slug,
    name,
    type: "openai-images",
    baseURL,
    apiKey: input.apiKey?.trim() ?? "",
    models,
  }
  const settings = readSettings()
  const idx = settings.customProviders.findIndex((p) => p.id === slug)
  if (idx >= 0) settings.customProviders[idx] = provider
  else settings.customProviders.push(provider)
  writeSettings(settings)
  return provider
}

export function removeProvider(id: string): boolean {
  const settings = readSettings()
  const next = settings.customProviders.filter((p) => p.id !== id)
  if (next.length === settings.customProviders.length) return false
  settings.customProviders = next
  if (settings.defaultProviderId === id) {
    settings.defaultProviderId = POLLINATIONS_FREE_PROVIDER.id
    settings.defaultModel = POLLINATIONS_FREE_PROVIDER.models[0]!
  }
  writeSettings(settings)
  return true
}

export type GenerateImageInput = {
  prompt: string
  providerId?: string
  model?: string
  width?: number
  height?: number
  seed?: number
  contextPrompts?: string[]
  referenceImageDataUrl?: string
  referenceImages?: string[]
}

export type GenerateImageOutput = {
  dataUrl: string
  mimeType: string
  prompt: string
  effectivePrompt: string
  providerId: string
  providerName: string
  model: string
  width: number
  height: number
  seed: number
  durationMs: number
}

function buildEffectivePrompt(prompt: string, contextPrompts?: string[]): string {
  const trimmed = prompt.trim()
  const history = (contextPrompts ?? []).map((p) => p.trim()).filter(Boolean).slice(-3)
  if (history.length === 0) return trimmed
  return `${trimmed}. Keep visual continuity with previous scene context: ${history.join(" -> ")}`
}

function isValidImageBytes(bytes: Buffer): boolean {
  if (bytes.length < 32) return false
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return true
  // PNG: 89 50 4E 47
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return true
  // GIF: GIF8
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) return true
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return true
  }
  // BMP: BM
  if (bytes[0] === 0x42 && bytes[1] === 0x4d) return true
  // AVIF / HEIF: ....ftyp
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) return true
  // Reject HTML / JSON error pages masquerading as images
  const head = bytes.subarray(0, 64).toString("utf8").trimStart().toLowerCase()
  if (head.startsWith("<!doctype") || head.startsWith("<html") || head.startsWith("{") || head.startsWith("error")) {
    return false
  }
  return head.startsWith("<svg")
}

function sleepAbortable(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.resolve()
  return new Promise((resolve) => {
    const onAbort = () => {
      clearTimeout(t)
      resolve()
    }
    const t = setTimeout(() => {
      signal.removeEventListener("abort", onAbort)
      resolve()
    }, ms)
    signal.addEventListener("abort", onAbort, { once: true })
  })
}

function needsPromptTranslationOrRefinement(prompt: string, contextPrompts?: string[]): boolean {
  if (contextPrompts && contextPrompts.length > 0) return true
  // Non-ASCII characters (accents, Portuguese/Spanish/Cyrillic/CJK, etc.) -> translate to clean English
  if (/[^\x20-\x7e]/.test(prompt)) return true
  // Common unaccented Portuguese / Spanish trigger words
  if (
    /\b(um|uma|uns|umas|com|para|sem|sobre|entre|de|da|do|das|dos|na|no|nas|nos|que|estilo|imagem|foto|desenho|crie|gere|faca|gato|cachorro|cidade|floresta|noite|lua|praia|pessoa|homem|mulher|menina|menino|carro|casa)\b/i.test(
      prompt,
    )
  ) {
    return true
  }
  return false
}

let cachedBeaverVisionModel: { id: string; expiresAt: number } | null = null

async function resolveBeaverVisionModel(signal: AbortSignal): Promise<string | undefined> {
  if (cachedBeaverVisionModel && cachedBeaverVisionModel.expiresAt > Date.now()) {
    return cachedBeaverVisionModel.id
  }
  const modelsRes = await fetch("https://net.beaverai.org/v1/models", {
    headers: { accept: "application/json" },
    signal,
  })
  if (!modelsRes.ok) return undefined
  const modelsJson = (await modelsRes.json().catch(() => null)) as {
    data?: Array<{ id?: string; allow_anonymous?: boolean; capabilities?: { vision?: string } }>
  } | null
  const visionModels = (modelsJson?.data ?? [])
    .filter((m) => m.id && m.allow_anonymous && m.capabilities?.vision === "verified")
    .map((m) => m.id!)
  if (visionModels.length === 0) return undefined
  const preferred =
    visionModels.find((id) => /nemotron|qwen/i.test(id)) ??
    visionModels.find((id) => /deepseek/i.test(id)) ??
    visionModels[0]!
  cachedBeaverVisionModel = { id: preferred, expiresAt: Date.now() + 5 * 60_000 }
  return preferred
}

function parseRefinedText(json: { choices?: Array<{ message?: { content?: string | null } }> } | null): string | undefined {
  const text = (json?.choices?.[0]?.message?.content ?? "")
    .trim()
    .replace(/^["']+|["']+$/g, "")
    .replace(/\s+/g, " ")
  if (!text || text.length < 8 || text.length > 700) return undefined
  if (/^(sorry|i cannot|i can't|as an ai|error)/i.test(text)) return undefined
  return text
}

// Describe one or more attached reference images + user prompt into a clean English visual prompt
// by racing fast built-in keyless vision models (Kilo VL, OVH Qwen2.5-VL, BeaverAI VL, OpenCode Zen VL).
async function refineWithReferenceImages(
  rawPrompt: string,
  referenceImages: string[],
  contextPrompts?: string[],
): Promise<string | undefined> {
  const validImages = referenceImages.filter((u) => typeof u === "string" && u.startsWith("data:image/")).slice(0, 4)
  if (validImages.length === 0) return undefined

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 16_000)
  try {
    const history = (contextPrompts ?? []).map((p) => p.trim()).filter(Boolean).slice(-3)
    const instruction = [
      validImages.length === 1
        ? "Look carefully at the attached reference image."
        : `Look carefully at all ${validImages.length} attached reference images.`,
      `The user wants to generate a new image based on them with this request: "${rawPrompt}".`,
      ...(history.length > 0 ? [`Previous visual context: ${history.join(" | ")}.`] : []),
      "Write ONE concise, vivid English image-generation prompt (max 75 words) that preserves the key visual identity, subjects, style, colors, and details from the attached image(s) while applying the user's requested changes. Output ONLY the final English prompt, nothing else.",
    ].join(" ")

    const userContent = [
      { type: "text", text: instruction },
      ...validImages.map((url) => ({ type: "image_url", image_url: { url } })),
    ]

    const callVision = async (url: string, headers: Record<string, string>, body: Record<string, unknown>): Promise<string> => {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json", ...headers },
        body: JSON.stringify(body),
        signal: controller.signal,
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const parsed = parseRefinedText((await res.json().catch(() => null)) as any)
      if (!parsed) throw new Error("Empty vision prompt")
      return parsed
    }

    const candidates: Array<Promise<string>> = [
      callVision(
        "https://api.kilo.ai/api/gateway/chat/completions",
        { "HTTP-Referer": "https://opencode.ai/", "X-Title": "opencode" },
        {
          model: "nvidia/nemotron-3.5-super-vl:free",
          max_tokens: 450,
          reasoning: { effort: "none" },
          messages: [{ role: "user", content: userContent }],
        },
      ),
      callVision(
        "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions",
        {},
        {
          model: "Qwen2.5-VL-72B-Instruct",
          max_tokens: 320,
          messages: [{ role: "user", content: userContent }],
        },
      ),
      callVision(
        "https://opencode.ai/zen/v1/chat/completions",
        {
          authorization: "Bearer public",
          "x-opencode-client": "desktop",
          "user-agent": "opencode/1.2.15",
        },
        {
          model: "nemotron-3.5-super-vl-free",
          max_tokens: 320,
          messages: [{ role: "user", content: userContent }],
        },
      ),
      (async () => {
        const preferred = await resolveBeaverVisionModel(controller.signal)
        if (!preferred) throw new Error("No BeaverAI vision model")
        return callVision(
          "https://net.beaverai.org/v1/chat/completions",
          {},
          {
            model: preferred,
            max_tokens: 320,
            messages: [{ role: "user", content: userContent }],
          },
        )
      })(),
    ]

    const winner = await Promise.any(candidates)
    controller.abort()
    return winner
  } catch {
    return undefined
  } finally {
    clearTimeout(timer)
  }
}

// Pollinations Flux works best with clean English visual descriptions.
// Fast-paths clean English prompts immediately; for Portuguese/non-English or multi-turn context,
// races fast built-in keyless backends under a tight 4s cap so generation never stalls 10s.
async function refinePromptForPollinations(
  rawPrompt: string,
  contextPrompts?: string[],
  referenceImages?: string[],
): Promise<string> {
  if (referenceImages && referenceImages.length > 0) {
    const visionPrompt = await refineWithReferenceImages(rawPrompt, referenceImages, contextPrompts)
    if (visionPrompt) return visionPrompt
  }

  if (!needsPromptTranslationOrRefinement(rawPrompt, contextPrompts)) {
    return rawPrompt.trim()
  }

  const history = (contextPrompts ?? []).map((p) => p.trim()).filter(Boolean).slice(-3)
  const instruction =
    history.length > 0
      ? `Convert the user's request into a single vivid, accurate English image-generation prompt (max 50 words, fix any typos/spelling, keep visual continuity with previous prompts: ${history.join(" | ")}). Output ONLY the final English prompt, nothing else.\nRequest: ${rawPrompt}`
      : `Translate and refine this request into a single vivid, accurate English image-generation prompt (max 45 words, fix any typos/spelling, faithfully depict the exact subject requested). Output ONLY the final English prompt, nothing else.\nRequest: ${rawPrompt}`

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 6_500)
  try {
    const callChat = async (
      url: string,
      headers: Record<string, string>,
      model: string,
      extra?: Record<string, unknown>,
    ): Promise<string> => {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json", ...headers },
        body: JSON.stringify({
          model,
          max_tokens: 180,
          temperature: 0.25,
          stream: false,
          messages: [{ role: "user", content: instruction }],
          ...(extra ?? {}),
        }),
        signal: controller.signal,
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const parsed = parseRefinedText((await res.json().catch(() => null)) as any)
      if (!parsed) throw new Error("Empty refined prompt")
      return parsed
    }

    const winner = await Promise.any([
      callChat("https://api.apisfreellm.com/v1/chat/completions", {}, "free-ai"),
      callChat("https://api.jarvisclaw.ai/v1/chat/completions", {}, "auto/free"),
      callChat(
        "https://api.kilo.ai/api/gateway/chat/completions",
        { "HTTP-Referer": "https://opencode.ai/", "X-Title": "opencode" },
        "liquid/lfm-3-1.7b:free",
      ),
      callChat("https://api.vireonix.ai/v1/chat/completions", {}, "vireonix-default"),
      callChat("https://text.pollinations.ai/openai", {}, "openai"),
      (async () => {
        const res = await fetch(`https://text.pollinations.ai/${encodeURIComponent(instruction)}`, {
          method: "GET",
          headers: { accept: "text/plain" },
          signal: controller.signal,
        })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const text = (await res.text()).trim().replace(/^["']+|["']+$/g, "").replace(/\s+/g, " ")
        if (!text || text.length < 4 || text.length > 600 || /error|sorry|cannot/i.test(text.slice(0, 40))) {
          throw new Error("Invalid text.pollinations.ai response")
        }
        return text
      })(),
    ])
    controller.abort()
    return winner
  } catch {
    return buildEffectivePrompt(rawPrompt, contextPrompts)
  } finally {
    clearTimeout(timer)
  }
}


function aspectRatioFromDimensions(width: number, height: number): "1:1" | "16:9" | "9:16" | "4:3" | "3:4" {
  const aspect = width / height
  if (aspect >= 1.55) return "16:9"
  if (aspect <= 0.65) return "9:16"
  if (aspect >= 1.2) return "4:3"
  if (aspect <= 0.85) return "3:4"
  return "1:1"
}

type KieAnonEnvelope = {
  code?: number
  message?: string
  data?: {
    id?: string
    wall?: boolean
    reason?: string
    status?: string
    images?: string[]
    cleanImages?: string[]
  }
}

async function generateViaKieAnonPool(input: {
  base: string
  providerId: string
  providerName: string
  model: string
  prompt: string
  aspectRatio: string
  signal: AbortSignal
}): Promise<{ bytes: Buffer; mimeType: string }> {
  const base = input.base.replace(/\/+$/, "")
  const submit = async () => {
    const headers = {
      "content-type": "application/json",
      accept: "application/json",
      "x-anon-id": `js-${crypto.randomUUID()}`,
    }
    const res = await fetch(`${base}/api/ai/generate`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        provider: "kie",
        mediaType: "image",
        model: input.model,
        scene: "text-to-image",
        prompt: input.prompt,
        options: { aspect_ratio: input.aspectRatio },
      }),
      signal: input.signal,
    })
    const env = (await res.json().catch(() => null)) as KieAnonEnvelope | null
    return { res, env, headers }
  }

  let attempt = await submit()
  const isIpWall = (res: Response, env: KieAnonEnvelope | null) =>
    res.status === 429 ||
    res.status === 402 ||
    res.status === 403 ||
    Boolean(env?.data?.wall) ||
    /insufficient credits|anon_ip_daily|rate.?limit/i.test(env?.message ?? "")

  for (let rot = 1; rot <= 2 && isIpWall(attempt.res, attempt.env); rot++) {
    const renewed = await renewAllowance(`${input.providerId} ip-limit #${rot}`).catch(() => false)
    if (!renewed) break
    attempt = await submit()
  }

  const taskId = attempt.env?.data?.id
  if (!attempt.res.ok || attempt.env?.code !== 0 || !taskId) {
    const msg = attempt.env?.data?.wall
      ? `${input.providerName} daily IP quota reached (${attempt.env.data.reason ?? "limit"})`
      : (attempt.env?.message ?? `${input.providerName} returned HTTP ${attempt.res.status}`)
    throw new Error(msg)
  }

  let consecutiveErrors = 0
  while (!input.signal.aborted) {
    await sleepAbortable(2500, input.signal)
    if (input.signal.aborted) break
    const qRes = await fetch(
      `${base}/api/ai/anon-query?taskId=${encodeURIComponent(taskId)}&provider=kie&mediaType=image`,
      { headers: attempt.headers, signal: input.signal },
    ).catch(() => null)
    if (!qRes || !qRes.ok) {
      consecutiveErrors++
      if (consecutiveErrors >= 8) {
        throw new Error(`${input.providerName} poll failed (${qRes ? `HTTP ${qRes.status}` : "network error"})`)
      }
      continue
    }
    consecutiveErrors = 0
    const qEnv = (await qRes.json().catch(() => null)) as KieAnonEnvelope | null
    if (!qEnv || qEnv.code !== 0) continue
    const imageUrl = qEnv.data?.cleanImages?.[0] || qEnv.data?.images?.[0]
    if (imageUrl) {
      const imgRes = await fetch(imageUrl, { signal: input.signal })
      if (!imgRes.ok) throw new Error(`Failed to fetch ${input.providerName} image (HTTP ${imgRes.status})`)
      const mimeType = imgRes.headers.get("content-type")?.split(";")[0]?.trim() || "image/webp"
      const bytes = Buffer.from(await imgRes.arrayBuffer())
      if (!isValidImageBytes(bytes)) throw new Error(`Invalid or empty image response from ${input.providerName}`)
      return { bytes, mimeType }
    }
    const status = String(qEnv.data?.status ?? "").toLowerCase()
    if (status === "failed" || status === "error" || status === "cancelled" || status === "canceled") {
      throw new Error(`${input.providerName} rejected the prompt or failed to generate`)
    }
  }
  throw new Error(`${input.providerName} image generation timed out`)
}

function detectMimeFromBytes(bytes: Buffer, fallback = "image/png"): string {
  if (bytes.length >= 12) {
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg"
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png"
    if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) return "image/gif"
    if (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    ) {
      return "image/webp"
    }
  }
  return fallback
}

// --- AI Horde Image (167+ live volunteer models, apikey: 0000000000, zero daily IP cap!) ---
let aiHordeImageFastCache: { models: string[]; expiresAt: number } | null = null

async function fetchAiHordeFastImageModels(): Promise<string[]> {
  if (aiHordeImageFastCache && aiHordeImageFastCache.expiresAt > Date.now()) {
    return aiHordeImageFastCache.models
  }
  const preferred = [
    "Dreamshaper",
    "Deliberate",
    "stable_diffusion",
    "AbsoluteReality",
    "AlbedoBase XL (SDXL)",
    "ICBINP - I Can't Believe It's Not Photography",
  ]
  try {
    const res = await fetch("https://aihorde.net/api/v2/status/models?type=image", {
      headers: { accept: "application/json", "Client-Agent": "GambiarraInfinite:5.0" },
      signal: AbortSignal.timeout(7_000),
    })
    if (res.ok) {
      const list = (await res.json().catch(() => [])) as Array<{ name?: string; count?: number; eta?: number }>
      const healthy = list
        .filter(
          (m) =>
            typeof m.name === "string" &&
            m.name.length > 0 &&
            (m.count ?? 0) >= 2 &&
            (m.eta ?? 999) <= 25 &&
            !/nsfw|hentai|porn|yiff|furry/i.test(m.name),
        )
        .sort((a, b) => (a.eta ?? 99) - (b.eta ?? 99) || (b.count ?? 0) - (a.count ?? 0))
        .map((m) => m.name!)
      const ordered = [
        ...preferred.filter((p) => healthy.includes(p)),
        ...healthy.filter((h) => !preferred.includes(h)),
      ].slice(0, 5)
      if (ordered.length > 0) {
        aiHordeImageFastCache = { models: ordered, expiresAt: Date.now() + 3 * 60_000 }
        return ordered
      }
    }
  } catch {
    /* use defaults */
  }
  return aiHordeImageFastCache?.models ?? preferred.slice(0, 4)
}

function aiHordeSafeDimensions(width: number, height: number): { width: number; height: number } {
  // Anonymous apikey 0000000000 allows 0-kudos jobs up to ~576x576 pixels and <=25 steps (multiples of 64).
  const ratio = aspectRatioFromDimensions(width, height)
  if (ratio === "16:9") return { width: 640, height: 384 }
  if (ratio === "9:16") return { width: 384, height: 640 }
  if (ratio === "4:3") return { width: 576, height: 448 }
  if (ratio === "3:4") return { width: 448, height: 576 }
  return { width: 512, height: 512 }
}

async function generateViaAiHordeImage(input: {
  base: string
  model: string
  prompt: string
  width: number
  height: number
  seed: number
  signal: AbortSignal
}): Promise<{ bytes: Buffer; mimeType: string; actualModel: string }> {
  const base = input.base.replace(/\/+$/, "")
  const dims = aiHordeSafeDimensions(input.width, input.height)
  const fastModels = await fetchAiHordeFastImageModels()
  const targetModels =
    !input.model || input.model === "auto-fast"
      ? fastModels.slice(0, 4)
      : [input.model, ...fastModels.filter((m) => m !== input.model).slice(0, 2)]

  const submitOnce = async (models: string[]) => {
    const res = await fetch(`${base}/generate/async`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        apikey: "0000000000",
        "Client-Agent": "GambiarraInfinite:5.0",
      },
      body: JSON.stringify({
        prompt: input.prompt,
        params: {
          width: dims.width,
          height: dims.height,
          steps: 20,
          n: 1,
          seed: String(input.seed),
        },
        models,
        r2: true,
        nsfw: true,
        censor_nsfw: false,
      }),
      signal: input.signal,
    })
    const json = (await res.json().catch(() => null)) as { id?: string; message?: string } | null
    return { res, json }
  }

  let sub = await submitOnce(targetModels)
  if (!sub.res.ok && (sub.res.status === 429 || sub.res.status === 403)) {
    const renewed = await renewAllowance(`ai-horde-image ${sub.res.status}`).catch(() => false)
    if (renewed) sub = await submitOnce(targetModels)
  }
  if (!sub.res.ok || !sub.json?.id) {
    throw new Error(sub.json?.message ?? `AI Horde Image returned HTTP ${sub.res.status}`)
  }

  const jobId = sub.json.id
  const deadline = Date.now() + 70_000
  let consecutiveErrors = 0
  while (!input.signal.aborted && Date.now() < deadline) {
    await sleepAbortable(2000, input.signal)
    if (input.signal.aborted) break
    const pRes = await fetch(`${base}/generate/status/${encodeURIComponent(jobId)}`, {
      headers: { accept: "application/json", "Client-Agent": "GambiarraInfinite:5.0" },
      signal: input.signal,
    }).catch(() => null)
    if (!pRes || !pRes.ok) {
      consecutiveErrors++
      if (consecutiveErrors >= 8) throw new Error("AI Horde Image poll failed")
      continue
    }
    consecutiveErrors = 0
    const pj = (await pRes.json().catch(() => null)) as {
      done?: boolean
      faulted?: boolean
      wait_time?: number
      generations?: Array<{ img?: string; model?: string }>
    } | null
    if (pj?.faulted) throw new Error("AI Horde Image generation faulted")
    if (pj?.done && pj.generations?.[0]?.img) {
      const rawImg = pj.generations[0].img
      const actualModel = pj.generations[0].model || input.model
      let bytes: Buffer
      let mimeType = "image/webp"
      if (rawImg.startsWith("http")) {
        const imgRes = await fetch(rawImg, { signal: input.signal })
        if (!imgRes.ok) throw new Error(`Failed to fetch AI Horde image (HTTP ${imgRes.status})`)
        mimeType = imgRes.headers.get("content-type")?.split(";")[0]?.trim() || "image/webp"
        bytes = Buffer.from(await imgRes.arrayBuffer())
      } else {
        bytes = Buffer.from(rawImg.replace(/^data:image\/\w+;base64,/, ""), "base64")
      }
      if (!isValidImageBytes(bytes)) throw new Error("Invalid or empty image response from AI Horde")
      return { bytes, mimeType: detectMimeFromBytes(bytes, mimeType), actualModel }
    }
  }
  throw new Error("AI Horde Image timed out waiting for volunteer GPU")
}

// --- Hugging Face Public Gradio Spaces (FLUX.1-dev, SD3 Medium, HiDream-I1-Fast, SanaSprint, Kolors, Z-Image-Turbo, SD3.5) ---
type GradioEndpointMeta = {
  apiPrefix: string
  epName: string
  params: Array<{
    parameter_name?: string
    label?: string
    parameter_has_default?: boolean
    parameter_default?: unknown
    type?: { type?: string }
    python_type?: { type?: string }
  }>
}

const gradioInfoCache = new Map<string, { meta: GradioEndpointMeta; expiresAt: number }>()
let zeroGpuCooldownUntil = 0
let pollinationsCooldownUntil = 0

async function resolveGradioEndpoint(base: string, signal: AbortSignal): Promise<GradioEndpointMeta> {
  const cached = gradioInfoCache.get(base)
  if (cached && cached.expiresAt > Date.now()) return cached.meta

  let apiPrefix = "/gradio_api"
  let infoRes = await fetch(`${base}/gradio_api/info`, { headers: { accept: "application/json" }, signal })
  if (!infoRes.ok) {
    apiPrefix = ""
    infoRes = await fetch(`${base}/info`, { headers: { accept: "application/json" }, signal })
  }
  if (!infoRes.ok) throw new Error(`HF Gradio Space /info returned HTTP ${infoRes.status}`)
  const info = (await infoRes.json().catch(() => null)) as {
    named_endpoints?: Record<string, { parameters?: GradioEndpointMeta["params"] }>
  } | null
  const entries = Object.entries(info?.named_endpoints ?? {})
  const picked =
    entries.find(([k]) => /^\/(infer|generate|generate_image|generate_with_status|txt2img|predict|run)$/i.test(k)) ??
    entries.find(([, v]) =>
      Array.isArray(v?.parameters) && v.parameters.some((p) => /prompt/i.test(String(p?.parameter_name ?? p?.label ?? ""))),
    ) ??
    entries[0]
  if (!picked) throw new Error("HF Gradio Space exposed no named_endpoints")
  const meta: GradioEndpointMeta = {
    apiPrefix,
    epName: picked[0],
    params: Array.isArray(picked[1]?.parameters) ? picked[1].parameters : [],
  }
  gradioInfoCache.set(base, { meta, expiresAt: Date.now() + 15 * 60_000 })
  return meta
}

async function generateViaHfGradioSpace(input: {
  base: string
  providerName: string
  model: string
  prompt: string
  width: number
  height: number
  seed: number
  signal: AbortSignal
}): Promise<{ bytes: Buffer; mimeType: string }> {
  const resolvedBase =
    input.model === "stable-diffusion-3.5-large"
      ? "https://stabilityai-stable-diffusion-3-5-large.hf.space"
      : input.base.replace(/\/+$/, "")

  const runOnce = async (): Promise<{ bytes: Buffer; mimeType: string }> => {
    const meta = await resolveGradioEndpoint(resolvedBase, input.signal)
    const clampedW = Math.min(1024, Math.max(512, Math.round(input.width / 64) * 64))
    const clampedH = Math.min(1024, Math.max(512, Math.round(input.height / 64) * 64))
    const payloadData = meta.params.map((p, idx) => {
      const pname = String(p?.parameter_name ?? p?.label ?? "").toLowerCase()
      if (idx === 0 || (pname.includes("prompt") && !pname.includes("negative"))) {
        return input.prompt
      }
      if (pname === "width") return clampedW
      if (pname === "height") return clampedH
      if (pname === "seed") return input.seed
      if (pname.includes("step")) {
        const def = Number(p?.parameter_default)
        return Number.isFinite(def) && def > 0 ? Math.min(def, 28) : 8
      }
      if (p?.parameter_has_default) return p.parameter_default
      const t = String(p?.type?.type ?? p?.python_type?.type ?? "")
      if (t === "boolean" || t === "bool") return true
      if (t === "number" || t === "integer" || t === "int" || t === "float") return 1
      return ""
    })

    const callUrl = `${resolvedBase}${meta.apiPrefix}/call${meta.epName}`
    const callRes = await fetch(callUrl, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ data: payloadData }),
      signal: input.signal,
    })
    const callTxt = await callRes.text()
    if (!callRes.ok) {
      throw new Error(`${input.providerName} POST ${meta.epName} HTTP ${callRes.status}: ${callTxt.slice(0, 120)}`)
    }
    const eventId = (() => {
      try {
        return (JSON.parse(callTxt) as { event_id?: string })?.event_id
      } catch {
        return undefined
      }
    })()
    if (!eventId) throw new Error(`${input.providerName} returned no Gradio event_id`)

    const sseRes = await fetch(`${callUrl}/${encodeURIComponent(eventId)}`, { signal: input.signal })
    const sseTxt = await sseRes.text()
    if (/event:\s*error/i.test(sseTxt)) {
      const errLine = sseTxt.split("\n").find((l) => l.startsWith("data:")) ?? sseTxt.slice(0, 160)
      throw new Error(`${input.providerName} ZeroGPU/Gradio error: ${errLine.slice(0, 140)}`)
    }
    const urlMatch = sseTxt.match(/https?:\/\/[^"'\s\\]+\.(?:png|webp|jpg|jpeg)(?:\?[^"'\s\\]*)?/i)
    const relMatch = sseTxt.match(/"url"\s*:\s*"([^"]+)"/)
    const imgUrl =
      urlMatch?.[0] ??
      (relMatch?.[1]?.startsWith("http")
        ? relMatch[1]
        : relMatch?.[1]
          ? `${resolvedBase}${relMatch[1]}`
          : undefined)
    if (!imgUrl) throw new Error(`${input.providerName} finished without an image URL`)

    const imgRes = await fetch(imgUrl, { signal: input.signal })
    if (!imgRes.ok) throw new Error(`Failed to download ${input.providerName} image (HTTP ${imgRes.status})`)
    const mimeType = imgRes.headers.get("content-type")?.split(";")[0]?.trim() || "image/webp"
    const bytes = Buffer.from(await imgRes.arrayBuffer())
    if (!isValidImageBytes(bytes)) throw new Error(`Invalid or empty image bytes from ${input.providerName}`)
    return { bytes, mimeType: detectMimeFromBytes(bytes, mimeType) }
  }

  try {
    return await runOnce()
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    const isZeroGpuLimit = /zerogpu|quota|exceeded|sign in|429|data:\s*null/i.test(msg)
    if (isZeroGpuLimit) {
      const renewed = await renewAllowance(`hf-zerogpu ${input.model}`).catch(() => false)
      if (renewed) {
        return await runOnce()
      }
      zeroGpuCooldownUntil = Date.now() + 2 * 60_000
    }
    throw err
  }
}

const BUILTIN_IMAGE_FALLBACKS: ReadonlyArray<{ providerId: string; model: string; zeroGpu?: boolean }> = [
  { providerId: "pollinations-free", model: "flux" },
  { providerId: "ai-horde-image", model: "auto-fast" },
  { providerId: "hf-flux-dev", model: "FLUX.1-dev", zeroGpu: true },
  { providerId: "hf-sd3-medium", model: "stable-diffusion-3-medium", zeroGpu: true },
  { providerId: "hf-kolors", model: "Kolors", zeroGpu: true },
  { providerId: "hf-sanasprint", model: "SanaSprint", zeroGpu: true },
  { providerId: "hf-hidream", model: "HiDream-I1-Fast", zeroGpu: true },
  { providerId: "veida-ai", model: "veida-image-v1" },
  { providerId: "kavel-ai", model: "kavel-image-v1" },
  { providerId: "freeapi-pro", model: "flux_dev" },
]

export async function generate(input: GenerateImageInput): Promise<GenerateImageOutput> {
  const rawPrompt = input.prompt.trim()
  if (!rawPrompt) throw new Error("Prompt is required")

  const cfg = getConfig()
  const primary =
    cfg.providers.find((p) => p.id === input.providerId) ??
    cfg.providers.find((p) => p.id === cfg.defaultProviderId) ??
    POLLINATIONS_FREE_PROVIDER

  const allRefs = Array.from(
    new Set(
      [...(input.referenceImages ?? []), ...(input.referenceImageDataUrl ? [input.referenceImageDataUrl] : [])].filter(
        (u) => typeof u === "string" && u.startsWith("data:image/"),
      ),
    ),
  )

  // Compute effective prompt once up front so fallback across built-in providers never re-runs vision/translation.
  const preRefinedPrompt =
    primary.type === "pollinations-free" || primary.builtin
      ? await refinePromptForPollinations(rawPrompt, input.contextPrompts, allRefs)
      : allRefs.length > 0
        ? (await refineWithReferenceImages(rawPrompt, allRefs, input.contextPrompts)) ??
          buildEffectivePrompt(rawPrompt, input.contextPrompts)
        : buildEffectivePrompt(rawPrompt, input.contextPrompts)

  try {
    return await generateWithSingleProvider(input, preRefinedPrompt, { allowPollinationsCooldownWait: true })
  } catch (err) {
    // Never silently switch a user's explicit custom OpenAI-compatible provider to a free built-in one.
    if (!primary.builtin) throw err

    const errors: string[] = [`${primary.id}: ${err instanceof Error ? err.message : String(err)}`]
    const now = Date.now()
    let skippedPollinationsCooldown = false

    for (const fb of BUILTIN_IMAGE_FALLBACKS) {
      if (fb.providerId === primary.id) continue
      if (fb.zeroGpu && now < zeroGpuCooldownUntil) continue
      if (fb.providerId === "pollinations-free" && now < pollinationsCooldownUntil) {
        skippedPollinationsCooldown = true
        continue
      }
      try {
        return await generateWithSingleProvider(
          { ...input, providerId: fb.providerId, model: fb.model },
          preRefinedPrompt,
          { allowPollinationsCooldownWait: false },
        )
      } catch (fbErr) {
        const msg = fbErr instanceof Error ? fbErr.message : String(fbErr)
        errors.push(`${fb.providerId}: ${msg}`)
        if (fb.providerId === "pollinations-free" && /402|429|cooldown|retry-after/i.test(msg)) {
          skippedPollinationsCooldown = true
        }
      }
    }

    // Final safety net: if every instant peer failed and Pollinations was merely cooling down, wait Retry-After and succeed!
    if (skippedPollinationsCooldown && primary.id !== "pollinations-free") {
      try {
        return await generateWithSingleProvider(
          { ...input, providerId: "pollinations-free", model: "flux" },
          preRefinedPrompt,
          { allowPollinationsCooldownWait: true },
        )
      } catch (lastErr) {
        errors.push(`pollinations-free(wait): ${lastErr instanceof Error ? lastErr.message : String(lastErr)}`)
      }
    }

    throw new Error(`All built-in image providers failed (${errors.join(" | ")})`)
  }
}

async function generateWithSingleProvider(
  input: GenerateImageInput,
  preRefinedPrompt?: string,
  opts: { allowPollinationsCooldownWait?: boolean } = {},
): Promise<GenerateImageOutput> {
  const started = Date.now()
  const rawPrompt = input.prompt.trim()
  if (!rawPrompt) throw new Error("Prompt is required")

  const cfg = getConfig()
  const provider =
    cfg.providers.find((p) => p.id === input.providerId) ??
    cfg.providers.find((p) => p.id === cfg.defaultProviderId) ??
    POLLINATIONS_FREE_PROVIDER

  const requestedModel = input.model?.trim() || provider.models[0] || "flux"
  // Guard against saved/stale paid-only Pollinations model names that return HTTP 402
  const model =
    provider.type === "pollinations-free" && !provider.models.includes(requestedModel)
      ? provider.models[0] || "flux"
      : requestedModel
  const width = Math.min(2048, Math.max(256, Math.floor(input.width || cfg.defaultWidth || 1024)))
  const height = Math.min(2048, Math.max(256, Math.floor(input.height || cfg.defaultHeight || 1024)))
  const seed = Number.isFinite(input.seed) ? Math.floor(input.seed!) : Math.floor(Math.random() * 1_000_000_000)
  const allRefs = Array.from(
    new Set(
      [...(input.referenceImages ?? []), ...(input.referenceImageDataUrl ? [input.referenceImageDataUrl] : [])].filter(
        (u) => typeof u === "string" && u.startsWith("data:image/"),
      ),
    ),
  )
  const effectivePrompt =
    preRefinedPrompt ??
    (provider.type === "pollinations-free"
      ? await refinePromptForPollinations(rawPrompt, input.contextPrompts, allRefs)
      : allRefs.length > 0
        ? (await refineWithReferenceImages(rawPrompt, allRefs, input.contextPrompts)) ??
          buildEffectivePrompt(rawPrompt, input.contextPrompts)
        : buildEffectivePrompt(rawPrompt, input.contextPrompts))

  if (provider.type === "ai-horde-image") {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 90_000)
    try {
      const { bytes, mimeType, actualModel } = await generateViaAiHordeImage({
        base: provider.baseURL,
        model,
        prompt: effectivePrompt,
        width,
        height,
        seed,
        signal: controller.signal,
      })
      return {
        dataUrl: `data:${mimeType};base64,${bytes.toString("base64")}`,
        mimeType,
        prompt: rawPrompt,
        effectivePrompt,
        providerId: provider.id,
        providerName: provider.name,
        model: actualModel,
        width,
        height,
        seed,
        durationMs: Date.now() - started,
      }
    } finally {
      clearTimeout(timer)
    }
  }

  if (provider.type === "hf-gradio-image") {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 65_000)
    try {
      const { bytes, mimeType } = await generateViaHfGradioSpace({
        base: provider.baseURL,
        providerName: provider.name,
        model,
        prompt: effectivePrompt,
        width,
        height,
        seed,
        signal: controller.signal,
      })
      return {
        dataUrl: `data:${mimeType};base64,${bytes.toString("base64")}`,
        mimeType,
        prompt: rawPrompt,
        effectivePrompt,
        providerId: provider.id,
        providerName: provider.name,
        model,
        width,
        height,
        seed,
        durationMs: Date.now() - started,
      }
    } finally {
      clearTimeout(timer)
    }
  }

  if (provider.type === "pollinations-free") {
    const base = provider.baseURL.replace(/\/+$/, "")
    const url = new URL(`${base}/${encodeURIComponent(effectivePrompt)}`)
    url.searchParams.set("model", model)
    url.searchParams.set("width", String(width))
    url.searchParams.set("height", String(height))
    url.searchParams.set("nologo", "true")
    url.searchParams.set("seed", String(seed))

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 110_000)
    try {
      const fetchOnce = () =>
        fetch(url, {
          method: "GET",
          headers: { accept: "image/*" },
          signal: controller.signal,
        })

      let res = await fetchOnce()
      // Handle both Pollinations per-IP burst cooldowns (HTTP 402/429 with Retry-After ~40s)
      // AND transient 502/503/504 spikes (including a 503 right after Retry-After expires).
      let serverRetries = 0
      let quotaRetries = 0
      const allowWait = opts.allowPollinationsCooldownWait !== false
      for (let attempt = 1; attempt <= 4 && !res.ok; attempt++) {
        if (res.status === 502 || res.status === 503 || res.status === 504) {
          if (serverRetries >= 2) break
          serverRetries++
          await sleepAbortable(2500, controller.signal)
          if (controller.signal.aborted) break
          res = await fetchOnce()
          continue
        }
        if (res.status === 429 || res.status === 402 || res.status === 403) {
          if (quotaRetries >= 2) break
          quotaRetries++
          const retryAfterRaw = res.headers.get("retry-after")
          const retryAfterSec = retryAfterRaw ? Number.parseInt(retryAfterRaw, 10) : Number.NaN
          if (Number.isFinite(retryAfterSec) && retryAfterSec > 0 && retryAfterSec <= 55) {
            pollinationsCooldownUntil = Date.now() + retryAfterSec * 1000
            if (!allowWait && retryAfterSec > 10) {
              throw new Error(`Pollinations burst cooldown (Retry-After ${retryAfterSec}s)`)
            }
            await sleepAbortable((retryAfterSec + 1) * 1000, controller.signal)
            if (controller.signal.aborted) break
            res = await fetchOnce()
            continue
          }
          const renewed = await renewAllowance(`pollinations-image ${res.status} #${quotaRetries}`).catch(() => false)
          if (!renewed) break
          res = await fetchOnce()
          continue
        }
        break
      }
      const contentType = res.headers.get("content-type")?.split(";")[0]?.trim() || ""
      if (!res.ok) {
        if (contentType.startsWith("image/")) {
          throw new Error(
            res.status === 402 || res.status === 403
              ? `Pollinations returned HTTP ${res.status} (this model requires an API key or hit a temporary free-tier limit). Try again or configure a custom Image API in Settings → Images.`
              : `Pollinations returned HTTP ${res.status}. Please try again.`,
          )
        }
        const text = await res.text().catch(() => "")
        throw new Error(`Pollinations returned HTTP ${res.status}${text ? `: ${text.slice(0, 160)}` : ""}`)
      }
      const resolvedMime = contentType || "image/png"
      if (!resolvedMime.startsWith("image/")) {
        throw new Error(`Unexpected response type from Pollinations: ${resolvedMime}`)
      }
      const bytes = Buffer.from(await res.arrayBuffer())
      if (!isValidImageBytes(bytes)) throw new Error("Invalid or empty image response from Pollinations")
      return {
        dataUrl: `data:${resolvedMime};base64,${bytes.toString("base64")}`,
        mimeType: resolvedMime,
        prompt: rawPrompt,
        effectivePrompt,
        providerId: provider.id,
        providerName: provider.name,
        model,
        width,
        height,
        seed,
        durationMs: Date.now() - started,
      }
    } finally {
      clearTimeout(timer)
    }
  }

  if (provider.type === "freeapi-pro") {
    const ratio = aspectRatioFromDimensions(width, height)
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 30_000)
    try {
      let res = await fetch(provider.baseURL, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ prompt: effectivePrompt, ratio }),
        signal: controller.signal,
      })
      // Never rotate egress on 502/500/504 origin outages — fail fast so built-in fallback takes over immediately.
      if (res.status === 429 || res.status === 402 || res.status === 403) {
        const renewed = await renewAllowance(`freeapi-pro ${res.status}`).catch(() => false)
        if (renewed) {
          res = await fetch(provider.baseURL, {
            method: "POST",
            headers: { "content-type": "application/json", accept: "application/json" },
            body: JSON.stringify({ prompt: effectivePrompt, ratio }),
            signal: controller.signal,
          })
        }
      }
      const data = (await res.json().catch(() => null)) as {
        success?: boolean
        imageUrl?: string
        error?: string
      } | null
      if (!res.ok || !data?.imageUrl) {
        throw new Error(data?.error ?? `FreeAPI.Pro returned HTTP ${res.status}`)
      }
      const imgRes = await fetch(data.imageUrl, { signal: controller.signal })
      if (!imgRes.ok) throw new Error(`Failed to fetch generated image URL (HTTP ${imgRes.status})`)
      const mimeType = imgRes.headers.get("content-type")?.split(";")[0]?.trim() || "image/jpeg"
      const bytes = Buffer.from(await imgRes.arrayBuffer())
      if (!isValidImageBytes(bytes)) throw new Error("Invalid or empty image response from FreeAPI.Pro")
      return {
        dataUrl: `data:${mimeType};base64,${bytes.toString("base64")}`,
        mimeType,
        prompt: rawPrompt,
        effectivePrompt,
        providerId: provider.id,
        providerName: provider.name,
        model,
        width,
        height,
        seed,
        durationMs: Date.now() - started,
      }
    } finally {
      clearTimeout(timer)
    }
  }

  if (provider.type === "veida-ai" || provider.type === "kavel-ai") {
    const aspectRatio = aspectRatioFromDimensions(width, height)
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 120_000)
    try {
      const { bytes, mimeType } = await generateViaKieAnonPool({
        base: provider.baseURL,
        providerId: provider.id,
        providerName: provider.name,
        model,
        prompt: effectivePrompt,
        aspectRatio,
        signal: controller.signal,
      })
      return {
        dataUrl: `data:${mimeType};base64,${bytes.toString("base64")}`,
        mimeType,
        prompt: rawPrompt,
        effectivePrompt,
        providerId: provider.id,
        providerName: provider.name,
        model,
        width,
        height,
        seed,
        durationMs: Date.now() - started,
      }
    } finally {
      clearTimeout(timer)
    }
  }

  // Standard OpenAI-compatible /images/generations endpoint
  const endpoint = provider.baseURL.endsWith("/images/generations")
    ? provider.baseURL
    : `${provider.baseURL.replace(/\/+$/, "")}/images/generations`

  const headers: Record<string, string> = {
    "content-type": "application/json",
    accept: "application/json",
  }
  if (provider.apiKey && provider.apiKey.trim()) {
    headers.authorization = `Bearer ${provider.apiKey.trim()}`
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 90_000)
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model,
        prompt: effectivePrompt,
        n: 1,
        size: `${width}x${height}`,
        response_format: "b64_json",
      }),
      signal: controller.signal,
    })
    const payload = (await res.json().catch(() => null)) as {
      data?: Array<{ b64_json?: string; url?: string }>
      error?: { message?: string }
    } | null

    if (!res.ok) {
      throw new Error(payload?.error?.message ?? `Image API returned HTTP ${res.status}`)
    }
    const first = payload?.data?.[0]
    if (!first) throw new Error("Image API returned no image data")

    let dataUrl: string
    let mimeType = "image/png"
    if (first.b64_json) {
      dataUrl = `data:image/png;base64,${first.b64_json}`
    } else if (first.url) {
      const imgRes = await fetch(first.url, { signal: controller.signal })
      if (!imgRes.ok) throw new Error(`Failed to fetch generated image URL (HTTP ${imgRes.status})`)
      mimeType = imgRes.headers.get("content-type")?.split(";")[0]?.trim() || "image/png"
      const bytes = Buffer.from(await imgRes.arrayBuffer())
      dataUrl = `data:${mimeType};base64,${bytes.toString("base64")}`
    } else {
      throw new Error("Image API returned neither b64_json nor url")
    }

    return {
      dataUrl,
      mimeType,
      prompt: rawPrompt,
      effectivePrompt,
      providerId: provider.id,
      providerName: provider.name,
      model,
      width,
      height,
      seed,
      durationMs: Date.now() - started,
    }
  } finally {
    clearTimeout(timer)
  }
}

export type ImageChatEntry = {
  id: string
  prompt: string
  referenceImages?: string[]
  status: "loading" | "done" | "error"
  startedAt: number
  dataUrl?: string
  mimeType?: string
  model?: string
  providerId?: string
  providerName?: string
  width?: number
  height?: number
  durationMs?: number
  error?: string
}

export type ImageChat = {
  sessionID: string
  title: string
  createdAt: number
  updatedAt: number
  entries: ImageChatEntry[]
}

function readImageChats(): ImageChat[] {
  try {
    const raw = JSON.parse(fs.readFileSync(CHATS_FILE, "utf8"))
    if (!Array.isArray(raw)) return []
    const now = Date.now()
    return raw.map((chat: ImageChat) => ({
      ...chat,
      entries: Array.isArray(chat.entries)
        ? chat.entries.map((e) =>
            e.status === "loading" && now - (e.startedAt || 0) > 10 * 60_000
              ? { ...e, status: "error" as const, error: "Generation interrupted" }
              : e,
          )
        : [],
    }))
  } catch {
    return []
  }
}

function writeImageChats(chats: ImageChat[]): void {
  fs.mkdirSync(path.dirname(CHATS_FILE), { recursive: true })
  const tmp = `${CHATS_FILE}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(chats, null, 2), "utf8")
  fs.renameSync(tmp, CHATS_FILE)
}

export function listImageChats(): Array<{ sessionID: string; title: string; createdAt: number; updatedAt: number; count: number; loading: boolean }> {
  return readImageChats().map((c) => ({
    sessionID: c.sessionID,
    title: c.title,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    count: c.entries.length,
    loading: c.entries.some((e) => e.status === "loading"),
  }))
}

export function getImageChat(sessionID: string): ImageChat | null {
  return readImageChats().find((c) => c.sessionID === sessionID) ?? null
}

function updateImageChatEntry(sessionID: string, entryId: string, patch: Partial<ImageChatEntry>): void {
  const chats = readImageChats()
  const idx = chats.findIndex((c) => c.sessionID === sessionID)
  if (idx < 0) return
  const chat = chats[idx]!
  chat.entries = chat.entries.map((e) => (e.id === entryId ? { ...e, ...patch } : e))
  chat.updatedAt = Date.now()
  writeImageChats(chats)
}

export function startImageChatGeneration(
  input: GenerateImageInput & { sessionID: string; entryId: string; title?: string },
): ImageChat {
  const prompt = input.prompt.trim()
  if (!prompt) throw new Error("Prompt is required")
  const now = Date.now()
  const chats = readImageChats()
  let chat = chats.find((c) => c.sessionID === input.sessionID)
  if (!chat) {
    chat = {
      sessionID: input.sessionID,
      title: input.title?.trim() || prompt.slice(0, 48),
      createdAt: now,
      updatedAt: now,
      entries: [],
    }
    chats.unshift(chat)
  }

  // Automatic visual context from previous done entries in this chat when no new reference image was explicitly attached
  const priorPrompts = chat.entries
    .filter((e) => e.status === "done")
    .map((e) => e.prompt)
    .slice(-3)
  const mergedContextPrompts =
    input.contextPrompts && input.contextPrompts.length > 0 ? input.contextPrompts : priorPrompts

  const explicitRefs = Array.from(
    new Set(
      [...(input.referenceImages ?? []), ...(input.referenceImageDataUrl ? [input.referenceImageDataUrl] : [])].filter(
        (u) => typeof u === "string" && u.startsWith("data:image/"),
      ),
    ),
  )

  const entry: ImageChatEntry = {
    id: input.entryId,
    prompt,
    referenceImages: explicitRefs.length > 0 ? explicitRefs : undefined,
    status: "loading",
    startedAt: now,
    model: input.model,
    providerId: input.providerId,
    width: input.width,
    height: input.height,
  }
  chat.entries.push(entry)
  chat.updatedAt = now
  writeImageChats(chats)

  // If no explicit refs were attached on a follow-up turn, automatically pass the latest generated image as visual context
  const lastGenerated = [...chat.entries]
    .reverse()
    .find((e) => e.id !== input.entryId && e.status === "done" && e.dataUrl?.startsWith("data:image/"))?.dataUrl
  const effectiveRefs = explicitRefs.length > 0 ? explicitRefs : lastGenerated ? [lastGenerated] : []

  void generate({
    ...input,
    contextPrompts: mergedContextPrompts,
    referenceImages: effectiveRefs,
  })
    .then((res) => {
      updateImageChatEntry(input.sessionID, input.entryId, {
        status: "done",
        dataUrl: res.dataUrl,
        mimeType: res.mimeType,
        model: res.model,
        providerId: res.providerId,
        providerName: res.providerName,
        width: res.width,
        height: res.height,
        durationMs: res.durationMs,
      })
    })
    .catch((err) => {
      updateImageChatEntry(input.sessionID, input.entryId, {
        status: "error",
        error: err instanceof Error ? err.message : String(err),
      })
    })

  return chat
}
