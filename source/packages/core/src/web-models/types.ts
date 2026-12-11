export type WebModelProviderId = "chatgpt" | "claude" | "gemini" | "grok"

export type WebEffortLevel = "fast" | "low" | "default" | "high" | "ultra_max"

export type WebModelPlanTier = "free" | "paid" | "ultra"

export interface WebImageAttachment {
  readonly filename: string
  readonly mimeType: string
  readonly base64: string
}

export interface WebModelSpec {
  readonly id: string
  readonly provider: WebModelProviderId
  readonly name: string
  readonly remoteModel: string
  readonly reasoning?: boolean
  readonly search?: boolean
  readonly planTier?: WebModelPlanTier
  readonly context: number
  readonly output: number
}

export interface WebModelProviderSpec {
  readonly id: WebModelProviderId
  readonly name: string
  readonly siteName: string
  readonly origin: string
  readonly loginUrl: string
  readonly repoSource: string
  readonly description: string
  readonly accent: string
  readonly models: readonly WebModelSpec[]
}

export const WEB_MODEL_PROVIDERS: readonly WebModelProviderSpec[] = [
  {
    id: "chatgpt",
    name: "ChatGPT",
    siteName: "chatgpt.com",
    origin: "https://chatgpt.com",
    loginUrl: "https://chatgpt.com/",
    repoSource: "stufently/gpt-web-gateway",
    description: "ChatGPT GPT-5, Thinking, Pro, o3, o4-mini e GPT-4o usando sua conta conectada em headless turbo.",
    accent: "#10a37f",
    models: [
      {
        id: "chatgpt/gpt-5",
        provider: "chatgpt",
        name: "ChatGPT Auto / GPT-5 (Web)",
        remoteModel: "auto",
        planTier: "free",
        context: 128_000,
        output: 16_384,
      },
      {
        id: "chatgpt/gpt-5-instant",
        provider: "chatgpt",
        name: "ChatGPT GPT-5 Instant (Web)",
        remoteModel: "gpt-5-instant",
        planTier: "free",
        context: 128_000,
        output: 16_384,
      },
      {
        id: "chatgpt/gpt-5-thinking",
        provider: "chatgpt",
        name: "ChatGPT GPT-5 Thinking (Web)",
        remoteModel: "gpt-5-thinking",
        reasoning: true,
        planTier: "paid",
        context: 200_000,
        output: 32_768,
      },
      {
        id: "chatgpt/gpt-5-pro",
        provider: "chatgpt",
        name: "ChatGPT GPT-5 Pro (Web)",
        remoteModel: "gpt-5-pro",
        reasoning: true,
        planTier: "ultra",
        context: 200_000,
        output: 32_768,
      },
      {
        id: "chatgpt/o3",
        provider: "chatgpt",
        name: "ChatGPT o3 (Web)",
        remoteModel: "o3",
        reasoning: true,
        planTier: "paid",
        context: 200_000,
        output: 32_768,
      },
      {
        id: "chatgpt/o4-mini-high",
        provider: "chatgpt",
        name: "ChatGPT o4-mini-high (Web)",
        remoteModel: "o4-mini-high",
        reasoning: true,
        planTier: "paid",
        context: 200_000,
        output: 32_768,
      },
      {
        id: "chatgpt/gpt-4o",
        provider: "chatgpt",
        name: "ChatGPT GPT-4o (Web)",
        remoteModel: "gpt-4o",
        planTier: "free",
        context: 128_000,
        output: 16_384,
      },
    ],
  },
  {
    id: "claude",
    name: "Claude",
    siteName: "claude.ai",
    origin: "https://claude.ai",
    loginUrl: "https://claude.ai/new",
    repoSource: "yushangxiao/claude2api",
    description: "Anthropic Claude Sonnet 4.6, Opus 4.6, Sonnet/Opus 4.5, Claude 4 e Haiku 4.5 via API direta (claude2api) com Extended Thinking.",
    accent: "#d97757",
    models: [
      {
        id: "claude/claude-sonnet-4-6",
        provider: "claude",
        name: "Claude Sonnet 4.6 (Web)",
        remoteModel: "claude-sonnet-4-6",
        planTier: "free",
        context: 200_000,
        output: 32_768,
      },
      {
        id: "claude/claude-opus-4-6",
        provider: "claude",
        name: "Claude Opus 4.6 (Web)",
        remoteModel: "claude-opus-4-6",
        reasoning: true,
        planTier: "paid",
        context: 200_000,
        output: 32_768,
      },
      {
        id: "claude/claude-sonnet-4-5",
        provider: "claude",
        name: "Claude Sonnet 4.5 (Web)",
        remoteModel: "claude-sonnet-4-5-20250929",
        planTier: "free",
        context: 200_000,
        output: 16_384,
      },
      {
        id: "claude/claude-opus-4-5",
        provider: "claude",
        name: "Claude Opus 4.5 (Web)",
        remoteModel: "claude-opus-4-5-20251101",
        reasoning: true,
        planTier: "paid",
        context: 200_000,
        output: 16_384,
      },
      {
        id: "claude/claude-sonnet-4",
        provider: "claude",
        name: "Claude Sonnet 4 (Web)",
        remoteModel: "claude-sonnet-4-20250514",
        planTier: "free",
        context: 200_000,
        output: 16_384,
      },
      {
        id: "claude/claude-opus-4",
        provider: "claude",
        name: "Claude Opus 4 (Web)",
        remoteModel: "claude-opus-4-20250514",
        reasoning: true,
        planTier: "paid",
        context: 200_000,
        output: 16_384,
      },
      {
        id: "claude/claude-haiku-4-5",
        provider: "claude",
        name: "Claude Haiku 4.5 (Web)",
        remoteModel: "claude-haiku-4-5-20251001",
        planTier: "free",
        context: 200_000,
        output: 16_384,
      },
    ],
  },
  {
    id: "gemini",
    name: "Gemini",
    siteName: "gemini.google.com",
    origin: "https://gemini.google.com",
    loginUrl: "https://gemini.google.com/app",
    repoSource: "zexadev/gemini-web2api-go",
    description: "Google Gemini 2.5 Flash, 2.5 Pro, Gemini 3 Pro / Thinking e Deep Think em streaming direto pela sessão autenticada.",
    accent: "#60a5fa",
    models: [
      {
        id: "gemini/gemini-2.5-flash",
        provider: "gemini",
        name: "Gemini 2.5 Flash (Web)",
        remoteModel: "gemini-2.5-flash",
        planTier: "free",
        context: 200_000,
        output: 16_384,
      },
      {
        id: "gemini/gemini-2.5-pro",
        provider: "gemini",
        name: "Gemini 2.5 Pro (Web)",
        remoteModel: "gemini-2.5-pro",
        reasoning: true,
        planTier: "free",
        context: 200_000,
        output: 32_768,
      },
      {
        id: "gemini/gemini-3-pro",
        provider: "gemini",
        name: "Gemini 3 Pro / Thinking (Web)",
        remoteModel: "gemini-3-pro",
        reasoning: true,
        planTier: "paid",
        context: 200_000,
        output: 32_768,
      },
      {
        id: "gemini/gemini-deep-think",
        provider: "gemini",
        name: "Gemini Deep Think / Ultra (Web)",
        remoteModel: "gemini-deep-think",
        reasoning: true,
        planTier: "ultra",
        context: 200_000,
        output: 32_768,
      },
    ],
  },
  {
    id: "grok",
    name: "Grok",
    siteName: "grok.com",
    origin: "https://grok.com",
    loginUrl: "https://grok.com/",
    repoSource: "chenyme/grok2api",
    description: "xAI Grok 3, Grok 3 Think, Grok 4 e Grok 4 Heavy em streaming NDJSON direto com níveis reais de pensamento.",
    accent: "#f5f5f7",
    models: [
      {
        id: "grok/grok-3",
        provider: "grok",
        name: "Grok 3 (Web)",
        remoteModel: "grok-3",
        planTier: "free",
        context: 131_072,
        output: 16_384,
      },
      {
        id: "grok/grok-3-thinking",
        provider: "grok",
        name: "Grok 3 Think (Web)",
        remoteModel: "grok-3",
        reasoning: true,
        planTier: "free",
        context: 131_072,
        output: 16_384,
      },
      {
        id: "grok/grok-4",
        provider: "grok",
        name: "Grok 4 (Web)",
        remoteModel: "grok-4",
        reasoning: true,
        planTier: "paid",
        context: 256_000,
        output: 32_768,
      },
      {
        id: "grok/grok-4-heavy",
        provider: "grok",
        name: "Grok 4 Heavy (Web)",
        remoteModel: "grok-4-heavy",
        reasoning: true,
        planTier: "ultra",
        context: 256_000,
        output: 32_768,
      },
    ],
  },
] as const

export const ALL_WEB_MODELS: readonly WebModelSpec[] = WEB_MODEL_PROVIDERS.flatMap((p) => p.models)

export function isWebModelProviderId(value: string): value is WebModelProviderId {
  return value === "chatgpt" || value === "claude" || value === "gemini" || value === "grok"
}

export function getWebModelProviderSpec(id: WebModelProviderId): WebModelProviderSpec {
  return WEB_MODEL_PROVIDERS.find((p) => p.id === id)!
}

export function findWebModelSpec(modelId: string): { provider: WebModelProviderSpec; model: WebModelSpec } | undefined {
  const clean = modelId.trim()
  for (const provider of WEB_MODEL_PROVIDERS) {
    const exact = provider.models.find((m) => m.id === clean || m.remoteModel === clean)
    if (exact) return { provider, model: exact }
  }
  const prefix = clean.split("/")[0]
  if (prefix && isWebModelProviderId(prefix)) {
    const provider = getWebModelProviderSpec(prefix)
    return { provider, model: provider.models[0]! }
  }
  return undefined
}

export interface WebModelAccountRecord {
  id: string
  connected: boolean
  accountLabel?: string
  connectedAt?: string
  lastCheckedAt?: string
  lastError?: string
  cookiesCount?: number
  userAgent?: string
  planTier?: string
  lastUsedAt?: string
  cooldownUntil?: string
  quota?: WebModelQuota
}

export interface WebModelQuota {
  status: "unknown" | "ready" | "low" | "exhausted" | "auth_error" | "challenge"
  remaining?: number
  total?: number
  utilizationPct?: number
  resetAt?: string
  windowLabel?: string
  checkedAt?: string
  source: "live_api" | "passive_429" | "estimated"
  unit?: "requests" | "tokens" | "percent"
  note?: string
}

export interface WebModelAccountPool {
  activeAccountId: string
  slots: WebModelAccountRecord[]
}

export interface WebModelAccountStatus extends WebModelAccountRecord {
  index: number
  isActive: boolean
  loginWindowOpen: boolean
  headlessWarm: boolean
  profileDir: string
}

export interface WebModelBrowser {
  id: string
  name: string
  path: string
  engine: "chromium"
}

export interface WebModelProviderStatus {
  id: WebModelProviderId
  name: string
  siteName: string
  loginUrl: string
  repoSource: string
  description: string
  accent: string
  connected: boolean
  loginWindowOpen: boolean
  headlessWarm: boolean
  accountLabel?: string
  connectedAt?: string
  lastCheckedAt?: string
  lastError?: string
  profileDir: string
  browser?: WebModelBrowser
  availableBrowsers: WebModelBrowser[]
  activeAccountId: string
  accounts: WebModelAccountStatus[]
  slots: WebModelAccountStatus[]
  readyAccountsCount: number
  totalAccountsCount: number
  poolExhausted: boolean
  nextResetAt?: string
  models: readonly WebModelSpec[]
}

export interface WebModelsStatusPayload {
  browserFound: boolean
  browserName?: string
  browserPath?: string
  selectedBrowserPath?: string
  availableBrowsers: WebModelBrowser[]
  storageDir: string
  providers: WebModelProviderStatus[]
}
