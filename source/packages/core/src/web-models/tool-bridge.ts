import crypto from "node:crypto"
import path from "node:path"
import type { WebImageAttachment } from "./types.js"

export interface OpenAiToolDef {
  type?: string
  function?: {
    name?: string
    description?: string
    parameters?: {
      type?: string
      properties?: Record<string, { type?: string; description?: string; enum?: unknown[] }>
      required?: string[]
    }
  }
}

export interface ParsedWebToolCall {
  id: string
  name: string
  arguments: Record<string, unknown>
}

export interface ToolParseResult {
  cleanText: string
  toolCalls: ParsedWebToolCall[]
}

const TOOL_NAME_ALIASES: Record<string, string[]> = {
  read: ["read", "read_file", "readfile", "view_file", "cat", "open_file"],
  write: ["write", "write_file", "writefile", "create_file", "save_file"],
  edit: ["edit", "edit_file", "editfile", "replace_in_file", "str_replace", "patch_file"],
  bash: ["bash", "shell", "run_command", "exec", "execute", "terminal", "cmd", "run_shell"],
  glob: ["glob", "find_files", "search_files", "list_files"],
  grep: ["grep", "search_code", "ripgrep", "rg", "find_in_files"],
  list: ["list", "ls", "list_dir", "dir"],
  webfetch: ["webfetch", "web_fetch", "fetch_url", "http_get"],
  websearch: ["websearch", "web_search", "search_web"],
}

const PARAM_SYNONYMS: Record<string, string[]> = {
  filePath: ["file_path", "filepath", "path", "file", "filename", "target_file"],
  path: ["file_path", "filepath", "filePath", "dir", "directory", "folder"],
  content: ["contents", "text", "body", "code", "data", "file_content"],
  oldString: ["old_string", "old_str", "oldText", "old_text", "search", "target", "find"],
  newString: ["new_string", "new_str", "newText", "new_text", "replace", "replacement"],
  replaceAll: ["replace_all", "all"],
  command: ["cmd", "script", "shell_command"],
  workdir: ["cwd", "working_dir", "working_directory", "dir", "directory"],
  pattern: ["glob", "query", "regex", "search"],
  offset: ["start_line", "startLine", "from_line"],
  limit: ["max_lines", "maxLines", "count", "num_lines"],
}

function normalizeKeyToken(k: string): string {
  return k.toLowerCase().replace(/[^a-z0-9]/g, "")
}

function resolveToolDef(rawName: string, tools: readonly OpenAiToolDef[]): OpenAiToolDef | undefined {
  // Strip OpenAI/ChatGPT "functions." or "tools." namespace prefixes cleanly
  const clean = rawName.trim().replace(/^(?:functions|tools|default_api)\./i, "")
  if (!clean) return undefined
  const lower = clean.toLowerCase()

  // 1. Exact match
  const exact = tools.find((t) => t.function?.name === clean)
  if (exact) return exact

  // 2. Case-insensitive / normalized match
  const norm = normalizeKeyToken(clean)
  const ci = tools.find((t) => {
    const n = t.function?.name
    return n && (n.toLowerCase() === lower || normalizeKeyToken(n) === norm)
  })
  if (ci) return ci

  // 3. Canonical alias match (e.g. write_file -> write, shell -> bash)
  for (const [canonical, aliases] of Object.entries(TOOL_NAME_ALIASES)) {
    if (aliases.includes(lower) || aliases.some((a) => normalizeKeyToken(a) === norm)) {
      const target = tools.find((t) => {
        const n = t.function?.name?.toLowerCase()
        return n === canonical || aliases.includes(n ?? "")
      })
      if (target) return target
    }
  }

  return undefined
}

function coerceParamValue(val: unknown, expectedType: string | undefined): unknown {
  if (val === undefined || val === null || !expectedType) return val
  if (expectedType === "number" || expectedType === "integer") {
    if (typeof val === "number") return val
    if (typeof val === "string" && val.trim() !== "" && !Number.isNaN(Number(val))) {
      return Number(val)
    }
  }
  if (expectedType === "boolean") {
    if (typeof val === "boolean") return val
    if (typeof val === "string") {
      const low = val.trim().toLowerCase()
      if (low === "true" || low === "1") return true
      if (low === "false" || low === "0") return false
    }
  }
  if (expectedType === "string" && typeof val !== "string") {
    return typeof val === "object" ? JSON.stringify(val) : String(val)
  }
  if ((expectedType === "array" || expectedType === "object") && typeof val === "string") {
    try {
      return JSON.parse(val)
    } catch {
      return val
    }
  }
  return val
}

function normalizeToolArguments(
  rawArgs: Record<string, unknown>,
  def: OpenAiToolDef,
): Record<string, unknown> {
  const props = def.function?.parameters?.properties ?? {}
  const propKeys = Object.keys(props)
  if (propKeys.length === 0) return rawArgs

  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(rawArgs)) {
    if (k in props) {
      out[k] = coerceParamValue(v, props[k]?.type)
      continue
    }
    const kNorm = normalizeKeyToken(k)
    // Try direct normalized match against schema properties (e.g., file_path -> filePath)
    let matchedKey = propKeys.find((pk) => normalizeKeyToken(pk) === kNorm)

    // Try known parameter synonyms
    if (!matchedKey) {
      for (const pk of propKeys) {
        const syns = PARAM_SYNONYMS[pk]
        if (syns && (syns.includes(k) || syns.some((s) => normalizeKeyToken(s) === kNorm))) {
          matchedKey = pk
          break
        }
      }
    }

    if (matchedKey) {
      if (!(matchedKey in out)) {
        out[matchedKey] = coerceParamValue(v, props[matchedKey]?.type)
      }
    } else {
      out[k] = v
    }
  }

  // Fill required description for bash/shell commands if omitted by the web model
  const toolName = def.function?.name ?? ""
  const required = def.function?.parameters?.required ?? []
  if (
    required.includes("description") &&
    (typeof out.description !== "string" || !out.description.trim())
  ) {
    if (typeof out.command === "string" && out.command.trim()) {
      out.description = `Run ${out.command.trim().slice(0, 60)}`
    } else {
      out.description = `Execute ${toolName}`
    }
  }

  return out
}

function summarizeToolCatalog(tools: readonly OpenAiToolDef[]): string {
  if (!tools.length) return ""
  const lines: string[] = []
  for (const t of tools) {
    const fn = t.function
    if (!fn?.name) continue
    const props = fn.parameters?.properties ?? {}
    const req = new Set(fn.parameters?.required ?? [])
    const sig = Object.entries(props)
      .slice(0, 10)
      .map(([k, v]) => `${k}${req.has(k) ? "" : "?"}: ${v?.type || "any"}`)
      .join(", ")
    const desc = (fn.description || "").replace(/\s+/g, " ").trim().slice(0, 140)
    lines.push(`- ${fn.name}(${sig})${desc ? ` — ${desc}` : ""}`)
  }
  return lines.join("\n")
}

function flattenContent(content: unknown): string {
  if (typeof content === "string") return content.trim()
  if (!Array.isArray(content)) return ""
  let hasImage = false
  const texts: string[] = []
  for (const part of content) {
    if (typeof part === "string") {
      if (part.trim()) texts.push(part)
      continue
    }
    if (!part || typeof part !== "object") continue
    const p = part as { type?: unknown; text?: unknown; image_url?: unknown; image?: unknown }
    if (typeof p.text === "string" && p.text.trim()) {
      texts.push(p.text)
    } else if (p.type === "image_url" || p.type === "image" || p.image_url || p.image) {
      hasImage = true
    }
  }
  const joined = texts.join("\n").trim()
  if (!joined && hasImage) return "Analise a imagem anexada e responda ao que foi pedido."
  return joined
}

function parseDataUrlImage(raw: string, index: number): WebImageAttachment | undefined {
  const m = /^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/i.exec(raw.trim())
  if (!m) return undefined
  const mimeType = m[1]!.toLowerCase()
  const base64 = m[2]!.replace(/\s+/g, "")
  if (!base64) return undefined
  const extRaw = mimeType.split("/")[1] || "png"
  const ext = extRaw === "jpeg" ? "jpg" : extRaw.replace(/[^a-z0-9]/g, "") || "png"
  return { filename: `image_${index + 1}.${ext}`, mimeType, base64 }
}

/**
 * Extracts all attached images (`image_url` data URLs or base64 image parts) from the active
 * user turn so every Web Model adapter (ChatGPT, Claude, Gemini, Grok) can upload them natively!
 */
export function extractLatestTurnImages(rawMessages: unknown, maxImages = 6): WebImageAttachment[] {
  const messages = Array.isArray(rawMessages) ? rawMessages : []
  let lastAssistantIdx = -1
  for (let i = 0; i < messages.length; i++) {
    const item = messages[i]
    if (item && typeof item === "object" && (item as { role?: unknown }).role === "assistant") {
      lastAssistantIdx = i
    }
  }

  const out: WebImageAttachment[] = []
  const scanSlice = (startIdx: number) => {
    for (let i = startIdx; i < messages.length && out.length < maxImages; i++) {
      const item = messages[i]
      if (!item || typeof item !== "object") continue
      const msg = item as { role?: unknown; content?: unknown }
      if (msg.role !== "user" || !Array.isArray(msg.content)) continue
      for (const part of msg.content) {
        if (out.length >= maxImages) break
        if (!part || typeof part !== "object") continue
        const p = part as {
          type?: unknown
          image_url?: string | { url?: string }
          url?: string
          image?: string
          data?: string
          mimeType?: string
          media_type?: string
        }
        const urlStr =
          typeof p.image_url === "string"
            ? p.image_url
            : typeof p.image_url?.url === "string"
              ? p.image_url.url
              : typeof p.url === "string"
                ? p.url
                : typeof p.image === "string"
                  ? p.image
                  : undefined
        if (urlStr) {
          const parsed = parseDataUrlImage(urlStr, out.length)
          if (parsed) {
            out.push(parsed)
            continue
          }
        }
        if (typeof p.data === "string" && p.data.trim()) {
          const mime = (typeof p.mimeType === "string" ? p.mimeType : typeof p.media_type === "string" ? p.media_type : "image/png").toLowerCase()
          if (mime.startsWith("image/")) {
            const parsed = parseDataUrlImage(`data:${mime};base64,${p.data}`, out.length)
            if (parsed) out.push(parsed)
          }
        }
      }
    }
  }

  scanSlice(lastAssistantIdx + 1)
  return out
}

function isLikelyFsPath(candidate: string): boolean {
  const c = candidate.trim()
  if (!c || c.length < 2) return false
  if (/^(?:string|number|boolean|object|any|unknown|path)[,;) ]*$/i.test(c)) return false
  return /^[a-zA-Z]:[\\/]/.test(c) || c.startsWith("/") || c.startsWith("~") || c.includes("\\") || c.includes("/")
}

function extractPcEnv(messages: readonly unknown[]): { envBlock?: string; workdir?: string } {
  let envBlock: string | undefined
  let workdir: string | undefined
  for (const item of messages) {
    if (!item || typeof item !== "object") continue
    const msg = item as { role?: unknown; content?: unknown }
    if (msg.role !== "system" && msg.role !== "developer") continue
    const text = flattenContent(msg.content)
    if (!text) continue
    const envMatch = /<env>[\s\S]*?<\/env>/i.exec(text)
    if (envMatch && !envBlock) {
      envBlock = envMatch[0].trim()
    }
    const searchTarget = envMatch?.[0] ?? ""
    if (searchTarget && !workdir) {
      const wdMatch = /(?:Working directory|Workspace|Directory):\s*([^\r\n]+)/i.exec(searchTarget)
      if (wdMatch?.[1] && isLikelyFsPath(wdMatch[1])) {
        workdir = wdMatch[1].trim()
      }
    }
  }
  return { envBlock, workdir }
}

function enrichToolResultWithFullPath(fnName: string, text: string, workdir?: string): string {
  if (!workdir || !text) return text
  const lower = fnName.toLowerCase()
  if (lower !== "write" && lower !== "edit") return text
  const m = /(?:Created|Wrote|Updated|Edited) file successfully:\s*([^\r\n]+)/i.exec(text)
  const rel = m?.[1]?.trim()
  if (!rel) return text
  const isAbs = /^[a-zA-Z]:[\\/]/.test(rel) || rel.startsWith("/")
  const fullPath = isAbs ? rel : (workdir.includes("\\") ? path.win32.join(workdir, rel) : path.posix.join(workdir, rel))
  if (text.includes(fullPath)) return text
  return `${text}\nFull path on disk: ${fullPath}`
}

export function buildWebAgentPrompt(
  rawMessages: unknown,
  rawTools: unknown,
  maxChars = 28_000,
): string {
  const tools: OpenAiToolDef[] = Array.isArray(rawTools)
    ? (rawTools.filter((t) => t && typeof t === "object") as OpenAiToolDef[])
    : []
  const messages = Array.isArray(rawMessages) ? rawMessages : []
  const { envBlock, workdir } = extractPcEnv(messages)

  const systemParts: string[] = []
  const turns: Array<{ role: string; text: string }> = []
  const callIdToName = new Map<string, string>()

  for (const item of messages) {
    if (!item || typeof item !== "object") continue
    const msg = item as {
      role?: unknown
      content?: unknown
      name?: unknown
      tool_call_id?: unknown
      tool_calls?: Array<{ id?: string; function?: { name?: string; arguments?: string } }>
    }
    const role = typeof msg.role === "string" ? msg.role : "user"
    const text = flattenContent(msg.content)

    if (role === "system") {
      if (text) systemParts.push(text)
      continue
    }

    if (role === "assistant") {
      const chunks: string[] = []
      if (text) chunks.push(text)
      if (Array.isArray(msg.tool_calls) && msg.tool_calls.length > 0) {
        for (const tc of msg.tool_calls) {
          const fnName = tc?.function?.name || "tool"
          if (tc?.id) callIdToName.set(tc.id, fnName)
          const rawArgs = tc?.function?.arguments || "{}"
          chunks.push(`<gb_tool_call>\n{"name": ${JSON.stringify(fnName)}, "arguments": ${rawArgs}}\n</gb_tool_call>`)
        }
      }
      if (chunks.length > 0) {
        turns.push({ role: "assistant", text: `[ASSISTANT]\n${chunks.join("\n")}` })
      }
      continue
    }

    if (role === "tool") {
      const id = typeof msg.tool_call_id === "string" ? msg.tool_call_id : ""
      const fnName = (typeof msg.name === "string" && msg.name) || callIdToName.get(id) || "tool"
      const enriched = enrichToolResultWithFullPath(fnName, text, workdir)
      turns.push({ role: "tool", text: `[TOOL RESULT: ${fnName}]\n${enriched || "(empty output)"}` })
      continue
    }

    if (text) {
      turns.push({ role: "user", text: `[USER]\n${text}` })
    }
  }

  // Keep the most recent tool results detailed (up to 7.5k chars) and compact older tool outputs
  // so web models prefill 3x-5x faster without losing working context.
  const formattedTurns = turns.map((turn, idx) => {
    const isRecent = idx >= turns.length - 4
    const limit = turn.role === "tool" ? (isRecent ? 7500 : 1200) : (isRecent ? 8000 : 2500)
    if (turn.text.length <= limit) return turn.text
    const head = Math.floor(limit * 0.8)
    const tail = Math.max(200, limit - head)
    return `${turn.text.slice(0, head)}\n...[truncated ${turn.text.length - head - tail} chars]...\n${turn.text.slice(-tail)}`
  })

  const sections: string[] = []

  if (systemParts.length > 0) {
    const sysCombined = systemParts.join("\n\n")
    // Crisp 4.2k char context budget keeps prefill fast while ALWAYS preserving <env> (exact PC folder & OS)!
    // Note: Do NOT label this block `[SYSTEM INSTRUCTIONS]` — Claude Haiku & Grok 3 Thinking classify
    // user messages containing `[SYSTEM INSTRUCTIONS]` as prompt-injection attempts!
    const sysHead = sysCombined.slice(0, 4_200)
    const envNote = envBlock && !sysHead.includes("<env>") ? `\n\n${envBlock}` : ""
    sections.push(`Workspace context & preferences:\n${sysHead}${envNote}`)
  } else if (envBlock) {
    sections.push(`Workspace environment:\n${envBlock}`)
  }

  if (tools.length > 0) {
    const catalog = summarizeToolCatalog(tools)
    // Build the example dynamically from the ACTUAL tools provided in this request
    // so models (like DeepAI) never copy a non-existent "write" tool when another tool is requested.
    const firstTool = tools[0]?.function
    const hasWrite = tools.some((t) => t.function?.name === "write")
    let exampleLine = '{"name": "write", "arguments": {"path": "index.html", "content": "..."}}'
    if (!hasWrite && firstTool?.name) {
      const props = firstTool.parameters?.properties ?? {}
      const sampleArgs: Record<string, string> = {}
      const keys = Object.keys(props).slice(0, 2)
      for (const k of keys) sampleArgs[k] = "..."
      exampleLine = JSON.stringify({ name: firstTool.name, arguments: sampleArgs })
    }
    const availableNames = tools
      .map((t) => t.function?.name)
      .filter((n): n is string => typeof n === "string" && n.length > 0)
      .slice(0, 12)
      .join(", ")
    sections.push(
      [
        "Output format for my local PC editor parser:",
        "I am using a local desktop script on my Windows PC that parses plain-text `<gb_tool_call>...</gb_tool_call>` JSON blocks from your reply, runs them locally on my computer, and sends the result back to you in the next message.",
        workdir ? `Current local working directory: ${workdir}` : "",
        "To invoke a tool listed below, return one or more plain-text XML blocks in this exact JSON format:",
        "",
        "<gb_tool_call>",
        exampleLine,
        "</gb_tool_call>",
        "",
        "Formatting details for my parser:",
        `- ONLY use tool names from this exact list: ${availableNames}. Never invent tool names not in the list.`,
        "- Put valid JSON inside `<gb_tool_call>...</gb_tool_call>` with ALL parameters nested inside `\"arguments\": { ... }` (NEVER flat next to `\"name\"`). Always escape double quotes as `\\\"`, backslashes as `\\\\`, and newlines as `\\n` inside JSON strings.",
        "- Please emit plain-text `<gb_tool_call>` blocks rather than cloud Artifacts or sandbox files so the actions run directly locally.",
        hasWrite
          ? "- You can use `read` (works on files and directories), `glob`, `grep`, `write`, `edit`, and `shell` directly."
          : "",
        "- When reporting created files, include the full local path (combining the working directory above with any relative path).",
        "- For tool/action requests, emit the needed `<gb_tool_call>` block(s) and STOP immediately — do NOT write a post-completion summary until you receive the `[TOOL RESULT]` message.",
        "- For normal conversation or simple questions that need no tool action, reply normally without `<gb_tool_call>` tags.",
        "",
        "Available local JSON actions:",
        catalog,
      ]
        .filter(Boolean)
        .join("\n"),
    )
  }

  const header = sections.join("\n\n")
  const remaining = Math.max(3500, maxChars - header.length - 160)
  const keptTurns: string[] = []
  let used = 0
  for (let i = formattedTurns.length - 1; i >= 0; i--) {
    const t = formattedTurns[i]!
    if (keptTurns.length > 0 && used + t.length + 2 > remaining) break
    keptTurns.unshift(t)
    used += t.length + 2
  }

  const convo = keptTurns.join("\n\n")
  if (!header) return convo
  const tailHint =
    tools.length > 0
      ? '\n\n(If an action from the list above is needed to fulfill this request, include the exact `<gb_tool_call>{"name": "...", "arguments": {...}}</gb_tool_call>` block in your reply.)'
      : ""
  return `${header}\n\nConversation:\n${convo}${tailHint}`
}

/**
 * Computes a stable session key from the first user message + provider so warm web tabs
 * stay inside the SAME live chat across follow-up messages and tool-result loops.
 */
export function computeWebSessionKey(rawMessages: unknown, providerId: string): string {
  const messages = Array.isArray(rawMessages) ? rawMessages : []
  let firstUser = ""
  for (const item of messages) {
    if (!item || typeof item !== "object") continue
    const msg = item as { role?: unknown; content?: unknown }
    if (msg.role === "user") {
      const txt = flattenContent(msg.content)
      if (txt) {
        firstUser = txt.slice(0, 400)
        break
      }
    }
  }
  return crypto.createHash("sha256").update(`${providerId}::${firstUser || "empty"}`).digest("hex").slice(0, 24)
}

/**
 * Builds an ultra-fast delta prompt for continuation turns inside an ALREADY-OPEN chat thread
 * on ChatGPT / Gemini / Grok. Sends ONLY messages that arrived after the last assistant turn
 * (e.g. only the new [USER] message or new [TOOL RESULT] outputs) so prefill takes <1s!
 */
export function buildWebContinuationPrompt(rawMessages: unknown, rawTools: unknown): string {
  const messages = Array.isArray(rawMessages) ? rawMessages : []
  const tools: OpenAiToolDef[] = Array.isArray(rawTools)
    ? (rawTools.filter((t) => t && typeof t === "object") as OpenAiToolDef[])
    : []
  const { workdir } = extractPcEnv(messages)

  const callIdToName = new Map<string, string>()
  let lastAssistantIdx = -1
  for (let i = 0; i < messages.length; i++) {
    const item = messages[i]
    if (!item || typeof item !== "object") continue
    const msg = item as { role?: unknown; tool_calls?: Array<{ id?: string; function?: { name?: string } }> }
    if (msg.role === "assistant") {
      lastAssistantIdx = i
      if (Array.isArray(msg.tool_calls)) {
        for (const tc of msg.tool_calls) {
          if (tc?.id && tc?.function?.name) callIdToName.set(tc.id, tc.function.name)
        }
      }
    }
  }

  const deltaBlocks: string[] = []
  let hasToolResult = false
  for (let i = lastAssistantIdx + 1; i < messages.length; i++) {
    const item = messages[i]
    if (!item || typeof item !== "object") continue
    const msg = item as { role?: unknown; content?: unknown; name?: unknown; tool_call_id?: unknown }
    const role = typeof msg.role === "string" ? msg.role : "user"
    const text = flattenContent(msg.content)
    if (role === "tool") {
      hasToolResult = true
      const id = typeof msg.tool_call_id === "string" ? msg.tool_call_id : ""
      const fnName = (typeof msg.name === "string" && msg.name) || callIdToName.get(id) || "tool"
      const enriched = enrichToolResultWithFullPath(fnName, text, workdir)
      const clipped = enriched.length > 7500 ? `${enriched.slice(0, 6200)}\n...[truncated]...\n${enriched.slice(-900)}` : enriched
      deltaBlocks.push(`[TOOL RESULT: ${fnName}]\n${clipped || "(ok)"}`)
    } else if (role === "user" && text) {
      deltaBlocks.push(text)
    }
  }

  if (deltaBlocks.length === 0) {
    return buildWebAgentPrompt(rawMessages, rawTools)
  }

  if (tools.length === 0) {
    return deltaBlocks.join("\n\n")
  }

  const dirHint = workdir ? ` (local working directory: ${workdir})` : ""
  const topPrefix = hasToolResult
    ? `Here is the local execution output${dirHint}. If another local file or command step is needed, return a plain-text \`<gb_tool_call>\` JSON block; otherwise reply with the final concise summary including exact file paths.\n\n`
    : `Format note for my local PC editor parser${dirHint}: if this request needs a local file edit, read, search, or command, return a plain-text \`<gb_tool_call>{"name": "write", "arguments": {"path": "...", "content": "..."}}\</gb_tool_call>\` block (rather than a cloud artifact); otherwise reply directly.\n\n`

  return `${topPrefix}${deltaBlocks.join("\n\n")}`
}

/**
 * Builds a compact high-signal handoff prompt when a free-plan limit / thread-full error forces
 * opening a brand-new chat tab, preserving the important context (files touched, user goals, recent turns).
 */
export function buildWebRolloverPrompt(rawMessages: unknown, rawTools: unknown): string {
  const messages = Array.isArray(rawMessages) ? rawMessages : []
  const touchedFiles = new Set<string>()

  for (const item of messages) {
    if (!item || typeof item !== "object") continue
    const msg = item as {
      role?: unknown
      tool_calls?: Array<{ function?: { name?: string; arguments?: string } }>
    }
    if (msg.role === "assistant" && Array.isArray(msg.tool_calls)) {
      for (const tc of msg.tool_calls) {
        const fn = tc?.function?.name || ""
        const rawArgs = tc?.function?.arguments || ""
        try {
          const obj = JSON.parse(rawArgs) as Record<string, unknown>
          const fp = obj.filePath || obj.file_path || obj.path
          if (typeof fp === "string" && fp.trim()) {
            touchedFiles.add(`${fn}: ${fp.trim()}`)
          }
        } catch {
          /* ignore */
        }
      }
    }
  }

  const summaryBanner =
    touchedFiles.size > 0
      ? `[CONTEXT HANDOFF — NEW CHAT CONTINUATION]\nPrevious chat hit a thread/plan limit and rolled over automatically to this fresh chat.\nFiles/actions already completed in this session:\n${Array.from(touchedFiles)
          .slice(-20)
          .map((x) => `- ${x}`)
          .join("\n")}\nContinue seamlessly without redoing completed work.\n\n`
      : "[CONTEXT HANDOFF — NEW CHAT CONTINUATION]\nPrevious chat hit a thread/plan limit and rolled over automatically to this fresh chat. Continue seamlessly.\n\n"

  return summaryBanner + buildWebAgentPrompt(rawMessages, rawTools, 20_000)
}

function unescapeLooseJsonString(raw: string): string {
  let out = ""
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]!
    if (ch === "\\" && i + 1 < raw.length) {
      const next = raw[i + 1]!
      if (next === "n") {
        out += "\n"
        i++
        continue
      }
      if (next === "r") {
        out += "\r"
        i++
        continue
      }
      if (next === "t") {
        out += "\t"
        i++
        continue
      }
      if (next === '"') {
        out += '"'
        i++
        continue
      }
      if (next === "\\") {
        out += "\\"
        i++
        continue
      }
      if (next === "/") {
        out += "/"
        i++
        continue
      }
    }
    out += ch
  }
  return out
}

/**
 * Last-resort recovery for huge `write` / `write_file` / `create_file` JSON objects where an LLM
 * left unescaped double quotes inside a large HTML/CSS/JS `"content": "..."` string.
 */
function tryRecoverBrokenWriteJson(cleaned: string): Record<string, unknown> | undefined {
  const nameMatch = /"(?:name|tool|recipient_name)"\s*:\s*"([^"]+)"/.exec(cleaned)
  if (!nameMatch?.[1]) return undefined
  const rawName = nameMatch[1].trim()
  const baseName = rawName.replace(/^(?:functions|tools|default_api)\./i, "").toLowerCase()
  if (!TOOL_NAME_ALIASES.write?.includes(baseName)) return undefined

  const pathMatch = /"(?:path|filePath|file_path|filepath|filename|target_file)"\s*:\s*"([^"\r\n]+)"/.exec(cleaned)
  const contentKeyMatch = /"(?:content|contents|file_content|code|text|body)"\s*:\s*"/.exec(cleaned)
  if (!pathMatch?.[1] || !contentKeyMatch) return undefined

  const contentStart = contentKeyMatch.index + contentKeyMatch[0].length
  const tail = cleaned.slice(contentStart)
  const endMatch = /"\s*\}(?:\s*\})?\s*$/.exec(tail)
  if (!endMatch) return undefined

  const rawContent = tail.slice(0, endMatch.index)
  const content = unescapeLooseJsonString(rawContent)
  const pathVal = unescapeLooseJsonString(pathMatch[1])
  return {
    name: rawName,
    arguments: {
      path: pathVal,
      content,
    },
  }
}

function tryParseJsonLenient(raw: string): Record<string, unknown> | undefined {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json|tool_call)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim()
  if (!cleaned) return undefined
  try {
    const obj = JSON.parse(cleaned) as unknown
    if (obj && typeof obj === "object" && !Array.isArray(obj)) return obj as Record<string, unknown>
  } catch {
    /* attempt control-char newline and invalid-escape repair inside JSON string literals */
  }

  // Repair unescaped literal newlines/tabs and lone backslashes (e.g. JS regexes /\s+/ inside HTML) inside JSON string literals
  try {
    let repaired = ""
    let inStr = false
    let escaped = false
    for (let i = 0; i < cleaned.length; i++) {
      const ch = cleaned[i]!
      if (escaped) {
        repaired += ch
        escaped = false
        continue
      }
      if (ch === "\\" && inStr) {
        const next = cleaned[i + 1]
        const validEscape =
          next === '"' ||
          next === "\\" ||
          next === "/" ||
          next === "b" ||
          next === "f" ||
          next === "n" ||
          next === "r" ||
          next === "t" ||
          (next === "u" && /^[0-9a-fA-F]{4}$/.test(cleaned.slice(i + 2, i + 6)))
        if (validEscape) {
          repaired += ch
          escaped = true
        } else {
          // Double invalid backslash (e.g. \s, \d, \w, \') so JSON.parse succeeds
          repaired += "\\\\"
        }
        continue
      }
      if (ch === '"') {
        inStr = !inStr
        repaired += ch
        continue
      }
      if (inStr && ch === "\n") {
        repaired += "\\n"
        continue
      }
      if (inStr && ch === "\r") {
        repaired += "\\r"
        continue
      }
      if (inStr && ch === "\t") {
        repaired += "\\t"
        continue
      }
      repaired += ch
    }
    const obj = JSON.parse(repaired) as unknown
    if (obj && typeof obj === "object" && !Array.isArray(obj)) return obj as Record<string, unknown>
  } catch {
    /* fall through to broken-quote write recovery */
  }

  return tryRecoverBrokenWriteJson(cleaned)
}

const TOOL_ENVELOPE_KEYS = new Set([
  "name",
  "tool",
  "recipient_name",
  "type",
  "id",
  "arguments",
  "args",
  "parameters",
])

/**
 * Extracts tool arguments from BOTH standard nested envelopes (`{"name":"write","arguments":{...}}`)
 * AND flat objects emitted by Claude/Gemini (`{"name":"write","path":"Desktop/site.html","content":"..."}`).
 */
function extractArgsFromToolObj(parsed: Record<string, unknown>): Record<string, unknown> | undefined {
  for (const key of ["arguments", "parameters", "args"] as const) {
    const val = parsed[key]
    if (val && typeof val === "object" && !Array.isArray(val)) {
      return val as Record<string, unknown>
    }
    if (typeof val === "string" && val.trim().startsWith("{")) {
      const inner = tryParseJsonLenient(val)
      if (inner) return inner
    }
  }

  // Flat arguments right beside "name" (e.g., {"name": "write", "path": "...", "content": "..."})
  const flat: Record<string, unknown> = {}
  let flatCount = 0
  for (const [k, v] of Object.entries(parsed)) {
    if (TOOL_ENVELOPE_KEYS.has(k)) continue
    flat[k] = v
    flatCount++
  }
  return flatCount > 0 ? flat : undefined
}

function extractToolName(parsed: Record<string, unknown>): string {
  if (typeof parsed.name === "string" && parsed.name.trim()) return parsed.name.trim()
  if (typeof parsed.recipient_name === "string" && parsed.recipient_name.trim()) return parsed.recipient_name.trim()
  if (typeof parsed.tool === "string" && parsed.tool.trim()) return parsed.tool.trim()
  return ""
}

function hasAnyRecognizedParam(args: Record<string, unknown>, def: OpenAiToolDef): boolean {
  const props = def.function?.parameters?.properties ?? {}
  const propKeys = Object.keys(props)
  if (propKeys.length === 0) return true
  const required = def.function?.parameters?.required ?? []
  const normalized = normalizeToolArguments(args, def)
  // If the tool declares required params, make sure at least one required param (other than auto-filled description) is present
  const meaningfulReq = required.filter((r) => r !== "description")
  if (meaningfulReq.length > 0) {
    return meaningfulReq.every((r) => normalized[r] !== undefined && normalized[r] !== "")
  }
  return Object.keys(normalized).some((k) => k in props)
}

/**
 * Finds the end index (exclusive) of a balanced JSON object starting at `startIdx` (`{`).
 * Returns -1 if braces are unbalanced (e.g. unescaped quotes inside huge HTML).
 */
function findBalancedJsonObjectEnd(text: string, startIdx: number): number {
  let depth = 0
  let inStr = false
  let escaped = false
  for (let i = startIdx; i < text.length; i++) {
    const ch = text[i]!
    if (escaped) {
      escaped = false
      continue
    }
    if (ch === "\\" && inStr) {
      escaped = true
      continue
    }
    if (ch === '"') {
      inStr = !inStr
      continue
    }
    if (!inStr) {
      if (ch === "{") depth++
      else if (ch === "}") {
        depth--
        if (depth === 0) return i + 1
      }
    }
  }
  return -1
}

/**
 * Extracts one or more bare/inline JSON tool calls embedded anywhere in prose (including
 * prose before AND after the JSON, flat arguments like `{"name":"write","path":...,"content":...}`,
 * and huge HTML payloads with unescaped quotes).
 */
function extractInlineJsonToolCalls(
  working: string,
  tools: readonly OpenAiToolDef[],
  toolCalls: ParsedWebToolCall[],
): string {
  const startRe = /\{\s*"(?:name|tool|recipient_name)"\s*:\s*"([^"]+)"/g
  const removals: Array<{ start: number; end: number }> = []
  let cursor = 0

  while (cursor < working.length) {
    startRe.lastIndex = cursor
    const m = startRe.exec(working)
    if (!m) break
    const startIdx = m.index
    const candidateName = m[1]!
    const def = resolveToolDef(candidateName, tools)
    const isWriteAlias = Boolean(TOOL_NAME_ALIASES.write?.includes(candidateName.replace(/^(?:functions|tools|default_api)\./i, "").toLowerCase()))
    if (!def && !(isWriteAlias && resolveToolDef("patch", tools))) {
      cursor = startIdx + 1
      continue
    }

    let endIdx = findBalancedJsonObjectEnd(working, startIdx)
    let parsed: Record<string, unknown> | undefined
    if (endIdx !== -1) {
      parsed = tryParseJsonLenient(working.slice(startIdx, endIdx))
    }

    // Fallback when unescaped double-quotes inside large HTML `"content": "..."` broke brace balancing:
    // look for the closing `"}` or `"}}` followed by end-of-line or end-of-text.
    if (!parsed && isWriteAlias) {
      const rest = working.slice(startIdx)
      const closeRe = /"\s*\}(?:\s*\})?(?=\s*(?:\r?\n|$))/g
      let cm: RegExpExecArray | null
      let bestEnd = -1
      while ((cm = closeRe.exec(rest)) !== null) {
        bestEnd = startIdx + cm.index + cm[0].length
      }
      if (bestEnd > startIdx) {
        const recovered = tryParseJsonLenient(working.slice(startIdx, bestEnd))
        if (recovered) {
          parsed = recovered
          endIdx = bestEnd
        }
      }
    }

    if (parsed && endIdx > startIdx) {
      const name = extractToolName(parsed)
      const argsRaw = extractArgsFromToolObj(parsed)
      const validParams = !def || (argsRaw ? hasAnyRecognizedParam(argsRaw, def) : false)
      if (name && argsRaw && validParams && pushCandidateCall(toolCalls, name, argsRaw, tools)) {
        removals.push({ start: startIdx, end: endIdx })
        cursor = endIdx
        continue
      }
    }

    cursor = startIdx + 1
  }

  if (removals.length === 0) return working
  let result = ""
  let last = 0
  for (const r of removals) {
    result += working.slice(last, r.start)
    last = r.end
  }
  result += working.slice(last)
  return result
}

function pushCandidateCall(
  out: ParsedWebToolCall[],
  rawName: string,
  rawArgs: Record<string, unknown>,
  tools: readonly OpenAiToolDef[],
): boolean {
  const def = resolveToolDef(rawName, tools)
  if (def?.function?.name) {
    const normalized = normalizeToolArguments(rawArgs, def)
    out.push({
      id: `call_web_${Date.now()}_${out.length}`,
      name: def.function.name,
      arguments: normalized,
    })
    return true
  }

  // Safety net: if a caller swapped `write` out for OpenCode's `patch` tool, synthesize a valid Add File patch.
  const lower = rawName.trim().toLowerCase()
  if (TOOL_NAME_ALIASES.write?.includes(lower)) {
    const patchDef = resolveToolDef("patch", tools)
    const fp = String(rawArgs.path ?? rawArgs.filePath ?? rawArgs.file_path ?? rawArgs.filename ?? "").trim()
    const content = typeof rawArgs.content === "string" ? rawArgs.content : typeof rawArgs.contents === "string" ? rawArgs.contents : undefined
    if (patchDef?.function?.name && fp && content !== undefined) {
      const body = content
        .replace(/\r\n/g, "\n")
        .split("\n")
        .map((line) => `+${line}`)
        .join("\n")
      out.push({
        id: `call_web_${Date.now()}_${out.length}`,
        name: patchDef.function.name,
        arguments: {
          patchText: `*** Begin Patch\n*** Add File: ${fp}\n${body}\n*** End Patch`,
        },
      })
      return true
    }
  }
  return false
}

/**
 * Parses tool calls emitted by any Web Model (DeepSeek, ChatGPT, Gemini, Grok) in:
 * 1. <gb_tool_call>{"name":...,"arguments":...}</gb_tool_call>
 * 2. DeepSeek DSML syntax (both unicode <｜DSML｜invoke ...> and spaced < | | DSML | | invoke ...>)
 * 3. Generic XML <tool_call> / <function_call> / <invoke name="...">
 * 4. Fenced ```tool_call or ```json blocks matching a known tool schema
 */
export function parseWebModelToolCalls(
  rawText: string,
  rawTools: unknown,
): ToolParseResult {
  const tools: OpenAiToolDef[] = Array.isArray(rawTools)
    ? (rawTools.filter((t) => t && typeof t === "object") as OpenAiToolDef[])
    : []

  if (!tools.length || !rawText) {
    return { cleanText: rawText, toolCalls: [] }
  }

  const toolCalls: ParsedWebToolCall[] = []
  let working = rawText

  // 1. Primary protocol: <gb_tool_call>...</gb_tool_call> and <tool_call>...</tool_call>
  // Also handles unclosed trailing tag if the closing tag was clipped, AND flat arguments beside "name".
  const jsonTagRe = /<(?:gb_tool_call|tool_call|function_call)\b[^>]*>([\s\S]*?)(?:<\/(?:gb_tool_call|tool_call|function_call)>|$)/gi
  working = working.replace(jsonTagRe, (full, inner: string) => {
    const parsed = tryParseJsonLenient(inner)
    if (!parsed) return full
    const name = extractToolName(parsed)
    const argsRaw = extractArgsFromToolObj(parsed) ?? {}
    if (name && pushCandidateCall(toolCalls, name, argsRaw, tools)) {
      return ""
    }
    return full
  })

  // 2. DeepSeek DSML format — handles BOTH <｜DSML｜invoke ...> AND spaced < | | DSML | | invoke ...>
  const dsmlInvokeRe =
    /<\s*[｜|]\s*[｜|]?\s*DSML\s*[｜|]\s*[｜|]?\s*invoke\s+name\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\s*\/\s*[｜|]\s*[｜|]?\s*DSML\s*[｜|]\s*[｜|]?\s*invoke\s*>/gi
  const dsmlParamRe =
    /<\s*[｜|]\s*[｜|]?\s*DSML\s*[｜|]\s*[｜|]?\s*parameter\s+name\s*=\s*["']([^"']+)["']([^>]*)>([\s\S]*?)<\s*\/\s*[｜|]\s*[｜|]?\s*DSML\s*[｜|]\s*[｜|]?\s*parameter\s*>/gi

  working = working.replace(dsmlInvokeRe, (full, toolName: string, body: string) => {
    const args: Record<string, unknown> = {}
    let m: RegExpExecArray | null
    dsmlParamRe.lastIndex = 0
    while ((m = dsmlParamRe.exec(body)) !== null) {
      const pName = m[1]!
      const attrs = m[2] || ""
      const pVal = m[3] ?? ""
      const isStringFalse = /string\s*=\s*["']false["']/i.test(attrs)
      if (isStringFalse) {
        try {
          args[pName] = JSON.parse(pVal.trim())
        } catch {
          args[pName] = pVal
        }
      } else {
        args[pName] = pVal
      }
    }
    if (pushCandidateCall(toolCalls, toolName, args, tools)) {
      return ""
    }
    return full
  })

  // Strip empty DSML outer wrappers (< | | DSML | | calls> ... </ | | DSML | | calls>)
  if (toolCalls.length > 0) {
    working = working
      .replace(/<\s*\/?\s*[｜|]\s*[｜|]?\s*DSML\s*[｜|]\s*[｜|]?\s*(?:function_)?calls\s*>/gi, "")
      .trim()
  }

  // 3. Generic XML <invoke name="..."><parameter name="...">...</parameter></invoke>
  const genericInvokeRe = /<invoke\s+name\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/invoke>/gi
  const genericParamRe = /<parameter\s+name\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/parameter>/gi
  working = working.replace(genericInvokeRe, (full, toolName: string, body: string) => {
    const args: Record<string, unknown> = {}
    let m: RegExpExecArray | null
    genericParamRe.lastIndex = 0
    while ((m = genericParamRe.exec(body)) !== null) {
      args[m[1]!] = m[2] ?? ""
    }
    if (pushCandidateCall(toolCalls, toolName, args, tools)) {
      return ""
    }
    return full
  })
  if (toolCalls.length > 0) {
    working = working.replace(/<\/?function_calls>/gi, "").trim()
  }

  // 4. Fallback: fenced ```tool_call or ```json blocks matching OpenAI/ChatGPT tool call objects
  // Supports {"name": "...", "arguments": {...}}, {"recipient_name": "functions.write", "parameters": {...}},
  // and multi_tool_use.parallel {"tool_uses": [...]}
  if (toolCalls.length === 0) {
    const fencedRe = /```(?:tool_call|json)\s*\n([\s\S]*?)\n```/gi
    working = working.replace(fencedRe, (full, inner: string) => {
      const parsed = tryParseJsonLenient(inner)
      if (!parsed) return full

      // OpenAI multi_tool_use.parallel wrapper
      if (Array.isArray(parsed.tool_uses)) {
        let matched = 0
        for (const item of parsed.tool_uses) {
          if (!item || typeof item !== "object") continue
          const obj = item as Record<string, unknown>
          const fn = typeof obj.recipient_name === "string" ? obj.recipient_name : typeof obj.name === "string" ? obj.name : ""
          const args =
            obj.parameters && typeof obj.parameters === "object" && !Array.isArray(obj.parameters)
              ? (obj.parameters as Record<string, unknown>)
              : obj.arguments && typeof obj.arguments === "object" && !Array.isArray(obj.arguments)
                ? (obj.arguments as Record<string, unknown>)
                : {}
          if (fn && pushCandidateCall(toolCalls, fn, args, tools)) matched++
        }
        return matched > 0 ? "" : full
      }

      const name = extractToolName(parsed)
      const argsRaw = extractArgsFromToolObj(parsed)
      if (name && argsRaw && pushCandidateCall(toolCalls, name, argsRaw, tools)) {
        return ""
      }
      return full
    })
  }

  // 5. Fallback: bare/inline JSON tool call object(s) anywhere in prose — handles BOTH
  // nested (`{"name":"write","arguments":{...}}`) AND flat (`{"name":"write","path":"...","content":"..."}`),
  // prose before/after the JSON, multiple inline calls, and unescaped quotes inside huge HTML content.
  if (toolCalls.length === 0) {
    working = extractInlineJsonToolCalls(working, tools, toolCalls)
  }

  return {
    cleanText: working
      .replace(/<\/?escape\s*\/?>/gi, "")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
    toolCalls,
  }
}
