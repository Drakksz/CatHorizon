import fs from "node:fs"
import path from "node:path"
import { randomUUID } from "node:crypto"
import { WEB_MODEL_PROVIDERS, type WebModelAccountPool, type WebModelAccountRecord, type WebModelProviderId } from "./types.js"

export const DEFAULT_ACCOUNT_ID = "default"
export type WebModelAccounts = Record<WebModelProviderId, WebModelAccountPool>

export function accountId(value = DEFAULT_ACCOUNT_ID): string {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(value)) throw new Error("ID de conta Web Model inválido.")
  return value
}

function record(value: unknown, fallback: string): WebModelAccountRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Registro de conta Web Model inválido.")
  const input = value as WebModelAccountRecord
  return { ...input, id: accountId(input.id ?? fallback), connected: input.connected === true }
}

export function availableAccounts(pool: WebModelAccountPool, now = Date.now()) {
  const connected = pool.slots.filter((slot) => slot.connected)
  const first = Math.max(0, connected.findIndex((slot) => slot.id === pool.activeAccountId))
  const ordered = [...connected.slice(first), ...connected.slice(0, first)]
  const ready = ordered.filter((slot) => {
    if (slot.quota?.status === "auth_error" || slot.quota?.status === "challenge") return false
    if (Date.parse(slot.cooldownUntil ?? "") > now) return false
    if (slot.quota?.status !== "exhausted") return true
    const reset = Date.parse(slot.quota.resetAt ?? "")
    // A janela vencida permite revalidar; não altera a observação remota para "ready".
    return Number.isFinite(reset) && reset <= now
  })
  const resets = connected.flatMap((slot) => [Date.parse(slot.cooldownUntil ?? ""), Date.parse(slot.quota?.resetAt ?? "")])
    .filter((time) => Number.isFinite(time) && time > now)
  return { connected, ready, nextResetAt: resets.length ? new Date(Math.min(...resets)).toISOString() : undefined }
}

/** Persistência síncrona de metadados. Cookies e diretórios de contas nunca são copiados na migração. */
export class WebModelAccountStore {
  readonly file: string
  constructor(readonly root: string, readonly now: () => number = Date.now) {
    this.file = path.join(root, "accounts.json")
  }

  read(): WebModelAccounts {
    let source: Record<string, unknown> = {}
    try {
      source = JSON.parse(fs.readFileSync(this.file, "utf8"))
      if (!source || typeof source !== "object" || Array.isArray(source)) throw new Error("Contas Web Models inválidas.")
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw new Error("Não foi possível ler as contas Web Models; arquivo preservado.")
    }
    return Object.fromEntries(WEB_MODEL_PROVIDERS.map(({ id }) => {
      const value = source[id] as Partial<WebModelAccountPool> | undefined
      if (value === undefined) return [id, { activeAccountId: DEFAULT_ACCOUNT_ID, slots: [] }]
      if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Pool de contas Web Models inválido; arquivo preservado.")
      let slots: WebModelAccountRecord[]
      if ("slots" in value) {
        if (!Array.isArray(value.slots)) throw new Error("Pool de contas Web Models inválido; arquivo preservado.")
        slots = value.slots.map((slot, index) => record(slot, index === 0 ? DEFAULT_ACCOUNT_ID : `acc_${index + 1}`))
      } else {
        slots = [record(value, DEFAULT_ACCOUNT_ID)]
      }
      if (new Set(slots.map((slot) => slot.id.toLowerCase())).size !== slots.length) throw new Error("IDs de contas Web Models duplicados.")
      const activeAccountId = slots.some((slot) => slot.id === value.activeAccountId)
        ? value.activeAccountId! : slots.find((slot) => slot.connected)?.id ?? slots[0]?.id ?? DEFAULT_ACCOUNT_ID
      return [id, { ...value, activeAccountId, slots }]
    })) as WebModelAccounts
  }

  private write(store: WebModelAccounts): void {
    fs.mkdirSync(this.root, { recursive: true })
    const temporary = `${this.file}.${randomUUID()}.tmp`
    try {
      fs.writeFileSync(temporary, JSON.stringify(store, null, 2), { encoding: "utf8", flag: "wx", mode: 0o600 })
      fs.renameSync(temporary, this.file)
    } finally { fs.rmSync(temporary, { force: true }) }
  }

  get(provider: WebModelProviderId, id?: string): WebModelAccountRecord {
    const pool = this.read()[provider]
    const selected = accountId(id ?? pool.activeAccountId)
    return pool.slots.find((slot) => slot.id === selected) ?? { id: selected, connected: false }
  }

  create(provider: WebModelProviderId, options: { accountId?: string; addNew?: boolean } = {}): string {
    const store = this.read()
    const pool = store[provider]
    const id = accountId(options.accountId ?? (options.addNew && pool.slots.length ? `acc_${randomUUID().replaceAll("-", "")}` : pool.activeAccountId))
    if (!pool.slots.some((slot) => slot.id === id)) {
      if (pool.slots.some((slot) => slot.id.toLowerCase() === id.toLowerCase())) throw new Error("ID de conta Web Model já utilizado.")
      pool.slots.push({ id, connected: false })
    }
    this.write(store)
    return id
  }

  update(provider: WebModelProviderId, id: string, patch: Partial<WebModelAccountRecord>, create = false): WebModelAccountRecord {
    accountId(id)
    const store = this.read()
    const pool = store[provider]
    let slot = pool.slots.find((item) => item.id === id)
    if (!slot) {
      if (!create) throw new Error("Conta Web Model não encontrada.")
      slot = { id, connected: false }
      pool.slots.push(slot)
    }
    Object.assign(slot, patch, { id })
    this.write(store)
    return slot
  }

  select(provider: WebModelProviderId, id: string): void {
    accountId(id)
    const store = this.read()
    if (!store[provider].slots.some((slot) => slot.id === id && slot.connected)) throw new Error("Conta não encontrada ou desconectada.")
    store[provider].activeAccountId = id
    this.write(store)
  }

  remove(provider: WebModelProviderId, id: string): void {
    accountId(id)
    const store = this.read()
    const pool = store[provider]
    pool.slots = pool.slots.filter((slot) => slot.id !== id)
    if (pool.activeAccountId === id) pool.activeAccountId = pool.slots.find((slot) => slot.connected)?.id ?? pool.slots[0]?.id ?? DEFAULT_ACCOUNT_ID
    this.write(store)
  }

  resetCooldown(provider: WebModelProviderId, id?: string): void {
    if (id) accountId(id)
    const store = this.read()
    for (const slot of store[provider].slots) {
      if (id && slot.id !== id) continue
      slot.cooldownUntil = undefined
      // A quota e os erros de autenticação observados continuam válidos.
    }
    this.write(store)
  }

  recordUsage(provider: WebModelProviderId, id: string): void {
    const slot = this.get(provider, id)
    if (!slot.connected) return
    const timestamp = new Date(this.now()).toISOString()
    const quota = slot.quota
    const remaining = quota?.unit === "requests" && typeof quota.remaining === "number" && Number.isFinite(quota.remaining) ? Math.max(0, quota.remaining - 1) : undefined
    this.update(provider, id, {
      lastUsedAt: timestamp, lastError: undefined,
      ...(remaining !== undefined && quota ? { quota: { ...quota, remaining, source: "estimated", status: remaining === 0 ? "exhausted" : remaining <= 2 ? "low" : "ready", note: "Estimativa local após uma resposta; confirme a quota no serviço." } } : {}),
    })
  }

  profileDirectory(provider: WebModelProviderId, id = this.get(provider).id, create = true): string {
    accountId(id)
    const directory = id === DEFAULT_ACCOUNT_ID ? path.join(this.root, "profiles", provider) : path.join(this.root, "profiles", `${provider}-slots`, id)
    // Recusa junctions/symlinks nos pais antes de criar, ler backup ou remover um perfil.
    let current = this.root
    for (const part of ["", ...path.relative(this.root, directory).split(path.sep)]) {
      current = part ? path.join(current, part) : current
      if (fs.existsSync(current) && fs.lstatSync(current).isSymbolicLink()) throw new Error("Link de perfil Web Model não permitido.")
    }
    if (create) fs.mkdirSync(directory, { recursive: true })
    return directory
  }
}
