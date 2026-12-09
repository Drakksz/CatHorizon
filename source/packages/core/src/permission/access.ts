export * as AccessPolicy from "./access.js"

import { PermissionAccess } from "@opencode/schema/permission-access"
import type { Permission } from "@opencode/schema/permission"
import type { Session } from "@opencode/schema/session"
import { Effect, Schema } from "effect"
import type { KV } from "../kv.js"

const prefix = "cathorizon:permission-access:"
export const profileKey = `${prefix}profile`
export const sessionKey = (id: string) => `${prefix}session:${id}`
const decode = (value: unknown): PermissionAccess.Preset | null =>
  value === undefined || value === null ? null : Schema.is(PermissionAccess.Preset)(value) ? value : "blocked"

export const read = Effect.fn("AccessPolicy.read")(function* (
  kv: Pick<KV.Interface, "get">,
  session?: Pick<Session.Info, "id" | "parentID">,
  getParent?: (id: Session.ID) => Effect.Effect<Pick<Session.Info, "id" | "parentID"> | undefined>,
) {
  const profile = decode(yield* kv.get(profileKey))
  const selected = session ? decode(yield* kv.get(sessionKey(session.id))) : null
  if (selected) return { profile, session: selected, effective: selected, source: "session" as const }
  const seen = new Set<string>()
  let parent = session?.parentID
  while (parent && getParent) {
    if (seen.has(parent) || seen.size >= 64)
      return { profile, session: null, effective: "blocked" as const, source: "parent" as const }
    seen.add(parent)
    const inherited = decode(yield* kv.get(sessionKey(parent)))
    if (inherited) return { profile, session: null, effective: inherited, source: "parent" as const }
    parent = (yield* getParent(parent))?.parentID
  }
  return { profile, session: null, effective: profile, source: profile ? "profile" as const : "existing" as const }
})

const reads = new Set(["read", "glob", "grep", "file_diff"])

/** Presets constrain the canonical result; explicit rules and saved approvals remain intact. */
export function constrain(
  preset: PermissionAccess.Preset | null,
  action: string,
  effect: Permission.Effect,
  explicitComputerApproval = false,
): Permission.Effect {
  if (effect === "deny" || preset === "blocked") return "deny"
  if (preset === "ask") return "ask"
  if (preset === "partial" && !reads.has(action)) return "ask"
  // The new PC backend must not inherit a generic historical allow-all by accident.
  if (action === "computer" && preset !== "full" && !explicitComputerApproval) return "ask"
  return effect
}
