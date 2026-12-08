export * as CatHorizonScanner from "./cathorizon-scanner.js"

import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import zlib from "node:zlib"

export const MAX_FILES = 4000
export const MAX_TEXT_BYTES = 1_500_000
export const MAX_BIN_BYTES = 8_000_000
export const MAX_ZIP_FILE_BYTES = 128 * 1024 * 1024
export const MAX_ZIP_TOTAL_UNCOMPRESSED = 64 * 1024 * 1024
export const MAX_FINDINGS = 250

export type Severity = "critical" | "high" | "medium" | "info"
export type Verdict = "clean" | "review" | "suspicious" | "danger"

export type ScanFinding = {
  severity: Severity
  category: string
  title: string
  file: string
  line: number
  snippet: string
  detail: string
}

export type ScanResult = {
  ok: boolean
  error?: string
  target?: string
  name?: string
  kind?: "folder" | "zip" | "file"
  sha256?: string
  signed?: boolean | null
  elapsedMs?: number
  filesScanned?: number
  truncated?: boolean
  verdict?: Verdict
  verdictLabel?: string
  score?: number
  counts?: Record<Severity, number>
  findings?: ScanFinding[]
}

const SKIP_DIRS = new Set([
  ".git",
  "node_modules",
  "__pycache__",
  ".venv",
  "venv",
  ".idea",
  "packages",
])

const BUILD_FILES_EXT = new Set([".vcxproj", ".csproj", ".vbproj", ".fsproj", ".props", ".targets"])
const BUILD_FILES_NAME = new Set([
  "cmakelists.txt",
  "makefile",
  "gnumakefile",
  "package.json",
  "setup.py",
  "pyproject.toml",
])

const TEXT_EXT = new Set([
  ".c", ".h", ".cc", ".hh", ".cpp", ".hpp", ".cxx", ".hxx", ".inl", ".ipp",
  ".cs", ".vb", ".fs", ".java", ".kt", ".go", ".rs", ".swift", ".m", ".mm",
  ".py", ".pyw", ".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".lua", ".luau",
  ".php", ".rb", ".pl", ".sh", ".bash", ".zsh", ".bat", ".cmd", ".ps1", ".psm1",
  ".vbs", ".vbe", ".wsf", ".hta", ".reg", ".inf",
  ".json", ".xml", ".yaml", ".yml", ".toml", ".ini", ".cfg", ".conf", ".cmake",
  ".sln", ".vcxproj", ".csproj", ".vbproj", ".fsproj", ".props", ".targets",
  ".filters", ".user", ".txt", ".md", ".html", ".htm", ".css", ".sql",
])

const BASE64_SCAN_EXT = new Set([
  ".c", ".h", ".cpp", ".hpp", ".cs", ".py", ".js", ".ts", ".ps1", ".bat", ".cmd", ".vbs",
])

const DANGEROUS_BIN_EXT: Record<string, [Severity, string, string]> = {
  ".exe": ["high", "Executável .exe dentro da pasta", "Verifique a origem antes de abrir (sources puras normalmente não incluem .exe pronto)."],
  ".scr": ["critical", "Executável .scr dentro da source", "Extensão .scr é executável do Windows frequentemente usada para disfarçar stealer."],
  ".hta": ["critical", "Arquivo .hta dentro da source", "HTML Applications (.hta) executam script/PowerShell fora do sandbox."],
  ".vbs": ["high", "Script .vbs dentro da source", "Scripts VBScript costumam ser usados como dropper silencioso."],
  ".vbe": ["critical", "Script .vbe ofuscado dentro da source", "VBScript codificado (.vbe) usado para esconder payload."],
  ".lnk": ["high", "Atalho .lnk dentro da source", "Atalhos .lnk podem apontar para PowerShell/cmd oculto."],
  ".suo": ["high", "Arquivo .suo do Visual Studio", "Arquivos .suo podem carregar payloads desserializados ao abrir a solution."],
  ".pif": ["critical", "Arquivo .pif dentro da source", "Extensão legada executável usada para disfarçar malware."],
  ".dll": ["info", "Biblioteca .dll pré-compilada", "DLL pré-compilada encontrada na pasta; confirme se pertence às dependências do projeto."],
  ".ps1": ["medium", "Script PowerShell .ps1", "Revise o conteúdo do script antes de compilar ou executar."],
  ".bat": ["medium", "Script Batch .bat", "Revise os comandos do .bat antes de rodar."],
  ".cmd": ["medium", "Script Batch .cmd", "Revise os comandos do .cmd antes de rodar."],
}

const BENIGN_DLL_PREFIXES = [
  "api-ms-win-", "ext-ms-win-", "vcruntime", "msvcp", "msvcr", "concrt", "ucrtbase",
  "python3", "libcrypto", "libssl", "libffi", "libgcc", "libstdc++", "libwinpthread",
  "d3dcompiler", "dxcompiler", "microsoft.web.webview2", "webbrowserinterop",
  "webview2loader", "clrloader", "python.runtime", "sqlite3", "tcl8", "tk8",
  "sdl2", "glfw", "zlib", "ffmpeg", "libegl", "libglesv2", "vk_swiftshader",
  "vulkan-1", "qt5", "qt6", "icu",
]

const PE_OK_EXT = new Set([".exe", ".dll", ".sys", ".ocx", ".scr", ".cpl", ".efi", ".pyd", ".node", ".drv", ".mui"])

const PACKER_SECTIONS: Record<string, string> = {
  "upx0": "UPX", "upx1": "UPX", "upx2": "UPX", ".upx": "UPX", ".upx0": "UPX", ".upx1": "UPX",
  ".vmp": "VMProtect", ".vmp0": "VMProtect", ".vmp1": "VMProtect", ".vmp2": "VMProtect",
  ".themida": "Themida", ".winlice": "WinLicense",
  ".enigma": "Enigma", ".enigma1": "Enigma", ".enigma2": "Enigma",
  ".aspack": "ASPack", ".adata": "ASPack",
  ".mpress1": "MPRESS", ".mpress2": "MPRESS",
  ".nsp0": "NsPack", ".nsp1": "NsPack",
  ".petite": "Petite",
}

const RE_BUILD_TAG = /<(PreBuildEvent|PostBuildEvent|PreLinkEvent|CustomBuild|Exec)\b[^>]*>([\s\S]*?)<\/\1>|<Exec\b[^>]*Command\s*=\s*"([^"]+)"/gi
const RE_BUILD_DANGER = /(powershell|pwsh|cmd\s*\/c|curl\b|wget\b|certutil|bitsadmin|mshta|wscript|cscript|iex\b|invoke-webrequest|downloadstring|downloadfile|frombase64string|-enc\b|-encodedcommand|-w\s+hidden|https?:\/\/|\.(exe|ps1|bat|vbs|hta)\b)/i
const RE_CMAKE_EXEC = /(execute_process|add_custom_command|add_custom_target)\s*\(([\s\S]{0,600}?)\)/gi

const LINE_RULES: Array<[Severity, string, RegExp]> = [
  ["critical", "Webhook do Discord (exfiltração)", /https?:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+/i],
  ["critical", "Bot API do Telegram (exfiltração)", /https?:\/\/api\.telegram\.org\/bot\d+:[A-Za-z0-9_-]{20,}/i],
  ["critical", "PowerShell ofuscado / oculto", /(powershell|pwsh)[^\r\n]{0,140}(-enc\b|-encodedcommand|-w\s+hidden|-windowstyle\s+hidden|frombase64string|downloadstring\s*\(|\biex\b)/i],
  ["critical", "Execução via mshta / certutil / bitsadmin", /(mshta\s+https?:\/\/|certutil[^\r\n]{0,80}-urlcache|bitsadmin[^\r\n]{0,80}\/transfer)/i],
  ["high", "Alvo de token / navegador (stealer)", /(Local\s+Storage[\\/]+leveldb|User\s+Data[\\/]+Default[\\/]+Login\s+Data|User\s+Data[\\/]+Local\s+State|discord(canary|ptb)?[\\/]+Local\s+Storage)/i],
  ["high", "Alvo de carteira cripto / Telegram (tdata)", /([\\/]+tdata\b|Exodus[\\/]+exodus\.wallet|MetaMask|nkbihfbeogaeaoehlefnkodbefgpgknn|Electrum[\\/]+wallets)/i],
  ["high", "Download + execução silenciosa", /(URLDownloadToFile[AW]?|Invoke-WebRequest[^\r\n]{0,120}-OutFile|WebClient[^\r\n]{0,80}Download(File|String)|ShellExecute[AW]?[^\r\n]{0,120}powershell)/i],
  ["high", "Decodificação + eval/exec (ofuscação)", /(eval|exec|Function)\s*\([^\r\n]{0,60}(base64|b64decode|atob|zlib\.decompress|marshal\.loads|fromCharCode)/i],
  ["high", "Código escondido após espaços em branco", /^\s*\S.{0,120}[ \t]{120,}\S/],
  ["medium", "Descriptografia DPAPI (CryptUnprotectData)", /\bCryptUnprotectData\b/],
  ["medium", "Desabilitar Windows Defender / AMSI", /(Add-MpPreference\s+-Exclusion|Set-MpPreference\s+-DisableRealtimeMonitoring|AmsiScanBuffer)/i],
]

const RE_B64_BLOB = /[A-Za-z0-9+/]{1200,}={0,2}/g
const RE_DATA_URI = /data:(image|font|audio|video)\//i

function snippet(text: string, maxLen = 160): string {
  const clean = text.replace(/\s+/g, " ").trim()
  return clean.length > maxLen ? `${clean.slice(0, maxLen)}…` : clean
}

function lineNumber(content: string, offset: number): number {
  let count = 1
  const end = Math.min(content.length, Math.max(0, offset))
  for (let i = 0; i < end; i++) {
    if (content.charCodeAt(i) === 10) count++
  }
  return count
}

export function isPeHeader(head: Uint8Array): boolean {
  if (head.length < 64 || head[0] !== 0x4d || head[1] !== 0x5a) return false
  const view = new DataView(head.buffer, head.byteOffset, head.byteLength)
  const peOff = view.getUint32(0x3c, true)
  if (peOff < 0x40 || peOff + 4 > head.length) return false
  return head[peOff] === 0x50 && head[peOff + 1] === 0x45 && head[peOff + 2] === 0 && head[peOff + 3] === 0
}

export function shannonEntropy(data: Uint8Array): number {
  if (data.length === 0) return 0
  const freq = new Uint32Array(256)
  for (let i = 0; i < data.length; i++) freq[data[i]!]++
  let ent = 0
  const inv = 1 / data.length
  for (let i = 0; i < 256; i++) {
    const c = freq[i]!
    if (c > 0) {
      const p = c * inv
      ent -= p * Math.log2(p)
    }
  }
  return ent
}

function extractBinaryStrings(sample: Uint8Array): string {
  const parts: string[] = []
  let start = -1
  // ASCII runs (6..220)
  for (let i = 0; i < sample.length; i++) {
    const b = sample[i]!
    if (b >= 0x20 && b <= 0x7e) {
      if (start < 0) start = i
      else if (i - start >= 220) {
        parts.push(Buffer.from(sample.subarray(start, i)).toString("ascii"))
        start = i
      }
    } else if (start >= 0) {
      if (i - start >= 6) parts.push(Buffer.from(sample.subarray(start, i)).toString("ascii"))
      start = -1
    }
  }
  if (start >= 0 && sample.length - start >= 6) {
    parts.push(Buffer.from(sample.subarray(start)).toString("ascii"))
  }

  // UTF-16LE runs (6..140 chars)
  let uChars = ""
  for (let i = 0; i + 1 < sample.length; i += 2) {
    const lo = sample[i]!
    const hi = sample[i + 1]!
    if (hi === 0 && lo >= 0x20 && lo <= 0x7e) {
      uChars += String.fromCharCode(lo)
      if (uChars.length >= 140) {
        parts.push(uChars)
        uChars = ""
      }
    } else {
      if (uChars.length >= 6) parts.push(uChars)
      uChars = ""
    }
  }
  if (uChars.length >= 6) parts.push(uChars)
  return parts.join("\n")
}

type PeMeta = {
  isPe: boolean
  signed: boolean
  sections: Array<{ name: string; entropy: number; size: number }>
}

function scanPeBinary(rel: string, data: Uint8Array, findings: ScanFinding[]): PeMeta {
  const meta: PeMeta = { isPe: true, signed: false, sections: [] }
  if (data.length < 0x100 || !isPeHeader(data.subarray(0, Math.min(data.length, 4096)))) return meta

  try {
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
    const peOff = view.getUint32(0x3c, true)
    const numSections = view.getUint16(peOff + 6, true)
    const optSize = view.getUint16(peOff + 20, true)
    const optOff = peOff + 24
    if (optOff + 2 <= data.length) {
      const magic = view.getUint16(optOff, true)
      const ddOff = optOff + (magic === 0x20b ? 112 : 96)
      if (ddOff + 40 <= data.length) {
        const secRva = view.getUint32(ddOff + 32, true)
        const secSz = view.getUint32(ddOff + 36, true)
        meta.signed = Boolean(secRva && secSz)
      }
    }

    const secTable = optOff + optSize
    const highEntSecs: string[] = []
    const packersFound = new Set<string>()
    for (let i = 0; i < Math.min(numSections, 40); i++) {
      const soff = secTable + i * 40
      if (soff + 40 > data.length) break
      let rawName = ""
      for (let j = 0; j < 8; j++) {
        const ch = data[soff + j]!
        if (ch === 0) break
        if (ch >= 0x20 && ch <= 0x7e) rawName += String.fromCharCode(ch)
      }
      rawName = rawName.trim()
      const rawSize = view.getUint32(soff + 16, true)
      const rawPtr = view.getUint32(soff + 20, true)
      const chars = view.getUint32(soff + 36, true)
      const chunk =
        rawPtr > 0 && rawSize > 0 && rawPtr < data.length
          ? data.subarray(rawPtr, Math.min(data.length, rawPtr + Math.min(rawSize, 512_000)))
          : new Uint8Array(0)
      const ent = chunk.length >= 2048 ? shannonEntropy(chunk) : 0
      meta.sections.push({ name: rawName, entropy: Math.round(ent * 100) / 100, size: rawSize })
      const lname = rawName.toLowerCase()
      const packer = PACKER_SECTIONS[lname]
      if (packer) packersFound.add(packer)
      const isExec = Boolean(chars & 0x20000000)
      if (isExec && ent >= 7.35 && chunk.length >= 8192) {
        highEntSecs.push(`${rawName || "(sem nome)"} (${ent.toFixed(2)})`)
      }
    }

    if (packersFound.size > 0 && findings.length < MAX_FINDINGS) {
      findings.push({
        severity: "medium",
        category: "Packer / Proteção",
        title: `Binário empacotado/protegido (${Array.from(packersFound).sort().join(", ")})`,
        file: rel,
        line: 0,
        snippet: `Seções: ${meta.sections.slice(0, 8).map((s) => s.name).join(", ")}`,
        detail: "Packers/protetores dificultam a inspeção estática e são usados tanto em proteção comercial quanto em malwares.",
      })
    }
    if (highEntSecs.length > 0 && findings.length < MAX_FINDINGS) {
      findings.push({
        severity: "medium",
        category: "Ofuscação / Entropia",
        title: "Seção executável com alta entropia (possível cifragem/packer)",
        file: rel,
        line: 0,
        snippet: highEntSecs.slice(0, 4).join(", "),
        detail: "Entropia >= 7.35 indica código comprimido ou criptografado.",
      })
    }
  } catch {
    /* malformed PE headers handled safely */
  }

  const sample = data.length > MAX_BIN_BYTES ? data.subarray(0, MAX_BIN_BYTES) : data
  const joined = extractBinaryStrings(sample)
  const seenTitles = new Set<string>()
  for (const [sev, title, pattern] of LINE_RULES) {
    if (findings.length >= MAX_FINDINGS) break
    if (title === "Código escondido após espaços em branco") continue
    const m = pattern.exec(joined)
    if (m && !seenTitles.has(title)) {
      seenTitles.add(title)
      findings.push({
        severity: sev,
        category: "Análise PE (Strings)",
        title,
        file: rel,
        line: 0,
        snippet: snippet(m[0], 140),
        detail: "Encontrado nas strings internas do executável/DLL.",
      })
    }
  }

  const hasAlloc = joined.includes("VirtualAllocEx")
  const hasWrite = joined.includes("WriteProcessMemory")
  const hasThread =
    joined.includes("CreateRemoteThread") ||
    joined.includes("NtCreateThreadEx") ||
    joined.includes("QueueUserAPC")
  if (hasAlloc && hasWrite && hasThread && findings.length < MAX_FINDINGS) {
    findings.push({
      severity: "high",
      category: "Análise PE (APIs)",
      title: "APIs de injeção de processo (VirtualAllocEx + WriteProcessMemory + Thread)",
      file: rel,
      line: 0,
      snippet: "VirtualAllocEx / WriteProcessMemory / CreateRemoteThread",
      detail: "Combinação clássica de injetor de DLL/shellcode ou malware.",
    })
  }

  const hasDpapi = joined.includes("CryptUnprotectData")
  const hasBrowserSteal = /(Login Data|Local State|Local Storage[\\/]+leveldb|[\\/]+tdata\b)/i.test(joined)
  if (hasDpapi && hasBrowserSteal && findings.length < MAX_FINDINGS) {
    findings.push({
      severity: "critical",
      category: "Análise PE (Stealer)",
      title: "Combo de roubo de credenciais (CryptUnprotectData + Browser/Discord)",
      file: rel,
      line: 0,
      snippet: "CryptUnprotectData + Login Data / Local State / leveldb",
      detail: "Forte indicador de stealer de senhas, cookies ou tokens.",
    })
  }

  if (joined.includes("SetWindowsHookEx") && joined.includes("GetAsyncKeyState") && findings.length < MAX_FINDINGS) {
    findings.push({
      severity: "medium",
      category: "Análise PE (APIs)",
      title: "APIs de captura global de teclado (SetWindowsHookEx + GetAsyncKeyState)",
      file: rel,
      line: 0,
      snippet: "SetWindowsHookEx / GetAsyncKeyState",
      detail: "Usado por hotkeys/overlays, mas também por keyloggers.",
    })
  }

  return meta
}

function scanTextContent(rel: string, nameLower: string, ext: string, data: Uint8Array, findings: ScanFinding[]): void {
  if (findings.length >= MAX_FINDINGS) return
  const probeLen = Math.min(data.length, 4096)
  for (let i = 0; i < probeLen; i++) {
    if (data[i] === 0) return
  }
  const text = Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString("utf8")

  // 1. MSBuild / Visual Studio build hooks
  if (BUILD_FILES_EXT.has(ext)) {
    RE_BUILD_TAG.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = RE_BUILD_TAG.exec(text)) !== null && findings.length < MAX_FINDINGS) {
      const tag = m[1] || "Exec"
      const body = (m[2] || m[3] || "").trim()
      if (!body) continue
      const ln = lineNumber(text, m.index)
      if (RE_BUILD_DANGER.test(body)) {
        findings.push({
          severity: "critical",
          category: "Build Hook",
          title: `Comando suspeito em <${tag}>`,
          file: rel,
          line: ln,
          snippet: snippet(body),
          detail: "Executa automaticamente ao compilar o projeto no Visual Studio.",
        })
      } else {
        findings.push({
          severity: "medium",
          category: "Build Hook",
          title: `Evento de build <${tag}> encontrado`,
          file: rel,
          line: ln,
          snippet: snippet(body),
          detail: "Verifique se esse comando de pré/pós-build é esperado antes de compilar.",
        })
      }
    }
  }

  // 2. CMake hooks
  if (nameLower === "cmakelists.txt" || ext === ".cmake") {
    RE_CMAKE_EXEC.lastIndex = 0
    let m: RegExpExecArray | null
    while ((m = RE_CMAKE_EXEC.exec(text)) !== null && findings.length < MAX_FINDINGS) {
      const body = m[2] || ""
      if (RE_BUILD_DANGER.test(body)) {
        findings.push({
          severity: "critical",
          category: "Build Hook",
          title: `Comando suspeito em ${m[1]}()`,
          file: rel,
          line: lineNumber(text, m.index),
          snippet: snippet(body),
          detail: "CMake executa comandos externos durante a configuração/build.",
        })
      }
    }
  }

  // 3. package.json install hooks
  if (nameLower === "package.json") {
    try {
      const pkg = JSON.parse(text) as Record<string, unknown>
      const scripts = pkg?.scripts
      if (scripts && typeof scripts === "object" && !Array.isArray(scripts)) {
        for (const hook of ["preinstall", "install", "postinstall", "prepare"]) {
          const cmd = (scripts as Record<string, unknown>)[hook]
          if (typeof cmd === "string" && cmd.trim() && findings.length < MAX_FINDINGS) {
            const sev: Severity = RE_BUILD_DANGER.test(cmd) ? "critical" : "medium"
            findings.push({
              severity: sev,
              category: "Build Hook",
              title: `Script npm '${hook}' em package.json`,
              file: rel,
              line: 1,
              snippet: snippet(cmd),
              detail: "Executa automaticamente ao rodar npm/bun install.",
            })
          }
        }
      }
    } catch {
      /* ignore malformed json */
    }
  }

  // 4. Line-by-line signature scan
  const seenRules = new Set<string>()
  const lines = text.split(/\r?\n/)
  for (let i = 0; i < lines.length && findings.length < MAX_FINDINGS; i++) {
    const line = lines[i]!
    if (line.length < 6) continue
    for (const [sev, title, pattern] of LINE_RULES) {
      if (seenRules.has(title) && sev !== "critical") continue
      if (pattern.test(line)) {
        seenRules.add(title)
        findings.push({
          severity: sev,
          category: sev === "critical" || sev === "high" ? "Stealer / Ofuscação" : "Revisão",
          title,
          file: rel,
          line: i + 1,
          snippet: snippet(line),
          detail: "",
        })
        if (findings.length >= MAX_FINDINGS) break
      }
    }
  }

  // 5. Large Base64 blob (excluding data: URIs)
  if (findings.length < MAX_FINDINGS && BASE64_SCAN_EXT.has(ext)) {
    RE_B64_BLOB.lastIndex = 0
    const m = RE_B64_BLOB.exec(text)
    if (m) {
      const ctxStart = Math.max(0, m.index - 40)
      if (!RE_DATA_URI.test(text.slice(ctxStart, m.index))) {
        findings.push({
          severity: "medium",
          category: "Ofuscação",
          title: `Bloco Base64 grande (${m[0].length} chars)`,
          file: rel,
          line: lineNumber(text, m.index),
          snippet: snippet(m[0], 90),
          detail: "Payload codificado em Base64 dentro do código-fonte.",
        })
      }
    }
  }
}

function checkEntry(
  rel: string,
  size: number,
  readHead: (n: number) => Uint8Array,
  readFull: () => Uint8Array,
  findings: ScanFinding[],
): void {
  if (findings.length >= MAX_FINDINGS) return
  const name = path.posix.basename(rel.replaceAll("\\", "/"))
  const nameLower = name.toLowerCase()
  const ext = path.posix.extname(nameLower)

  if (ext in DANGEROUS_BIN_EXT) {
    if (ext === ".dll" && BENIGN_DLL_PREFIXES.some((p) => nameLower.startsWith(p))) {
      return
    }
    const [sev, title, detail] = DANGEROUS_BIN_EXT[ext]!
    findings.push({
      severity: sev,
      category: sev === "critical" || sev === "high" ? "Arquivo perigoso" : "Binário / Script",
      title,
      file: rel,
      line: 0,
      snippet: size >= 1024 ? `${name} (${(size / 1024).toFixed(1)} KB)` : `${name} (${size} B)`,
      detail,
    })
  }

  if (size >= 64 && !PE_OK_EXT.has(ext)) {
    const head = readHead(4096)
    if (isPeHeader(head)) {
      findings.push({
        severity: "critical",
        category: "Binário disfarçado",
        title: `Executável PE disfarçado como ${ext || "arquivo sem extensão"}`,
        file: rel,
        line: 0,
        snippet: `${name} possui cabeçalho MZ/PE válido`,
        detail: "Um executável Windows foi renomeado ou escondido dentro da source.",
      })
      return
    }
  }

  if ((TEXT_EXT.has(ext) || BUILD_FILES_NAME.has(nameLower)) && size > 0 && size <= MAX_TEXT_BYTES) {
    const data = readFull()
    if (data.length > 0) {
      scanTextContent(rel, nameLower, ext, data, findings)
    }
  }
}

type ZipEntry = {
  filename: string
  method: number
  compressedSize: number
  uncompressedSize: number
  localHeaderOffset: number
  externalAttr: number
  isDir: boolean
}

function parseZipCentralDirectory(buf: Buffer): ZipEntry[] {
  // Locate End of Central Directory (0x06054b50) within last 65557 bytes
  const minPos = Math.max(0, buf.length - 65557)
  let eocd = -1
  for (let i = buf.length - 22; i >= minPos; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd < 0) throw new Error("Arquivo .zip inválido ou corrompido.")
  const totalEntries = buf.readUInt16LE(eocd + 10)
  const cdSize = buf.readUInt32LE(eocd + 12)
  const cdOffset = buf.readUInt32LE(eocd + 16)
  if (cdOffset + cdSize > buf.length) throw new Error("Diretório central do .zip inválido.")

  const entries: ZipEntry[] = []
  let pos = cdOffset
  const end = cdOffset + cdSize
  for (let i = 0; i < totalEntries && pos + 46 <= end; i++) {
    if (buf.readUInt32LE(pos) !== 0x02014b50) throw new Error("Entrada de diretório central .zip inválida.")
    const flags = buf.readUInt16LE(pos + 8)
    const method = buf.readUInt16LE(pos + 10)
    const compressedSize = buf.readUInt32LE(pos + 20)
    const uncompressedSize = buf.readUInt32LE(pos + 24)
    const nameLen = buf.readUInt16LE(pos + 28)
    const extraLen = buf.readUInt16LE(pos + 30)
    const commentLen = buf.readUInt16LE(pos + 32)
    const externalAttr = buf.readUInt32LE(pos + 38)
    const localHeaderOffset = buf.readUInt32LE(pos + 42)
    if (pos + 46 + nameLen > end) break
    const filename = buf.subarray(pos + 46, pos + 46 + nameLen).toString("utf8")
    pos += 46 + nameLen + extraLen + commentLen
    if (flags & 0x1) throw new Error("Arquivo .zip protegido por senha não pode ser analisado.")
    entries.push({
      filename,
      method,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
      externalAttr,
      isDir: filename.endsWith("/"),
    })
  }
  return entries
}

function readZipEntryData(buf: Buffer, entry: ZipEntry, maxBytes: number): Uint8Array {
  if (entry.localHeaderOffset + 30 > buf.length) return new Uint8Array(0)
  if (buf.readUInt32LE(entry.localHeaderOffset) !== 0x04034b50) return new Uint8Array(0)
  const nameLen = buf.readUInt16LE(entry.localHeaderOffset + 26)
  const extraLen = buf.readUInt16LE(entry.localHeaderOffset + 28)
  const dataStart = entry.localHeaderOffset + 30 + nameLen + extraLen
  const dataEnd = dataStart + entry.compressedSize
  if (dataEnd > buf.length) return new Uint8Array(0)
  const raw = buf.subarray(dataStart, dataEnd)
  if (entry.method === 0) {
    return raw.subarray(0, Math.min(raw.length, maxBytes))
  }
  if (entry.method === 8) {
    if (entry.uncompressedSize > maxBytes) return new Uint8Array(0)
    try {
      const inflated = zlib.inflateRawSync(raw, { maxOutputLength: maxBytes })
      return inflated
    } catch {
      return new Uint8Array(0)
    }
  }
  return new Uint8Array(0)
}

function isZipPathUnsafe(name: string): boolean {
  if (!name || name.includes("\0") || name.includes("\\") || name.startsWith("/")) return true
  if (/^[a-zA-Z]:/.test(name)) return true
  const parts = name.split("/")
  return parts.some((p) => p === "..")
}

function sha256File(filepath: string): string {
  const hash = crypto.createHash("sha256")
  const fd = fs.openSync(filepath, "r")
  try {
    const chunk = Buffer.allocUnsafe(256 * 1024)
    let bytesRead = 0
    while ((bytesRead = fs.readSync(fd, chunk, 0, chunk.length, null)) > 0) {
      hash.update(chunk.subarray(0, bytesRead))
    }
  } finally {
    fs.closeSync(fd)
  }
  return hash.digest("hex")
}

function readPrefix(filepath: string, limit: number): Uint8Array {
  const fd = fs.openSync(filepath, "r")
  try {
    const buf = Buffer.allocUnsafe(limit)
    const n = fs.readSync(fd, buf, 0, limit, 0)
    return buf.subarray(0, n)
  } finally {
    fs.closeSync(fd)
  }
}

export function scanPath(targetPath: string): ScanResult {
  const started = performance.now()
  const raw = String(targetPath ?? "").trim().replace(/^"+|"+$/g, "")
  if (!raw) {
    return { ok: false, error: "Selecione uma pasta, arquivo ou .zip para analisar." }
  }

  const resolved = path.resolve(raw)
  let rootStat: fs.Stats
  try {
    rootStat = fs.lstatSync(resolved)
  } catch {
    return { ok: false, error: `Caminho não encontrado: ${raw}` }
  }
  if (rootStat.isSymbolicLink()) {
    return { ok: false, error: "Links simbólicos/junctions diretos não são aceitos como alvo." }
  }

  const findings: ScanFinding[] = []
  let filesScanned = 0
  let truncated = false
  let kind: "folder" | "zip" | "file" = "folder"
  let fileSha256 = ""
  let peMeta: PeMeta | undefined

  if (rootStat.isFile()) {
    const ext = path.extname(resolved).toLowerCase()
    if (ext === ".zip") {
      kind = "zip"
      if (rootStat.size > MAX_ZIP_FILE_BYTES) {
        return { ok: false, error: "Arquivo .zip excede o limite de 128 MiB para análise estática." }
      }
      try {
        fileSha256 = sha256File(resolved)
        const zipBuf = fs.readFileSync(resolved)
        const entries = parseZipCentralDirectory(zipBuf)
        let totalUncompressed = 0
        for (const entry of entries) {
          if (entry.isDir) continue
          if (isZipPathUnsafe(entry.filename)) {
            if (findings.length < MAX_FINDINGS) {
              findings.push({
                severity: "critical",
                category: "Zip Slip",
                title: "Caminho malicioso (path traversal) dentro do .zip",
                file: entry.filename.slice(0, 200),
                line: 0,
                snippet: snippet(entry.filename, 140),
                detail: "Entrada tenta escapar da pasta de extração via .. ou caminho absoluto.",
              })
            }
            continue
          }
          const isZipSymlink = ((entry.externalAttr >>> 16) & 0o170000) === 0o120000
          if (isZipSymlink) {
            if (findings.length < MAX_FINDINGS) {
              findings.push({
                severity: "high",
                category: "Symlink no ZIP",
                title: "Link simbólico embutido dentro do .zip",
                file: entry.filename,
                line: 0,
                snippet: entry.filename,
                detail: "Links simbólicos em arquivos .zip podem redirecionar arquivos fora da pasta de destino.",
              })
            }
            continue
          }
          const parts = entry.filename.split("/")
          if (parts.slice(0, -1).some((part) => SKIP_DIRS.has(part.toLowerCase()))) continue
          filesScanned++
          if (filesScanned > MAX_FILES || findings.length >= MAX_FINDINGS) {
            truncated = true
            break
          }
          totalUncompressed += entry.uncompressedSize
          if (totalUncompressed > MAX_ZIP_TOTAL_UNCOMPRESSED) {
            truncated = true
            break
          }
          let cachedFull: Uint8Array | undefined
          const getFull = () => {
            if (!cachedFull) cachedFull = readZipEntryData(zipBuf, entry, MAX_TEXT_BYTES)
            return cachedFull
          }
          checkEntry(
            entry.filename,
            entry.uncompressedSize,
            (n) => readZipEntryData(zipBuf, entry, Math.max(n, Math.min(entry.uncompressedSize, 65536))).subarray(0, n),
            getFull,
            findings,
          )
        }
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : String(error) }
      }
    } else {
      kind = "file"
      filesScanned = 1
      try {
        fileSha256 = sha256File(resolved)
        const rawBytes = readPrefix(resolved, Math.min(rootStat.size, MAX_BIN_BYTES))
        const fname = path.basename(resolved)
        if (isPeHeader(rawBytes.subarray(0, Math.min(rawBytes.length, 4096)))) {
          if (!PE_OK_EXT.has(ext)) {
            findings.push({
              severity: "critical",
              category: "Binário disfarçado",
              title: `Executável PE disfarçado como ${ext || "arquivo sem extensão"}`,
              file: fname,
              line: 0,
              snippet: `${fname} possui cabeçalho MZ/PE válido`,
              detail: "Um executável Windows foi renomeado para outra extensão.",
            })
          }
          peMeta = scanPeBinary(fname, rawBytes, findings)
        } else {
          checkEntry(
            fname,
            rootStat.size,
            (n) => rawBytes.subarray(0, n),
            () => rawBytes.subarray(0, Math.min(rawBytes.length, MAX_TEXT_BYTES)),
            findings,
          )
        }
      } catch (error) {
        return { ok: false, error: `Erro ao ler arquivo: ${error instanceof Error ? error.message : String(error)}` }
      }
    }
  } else if (rootStat.isDirectory()) {
    const stack: string[] = [resolved]
    while (stack.length > 0 && !truncated) {
      const dir = stack.pop()!
      let dirents: fs.Dirent[]
      try {
        dirents = fs.readdirSync(dir, { withFileTypes: true })
      } catch {
        continue
      }
      for (const entry of dirents) {
        const full = path.join(dir, entry.name)
        let st: fs.Stats
        try {
          st = fs.lstatSync(full)
        } catch {
          continue
        }
        // Reject symlinks/junctions — never traverse or read outside root
        if (st.isSymbolicLink()) continue
        if (st.isDirectory()) {
          if (!SKIP_DIRS.has(entry.name.toLowerCase())) stack.push(full)
          continue
        }
        if (!st.isFile()) continue
        filesScanned++
        if (filesScanned > MAX_FILES || findings.length >= MAX_FINDINGS) {
          truncated = true
          break
        }
        const rel = path.relative(resolved, full).replaceAll("\\", "/")
        checkEntry(
          rel,
          st.size,
          (n) => {
            try {
              return readPrefix(full, Math.min(st.size, n))
            } catch {
              return new Uint8Array(0)
            }
          },
          () => {
            try {
              return readPrefix(full, Math.min(st.size, MAX_TEXT_BYTES))
            } catch {
              return new Uint8Array(0)
            }
          },
          findings,
        )
      }
    }
  } else {
    return { ok: false, error: "Alvo não suportado para análise." }
  }

  const order: Record<Severity, number> = { critical: 0, high: 1, medium: 2, info: 3 }
  findings.sort((a, b) => (order[a.severity] - order[b.severity]) || a.file.localeCompare(b.file) || (a.line - b.line))

  const counts: Record<Severity, number> = { critical: 0, high: 0, medium: 0, info: 0 }
  let highCodeHits = 0
  for (const f of findings) {
    counts[f.severity]++
    if (f.severity === "high" && f.category !== "Arquivo perigoso") {
      highCodeHits++
    }
  }

  const score = Math.min(
    100,
    Math.min(75, counts.critical * 45) +
      Math.min(45, counts.high * 18) +
      Math.min(20, counts.medium * 5) +
      Math.min(5, counts.info * 1),
  )

  let verdict: Verdict
  let verdictLabel: string
  if (counts.critical >= 1 || (highCodeHits >= 3 && score >= 60)) {
    verdict = "danger"
    verdictLabel = "Alto risco · Provável stealer ou armadilha de build"
  } else if (highCodeHits >= 2 || (highCodeHits >= 1 && counts.high >= 2)) {
    verdict = "suspicious"
    verdictLabel = "Suspeito · Não compile antes de revisar tudo"
  } else if (counts.high >= 1 || counts.medium >= 1) {
    verdict = "review"
    verdictLabel = "Atenção · Revise os pontos marcados"
  } else {
    verdict = "clean"
    verdictLabel = "Limpo · Nenhum indicador suspeito encontrado"
  }

  return {
    ok: true,
    target: resolved,
    name: path.basename(resolved),
    kind,
    sha256: fileSha256,
    signed: peMeta ? peMeta.signed : null,
    elapsedMs: Math.round(performance.now() - started),
    filesScanned,
    truncated,
    verdict,
    verdictLabel,
    score,
    counts,
    findings,
  }
}
