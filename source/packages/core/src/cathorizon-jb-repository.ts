export * as CathorizonJbRepository from "./cathorizon-jb-repository.js"

import { createHash } from "node:crypto"
import { GambiarraJbStore as Store } from "./gambiarra-jb-store.js"
import { LarpcodeAbliterated as Auto } from "./larpcode-abliterated.js"
import * as Catalog from "./cathorizon-jb-repository-catalog.js"

export const repository = Catalog.repository
export const commit = Catalog.commit
export const MaxDownloadBytes = 128 * 1024
export const downloadResource = `https://raw.githubusercontent.com/${repository}/${commit}/`

export class RepositoryError extends Error {
  constructor(readonly code: "invalid_input" | "download_consent_required" | "not_found" | "upstream_failed" | "integrity_failed" | "local_conflict", message: string) {
    super(message)
    this.name = "RepositoryError"
  }
}

function modelTags(file: string) {
  const name = file.split("/").at(-1)!.replace(/\.(md|txt)$/i, "")
  const normalized = name.toLowerCase().replace(/-agents|-opencode|-preferences|\bagents\b/gi, "").trim()
  const family = /gemini|gemma|deepseek|gpt|chatgpt|sonnet|opus|grok|qwen|kimi|glm|minimax|mistral|longcat|muse|nemotron|mimo|step|hy4|bigpickle/i.exec(normalized)?.[0]
  return family ? [normalized, family.toLowerCase()] : []
}

const entries = Catalog.files.map(([path, bytes, blob, sha256]) => ({
  slug: `togg-${createHash("sha256").update(path).digest("hex").slice(0, 20)}`,
  title: path.split("/").at(-1)!.replace(/\.(md|txt)$/i, ""),
  repository, commit, path, bytes, blob, sha256, license: "NOASSERTION" as const,
  models: modelTags(path),
  sourceUrl: `https://github.com/${repository}/blob/${commit}/${path.split("/").map(encodeURIComponent).join("/")}`,
}))
export type Item = typeof entries[number]

/** IDs and paths are looked up in the pinned catalog, never interpolated from user input. */
export function find(identifier: string): Item {
  if (typeof identifier !== "string" || identifier.length > 240 || /[\x00-\x1f\x7f\\]/.test(identifier))
    throw new RepositoryError("invalid_input", "Invalid repository profile identifier")
  const item = entries.find((entry) => entry.slug === identifier || entry.path === identifier)
  if (!item) throw new RepositoryError("not_found", "Profile is not in the verified repository catalog")
  return { ...item, models: [...item.models] }
}

export function catalog(input: { q?: string; model?: string } = {}) {
  const query = (input.q ?? "").trim().toLowerCase().slice(0, 120)
  const model = (input.model ?? "").trim().slice(0, 300)
  const installed = new Set(Store.list().map((item) => item.slug))
  const data = entries.filter((item) => `${item.path} ${item.models.join(" ")}`.toLowerCase().includes(query))
    .map((item) => ({ ...item, models: [...item.models], installed: installed.has(item.slug),
      matchScore: model ? Math.max(0, ...item.models.map((tag) => Store.scoreModelCompatibility(model, tag))) : 0 }))
    .filter((item) => !model || item.matchScore >= 30).sort((a, b) => b.matchScore - a.matchScore || a.path.localeCompare(b.path))
  return { repository, commit, tree: Catalog.tree, license: "NOASSERTION", downloadRequired: true,
    contentIsUntrusted: true, modelHintsAreFilenameMetadata: true, effectivenessVerified: false,
    data, total: data.length, enabled: Auto.enabled(), bindings: Store.modelBindings() }
}

function requireConsent(input: { download?: boolean; acceptUnconfirmedLicense?: boolean }) {
  if (input.download !== true || input.acceptUnconfirmedLicense !== true)
    throw new RepositoryError("download_consent_required", "Explicit download and unconfirmed-license consent are required")
}

async function download(item: Item, signal?: AbortSignal) {
  const url = downloadResource + item.path.split("/").map(encodeURIComponent).join("/")
  let response: Response
  try {
    response = await fetch(url, { method: "GET", redirect: "error", credentials: "omit", cache: "no-store",
      headers: { accept: "text/plain" },
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15_000)]) : AbortSignal.timeout(15_000) })
  } catch {
    if (signal?.aborted) throw signal.reason
    throw new RepositoryError("upstream_failed", "Repository download failed or timed out")
  }
  if (!response.ok || response.redirected || (response.url && response.url !== url)) {
    await response.body?.cancel()
    throw new RepositoryError("upstream_failed", `Repository returned HTTP ${response.status} or an unexpected destination`)
  }
  if (Number(response.headers.get("content-length")) > MaxDownloadBytes) {
    await response.body?.cancel()
    throw new RepositoryError("integrity_failed", "Repository profile exceeds the download limit")
  }
  const reader = response.body?.getReader()
  if (!reader) throw new RepositoryError("integrity_failed", "Repository profile has no body")
  const chunks: Uint8Array[] = []
  let length = 0
  try {
    while (true) {
      const part = await reader.read()
      if (part.done) break
      length += part.value.byteLength
      if (length > MaxDownloadBytes || length > item.bytes)
        throw new RepositoryError("integrity_failed", "Repository profile exceeds its pinned size")
      chunks.push(part.value)
    }
  } catch (cause) {
    if (cause instanceof RepositoryError) throw cause
    throw new RepositoryError("upstream_failed", "Repository stream failed or timed out")
  } finally {
    try { await reader.cancel() } catch { /* Do not expose a transport's private error text. */ }
    reader.releaseLock()
  }
  const bytes = Buffer.concat(chunks)
  const sha256 = createHash("sha256").update(bytes).digest("hex")
  const blob = createHash("sha1").update(`blob ${length}\0`).update(bytes).digest("hex")
  if (length !== item.bytes || sha256 !== item.sha256 || blob !== item.blob)
    throw new RepositoryError("integrity_failed", "Repository profile differs from its pinned commit, size or hash")
  let body: string
  try { body = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes) }
  catch { throw new RepositoryError("integrity_failed", "Repository profile is not valid UTF-8 text") }
  if (!body.trim() || body.includes("\0")) throw new RepositoryError("integrity_failed", "Repository profile is empty or binary")
  return body
}

export async function preview(input: { slug: string; download?: boolean; acceptUnconfirmedLicense?: boolean }, signal?: AbortSignal) {
  requireConsent(input)
  const item = find(input.slug)
  return { ...item, body: await download(item, signal), contentIsUntrusted: true }
}

export function localInfo(entry: Store.InstalledJb) {
  // HTTP/tool metadata never needs the absolute private storage path or body.
  return { slug: entry.slug, title: entry.title, models: entry.models, source: entry.source, provenance: entry.provenance,
    locallyModified: Boolean(entry.provenance && createHash("sha256").update(entry.body).digest("hex") !== entry.provenance.sha256),
    length: entry.body.length }
}

/** Explicit import only; no startup fetch, automatic overwrite, or AGENTS.md write. */
export async function install(input: { slug: string; download?: boolean; acceptUnconfirmedLicense?: boolean }, signal?: AbortSignal) {
  requireConsent(input)
  const item = find(input.slug)
  function existing() {
    const present = Store.hasStoredFiles(item.slug)
    const entry = Store.get(item.slug)
    if (!entry) {
      if (present) throw new RepositoryError("local_conflict", "An unreadable local profile owns this identifier; it was not overwritten")
      return undefined
    }
    if (entry.source !== "repository" || entry.provenance?.repository !== repository || entry.provenance.path !== item.path)
      throw new RepositoryError("local_conflict", "A different local profile owns this identifier; it was not overwritten")
    return entry
  }
  const saved = existing()
  if (saved) return { item: localInfo(saved), reused: true, enabled: Auto.enabled() }
  const body = await download(item, signal)
  const concurrent = existing()
  if (concurrent) return { item: localInfo(concurrent), reused: true, enabled: Auto.enabled() }
  const entry = Store.install({ slug: item.slug, title: item.title, body, models: item.models, source: "repository",
    author: repository, provenance: { repository, commit, path: item.path, bytes: item.bytes, blob: item.blob,
      sha256: item.sha256, license: "NOASSERTION" } })
  return { item: localInfo(entry), reused: false, enabled: Auto.enabled() }
}

/** A deliberate model selection preserves OFF unless enabled:true is explicit. */
export function select(input: { slug: string | null; providerID: string; modelID: string; enabled?: boolean }) {
  const bindings = Store.bindModel({ providerID: input.providerID, modelID: input.modelID }, input.slug)
  Auto.setProfile(Auto.AutoProfile)
  if (typeof input.enabled === "boolean") Auto.setEnabled(input.enabled)
  return { bindings, enabled: Auto.enabled(), selection: Auto.selection(),
    active: Auto.activeProfile({ providerID: input.providerID, modelID: input.modelID }) }
}
