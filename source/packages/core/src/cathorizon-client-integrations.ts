export * as CathorizonClientIntegrations from "./cathorizon-client-integrations.js"

import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { createHash, randomBytes } from "node:crypto"
import { applyEdits, modify, parseTree, type Node as JsonNode, type ParseError } from "jsonc-parser"
import { Schema } from "effect"

export const CLIENT_IDS = ["claude-code", "codex", "cursor", "antigravity"] as const
export type ClientID = typeof CLIENT_IDS[number]
export type Operation = "configure" | "restore"
export type CatalogModel = { id: string; name?: string; providerID: string }
export type Gateway = { port: number; apiKey: string; enabled: boolean; running?: boolean }
export type Dependencies = {
  gateway: () => Gateway | Promise<Gateway>
  models: () => readonly CatalogModel[] | Promise<readonly CatalogModel[]>
  homeDirectory?: () => string
  storageDirectory?: () => string
  now?: () => number
}

const MAX_BYTES = 1024 * 1024
const MAX_BACKUP_BYTES = 2 * MAX_BYTES
const PLAN_TTL_MS = 10 * 60_000
const BEGIN = "# >>> CatHorizon client integration >>>"
const END = "# <<< CatHorizon client integration <<<"
const SHA = /^[a-f0-9]{64}$/
const ID = /^[a-f0-9]{32}$/
const TransactionRef = Schema.Struct({ id: Schema.String, sha256: Schema.String })
const TransactionRecord = Schema.Struct({ schemaVersion: Schema.Literal(1), clientId: Schema.Literals(CLIENT_IDS),
  operation: Schema.Literals(["configure", "restore"]), before: Schema.NullOr(Schema.String),
  afterHash: Schema.String, backupID: Schema.String, backupHash: Schema.String })
const PRIVATE_PROVIDERS = new Set(["xingchi", "freegg", "agentrouter", "agentrouter-gemini", "cathorizon-local"])
const serial = new Map<string, Promise<unknown>>()

const CLIENTS = {
  "claude-code": { name: "Claude Code", protocol: "anthropic", managed: true,
    target: ".claude/settings.json", fields: ["model", "env.ANTHROPIC_MODEL", "env.ANTHROPIC_BASE_URL", "env.ANTHROPIC_AUTH_TOKEN", "env.ANTHROPIC_API_KEY"],
    instructions: ["Configuração para Claude Code CLI; abra o cliente manualmente após aplicar.",
      "Claude Desktop e /v1/messages/count_tokens não têm compatibilidade comprovada por esta integração."] },
  codex: { name: "Codex", protocol: "responses", managed: true,
    target: ".codex/config.toml", fields: ["profiles.cathorizon", "model_providers.cathorizon"],
    instructions: ["Abra manualmente com codex --profile cathorizon. O perfil padrão permanece intacto.",
      "O cliente precisa aceitar providers Responses e experimental_bearer_token; não há validação do app Desktop."] },
  cursor: { name: "Cursor", protocol: "chat", managed: false, target: null, fields: [],
    instructions: ["Compatibilidade limitada: exporte endpoint, catálogo e chave do gateway e use apenas os campos de API suportados pela sua versão.",
      "A exportação não habilita recursos de conta nem comprova suporte do Agent/Composer. Nenhum arquivo Cursor será alterado."] },
  antigravity: { name: "Antigravity", protocol: "chat", managed: false, target: null, fields: [],
    instructions: ["Compatibilidade limitada: exportação manual para uma extensão ou conexão que aceite Chat Completions.",
      "Não há baseURL nativa comprovada. Exportar um arquivo não configura o cliente nem habilita plano/quota Google."] },
} as const

export class IntegrationError extends Error {
  constructor(public readonly code: string) { super(code); this.name = "IntegrationError" }
}
function requireValue(condition: unknown, code: string): asserts condition {
  if (!condition) throw new IntegrationError(code)
}
export function isClientID(value: unknown): value is ClientID {
  return typeof value === "string" && CLIENT_IDS.some((id) => id === value)
}
function hash(bytes: Buffer | string) { return createHash("sha256").update(bytes).digest("hex") }
function json(value: unknown) { return Buffer.from(JSON.stringify(value, null, 2) + "\n") }
function fingerprint(bytes: Buffer | null) { return bytes === null ? "absent" : hash(bytes) }
function object(value: unknown): value is Record<string, unknown> { return !!value && typeof value === "object" && !Array.isArray(value) }

/** Only caller-owned dependencies are captured. Creating/importing this module performs no filesystem I/O. */
export function createClientIntegrations(dependencies: Dependencies) {
  type Binding = { backupID: string; backupHash: string; afterHash: string; selectedModel: string; configured: boolean;
    transaction?: { id: string; sha256: string } }
  type State = { schemaVersion: 1; clients: Partial<Record<ClientID, Binding>> }
  type Pending = { id: string; clientId: ClientID; operation: Operation; model: string | null; expiresAt: number;
    before: Buffer | null; after: Buffer | null; stateBefore: Buffer | null; state: State; gatewayHash: string; backup?: Buffer; planHash: string; ownsBackup: boolean }
  const plans = new Map<string, Pending>()
  const now = dependencies.now ?? Date.now

  function absolute(value: string) {
    requireValue(path.isAbsolute(value) && !/^(?:\\\\|\/\/)/.test(value) && !value.includes("\0") &&
      !value.split(/[\\/]/).some((part) => part === ".." || part === "."), "unsafe_root")
    return path.resolve(value)
  }
  function inspect(file: string) {
    // Junctions are reported as symbolic links by Node on Windows. Check every existing ancestor.
    for (const cursor of [...ancestors(file).reverse(), file]) {
      let stat: fs.Stats
      try { stat = fs.lstatSync(cursor) } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") continue
        throw new IntegrationError("path_unreadable")
      }
      requireValue(!stat.isSymbolicLink(), "linked_path_refused")
      requireValue(cursor === file || stat.isDirectory(), "ancestor_not_directory")
      if (cursor === file && stat.isFile()) requireValue(stat.nlink === 1, "hardlink_refused")
      const parent = path.dirname(cursor)
      if (parent !== cursor && fs.existsSync(parent)) {
        const matches = fs.readdirSync(parent).filter((name) => name.toLowerCase() === path.basename(cursor).toLowerCase())
        requireValue(matches.length <= 1, "case_collision")
      }
    }
  }
  function ancestors(file: string) {
    const result: string[] = []
    let cursor = path.dirname(file)
    while (!result.includes(cursor)) { result.push(cursor); const parent = path.dirname(cursor); if (parent === cursor) break; cursor = parent }
    return result
  }
  function scope() {
    const home = absolute((dependencies.homeDirectory ?? os.homedir)())
    inspect(home)
    requireValue(fs.statSync(home).isDirectory(), "home_not_directory")
    const store = absolute(dependencies.storageDirectory?.() ?? path.join(home, ".cathorizon", "client-integrations"))
    const relative = path.relative(home, store)
    requireValue(relative && !relative.startsWith("..") && !path.isAbsolute(relative), "storage_outside_home")
    inspect(store)
    return { home, store, stateFile: path.join(store, "state.json") }
  }
  function target(clientId: ClientID, home: string) {
    const relative = CLIENTS[clientId].target
    return relative ? path.join(home, ...relative.split("/")) : null
  }
  function read(file: string, limit = MAX_BYTES): Buffer | null {
    inspect(file)
    let stat: fs.Stats
    try { stat = fs.lstatSync(file) } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null
      throw new IntegrationError("configuration_unreadable")
    }
    requireValue(stat.isFile() && stat.size <= limit, "configuration_not_regular_or_too_large")
    const fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0))
    try {
      const current = fs.fstatSync(fd)
      requireValue(current.ino === stat.ino && current.dev === stat.dev && current.size === stat.size, "configuration_changed")
      const bytes = fs.readFileSync(fd)
      const after = fs.fstatSync(fd)
      requireValue(bytes.length <= limit && after.size === current.size && after.mtimeMs === current.mtimeMs,
        "configuration_changed_during_read")
      return bytes
    } finally { fs.closeSync(fd) }
  }
  function stateFrom(bytes: Buffer | null): State {
    if (bytes === null) return { schemaVersion: 1, clients: {} }
    let state: unknown
    try { state = JSON.parse(bytes.toString("utf8")) } catch { throw new IntegrationError("integration_state_invalid") }
    requireValue(object(state) && state.schemaVersion === 1 && object(state.clients), "integration_state_invalid")
    for (const [id, binding] of Object.entries(state.clients)) {
      requireValue(isClientID(id) && object(binding) && typeof binding.configured === "boolean" &&
        typeof binding.selectedModel === "string" && typeof binding.backupID === "string" && ID.test(binding.backupID) &&
        typeof binding.backupHash === "string" && SHA.test(binding.backupHash) &&
        typeof binding.afterHash === "string" && SHA.test(binding.afterHash), "integration_state_invalid")
      if (binding.transaction !== undefined) {
        let transaction: typeof TransactionRef.Type
        try { transaction = Schema.decodeUnknownSync(TransactionRef)(binding.transaction) }
        catch { throw new IntegrationError("integration_state_invalid") }
        requireValue(ID.test(transaction.id) && SHA.test(transaction.sha256), "integration_state_invalid")
      }
    }
    return state as State
  }
  async function connection(requireKey = true) {
    const gateway = await dependencies.gateway()
    requireValue(Number.isInteger(gateway.port) && gateway.port >= 1024 && gateway.port <= 65535 && gateway.port !== 4198 &&
      typeof gateway.enabled === "boolean" && (!requireKey || typeof gateway.apiKey === "string" &&
        /^cathorizon-[A-Za-z0-9_-]{16,256}$/.test(gateway.apiKey)), "gateway_not_configured")
    const catalog = await dependencies.models()
    requireValue(Array.isArray(catalog) && catalog.length <= 20000 && catalog.every((model) => model &&
      typeof model.providerID === "string"), "catalog_invalid")
    const models = catalog.filter((model) => !PRIVATE_PROVIDERS.has(model.providerID.toLowerCase()))
      .map((model) => ({ id: model.id, name: model.name ?? model.id, providerID: model.providerID }))
    requireValue(models.every((model) => typeof model.id === "string" && model.id.length > 0 && model.id.length <= 256 &&
      !/[\x00-\x1f\x7f]/.test(model.id)), "catalog_invalid")
    return { gateway, models, origin: `http://127.0.0.1:${gateway.port}` }
  }
  function publicClient(id: ClientID, state: State, available: boolean | null = null) {
    const client = CLIENTS[id], binding = state.clients[id]
    return { id, clientId: id, name: client.name, label: client.name, available, configured: binding?.configured === true,
      enabled: binding?.configured === true, model: binding?.selectedModel ?? null,
      selectedModel: binding?.selectedModel ?? null, capabilities: { protocol: client.protocol,
        supportedBaseURL: client.managed, sync: client.managed, manualExport: true, autoLaunch: false,
        remoteQuotaVerified: false, compatibility: client.managed ? "configuration_only" : "limited_manual_export" },
      docsURL: "/docs/#gateway", instructions: [...client.instructions] }
  }
  function fresh(id: string) {
    for (const [key, plan] of plans) if (plan.expiresAt <= now()) plans.delete(key)
    const pending = plans.get(id)
    requireValue(pending, "plan_missing_or_expired")
    return pending
  }
  function preview(plan: Pending) {
    const client = CLIENTS[plan.clientId]
    return { id: plan.id, planId: plan.id, clientId: plan.clientId, operation: plan.operation,
      selectedModel: plan.model, model: plan.model, planHash: plan.planHash, expiresAt: plan.expiresAt, dryRun: true, requiresConsent: true,
      canSync: client.managed, mode: client.managed ? "managed_configuration" : "manual_export",
      target: client.target ? `~/${client.target}` : null, changedFields: [...client.fields],
      credential: "gateway_key_redacted", docsURL: "/docs/#gateway", instructions: [...client.instructions],
      limits: ["Quotas e autenticação upstream permanecem reais.", "Nenhum cliente será iniciado; WARP/Tor e configurações de conta permanecem sob controle existente."] }
  }
  function parseClaude(bytes: Buffer | null) {
    const text = textOf(bytes) || "{}\n", errors: ParseError[] = []
    const tree = parseTree(text, errors, { allowTrailingComma: true })
    requireValue(!errors.length && tree?.type === "object", "client_configuration_invalid")
    function duplicates(node: JsonNode) {
      if (node.type === "object") {
        const keys = node.children?.map((property) => String(property.children?.[0]?.value)) ?? []
        requireValue(new Set(keys).size === keys.length, "duplicate_configuration_key")
      }
      for (const child of node.children ?? []) duplicates(child)
    }
    duplicates(tree)
    const env = tree.children?.find((property) => property.children?.[0]?.value === "env")?.children?.[1]
    requireValue(!env || env.type === "object", "client_environment_invalid")
    return text
  }
  function textOf(bytes: Buffer | null) {
    if (bytes === null) return ""
    try { return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes) }
    catch { throw new IntegrationError("client_configuration_encoding_invalid") }
  }
  function configure(clientId: ClientID, before: Buffer | null, model: string, origin: string, key: string, owned: boolean) {
    if (clientId === "claude-code") {
      let text = parseClaude(before)
      const values: Array<[string[], string]> = [[ ["model"], model ], [["env", "ANTHROPIC_MODEL"], model],
        [["env", "ANTHROPIC_BASE_URL"], origin], [["env", "ANTHROPIC_AUTH_TOKEN"], key], [["env", "ANTHROPIC_API_KEY"], key]]
      for (const [field, value] of values) text = applyEdits(text, modify(text, field, value,
        { formattingOptions: { insertSpaces: true, tabSize: 2, eol: text.includes("\r\n") ? "\r\n" : "\n" } }))
      return Buffer.from(text)
    }
    let text = textOf(before)
    const start = text.indexOf(BEGIN), end = text.indexOf(END)
    if (start >= 0 || end >= 0) {
      requireValue(owned && start >= 0 && end > start && text.indexOf(BEGIN, start + BEGIN.length) < 0 &&
        text.indexOf(END, end + END.length) < 0, "existing_client_block_conflict")
      text = text.slice(0, start) + text.slice(end + END.length).replace(/^\r?\n/, "")
    }
    let document: Record<string, unknown>
    try { document = Bun.TOML.parse(text) as Record<string, unknown> } catch { throw new IntegrationError("client_configuration_invalid") }
    requireValue(!(document.profiles as Record<string, unknown> | undefined)?.cathorizon &&
      !(document.model_providers as Record<string, unknown> | undefined)?.cathorizon, "existing_client_profile_conflict")
    const block = [BEGIN, "[profiles.cathorizon]", `model = ${JSON.stringify(model)}`, 'model_provider = "cathorizon"',
      "", "[model_providers.cathorizon]", 'name = "CatHorizon local gateway"', `base_url = ${JSON.stringify(origin + "/v1")}`,
      'wire_api = "responses"', "requires_openai_auth = false", `experimental_bearer_token = ${JSON.stringify(key)}`, END, ""].join("\n")
    const result = text + (text && !text.endsWith("\n") ? "\n" : "") + block
    try { Bun.TOML.parse(result) } catch { throw new IntegrationError("client_configuration_not_mergeable") }
    return Buffer.from(result)
  }
  function backupBefore(bytes: Buffer, clientId: ClientID, binding: Binding) {
    requireValue(hash(bytes) === binding.backupHash, "backup_changed")
    let record: unknown
    try { record = JSON.parse(bytes.toString("utf8")) } catch { throw new IntegrationError("backup_invalid") }
    requireValue(object(record) && record.schemaVersion === 1 && record.clientId === clientId &&
      (record.before === null || typeof record.before === "string" && record.before.length <= MAX_BYTES * 1.4), "backup_invalid")
    return record.before === null ? null : Buffer.from(record.before as string, "base64")
  }
  function readTransaction(store: string, clientId: ClientID, binding: Binding) {
    const transaction = binding.transaction!
    const bytes = read(path.join(store, "transactions", transaction.id + ".json"), MAX_BACKUP_BYTES)
    requireValue(bytes && hash(bytes) === transaction.sha256, "transaction_changed_or_missing")
    let record: typeof TransactionRecord.Type
    try { record = Schema.decodeUnknownSync(TransactionRecord)(JSON.parse(bytes.toString("utf8"))) }
    catch { throw new IntegrationError("transaction_invalid") }
    requireValue(record.clientId === clientId && record.backupID === binding.backupID &&
      record.backupHash === binding.backupHash && binding.configured === (record.operation === "configure"), "transaction_invalid")
    requireValue(record.before === null || record.before.length <= MAX_BYTES * 1.4, "transaction_invalid")
    const before = record.before === null ? null : Buffer.from(record.before, "base64")
    requireValue(before === null || before.length <= MAX_BYTES && before.toString("base64") === record.before, "transaction_invalid")
    const backup = read(path.join(store, "backups", binding.backupID + ".json"), MAX_BACKUP_BYTES)
    requireValue(backup, "backup_missing")
    const original = backupBefore(backup, clientId, binding)
    requireValue(record.afterHash === (record.operation === "configure" ? binding.afterHash : fingerprint(original)), "transaction_invalid")
    return { before, afterHash: record.afterHash }
  }
  function directories(directory: string) {
    inspect(directory)
    if (fs.existsSync(directory)) { requireValue(fs.statSync(directory).isDirectory(), "not_directory"); return }
    directories(path.dirname(directory))
    fs.mkdirSync(directory, { mode: 0o700 })
    inspect(directory)
  }
  function replace(file: string, bytes: Buffer | null, expected: Buffer | null) {
    requireValue(fingerprint(read(file)) === fingerprint(expected), "configuration_changed_since_plan")
    if (bytes === null) { if (expected !== null) fs.unlinkSync(file); return }
    directories(path.dirname(file))
    const temporary = path.join(path.dirname(file), `.cathorizon-${randomBytes(16).toString("hex")}.tmp`)
    try {
      const fd = fs.openSync(temporary, "wx", 0o600)
      try { fs.writeFileSync(fd, bytes); fs.fsyncSync(fd) } finally { fs.closeSync(fd) }
      requireValue(fingerprint(read(file)) === fingerprint(expected), "configuration_changed_since_plan")
      inspect(file)
      fs.renameSync(temporary, file)
    } finally { if (fs.existsSync(temporary)) fs.unlinkSync(temporary) }
  }
  function exclusive(file: string, bytes: Buffer) {
    directories(path.dirname(file)); inspect(file)
    const fd = fs.openSync(file, "wx", 0o600)
    try { fs.writeFileSync(fd, bytes); fs.fsyncSync(fd) } finally { fs.closeSync(fd) }
  }

  const manager = {
    async getStatus(options: { consent?: boolean; clientId?: ClientID } = {}) {
      const { home, stateFile } = scope(), state = stateFrom(read(stateFile))
      const { gateway, models, origin } = await connection(false)
      const clients = CLIENT_IDS.map((id) => {
        let available: boolean | null = null
        if (options.consent && options.clientId === id && CLIENTS[id].managed) {
          const file = target(id, home)!
          inspect(file)
          available = fs.existsSync(path.dirname(file))
        }
        return publicClient(id, state, available)
      })
      return { ok: true, clients, agents: clients, models,
        gateway: { baseURL: origin + "/v1", running: gateway.running === true, enabled: gateway.enabled, requiresKey: true },
        limitations: ["Nenhuma quota ou assinatura remota é alterada.", "Cursor/Antigravity: somente exportação manual com compatibilidade limitada.",
          "Disponibilidade verifica somente diretório de configuração após consentimento; não valida instalação ou login."],
        inspection: options.consent ? "explicit_target_metadata" : "not_requested",
        availabilityBasis: "configuration_directory_only_not_process_or_login", quotaEmulation: false, clientsLaunched: false }
    },
    async getPlan(input: { clientId: ClientID; operation?: Operation; model?: string; consent: boolean }) {
      requireValue(isClientID(input.clientId) && input.consent === true, "explicit_client_consent_required")
      const operation = input.operation ?? "configure"
      requireValue(operation === "configure" || operation === "restore", "invalid_operation")
      const { home, store, stateFile } = scope(), stateBefore = read(stateFile), state = stateFrom(stateBefore)
      const client = CLIENTS[input.clientId], file = target(input.clientId, home), before = file ? read(file) : null
      const binding = state.clients[input.clientId]
      const transaction = binding?.transaction ? readTransaction(store, input.clientId, binding) : undefined
      const ownsBackup = !!binding && (binding.configured || !!transaction)
      if (transaction) {
        // State is committed before the target. If interrupted before replacing the
        // target, its exact original bytes allow a new explicit plan to recover.
        requireValue(fingerprint(before) === fingerprint(transaction.before) || fingerprint(before) === transaction.afterHash,
          "client_edited_after_sync")
      } else if (binding?.configured) {
        // New transactions retain their own preimage; a completed binding has no
        // pending journal and must still match its exact last committed output.
        requireValue(fingerprint(before) === binding.afterHash, "client_edited_after_sync")
      }
      let after: Buffer | null = null, model: string | null = input.model ?? null, gatewayHash = "", backup: Buffer | undefined
      if (operation === "restore") {
        requireValue(client.managed && binding && ownsBackup, "no_owned_configuration_to_restore")
        backup = read(path.join(store, "backups", binding.backupID + ".json"), MAX_BACKUP_BYTES) ?? undefined
        requireValue(backup, "backup_missing")
        after = backupBefore(backup, input.clientId, binding)
        model = binding.selectedModel
      } else {
        const { gateway, models, origin } = await connection()
        requireValue(typeof model === "string" && models.some((entry) => entry.id === model), "model_outside_gateway_catalog")
        gatewayHash = hash(JSON.stringify(gateway))
        if (client.managed) after = configure(input.clientId, before, model, origin, gateway.apiKey, ownsBackup)
      }
      for (const [id, plan] of plans) if (plan.expiresAt <= now()) plans.delete(id)
      requireValue(plans.size < 32, "too_many_pending_plans")
      requireValue(!after || after.length <= MAX_BYTES, "resulting_configuration_too_large")
      const id = randomBytes(16).toString("hex"), expiresAt = now() + PLAN_TTL_MS
      const planHash = hash(JSON.stringify({ id, clientId: input.clientId, operation, model, expiresAt,
        before: fingerprint(before), after: fingerprint(after), state: fingerprint(stateBefore), gatewayHash }))
      const pending: Pending = { id, clientId: input.clientId, operation, model,
        expiresAt, before, after, stateBefore, state, gatewayHash, backup, planHash, ownsBackup }
      plans.set(pending.id, pending)
      return { ok: true, plan: preview(pending) }
    },
    async exportPlan(input: { clientId: ClientID; planId: string; planHash: string; consent: boolean; includeCredential?: boolean }) {
      requireValue(input.consent === true, "explicit_client_consent_required")
      const plan = fresh(input.planId), { gateway, models, origin } = await connection()
      requireValue(plan.clientId === input.clientId && plan.planHash === input.planHash, "plan_confirmation_mismatch")
      fresh(plan.id)
      requireValue(plan.operation === "configure" && hash(JSON.stringify(gateway)) === plan.gatewayHash &&
        models.some((model) => model.id === plan.model), "gateway_or_catalog_changed")
      const client = CLIENTS[plan.clientId]
      const document = { schemaVersion: 1, clientId: plan.clientId, protocol: client.protocol,
        baseURL: origin + (plan.clientId === "claude-code" ? "" : "/v1"), model: plan.model,
        apiKey: input.includeCredential === true ? gateway.apiKey : "<CATHORIZON_GATEWAY_KEY>",
        models: models.map(({ id, name }) => ({ id, name })), configurationOnly: true,
        automaticConfigurationSupported: client.managed, instructions: [...client.instructions],
        limits: "Quota, plano e autenticação upstream não são alterados. Este documento não é um arquivo nativo para Cursor/Antigravity." }
      return { ok: true, filename: `cathorizon-${plan.clientId}.json`, content: JSON.stringify(document, null, 2) + "\n",
        containsGatewayCredential: input.includeCredential === true }
    },
    async sync(input: { clientId: ClientID; planId: string; planHash: string; consent: boolean }) {
      requireValue(input.consent === true, "explicit_client_consent_required")
      const queued = fresh(input.planId), { stateFile } = scope()
      requireValue(queued.clientId === input.clientId && queued.planHash === input.planHash, "plan_confirmation_mismatch")
      const previous = serial.get(stateFile) ?? Promise.resolve()
      const run = previous.catch(() => {}).then(async () => {
        const plan = fresh(queued.id), { home, store } = scope(), client = CLIENTS[plan.clientId]
        requireValue(client.managed, "manual_export_only")
        requireValue(fingerprint(read(stateFile)) === fingerprint(plan.stateBefore), "integration_state_changed_since_plan")
        if (plan.operation === "configure") {
          const { gateway, models } = await connection()
          requireValue(gateway.enabled && hash(JSON.stringify(gateway)) === plan.gatewayHash && models.some((model) => model.id === plan.model),
            "gateway_or_catalog_changed")
        }
        fresh(plan.id)
        const file = target(plan.clientId, home)!
        requireValue(fingerprint(read(file)) === fingerprint(plan.before), "configuration_changed_since_plan")
        const next: State = structuredClone(plan.state), existing = next.clients[plan.clientId]
        if (existing?.transaction) readTransaction(store, plan.clientId, existing)
        if (plan.operation === "configure") {
          const backupID = existing && plan.ownsBackup ? existing.backupID : randomBytes(16).toString("hex")
          let backupHash = existing && plan.ownsBackup ? existing.backupHash : ""
          if (!existing || !plan.ownsBackup) {
            const data = json({ schemaVersion: 1, clientId: plan.clientId, createdAt: new Date(now()).toISOString(),
              before: plan.before?.toString("base64") ?? null })
            backupHash = hash(data); exclusive(path.join(store, "backups", backupID + ".json"), data)
          } else {
            const backup = read(path.join(store, "backups", backupID + ".json"), MAX_BACKUP_BYTES)
            requireValue(backup, "backup_missing"); backupBefore(backup, plan.clientId, existing)
          }
          next.clients[plan.clientId] = { configured: true, selectedModel: plan.model!, afterHash: hash(plan.after!), backupID, backupHash }
        } else {
          requireValue(existing && plan.backup && fingerprint(read(path.join(store, "backups", existing.backupID + ".json"), MAX_BACKUP_BYTES)) === hash(plan.backup), "backup_changed")
          next.clients[plan.clientId] = { ...existing, configured: false }
        }
        delete next.clients[plan.clientId]!.transaction
        // Keep the durable backup binding before changing client bytes. A process
        // interruption then leaves enough ownership information for explicit restore.
        // Each transaction also retains the exact immediate preimage, including
        // reconfiguration A -> B. The original restoration backup is never replaced.
        const binding = next.clients[plan.clientId]!, transactionID = randomBytes(16).toString("hex")
        const journal = json({ schemaVersion: 1, clientId: plan.clientId, operation: plan.operation,
          before: plan.before?.toString("base64") ?? null, afterHash: fingerprint(plan.after),
          backupID: binding.backupID, backupHash: binding.backupHash })
        exclusive(path.join(store, "transactions", transactionID + ".json"), journal)
        const pendingState: State = structuredClone(next)
        pendingState.clients[plan.clientId]!.transaction = { id: transactionID, sha256: hash(journal) }
        const pendingBytes = json(pendingState)
        const nextBytes = json(next)
        replace(stateFile, pendingBytes, plan.stateBefore)
        try { replace(file, plan.after, plan.before) } catch {
          try { replace(stateFile, plan.stateBefore, pendingBytes) } catch { throw new IntegrationError("transaction_incomplete_backup_preserved") }
          throw new IntegrationError("configuration_save_failed_backup_preserved")
        }
        // Clear the pending authorization only after the target commit. If this
        // publication fails, an explicit new plan can recover either exact side.
        try { replace(stateFile, nextBytes, pendingBytes) }
        catch { throw new IntegrationError("transaction_incomplete_backup_preserved") }
        plans.delete(plan.id)
        return { ok: true, applied: true, restored: plan.operation === "restore", client: publicClient(plan.clientId, next),
          clientsLaunched: false, settingsPreserved: true }
      })
      serial.set(stateFile, run)
      try { return await run } finally { if (serial.get(stateFile) === run) serial.delete(stateFile) }
    },
  }
  return manager
}

export type ClientIntegrations = ReturnType<typeof createClientIntegrations>
