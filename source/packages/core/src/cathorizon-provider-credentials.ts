export * as CathorizonProviderCredentials from "./cathorizon-provider-credentials.js"

import { Effect, Semaphore } from "effect"
import { Integration } from "@opencode/schema/integration"
import { Credential } from "./credential.js"

const label = "CatHorizon provider editor"
const keyLabel = "CatHorizon provider key"
const lock = Semaphore.makeUnsafe(1)

function owned(credential: Credential.Info, owner: string) {
  return credential.label === owner && credential.value.type === "key" &&
    credential.value.metadata?.cathorizonProviderEditor === true
}

/** Return presence and restoration controls without exposing credential material. */
export const status = Effect.fn("CathorizonProviderCredentials.status")(
  function* (providerID: string) {
    const credentials = yield* Credential.Service
    const rows = yield* credentials.list(Integration.ID.make(providerID))
    const selected = rows.at(-1)
    return {
      keyPresent: selected?.value.type === "key" && Boolean(selected.value.key),
      keyOverridden: selected !== undefined && owned(selected, keyLabel),
      canRestore: rows.some((row) => owned(row, keyLabel)),
    }
  },
  (effect) => effect.pipe(
    lock.withPermit,
    Effect.catchCause(() => Effect.fail(new Error("Não foi possível consultar a credencial do provedor."))),
  ),
)

const restoreSelection = Effect.fn("CathorizonProviderCredentials.restoreSelection")(function* (
  integrationID: Integration.ID,
  owner = label,
) {
  const credentials = yield* Credential.Service
  const rows = yield* credentials.list(integrationID)
  const selected = rows.at(-1)
  const editor = rows.filter((row) => owned(row, owner))
  if (selected && owned(selected, owner) && selected.value.type === "key") {
    const previousID = selected.value.metadata?.previousCredentialID
    const previous = rows.find((row) => row.id === previousID && !owned(row, owner))
    // Select first: removing the active row otherwise promotes the newest account,
    // which can differ from the account selected before the editor took over.
    if (previous) yield* credentials.activate(previous.id)
  }
  for (const credential of editor) yield* credentials.remove(credential.id)
  const remaining = yield* credentials.list(integrationID)
  if (remaining.some((row) => owned(row, owner))) return yield* Effect.fail(new Error("Editor credential was not removed"))
})

const syncSelection = Effect.fnUntraced(
  function* (providerID: string, key: string | undefined, owner: string) {
    if (key === undefined) return
    const integrationID = Integration.ID.make(providerID)
    const value = key.trim()
    if (!value || /\{(?:env|file):/.test(value)) return yield* restoreSelection(integrationID, owner)

    const credentials = yield* Credential.Service
    const rows = yield* credentials.list(integrationID)
    const editor = rows.findLast((row) => owned(row, owner))
    const selected = rows.at(-1)
    const existingPrev = editor?.value.type === "key" ? editor.value.metadata?.previousCredentialID ?? null : null
    const candidatePrev = selected && !owned(selected, owner) ? selected : undefined
    const candidatePointsBack =
      candidatePrev?.value.type === "key" &&
      editor !== undefined &&
      candidatePrev.value.metadata?.previousCredentialID === editor.id
    const previousCredentialID = candidatePrev && !candidatePointsBack ? candidatePrev.id : existingPrev
    const secret = Credential.Key.make({
      type: "key",
      key: value,
      metadata: { cathorizonProviderEditor: true, previousCredentialID },
    })
    const credential = editor ?? (yield* credentials.create({ integrationID, label: owner, value: secret, activate: true }))
    if (editor) yield* credentials.update(editor.id, { value: secret })
    yield* credentials.activate(credential.id)

    // Credential mutations can be no-ops if another caller removed the row.
    const active = (yield* credentials.list(integrationID)).at(-1)
    if (active?.id !== credential.id || active.value.type !== "key" || active.value.key !== value)
      return yield* Effect.fail(new Error("Editor credential was not selected"))
  },
)

/** Select a dedicated editor credential; references stay in their config source. */
export const sync = Effect.fn("CathorizonProviderCredentials.sync")(
  function* (providerID: string, key?: string) {
    yield* syncSelection(providerID, key, label)
  },
  (effect) => effect.pipe(
    lock.withPermit,
    Effect.catchCause(() => Effect.fail(new Error("Não foi possível atualizar a credencial do editor CatHorizon."))),
  ),
)

/** Remove only credentials owned by this editor and recover the previous selection. */
export const restore = Effect.fn("CathorizonProviderCredentials.restore")(
  function* (providerID: string) {
    yield* restoreSelection(Integration.ID.make(providerID))
  },
  (effect) => effect.pipe(
    lock.withPermit,
    Effect.catchCause(() => Effect.fail(new Error("Não foi possível restaurar a credencial anterior do provedor."))),
  ),
)

/** Keep the full editor's existing key intact while applying a key-only override. */
export const setKey = Effect.fn("CathorizonProviderCredentials.setKey")(
  function* (providerID: string, key: string) {
    yield* syncSelection(providerID, key, keyLabel)
  },
  (effect) => effect.pipe(
    lock.withPermit,
    Effect.catchCause(() => Effect.fail(new Error("Não foi possível atualizar a chave do provedor."))),
  ),
)

export const restoreKey = Effect.fn("CathorizonProviderCredentials.restoreKey")(
  function* (providerID: string) {
    yield* restoreSelection(Integration.ID.make(providerID), keyLabel)
  },
  (effect) => effect.pipe(
    lock.withPermit,
    Effect.catchCause(() => Effect.fail(new Error("Não foi possível restaurar a chave anterior do provedor."))),
  ),
)
