export * as GambiarraImage from "./gambiarra-image.js"

import fs from "node:fs"
import path from "node:path"
import { Global } from "@opencode/util/global"

import { renewAllowance } from "@opencode/util/larpcode-account-renewal"

// Dedicated GambiarraImage configuration & generator.
// Kept strictly isolated from OpenCode's text model catalog and Local API Gateway.
const CONFIG_FILE = path.join(Global.Path.data, "gambiarra-images.json")
const CHATS_FILE = path.join(Global.Path.data, "gambiarra-image-chats.json")

export type ImageProviderType = "pollinations-free" | "freeapi-pro" | "veida-ai" | "kavel-ai" | "openai-images"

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
  // Only models verified to work keyless on image.pollinations.ai without HTTP 402/403
  models: ["flux"],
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
    POLLINATIONS_FREE_PROVIDER,
    FREEAPI_PRO_PROVIDER,
    VEIDA_AI_PROVIDER,
    KAVEL_AI_PROVIDER,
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
  if (
    !slug ||
    slug === POLLINATIONS_FREE_PROVIDER.id ||
    slug === FREEAPI_PRO_PROVIDER.id ||
    slug === VEIDA_AI_PROVIDER.id ||
    slug === KAVEL_AI_PROVIDER.id
  ) {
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

// Describe one or more attached reference images + user prompt into a clean English visual prompt
// using free vision models (OpenCode Zen Nemotron VL first, BeaverAI fallback).
async function refineWithReferenceImages(
  rawPrompt: string,
  referenceImages: string[],
  contextPrompts?: string[],
): Promise<string | undefined> {
  const validImages = referenceImages.filter((u) => typeof u === "string" && u.startsWith("data:image/")).slice(0, 4)
  if (validImages.length === 0) return undefined

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 20_000)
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

    const parseText = (json: { choices?: Array<{ message?: { content?: string | null } }> } | null) => {
      const text = (json?.choices?.[0]?.message?.content ?? "")
        .trim()
        .replace(/^["']+|["']+$/g, "")
        .replace(/\s+/g, " ")
      return text && text.length >= 8 && text.length <= 700 ? text : undefined
    }

    // 1. Try OpenCode Zen free vision model
    try {
      const zenRes = await fetch("https://opencode.ai/zen/v1/chat/completions", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({
          model: "nemotron-3.5-super-vl-free",
          max_tokens: 320,
          messages: [{ role: "user", content: userContent }],
        }),
        signal: controller.signal,
      })
      if (zenRes.ok) {
        const parsed = parseText((await zenRes.json().catch(() => null)) as any)
        if (parsed) return parsed
      }
    } catch {
      /* fallback to BeaverAI */
    }

    // 2. Fallback to BeaverAI verified vision model
    const modelsRes = await fetch("https://net.beaverai.org/v1/models", {
      headers: { accept: "application/json" },
      signal: controller.signal,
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

    const chatRes = await fetch("https://net.beaverai.org/v1/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        model: preferred,
        max_tokens: 320,
        messages: [{ role: "user", content: userContent }],
      }),
      signal: controller.signal,
    })
    if (!chatRes.ok) return undefined
    return parseText((await chatRes.json().catch(() => null)) as any)
  } catch {
    return undefined
  } finally {
    clearTimeout(timer)
  }
}


// Pollinations Flux works best with clean English visual descriptions.
// Automatically translate/fix typos (e.g. Portuguese prompts) via text.pollinations.ai with a safe fallback.
async function refinePromptForPollinations(
  rawPrompt: string,
  contextPrompts?: string[],
  referenceImages?: string[],
): Promise<string> {
  if (referenceImages && referenceImages.length > 0) {
    const visionPrompt = await refineWithReferenceImages(rawPrompt, referenceImages, contextPrompts)
    if (visionPrompt) return visionPrompt
  }

  const history = (contextPrompts ?? []).map((p) => p.trim()).filter(Boolean).slice(-3)
  const instruction =
    history.length > 0
      ? `Convert the user's request into a single vivid, accurate English image-generation prompt (max 50 words, fix any typos/spelling, keep visual continuity with previous prompts: ${history.join(" | ")}). Output ONLY the final English prompt, nothing else.\nRequest: ${rawPrompt}`
      : `Translate and refine this request into a single vivid, accurate English image-generation prompt (max 45 words, fix any typos/spelling, faithfully depict the exact subject requested). Output ONLY the final English prompt, nothing else.\nRequest: ${rawPrompt}`

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 10_000)
  try {
    const res = await fetch(`https://text.pollinations.ai/${encodeURIComponent(instruction)}`, {
      method: "GET",
      headers: { accept: "text/plain" },
      signal: controller.signal,
    })
    if (!res.ok) return buildEffectivePrompt(rawPrompt, contextPrompts)
    const text = (await res.text()).trim().replace(/^["']+|["']+$/g, "").replace(/\s+/g, " ")
    if (!text || text.length < 4 || text.length > 600 || /error|sorry|cannot/i.test(text.slice(0, 40))) {
      return buildEffectivePrompt(rawPrompt, contextPrompts)
    }
    return text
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
    res.status === 503 ||
    res.status === 502 ||
    res.status === 402 ||
    res.status === 403 ||
    Boolean(env?.data?.wall) ||
    /insufficient credits|anon_ip_daily|rate.?limit/i.test(env?.message ?? "")

  for (let rot = 1; rot <= 3 && isIpWall(attempt.res, attempt.env); rot++) {
    await renewAllowance(`${input.providerId} ip-limit #${rot}`).catch(() => false)
    attempt = await submit()
  }

  const taskId = attempt.env?.data?.id
  if (!attempt.res.ok || attempt.env?.code !== 0 || !taskId) {
    const msg = attempt.env?.data?.wall
      ? `${input.providerName} daily IP quota reached (${attempt.env.data.reason ?? "limit"})`
      : (attempt.env?.message ?? `${input.providerName} returned HTTP ${attempt.res.status}`)
    throw new Error(msg)
  }

  while (!input.signal.aborted) {
    await new Promise((r) => setTimeout(r, 4000))
    const qRes = await fetch(
      `${base}/api/ai/anon-query?taskId=${encodeURIComponent(taskId)}&provider=kie&mediaType=image`,
      { headers: attempt.headers, signal: input.signal },
    ).catch(() => null)
    if (!qRes || !qRes.ok) continue
    const qEnv = (await qRes.json().catch(() => null)) as KieAnonEnvelope | null
    if (!qEnv || qEnv.code !== 0) continue
    const imageUrl = qEnv.data?.cleanImages?.[0] || qEnv.data?.images?.[0]
    if (imageUrl) {
      const imgRes = await fetch(imageUrl, { signal: input.signal })
      if (!imgRes.ok) throw new Error(`Failed to fetch ${input.providerName} image (HTTP ${imgRes.status})`)
      const mimeType = imgRes.headers.get("content-type")?.split(";")[0]?.trim() || "image/webp"
      const bytes = Buffer.from(await imgRes.arrayBuffer())
      if (bytes.length === 0) throw new Error(`Empty image response from ${input.providerName}`)
      return { bytes, mimeType }
    }
    const status = String(qEnv.data?.status ?? "").toLowerCase()
    if (status === "failed" || status === "error") {
      throw new Error(`${input.providerName} rejected the prompt or failed to generate`)
    }
  }
  throw new Error(`${input.providerName} image generation timed out`)
}

export async function generate(input: GenerateImageInput): Promise<GenerateImageOutput> {
  try {
    return await generateWithSingleProvider(input)
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    const isQuotaOrRate = /anon_ip_daily|quota|rate.?limit|429|503|502|402|403/i.test(msg)
    if (!isQuotaOrRate) throw err

    const cfg = getConfig()
    const currentId = input.providerId || cfg.defaultProviderId
    const fallbacks: Array<{ providerId: string; model: string }> = [
      { providerId: "freeapi-pro", model: "flux_dev" },
      { providerId: "kavel-ai", model: "kavel-image-v1" },
      { providerId: "pollinations-free", model: "flux" },
      { providerId: "veida-ai", model: "veida-image-v1" },
    ]
    for (const fb of fallbacks) {
      if (fb.providerId === currentId) continue
      try {
        return await generateWithSingleProvider({ ...input, providerId: fb.providerId, model: fb.model })
      } catch {
        /* try next fallback */
      }
    }
    throw err
  }
}

async function generateWithSingleProvider(input: GenerateImageInput): Promise<GenerateImageOutput> {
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
    provider.type === "pollinations-free"
      ? await refinePromptForPollinations(rawPrompt, input.contextPrompts, allRefs)
      : allRefs.length > 0
        ? (await refineWithReferenceImages(rawPrompt, allRefs, input.contextPrompts)) ??
          buildEffectivePrompt(rawPrompt, input.contextPrompts)
        : buildEffectivePrompt(rawPrompt, input.contextPrompts)

  if (provider.type === "pollinations-free") {
    const base = provider.baseURL.replace(/\/+$/, "")
    const url = new URL(`${base}/${encodeURIComponent(effectivePrompt)}`)
    url.searchParams.set("model", model)
    url.searchParams.set("width", String(width))
    url.searchParams.set("height", String(height))
    url.searchParams.set("nologo", "true")
    url.searchParams.set("seed", String(seed))

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 90_000)
    try {
      let res = await fetch(url, {
        method: "GET",
        headers: { accept: "image/*" },
        signal: controller.signal,
      })
      for (let rot = 1; rot <= 3 && (res.status === 429 || res.status === 503 || res.status === 502 || res.status === 402 || res.status === 403); rot++) {
        await renewAllowance(`pollinations-image ${res.status} #${rot}`).catch(() => false)
        res = await fetch(url, {
          method: "GET",
          headers: { accept: "image/*" },
          signal: controller.signal,
        })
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
      if (bytes.length === 0) throw new Error("Empty image response from Pollinations")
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
    const timer = setTimeout(() => controller.abort(), 90_000)
    try {
      let res = await fetch(provider.baseURL, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ prompt: effectivePrompt, ratio }),
        signal: controller.signal,
      })
      for (let rot = 1; rot <= 3 && (res.status === 429 || res.status === 503 || res.status === 502 || res.status === 402 || res.status === 403); rot++) {
        await renewAllowance(`freeapi-pro ${res.status} #${rot}`).catch(() => false)
        res = await fetch(provider.baseURL, {
          method: "POST",
          headers: { "content-type": "application/json", accept: "application/json" },
          body: JSON.stringify({ prompt: effectivePrompt, ratio }),
          signal: controller.signal,
        })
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
      if (bytes.length === 0) throw new Error("Empty image response from FreeAPI.Pro")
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
    const timer = setTimeout(() => controller.abort(), 180_000)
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
