export * as PermissionAccess from "./permission-access.js"

import { Schema } from "effect"
import { SessionID } from "./session-id.js"
import { optional } from "./schema.js"

export const Preset = Schema.Literals(["full", "partial", "ask", "blocked"]).annotate({
  identifier: "PermissionAccess.Preset",
})
export type Preset = typeof Preset.Type

export const Info = Schema.Struct({
  profile: Schema.NullOr(Preset),
  session: Schema.NullOr(Preset),
  effective: Schema.NullOr(Preset),
  source: Schema.Literals(["existing", "profile", "session", "parent"]),
}).annotate({ identifier: "PermissionAccess.Info" })
export interface Info extends Schema.Schema.Type<typeof Info> {}

export const Update = Schema.Union([
  Schema.Struct({ scope: Schema.Literal("profile"), sessionID: SessionID.pipe(optional), preset: Schema.NullOr(Preset), confirmed: Schema.Literal(true) }),
  Schema.Struct({ scope: Schema.Literal("session"), sessionID: SessionID, preset: Schema.NullOr(Preset), confirmed: Schema.Literal(true) }),
]).annotate({ identifier: "PermissionAccess.Update" })
export type Update = typeof Update.Type
