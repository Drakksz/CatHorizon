export * as GambiarraPromptEnhancer from "./gambiarra-prompt-enhancer.js"

import { execFileSync } from "node:child_process"
import crypto from "node:crypto"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { Global } from "@opencode/util/global"

const STATE_FILE = path.join(Global.Path.data, "gambiarra-prompt-enhancer.json")
const MAX_CUSTOM_INSTRUCTIONS = 16_000
const MAX_ENHANCED_CHARS = 9_000

export type PromptEnhancerMode = "auto" | "architect" | "surgical" | "ultra"

export type PromptIntent = "build_ui" | "bugfix" | "feature" | "refactor" | "explain" | "general"

export interface PromptEnhancerModeInfo {
  readonly id: PromptEnhancerMode
  readonly name: string
  readonly shortName: string
  readonly description: string
}

export const MODES: readonly PromptEnhancerModeInfo[] = [
  {
    id: "auto",
    name: "Auto (Inteligente)",
    shortName: "Auto",
    description: "Detecta intenção + stack do workspace automaticamente e gera o prompt ideal sem exagero.",
  },
  {
    id: "architect",
    name: "Arquiteto / Build Pro",
    shortName: "Build Pro",
    description: "Transforma ideias de sites, apps, jogos e features em especificações completas de produção.",
  },
  {
    id: "surgical",
    name: "Cirúrgico / Debug",
    shortName: "Debug",
    description: "Foco em causa raiz, arquivos exatos do projeto, correção mínima segura e verificação.",
  },
  {
    id: "ultra",
    name: "Ultra / God Mode",
    shortName: "Ultra",
    description: "Especificação XML completa (<objective>, <context>, <requirements>, <constraints>, <verification>).",
  },
] as const

export interface PromptEnhancerState {
  enabled: boolean
  mode: PromptEnhancerMode
  customInstructions: string
}

export interface RecentHistoryTurn {
  role: "user" | "assistant"
  text: string
}

export interface WorkspaceSnapshot {
  directory: string
  projectName?: string
  stack: string[]
  scripts: Record<string, string>
  rootEntries: string[]
  srcEntries: string[]
  matchedFiles: string[]
  gitBranch?: string
  gitDirtyFiles: string[]
  rulesSnippet?: string
}

export interface EnhancePromptInput {
  text: string
  directory?: string
  mode?: PromptEnhancerMode
  recentHistory?: readonly RecentHistoryTurn[]
  attachmentNames?: readonly string[]
  force?: boolean
}

export interface EnhancePromptResult {
  original: string
  enhanced: string
  skipped: boolean
  skipReason?: string
  mode: PromptEnhancerMode
  intent: PromptIntent
  language: "pt" | "en"
  engine: "kilo-auto" | "vireonix" | "pollinations" | "ovhcloud" | "local-compiler" | "bypass"
  durationMs: number
  contextSummary: string
}

const IGNORED_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  "target",
  ".next",
  ".nuxt",
  ".turbo",
  ".cache",
  "coverage",
  "__pycache__",
  ".venv",
  "venv",
  ".idea",
  ".vscode",
  "out",
])

const TRIVIAL_REPLY_RE =
  /^(?:oi+|ol[aá]+|salve+|e\s*a[ií]+|fala+|bom\s+dia|boa\s+tarde|boa\s+noite|hey+|hi+|hello+|yo+|sim|n[aã]o|nao|yes|no|ok+|okay|blz|beleza|show|top|massa|perfeito|obrigad[oa]|valeu|vlw|tmj|thanks?|thx|continua|continue|pode\s+(?:ir|ser|criar|fazer|continuar)|faz\s+logo|bora|vai|manda\s+ver|entendi|entendido|n\s*entendi|não\s+entendi|nao\s+entendi|test|teste|ping)[!?.…\s]*$/i

const BYPASS_TAG_RE = /(?:^|\s)#(?:raw|noenhance|skip)\b/i

const recentlyEnhancedHashes = new Map<string, number>()

function hashText(text: string): string {
  return crypto.createHash("sha256").update(text.trim()).digest("hex").slice(0, 24)
}

function rememberEnhanced(text: string) {
  const now = Date.now()
  recentlyEnhancedHashes.set(hashText(text), now)
  if (recentlyEnhancedHashes.size > 64) {
    for (const [k, ts] of recentlyEnhancedHashes) {
      if (now - ts > 15 * 60_000) recentlyEnhancedHashes.delete(k)
    }
  }
}

export function markEnhanced(text: string) {
  if (!text.trim()) return
  rememberEnhanced(text)
}

function wasRecentlyEnhanced(text: string): boolean {
  const ts = recentlyEnhancedHashes.get(hashText(text))
  if (!ts) return false
  if (Date.now() - ts > 15 * 60_000) {
    recentlyEnhancedHashes.delete(hashText(text))
    return false
  }
  return true
}

export function isValidMode(v: unknown): v is PromptEnhancerMode {
  return v === "auto" || v === "architect" || v === "surgical" || v === "ultra"
}

let cachedState: PromptEnhancerState | undefined

function loadStateFromDisk(): PromptEnhancerState {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STATE_FILE, "utf8")) as Partial<PromptEnhancerState>
      return {
        enabled: parsed.enabled === true,
        mode: isValidMode(parsed.mode) ? parsed.mode : "auto",
        customInstructions:
          typeof parsed.customInstructions === "string"
            ? parsed.customInstructions.slice(0, MAX_CUSTOM_INSTRUCTIONS)
            : "",
      }
    }
  } catch {
    /* ignore corrupt state */
  }
  return { enabled: false, mode: "auto", customInstructions: "" }
}

function persistState(next: PromptEnhancerState) {
  cachedState = next
  try {
    fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true })
    fs.writeFileSync(STATE_FILE, JSON.stringify(next, null, 2), "utf8")
  } catch {
    /* ignore write error */
  }
}

export function getState(): PromptEnhancerState {
  if (!cachedState) cachedState = loadStateFromDisk()
  return { ...cachedState }
}

export function enabled(): boolean {
  return getState().enabled
}

export function setEnabled(value: boolean): PromptEnhancerState {
  const next = { ...getState(), enabled: Boolean(value) }
  persistState(next)
  return { ...next }
}

export function setMode(mode: PromptEnhancerMode): PromptEnhancerState {
  const next = { ...getState(), mode: isValidMode(mode) ? mode : "auto" }
  persistState(next)
  return { ...next }
}

export function setCustomInstructions(text: string): PromptEnhancerState {
  const next = { ...getState(), customInstructions: String(text || "").slice(0, MAX_CUSTOM_INSTRUCTIONS) }
  persistState(next)
  return { ...next }
}

export function detectLanguage(text: string): "pt" | "en" {
  const low = text.toLowerCase()
  const ptStrong =
    (
      low.match(
        /\b(?:faz|fa[çc]a|cria|crie|arruma|conserta|melhora|coloca|adiciona|preciso|quero|deixa|como|para|com|sem|uma|uns|esse|essa|isso|aqui|agora|n[aã]o|nao|sim|tbm|tamb[eé]m|pra|vc|voc[eê]|jogo|site|tela|bot[aã]o|erro|bug|explica|refatora|arquivos?|sistema|banco|login|placar|corrida|daora|bonito)\b/g,
      ) ?? []
    ).length + (low.match(/[ãõçáéíóúâêô]/g) ?? []).length
  const enStrong = (
    low.match(
      /\b(?:the|and|with|without|please|make|build|create|fix|add|remove|improve|want|need|this|that|when|how|from|into|your|unit|test|endpoint|expiration|token|explain|refactor|implement|function|component)\b/g,
    ) ?? []
  ).length
  if (enStrong > ptStrong) return "en"
  return ptStrong >= 1 ? "pt" : "en"
}

export function classifyPromptIntent(text: string): PromptIntent {
  const low = text.toLowerCase()
  if (/\b(?:(?:apenas|somente|s[oó])\s+(?:me\s+)?(?:explique|explica\w*|descreva|resuma)|(?:only|just)\s+(?:explain|describe|summari[sz]e))\b/.test(low)) {
    return "explain"
  }
  if (
    /\b(?:bug|erro|error|crash|quebra\w*|falha\w*|fix|arruma\w*|conserta\w*|corrig\w*|debug\w*|stack\s*trace|exception|500|404|403|401|n[aã]o\s+funciona|nao\s+funciona|parou\s+de)\b/.test(
      low,
    )
  ) {
    return "bugfix"
  }
  if (
    /\b(?:site|landing|p[aá]gina|pagina|ui|ux|interface|dashboard|frontend|html|css|layout|tela|jogo|game|cobrinha|tetris|snake|pong|corrida|app\s+visual|anima[çc][aã]o|design|tema|card|modal|navbar|sidebar)\b/.test(
      low,
    )
  ) {
    return "build_ui"
  }
  if (
    /\b(?:refator\w*|refactor\w*|limp\w*|clean\s*up|reorganiz\w*|otimiz\w*|optimiz\w*|melhora\s+a\s+arquitetura|modulariz\w*|migra\w*|migrate\w*)\b/.test(
      low,
    )
  ) {
    return "refactor"
  }
  if (
    /\b(?:explique|explica\w*|explain\w*|como\s+funciona|how\s+does|o\s+que\s+[eé]|what\s+is|resum\w*|summariz\w*|analis\w*|analyz\w*|audit\w*|review\w*|revisa\w*|compar\w*|diferen[çc]a\w*|por\s+que|why\s+does)\b/.test(
      low,
    ) &&
    !/\b(?:cria\w*|crie|faz\w*|fa[çc]a|implement\w*|build\w*|add\w*|adiciona\w*|coloca\w*|edita\w*|altera\w*|modifica\w*)\b/.test(
      low,
    )
  ) {
    return "explain"
  }
  if (
    /\b(?:cria\w*|crie|faz\w*|fa[çc]a|build\w*|create\w*|implement\w*|adiciona\w*|add\w*|coloca\w*|integra\w*|integrat\w*|script\w*|api\w*|endpoint\w*|cli|bot\w*|server\w*|servidor\w*|banco|database|auth\w*|login|hook\w*|plugin\w*|component\w*|fun[çc][aã]o|function\w*|class\w*|m[oó]dulo\w*|module\w*|feature\w*|tool\w*)\b/.test(
      low,
    )
  ) {
    return "feature"
  }
  return "general"
}

export function shouldSkipEnhancement(
  rawText: string,
  options?: { force?: boolean; hasAttachments?: boolean },
): { skip: boolean; reason?: string; cleanedText?: string } {
  const trimmed = rawText.trim()
  if (!trimmed) return { skip: true, reason: "empty" }
  if (trimmed.startsWith("/")) return { skip: true, reason: "slash_command" }
  if (BYPASS_TAG_RE.test(trimmed)) {
    return { skip: true, reason: "explicit_bypass_tag", cleanedText: trimmed.replace(BYPASS_TAG_RE, " ").trim() }
  }
  if (options?.force) return { skip: false }
  if (wasRecentlyEnhanced(trimmed)) return { skip: true, reason: "already_enhanced" }
  if (TRIVIAL_REPLY_RE.test(trimmed) && !options?.hasAttachments) {
    return { skip: true, reason: "trivial_greeting_or_ack" }
  }
  if (
    trimmed.length <= 10 &&
    !options?.hasAttachments &&
    !/\b(?:bug|fix|erro|site|app|api|css|html|sql)\b/i.test(trimmed)
  ) {
    return { skip: true, reason: "ultra_short_reply" }
  }
  if (
    trimmed.length > 1400 &&
    (/<(?:coding_task|objective|requirements|instructions|constraints)>/i.test(trimmed) ||
      (trimmed.includes("## ") && trimmed.split("\n").length >= 14))
  ) {
    return { skip: true, reason: "already_structured" }
  }
  return { skip: false }
}

function extractPromptKeywords(text: string): string[] {
  const stop = new Set([
    "para",
    "como",
    "com",
    "sem",
    "uma",
    "uns",
    "das",
    "dos",
    "que",
    "por",
    "mais",
    "muito",
    "aqui",
    "agora",
    "isso",
    "esse",
    "essa",
    "tudo",
    "pode",
    "quero",
    "preciso",
    "fazer",
    "criar",
    "arrumar",
    "corrigir",
    "deixar",
    "colocar",
    "the",
    "and",
    "with",
    "for",
    "that",
    "this",
    "from",
    "make",
    "build",
    "create",
    "fix",
    "add",
  ])
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9_./-]+/g, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^[./-]+|[./-]+$/g, ""))
    .filter((t) => t.length >= 3 && !stop.has(t))
  return Array.from(new Set(tokens)).slice(0, 10)
}

export function harvestWorkspaceContext(
  directory: string | undefined,
  rawPrompt: string,
): WorkspaceSnapshot | undefined {
  if (!directory || !directory.trim()) return undefined
  try {
    if (!fs.existsSync(directory) || !fs.statSync(directory).isDirectory()) return undefined
  } catch {
    return undefined
  }

  const resolvedDir = path.resolve(directory).toLowerCase()
  const resolvedHome = path.resolve(os.homedir()).toLowerCase()
  if (resolvedDir === resolvedHome) {
    return {
      directory,
      stack: [],
      scripts: {},
      rootEntries: [],
      srcEntries: [],
      matchedFiles: [],
      gitDirtyFiles: [],
    }
  }

  const stack = new Set<string>()
  const scripts: Record<string, string> = {}
  let projectName: string | undefined
  const rootEntries: string[] = []
  const srcEntries: string[] = []
  const matchedFiles: string[] = []
  const keywords = extractPromptKeywords(rawPrompt)

  try {
    const dirents = fs.readdirSync(directory, { withFileTypes: true })
    for (const d of dirents) {
      if (IGNORED_DIRS.has(d.name)) continue
      if (rootEntries.length < 32) {
        rootEntries.push(d.isDirectory() ? `${d.name}/` : d.name)
      }
      if (d.isFile() && keywords.some((kw) => d.name.toLowerCase().includes(kw))) {
        if (matchedFiles.length < 10) matchedFiles.push(d.name)
      }
    }
  } catch {
    /* ignore unreadable directory */
  }

  const pkgPath = path.join(directory, "package.json")
  if (fs.existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8")) as {
        name?: string
        dependencies?: Record<string, string>
        devDependencies?: Record<string, string>
        scripts?: Record<string, string>
      }
      if (typeof pkg.name === "string" && pkg.name.trim()) projectName = pkg.name.trim()
      const allDeps = { ...pkg.dependencies, ...pkg.devDependencies }
      const depKeys = Object.keys(allDeps)
      if (fs.existsSync(path.join(directory, "bun.lock")) || fs.existsSync(path.join(directory, "bun.lockb"))) {
        stack.add("Bun")
      } else {
        stack.add("Node.js")
      }
      if (depKeys.some((k) => k === "typescript" || k.startsWith("@types/"))) stack.add("TypeScript")
      if (depKeys.includes("react")) stack.add("React")
      if (depKeys.includes("next")) stack.add("Next.js")
      if (depKeys.includes("solid-js")) stack.add("SolidJS")
      if (depKeys.includes("vue")) stack.add("Vue")
      if (depKeys.includes("svelte")) stack.add("Svelte")
      if (depKeys.includes("vite")) stack.add("Vite")
      if (depKeys.some((k) => k.includes("tailwind"))) stack.add("Tailwind CSS")
      if (depKeys.includes("express")) stack.add("Express")
      if (depKeys.includes("fastify")) stack.add("Fastify")
      if (depKeys.includes("hono")) stack.add("Hono")
      if (depKeys.includes("elysia")) stack.add("Elysia")
      if (depKeys.includes("effect")) stack.add("Effect")
      if (depKeys.includes("drizzle-orm")) stack.add("Drizzle ORM")
      if (depKeys.includes("prisma") || depKeys.includes("@prisma/client")) stack.add("Prisma")
      if (depKeys.includes("vitest")) stack.add("Vitest")
      if (depKeys.includes("jest")) stack.add("Jest")
      if (pkg.scripts && typeof pkg.scripts === "object") {
        for (const key of ["dev", "build", "test", "typecheck", "lint"]) {
          if (typeof pkg.scripts[key] === "string") scripts[key] = pkg.scripts[key]!.slice(0, 80)
        }
      }
    } catch {
      /* ignore malformed package.json */
    }
  }

  if (fs.existsSync(path.join(directory, "Cargo.toml"))) stack.add("Rust")
  if (fs.existsSync(path.join(directory, "pyproject.toml")) || fs.existsSync(path.join(directory, "requirements.txt"))) {
    stack.add("Python")
  }
  if (fs.existsSync(path.join(directory, "go.mod"))) stack.add("Go")

  const scanRoots = ["src", "app", "packages"]
  const scanDir = (relDir: string, depth: number) => {
    if (depth > 2) return
    const abs = path.join(directory, relDir)
    let entries: fs.Dirent[]
    try {
      entries = fs.readdirSync(abs, { withFileTypes: true })
    } catch {
      return
    }
    for (const d of entries) {
      if (IGNORED_DIRS.has(d.name)) continue
      const rel = `${relDir}/${d.name}`.replaceAll("\\", "/")
      if (relDir === "src" && srcEntries.length < 24) {
        srcEntries.push(d.isDirectory() ? `${d.name}/` : d.name)
      }
      if (d.isFile()) {
        const lowerRel = rel.toLowerCase()
        if (keywords.length > 0 && keywords.some((kw) => lowerRel.includes(kw))) {
          if (!matchedFiles.includes(rel) && matchedFiles.length < 12) matchedFiles.push(rel)
        }
      } else if (d.isDirectory() && depth < 2) {
        scanDir(rel, depth + 1)
      }
    }
  }
  for (const r of scanRoots) {
    if (fs.existsSync(path.join(directory, r))) scanDir(r, 0)
  }

  let rulesSnippet: string | undefined
  for (const name of ["AGENTS.md", "CLAUDE.md"]) {
    const p = path.join(directory, name)
    if (fs.existsSync(p)) {
      try {
        const raw = fs.readFileSync(p, "utf8").trim()
        if (raw) {
          rulesSnippet = raw.slice(0, 380)
          break
        }
      } catch {
        /* ignore */
      }
    }
  }

  let gitBranch: string | undefined
  const gitDirtyFiles: string[] = []
  if (fs.existsSync(path.join(directory, ".git"))) {
    try {
      const branchOut = execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
        cwd: directory,
        timeout: 250,
        stdio: ["ignore", "pipe", "ignore"],
        encoding: "utf8",
      }).trim()
      if (branchOut) gitBranch = branchOut
      const stOut = execFileSync("git", ["status", "--short"], {
        cwd: directory,
        timeout: 250,
        stdio: ["ignore", "pipe", "ignore"],
        encoding: "utf8",
      })
      for (const line of stOut.split(/\r?\n/)) {
        const trimmed = line.trim()
        if (trimmed && gitDirtyFiles.length < 10) gitDirtyFiles.push(trimmed)
      }
    } catch {
      /* ignore */
    }
  }

  return {
    directory,
    projectName,
    stack: [...stack],
    scripts,
    rootEntries,
    srcEntries,
    matchedFiles,
    gitBranch,
    gitDirtyFiles,
    rulesSnippet,
  }
}

function formatWorkspaceForMetaPrompt(ws: WorkspaceSnapshot | undefined): string {
  if (!ws) return "No workspace directory provided."
  const lines: string[] = [`Directory: ${ws.directory}`]
  if (ws.projectName) lines.push(`Project: ${ws.projectName}`)
  if (ws.stack.length > 0) lines.push(`Detected stack: ${ws.stack.join(", ")}`)
  if (Object.keys(ws.scripts).length > 0) {
    lines.push(
      `Scripts: ${Object.entries(ws.scripts)
        .map(([k, v]) => `${k}=\`${v}\``)
        .join(" | ")}`,
    )
  }
  if (ws.gitBranch) lines.push(`Git branch: ${ws.gitBranch}`)
  if (ws.gitDirtyFiles.length > 0) lines.push(`Modified git files: ${ws.gitDirtyFiles.join(", ")}`)
  if (ws.matchedFiles.length > 0) lines.push(`Relevant files matching user prompt: ${ws.matchedFiles.join(", ")}`)
  if (ws.rootEntries.length > 0) lines.push(`Root entries: ${ws.rootEntries.slice(0, 20).join(", ")}`)
  if (ws.srcEntries.length > 0) lines.push(`src/ entries: ${ws.srcEntries.slice(0, 20).join(", ")}`)
  if (ws.rulesSnippet) lines.push(`Project guide excerpt:\n${ws.rulesSnippet}`)
  return lines.join("\n")
}

export function summarizeWorkspaceContext(ws: WorkspaceSnapshot | undefined): string {
  if (!ws) return "Sem workspace ativo"
  const parts: string[] = []
  if (ws.stack.length > 0) parts.push(ws.stack.slice(0, 4).join(" · "))
  if (ws.matchedFiles.length > 0) parts.push(`${ws.matchedFiles.length} arq. relevantes`)
  else if (ws.rootEntries.length > 0) parts.push(`${ws.rootEntries.length} itens na raiz`)
  if (ws.gitBranch) parts.push(`git:${ws.gitBranch}`)
  return parts.join(" | ") || path.basename(ws.directory)
}

function buildEnhancerSystemPrompt(
  mode: PromptEnhancerMode,
  intent: PromptIntent,
  lang: "pt" | "en",
  customInstructions: string,
  options?: { isFollowUp?: boolean; isShortFollowUp?: boolean },
): string {
  const langRule =
    lang === "pt"
      ? "Write the ENTIRE enhanced prompt in natural, sharp, idiomatic Brazilian Portuguese."
      : "Write the ENTIRE enhanced prompt in natural, sharp, idiomatic English."

  const followUpRule = options?.isFollowUp
    ? [
        "\n<follow_up_continuity_rules>",
        "- THIS IS A FOLLOW-UP TURN IN AN ACTIVE CONVERSATION: anchor 100% of your rewrite to the EXACT active project, folder, server, or task shown in <recent_history>. NEVER drag in unrelated projects or random files from the parent directory!",
        "- UNDERSTAND NATURAL TYPOS & CASUAL SLANG USING <recent_history>: if <raw_draft> has obvious fast-typing typos (e.g. 'n foim' -> 'não funcionou', 'coloca na parte 6065' right after running a local server -> 'coloca na porta 6065'), clarify the intended meaning naturally while keeping all numbers/identifiers accurate.",
        options.isShortFollowUp
          ? "- KEEP SHORT FOLLOW-UPS TIGHT & SURGICAL (35–110 words max): clarify the concrete next action directly without bloating into a giant generic spec or resetting the conversation context."
          : "- Preserve continuity with <recent_history> and avoid repeating requirements already completed.",
        "</follow_up_continuity_rules>",
      ].join("\n")
    : ""

  const modeDirective =
    mode === "ultra"
      ? [
          "MODE: ULTRA / GOD MODE (Structured XML Specification).",
          "Output a crisp, dense, high-signal XML-structured specification using ONLY the sections that genuinely apply:",
          "<objective> ... </objective>",
          "<context> ... </context> (ONLY verified facts from <workspace_context> / <recent_history> / attachments — NEVER invent files!)",
          "<requirements> ... </requirements> (concrete, numbered, high-craft technical + UX criteria)",
          "<constraints> ... </constraints> (preserve architecture, zero placeholders, clean code, edge cases)",
          "<verification> ... </verification> (how the coding agent must verify/test before finishing)",
        ].join("\n")
      : mode === "architect"
        ? [
            "MODE: ARCHITECT / BUILD PRO.",
            "Transform the user's draft into a complete, decisive, production-grade build specification: explicit visual design direction (if UI/game/web), responsive layout, modular clean file architecture, interactive states/edge cases, zero placeholder/stub code, and concrete verification steps.",
          ].join("\n")
        : mode === "surgical"
          ? [
              "MODE: SURGICAL / DEBUG.",
              "Transform the user's draft into a laser-focused debugging/modification directive: pinpoint root cause before editing, reference ONLY real files from <workspace_context> or the user's draft, enforce minimal non-breaking diff, cover edge cases, and require real verification/regression checks.",
            ].join("\n")
          : [
              `MODE: AUTO SMART (Detected intent: ${intent}).`,
              intent === "build_ui"
                ? "Expand into a crisp, high-craft UI/app/game build prompt: modern visual aesthetic, layout hierarchy, responsive behavior, smooth interactions, complete self-contained/modular implementation (zero placeholders), and immediate verification."
                : intent === "bugfix"
                  ? "Expand into a sharp debugging prompt: diagnose root cause first using real workspace files/logs, apply a clean minimal fix without regressions, and verify the exact failure scenario."
                  : intent === "refactor"
                    ? "Expand into a clean refactoring directive: preserve external behavior, improve clarity/modularity/types within the detected stack, and verify build/tests."
                    : intent === "explain"
                      ? "Clarify and sharpen the question so the assistant gives a thorough, well-structured, concrete explanation anchored in the real codebase/examples — keep it a question, NEVER turn an explanation request into a code-editing task!"
                      : intent === "feature"
                        ? "Expand into a concrete engineering task grounded in the workspace stack and existing patterns, covering edge cases, clean architecture, and verification."
                        : "Clarify objective, tone, structure, key details, and desired output format concisely without fluff.",
            ].join("\n")

  const customBlock = customInstructions.trim()
    ? `\n<user_custom_enhancer_rules>\n${customInstructions.trim()}\n</user_custom_enhancer_rules>`
    : ""

  return `<role>
You are an expert Prompt Enhancer for an AI Coding Agent (GambiarraInfinite V5).
</role>

<mission>
Rewrite the user's <raw_draft> into a dramatically clearer, higher-signal, actionable prompt so the downstream AI model produces great results on the first try.
</mission>

<hard_rules>
1. ${langRule}
2. OUTPUT ONLY THE ENHANCED PROMPT ITSELF. Zero preamble ("Claro!", "Aqui está o prompt melhorado:"), zero meta-commentary, zero outer markdown code fences wrapping the whole prompt.
3. NEVER answer or fulfill the user's request yourself — ONLY rewrite/upgrade the prompt so the downstream coding agent executes it cleanly.
4. PRESERVE 100% OF ORIGINAL INTENT & SCOPE: a question stays a question; a bugfix stays a bugfix; a creative/casual request stays faithful. Never invent unrelated features or contradict user choices.
5. PRESERVE EVERY EXACT TECHNICAL TOKEN verbatim: file paths, variable/function names, error messages, URLs, commands, @mentions, numbers, and domain names from <raw_draft>.
6. ZERO HALLUCINATED WORKSPACE FACTS: reference ONLY files, libraries, scripts, or frameworks actually present in <workspace_context> or <raw_draft>.
7. IF <attachments> ARE PRESENT: the user pasted/attached an inline screenshot or file directly in chat — it is NOT a file saved inside the workspace! Explicitly instruct the agent to use the attached media/visual analysis, and NEVER tell the agent to search/glob for "image.png" on disk!
8. BE CONCISE, DENSE, AND EXECUTABLE: every sentence must add real engineering or creative precision (target ~120–320 words for Auto/Surgical on new tasks, ~35–110 words on short follow-ups, up to ~420 words for Architect/Ultra on new builds).
9. POSITIVE FRAMING & EXECUTION AUTONOMY: instruct the agent to act directly with concrete deliverables instead of stalling with unnecessary questionnaires when defaults are clear.
</hard_rules>${followUpRule}

<mode_instructions>
${modeDirective}
</mode_instructions>${customBlock}`
}

function buildEnhancerUserMessage(
  rawText: string,
  ws: WorkspaceSnapshot | undefined,
  recentHistory: readonly RecentHistoryTurn[] | undefined,
  attachmentNames: readonly string[] | undefined,
): string {
  const parts: string[] = []
  if (ws) {
    parts.push(`<workspace_context>\n${formatWorkspaceForMetaPrompt(ws)}\n</workspace_context>`)
  }
  if (recentHistory && recentHistory.length > 0) {
    const histLines = recentHistory
      .slice(-6)
      .map((t) => `[${t.role.toUpperCase()}]: ${t.text.replace(/\s+/g, " ").trim().slice(0, 480)}`)
      .join("\n")
    parts.push(`<recent_history>\n${histLines}\n</recent_history>`)
  }
  if (attachmentNames && attachmentNames.length > 0) {
    parts.push(
      `<attachments>\nUser attached inline chat media: ${attachmentNames.join(", ")} (chat attachment, NOT a workspace file on disk — do NOT ask the agent to search for this filename in the repo).\n</attachments>`,
    )
  }
  parts.push(`<raw_draft>\n${rawText.trim()}\n</raw_draft>`)
  parts.push("Rewrite <raw_draft> now. Output ONLY the enhanced prompt.")
  return parts.join("\n\n")
}

export function cleanEnhancedOutput(raw: string): string {
  let out = raw.trim()
  out = out.replace(/<think>[\s\S]*?<\/think>/gi, "").trim()
  out = out
    .replace(
      /^(?:(?:claro|certo|perfeito|ótimo|otimo|sure|certainly|here(?:'s| is))[^:\n]{0,80}:\s*\n+)/i,
      "",
    )
    .replace(/^(?:prompt\s+(?:melhorado|otimizado|aprimorado|enhanced|rewritten)\s*:\s*\n+)/i, "")
    .trim()
  const fence = /^```(?:markdown|md|xml|text|prompt)?\s*\n([\s\S]*?)\n```\s*$/i.exec(out)
  if (fence?.[1]) out = fence[1].trim()
  return out.slice(0, MAX_ENHANCED_CHARS).trim()
}

type FastBackend = {
  id: "kilo-auto" | "vireonix" | "pollinations" | "ovhcloud"
  url: string
  model: string
  headers?: Record<string, string>
}

const PRIMARY_RACE_BACKENDS: readonly FastBackend[] = [
  {
    id: "kilo-auto",
    url: "https://api.kilo.ai/api/gateway/chat/completions",
    model: "kilo-auto/free",
    headers: { "HTTP-Referer": "https://opencode.ai/", "X-Title": "opencode" },
  },
  {
    id: "vireonix",
    url: "https://api.vireonix.ai/v1/chat/completions",
    model: "vireonix-default",
  },
]

const SECONDARY_FALLBACK_BACKENDS: readonly FastBackend[] = [
  {
    id: "pollinations",
    url: "https://text.pollinations.ai/openai",
    model: "openai",
  },
  {
    id: "ovhcloud",
    url: "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions",
    model: "Qwen3.5-9B",
  },
]

async function callEnhancerBackend(
  backend: FastBackend,
  systemPrompt: string,
  userMessage: string,
  signal: AbortSignal,
): Promise<{ engine: FastBackend["id"]; text: string }> {
  const res = await fetch(backend.url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(backend.headers ?? {}),
    },
    body: JSON.stringify({
      model: backend.model,
      temperature: 0.35,
      max_tokens: 1200,
      stream: false,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
    }),
    signal,
  })
  if (!res.ok) throw new Error(`${backend.id} HTTP ${res.status}`)
  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>
  }
  const raw = json.choices?.[0]?.message?.content
  const text = cleanEnhancedOutput(
    typeof raw === "string"
      ? raw
      : Array.isArray(raw)
        ? raw.map((p) => (typeof p?.text === "string" ? p.text : "")).join("\n")
        : "",
  )
  if (text.length < 24) throw new Error(`${backend.id} short output`)
  return { engine: backend.id, text }
}

export function buildDeterministicEnhancedPrompt(
  rawText: string,
  mode: PromptEnhancerMode,
  intent: PromptIntent,
  lang: "pt" | "en",
  ws?: WorkspaceSnapshot,
  attachmentNames?: readonly string[],
): string {
  const cleanDraft = rawText.trim()
  const pt = lang === "pt"
  const ctxLines: string[] = []
  if (ws?.projectName) ctxLines.push(`- ${pt ? "Projeto" : "Project"}: ${ws.projectName}`)
  if (ws?.stack.length) ctxLines.push(`- Stack: ${ws.stack.join(", ")}`)
  if (ws?.matchedFiles.length) {
    ctxLines.push(`- ${pt ? "Arquivos relevantes" : "Relevant files"}: ${ws.matchedFiles.slice(0, 8).join(", ")}`)
  }
  if (ws && Object.keys(ws.scripts).length > 0) {
    ctxLines.push(
      `- Scripts: ${Object.entries(ws.scripts)
        .map(([k, v]) => `${k}: \`${v}\``)
        .join(" | ")}`,
    )
  }
  if (attachmentNames?.length) {
    ctxLines.push(
      pt
        ? `- Anexos no chat para inspecionar: ${attachmentNames.join(", ")}`
        : `- Attached chat files/images to inspect: ${attachmentNames.join(", ")}`,
    )
  }

  const reqLines =
    intent === "explain"
      ? pt
        ? [
            "- Mantenha o pedido como explicação, sem convertê-lo em uma tarefa de implementação ou edição.",
            "- Preserve os pronomes, as negações, as condições e as referências do pedido original.",
            "- Fundamente a explicação no contexto disponível e diferencie fatos de informações ainda não verificadas.",
          ]
        : [
            "- Keep the request as an explanation without turning it into an implementation or editing task.",
            "- Preserve the pronouns, negations, conditions, and references in the original request.",
            "- Ground the explanation in the available context and distinguish facts from unverified information.",
          ]
      : intent === "bugfix"
      ? pt
        ? [
            "- Identifique a causa raiz real antes de editar.",
            "- Aplique correção mínima, limpa e sem regressões.",
            "- Valide o cenário exato da falha após a correção.",
          ]
        : [
            "- Diagnose the exact root cause before editing.",
            "- Apply a clean minimal fix without regressions.",
            "- Verify the exact failure scenario after fixing.",
          ]
      : intent === "build_ui"
        ? pt
          ? [
              "- Entregue uma interface completa, responsiva e polida (zero placeholders).",
              "- Cuide da hierarquia visual, estados interativos e casos de borda.",
              "- Mantenha código limpo, organizado e pronto para uso imediato.",
            ]
          : [
              "- Deliver a complete, responsive, polished UI (zero placeholders).",
              "- Cover visual hierarchy, interactive states, and edge cases.",
              "- Keep code clean, well-structured, and ready to run.",
            ]
        : pt
          ? [
              "- Preserve 100% da intenção original e convenções do projeto.",
              "- Implemente de ponta a ponta sem stubs ou TODOs pendentes.",
              "- Verifique o resultado final antes de concluir.",
            ]
          : [
              "- Preserve 100% of original intent and project conventions.",
              "- Implement end-to-end with zero stubs or unfinished TODOs.",
              "- Verify the final result before finishing.",
            ]

  const verify = intent === "explain"
    ? pt
      ? "Confira se a explicação responde ao pedido e respeita seus limites, sem exigir alterações ou execução de testes."
      : "Check that the explanation answers the request and respects its limits without requiring edits or test execution."
    : ws?.scripts.test
      ? pt
        ? `Execute \`${ws.scripts.test}\` e confirme que não há regressões.`
        : `Run \`${ws.scripts.test}\` and confirm zero regressions.`
      : pt
        ? "Verifique o comportamento final e confirme que a alteração funciona sem erros."
        : "Verify the final behavior and confirm the change works without errors."

  if (mode === "ultra") {
    return [
      `<objective>\n${cleanDraft}\n</objective>`,
      ctxLines.length ? `<context>\n${ctxLines.join("\n")}\n</context>` : "",
      `<requirements>\n${reqLines.join("\n")}\n</requirements>`,
      `<verification>\n${verify}\n</verification>`,
    ]
      .filter(Boolean)
      .join("\n\n")
  }

  return [
    cleanDraft,
    ctxLines.length
      ? `\n${pt ? "Contexto do projeto" : "Project context"}:\n${ctxLines.join("\n")}`
      : "",
    `\n${pt ? "Critérios de execução" : "Execution criteria"}:\n${reqLines.join("\n")}`,
    `\n${pt ? "Verificação" : "Verification"}: ${verify}`,
  ]
    .filter(Boolean)
    .join("\n")
}

export async function enhance(input: EnhancePromptInput): Promise<EnhancePromptResult> {
  const t0 = Date.now()
  const state = getState()
  const mode: PromptEnhancerMode = input.mode && isValidMode(input.mode) ? input.mode : state.mode
  const original = input.text
  const lang = detectLanguage(original)
  const intent = classifyPromptIntent(original)
  const hasAttachments = Boolean(input.attachmentNames && input.attachmentNames.length > 0)

  const skipCheck = shouldSkipEnhancement(original, { force: input.force, hasAttachments })
  if (skipCheck.skip) {
    const outText = skipCheck.cleanedText ?? original
    return {
      original,
      enhanced: outText,
      skipped: true,
      skipReason: skipCheck.reason,
      mode,
      intent,
      language: lang,
      engine: "bypass",
      durationMs: Date.now() - t0,
      contextSummary: "Bypass inteligente",
    }
  }

  const ws = harvestWorkspaceContext(input.directory, original)
  const contextSummary = summarizeWorkspaceContext(ws)
  const isFollowUp = Boolean(input.recentHistory && input.recentHistory.length > 0)
  const isShortFollowUp = isFollowUp && original.trim().length <= 160
  const systemPrompt = buildEnhancerSystemPrompt(mode, intent, lang, state.customInstructions, {
    isFollowUp,
    isShortFollowUp,
  })
  const userMessage = buildEnhancerUserMessage(original, ws, input.recentHistory, input.attachmentNames)

  const raceWithTimeout = async (backends: readonly FastBackend[], timeoutMs: number) => {
    const controllers = backends.map(() => new AbortController())
    const timer = setTimeout(() => {
      for (const c of controllers) c.abort()
    }, timeoutMs)
    try {
      const winner = await Promise.any(
        backends.map((b, i) => callEnhancerBackend(b, systemPrompt, userMessage, controllers[i]!.signal)),
      )
      for (const c of controllers) c.abort()
      return winner
    } finally {
      clearTimeout(timer)
    }
  }

  try {
    const winner = await raceWithTimeout(PRIMARY_RACE_BACKENDS, 9_500)
    rememberEnhanced(winner.text)
    return {
      original,
      enhanced: winner.text,
      skipped: false,
      mode,
      intent,
      language: lang,
      engine: winner.engine,
      durationMs: Date.now() - t0,
      contextSummary,
    }
  } catch {
    /* fall through to secondary race */
  }

  try {
    const winner = await raceWithTimeout(SECONDARY_FALLBACK_BACKENDS, 5_000)
    rememberEnhanced(winner.text)
    return {
      original,
      enhanced: winner.text,
      skipped: false,
      mode,
      intent,
      language: lang,
      engine: winner.engine,
      durationMs: Date.now() - t0,
      contextSummary,
    }
  } catch {
    /* fall through to local deterministic compiler */
  }

  const fallback = buildDeterministicEnhancedPrompt(original, mode, intent, lang, ws, input.attachmentNames)
  rememberEnhanced(fallback)
  return {
    original,
    enhanced: fallback,
    skipped: false,
    mode,
    intent,
    language: lang,
    engine: "local-compiler",
    durationMs: Date.now() - t0,
    contextSummary,
  }
}
