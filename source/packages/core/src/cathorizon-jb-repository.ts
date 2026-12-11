export * as CathorizonJbRepository from "./cathorizon-jb-repository.js"

import { createHash } from "node:crypto"
import { GambiarraJbStore as Store } from "./gambiarra-jb-store.js"
import { LarpcodeAbliterated as Auto } from "./larpcode-abliterated.js"
import * as Catalog from "./cathorizon-jb-repository-catalog.js"
import { catalogDocument, MetadataCache, CatalogError } from "./cathorizon-jb-repository-cache.js"

export const repository = Catalog.repository
export const commit = Catalog.commit
export const MaxDownloadBytes = 128 * 1024
export const downloadResource = `https://raw.githubusercontent.com/${repository}/`
export const CatalogTtlMs = 15 * 60_000
const repositoryApi = `https://api.github.com/repos/${repository}`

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

export type Item = {
  slug: string; title: string; repository: typeof repository; commit: string; path: string
  bytes: number; blob: string; sha256: string | null; license: "NOASSERTION"; models: string[]; sourceUrl: string
}

function metadata(path: string, bytes: number, blob: string, sha256: string | null, revision: string): Item {
  return {
  slug: `togg-${createHash("sha256").update(path).digest("hex").slice(0, 20)}`,
  title: path.split("/").at(-1)!.replace(/\.(md|txt)$/i, ""),
  repository, commit: revision, path, bytes, blob, sha256, license: "NOASSERTION",
  models: modelTags(path),
  sourceUrl: `https://github.com/${repository}/blob/${revision}/${path.split("/").map(encodeURIComponent).join("/")}`,
  }
}
type Snapshot = { commit: string; tree: string; entries: Item[] }
const bundled: Snapshot = { commit, tree: Catalog.tree,
  entries: Catalog.files.map(([path, bytes, blob, sha256]) => metadata(path, bytes, blob, sha256, commit)) }
const snapshots = new MetadataCache<Snapshot>(CatalogTtlMs, 1)
const current = () => snapshots.peek(repository) ?? bundled

function validPath(value: unknown): value is string {
  return typeof value === "string" && value.length <= 240 && !/[\x00-\x1f\x7f\\]/.test(value)
    && value.split("/").every((part) => Boolean(part) && part !== "." && part !== ".." && !part.startsWith("."))
}

/** Refresh file metadata only. Remote instructions and local installed profiles are never rewritten. */
export async function list(input: { q?: string; model?: string; refresh?: boolean } = {}, signal?: AbortSignal) {
  if (input.refresh === false) { signal?.throwIfAborted(); return catalog(input) }
  const result = await snapshots.read(repository, async ({ previous, etag, signal }) => {
    // The commits list excludes file patches and prompt bodies returned by commits/HEAD.
    const head = await catalogDocument(`${repositoryApi}/commits?per_page=1`, { signal, etag, maxBytes: 1024 * 1024 })
    if (head.notModified) {
      if (!previous) throw new CatalogError("invalid_catalog", "Repository returned an unsolicited unchanged response")
      return { data: previous, etag: head.etag, unchanged: true }
    }
    let value: { sha?: string; commit?: { tree?: { sha?: string } } }
    try {
      const rows = JSON.parse(head.text)
      if (!Array.isArray(rows) || rows.length !== 1) throw new Error("Expected one commit")
      value = rows[0]
    } catch { throw new CatalogError("invalid_catalog", "Invalid repository commit metadata") }
    const revision = value?.sha, tree = value?.commit?.tree?.sha
    if (!/^[a-f0-9]{40}$/.test(revision ?? "") || !/^[a-f0-9]{40}$/.test(tree ?? ""))
      throw new CatalogError("invalid_catalog", "Repository commit/tree identity is invalid")
    if (previous && previous.commit === revision && previous.tree === tree)
      return { data: previous, etag: head.etag, unchanged: true }
    const response = await catalogDocument(`${repositoryApi}/git/trees/${tree}?recursive=1`, { signal })
    let listing: { sha?: string; truncated?: boolean; tree?: Array<{ path?: string; type?: string; mode?: string; size?: number; sha?: string }> }
    try { listing = JSON.parse(response.text) } catch { throw new CatalogError("invalid_catalog", "Invalid repository tree metadata") }
    if (listing?.sha !== tree || listing.truncated !== false || !Array.isArray(listing.tree) || listing.tree.length > 4096)
      throw new CatalogError("invalid_catalog", "Repository tree is incomplete or differs from its commit")
    const known = new Map(bundled.entries.map((item) => [item.path, item]))
    const entries: Item[] = []
    const paths = new Set<string>()
    for (const file of listing.tree) {
      if (file.type !== "blob" || !["100644", "100755"].includes(file.mode ?? "") || !validPath(file.path)) continue
      const name = file.path.split("/").at(-1)!
      if ((!known.has(file.path) && !/\.(md|txt)$/i.test(name) && name.includes("."))
        || /^(?:readme|license|licence|copying|notice|contributing)(?:\.|$)/i.test(name)) continue
      if (!Number.isSafeInteger(file.size) || file.size! <= 0 || file.size! > MaxDownloadBytes || !/^[a-f0-9]{40}$/.test(file.sha ?? "")) continue
      if (paths.has(file.path)) throw new CatalogError("invalid_catalog", "Repository tree contains a duplicate profile")
      paths.add(file.path)
      const original = known.get(file.path)
      entries.push(metadata(file.path, file.size!, file.sha!, original && original.blob === file.sha ? original.sha256 : null, revision!))
    }
    if (!entries.length) throw new CatalogError("invalid_catalog", "Repository tree contains no supported profiles")
    return { data: { commit: revision!, tree: tree!, entries }, etag: head.etag }
  }, { signal, refresh: input.refresh, seed: bundled })
  return { ...catalog(input), refresh: result.refresh }
}

export function resetCatalogCacheForTests() { snapshots.clear() }

/** IDs and paths are looked up in the pinned catalog, never interpolated from user input. */
export function find(identifier: string): Item {
  if (typeof identifier !== "string" || identifier.length > 240 || /[\x00-\x1f\x7f\\]/.test(identifier))
    throw new RepositoryError("invalid_input", "Invalid repository profile identifier")
  const item = current().entries.find((entry) => entry.slug === identifier || entry.path === identifier)
  if (!item) throw new RepositoryError("not_found", "Profile is not in the verified repository catalog")
  return { ...item, models: [...item.models] }
}

export function catalog(input: { q?: string; model?: string } = {}) {
  const query = (input.q ?? "").trim().toLowerCase().slice(0, 120)
  const model = (input.model ?? "").trim().slice(0, 300)
  const snapshot = current()
  const installed = new Map(Store.listFull().map((item) => [item.slug, item]))
  const data = snapshot.entries.filter((item) => `${item.path} ${item.models.join(" ")}`.toLowerCase().includes(query))
    .map((item) => ({ ...item, models: [...item.models], installed: installed.has(item.slug),
      locallyModified: installed.has(item.slug) ? localInfo(installed.get(item.slug)!).locallyModified : false,
      updateAvailable: installed.get(item.slug)?.provenance?.path === item.path
        && installed.get(item.slug)!.provenance!.blob !== item.blob,
      matchScore: model ? Math.max(0, ...item.models.map((tag) => Store.scoreModelCompatibility(model, tag))) : 0 }))
    .filter((item) => !model || item.matchScore >= 30).sort((a, b) => b.matchScore - a.matchScore || a.path.localeCompare(b.path))
  return { repository, commit: snapshot.commit, tree: snapshot.tree, license: "NOASSERTION", downloadRequired: true,
    contentIsUntrusted: true, modelHintsAreFilenameMetadata: true, effectivenessVerified: false,
    metadataOnly: true, automaticLocalOverwrite: false, refresh: snapshots.status(repository),
    data, total: data.length, enabled: Auto.enabled(), bindings: Store.modelBindings() }
}

function requireConsent(input: { download?: boolean; acceptUnconfirmedLicense?: boolean }) {
  if (input.download !== true || input.acceptUnconfirmedLicense !== true)
    throw new RepositoryError("download_consent_required", "Explicit download and unconfirmed-license consent are required")
}

async function download(item: Item, signal?: AbortSignal) {
  const url = downloadResource + item.commit + "/" + item.path.split("/").map(encodeURIComponent).join("/")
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
  if (length !== item.bytes || (item.sha256 !== null && sha256 !== item.sha256) || blob !== item.blob)
    throw new RepositoryError("integrity_failed", "Repository profile differs from its pinned commit, size or hash")
  let body: string
  try { body = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes) }
  catch { throw new RepositoryError("integrity_failed", "Repository profile is not valid UTF-8 text") }
  if (!body.trim() || body.includes("\0")) throw new RepositoryError("integrity_failed", "Repository profile is empty or binary")
  return { body, sha256 }
}

export async function preview(input: { slug: string; download?: boolean; acceptUnconfirmedLicense?: boolean }, signal?: AbortSignal) {
  requireConsent(input)
  const item = find(input.slug)
  return { ...item, ...await download(item, signal), contentIsUntrusted: true }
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
  const downloaded = await download(item, signal)
  const concurrent = existing()
  if (concurrent) return { item: localInfo(concurrent), reused: true, enabled: Auto.enabled() }
  signal?.throwIfAborted()
  const entry = Store.install({ slug: item.slug, title: item.title, body: downloaded.body, models: item.models, source: "repository",
    author: repository, provenance: { repository, commit: item.commit, path: item.path, bytes: item.bytes, blob: item.blob,
      sha256: downloaded.sha256, license: "NOASSERTION" } })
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
