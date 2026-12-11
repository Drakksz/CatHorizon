import fs from "node:fs"
import path from "node:path"
import { randomUUID } from "node:crypto"
import type { WebModelBrowser } from "./types.js"

export function availableWebModelBrowsers(root: string): WebModelBrowser[] {
  const local = process.env.LOCALAPPDATA || ""
  const pf = process.env.ProgramFiles || "C:\\Program Files"
  const pf86 = process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)"
  const entries: Array<[string, string, string]> = [
    ["bundled-chrome", "Chromium Integrado (Pasta do App)", path.join(root, "browser", "chrome.exe")],
    ["bundled-edge", "Chromium Integrado (Pasta do App)", path.join(root, "browser", "msedge.exe")],
  ]
  for (const directory of [pf, pf86, local].filter(Boolean)) {
    for (const [id, name, relative] of [
      ["chrome", "Google Chrome", "Google/Chrome/Application/chrome.exe"],
      ["chrome-beta", "Google Chrome Beta", "Google/Chrome Beta/Application/chrome.exe"],
      ["edge", "Microsoft Edge", "Microsoft/Edge/Application/msedge.exe"],
      ["edge-beta", "Microsoft Edge Beta", "Microsoft/Edge Beta/Application/msedge.exe"],
      ["brave", "Brave Browser", "BraveSoftware/Brave-Browser/Application/brave.exe"],
      ["opera", "Opera", "Programs/Opera/opera.exe"],
      ["opera-gx", "Opera GX", "Programs/Opera GX/opera.exe"],
      ["vivaldi", "Vivaldi", "Vivaldi/Application/vivaldi.exe"],
      ["chromium", "Chromium", "Chromium/Application/chrome.exe"],
    ]) entries.push([id!, name!, path.join(directory, relative!)])
  }
  // A listagem lê somente caminhos conhecidos, sem iniciar processos ou navegadores.
  const seen = new Set<string>()
  return entries.flatMap(([id, name, file]) => {
    try {
      const resolved = path.resolve(file)
      if (seen.has(resolved.toLowerCase()) || !fs.statSync(resolved).isFile()) return []
      seen.add(resolved.toLowerCase())
      return [{ id, name, path: resolved, engine: "chromium" as const }]
    } catch { return [] }
  })
}

export class WebModelBrowserStore {
  readonly file: string
  constructor(readonly root: string) { this.file = path.join(root, "browser-settings.json") }

  selected(): string | undefined {
    try {
      const data = JSON.parse(fs.readFileSync(this.file, "utf8"))
      return typeof data.selectedBrowserPath === "string" ? data.selectedBrowserPath : undefined
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw new Error("Não foi possível ler a preferência de navegador; arquivo preservado.")
    }
  }

  list(): WebModelBrowser[] {
    const list = availableWebModelBrowsers(this.root)
    const selected = this.selected()
    if (selected && !list.some((browser) => browser.path.toLowerCase() === selected.toLowerCase())) {
      try {
        if (fs.statSync(selected).isFile()) list.push({ id: "custom", name: `Personalizado (${path.basename(selected, ".exe")})`, path: selected, engine: "chromium" })
      } catch { /* O status pode informar uma preferência cujo executável foi removido. */ }
    }
    return list
  }

  current(): WebModelBrowser | undefined {
    const browsers = this.list()
    const selected = this.selected()
    return selected ? browsers.find((browser) => browser.path.toLowerCase() === selected.toLowerCase()) : browsers[0]
  }

  select(value: string): void {
    const requested = value.trim()
    const selectedBrowserPath = !requested || requested.toLowerCase() === "auto" ? undefined : path.resolve(requested)
    if (selectedBrowserPath && (!path.isAbsolute(requested) || !/\.exe$/i.test(requested) || !fs.statSync(selectedBrowserPath).isFile()))
      throw new Error("Selecione um executável de navegador Chromium existente.")
    // Confere leitura antes de gravar; JSON inválido não vira preferências vazias.
    this.selected()
    fs.mkdirSync(this.root, { recursive: true })
    const temporary = `${this.file}.${randomUUID()}.tmp`
    try {
      fs.writeFileSync(temporary, JSON.stringify({ selectedBrowserPath }), { encoding: "utf8", flag: "wx", mode: 0o600 })
      fs.renameSync(temporary, this.file)
    } finally { fs.rmSync(temporary, { force: true }) }
  }
}
