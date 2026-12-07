export * as CathorizonProviderCredentials from "./cathorizon-provider-credentials.js"

import { Effect, Semaphore } from "effect"
import { Integration } from "@opencode/schema/integration"
import { Credential } from "./credential.js"

const label = "CatHorizon provider editor"
const lock = Semaphore.makeUnsafe(1)

function owned(credential: Credential.Info) {
  return credential.label === label && credential.value.type === "key" &&
    credential.value.metadata?.cathorizonProviderEditor === true
}

const restoreSelection = Effect.fn("CathorizonProviderCredentials.restoreSelection")(function* (
  integrationID: Integration.ID,
) {
  const credentials = yield* Credential.Service
  const rows = yield* credentials.list(integrationID)
  const selected = rows.at(-1)
  const editor = rows.filter(owned)
  if (selected && owned(selected) && selected.value.type === "key") {
    const previousID = selected.value.metadata?.previousCredentialID
    const previous = rows.find((row) => row.id === previousID && !owned(row))
    // Select first: removing the active row otherwise promotes the newest account,
    // which can differ from the account selected before the editor took over.
    if (previous) yield* credentials.activate(previous.id)
  }
  for (const credential of editor) yield* credentials.remove(credential.id)
  const remaining = yield* credentials.list(integrationID)
  if (remaining.some(owned)) return yield* Effect.fail(new Error("Editor credential was not removed"))
})

/** Select a dedicated editor credential; references stay in their config source. */
export const sync = Effect.fn("CathorizonProviderCredentials.sync")(
  function* (providerID: string, key?: string) {
    if (key === undefined) return
    const integrationID = Integration.ID.make(providerID)
    const value = key.trim()
    if (!value || /\{(?:env|file):/.test(value)) return yield* restoreSelection(integrationID)

    const credentials = yield* Credential.Service
    const rows = yield* credentials.list(integrationID)
    const editor = rows.findLast(owned)
    const selected = rows.at(-1)
    const previousCredentialID = selected && !owned(selected)
      ? selected.id
      : editor?.value.type === "key" ? editor.value.metadata?.previousCredentialID ?? null : null
    const secret = Credential.Key.make({
      type: "key",
      key: value,
      metadata: { cathorizonProviderEditor: true, previousCredentialID },
    })
    const credential = editor ?? (yield* credentials.create({ integrationID, label, value: secret, activate: true }))
    if (editor) yield* credentials.update(editor.id, { value: secret })
    yield* credentials.activate(credential.id)

    // Credential mutations can be no-ops if another caller removed the row.
    const active = (yield* credentials.list(integrationID)).at(-1)
    if (active?.id !== credential.id || active.value.type !== "key" || active.value.key !== value)
      return yield* Effect.fail(new Error("Editor credential was not selected"))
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
