import { expect, test } from "bun:test"
import { Effect, Schema } from "effect"
import { PermissionAccess } from "@opencode/schema/permission-access"
import { Session } from "@opencode/schema/session"
import { AccessPolicy } from "../src/permission/access"
import { Permission } from "../src/permission"
import { Agent } from "../src/agent"
import { KV } from "../src/kv"
import { Location } from "../src/location"
import { SessionStore } from "../src/session/store"
import { AppNodeBuilder } from "../src/effect/app-node-builder"
import { LayerNode } from "@opencode/util/effect/layer-node"
import { testEffect } from "./lib/effect"
import { Layer } from "effect"
import { AbsolutePath } from "../src/schema"
import { location } from "./fixture/location"

test("access contract requires deliberate confirmation and a session target", () => {
  const decode = Schema.decodeUnknownSync(PermissionAccess.Update)
  expect(() => decode({ scope: "profile", preset: "full" })).toThrow()
  expect(() => decode({ scope: "session", preset: "full", confirmed: true })).toThrow()
  expect(() => decode({ scope: "profile", preset: "unknown", confirmed: true })).toThrow()
  expect(decode({ scope: "profile", preset: "full", confirmed: true })).toEqual({ scope: "profile", preset: "full", confirmed: true })
  expect(Schema.encodeSync(PermissionAccess.Update)(decode({ scope: "profile", preset: null, confirmed: true }))).not.toHaveProperty("sessionID")
})

test("unselected access preserves policy; the new computer tool needs explicit approval", () => {
  expect(AccessPolicy.constrain(null, "shell", "allow")).toBe("allow")
  expect(AccessPolicy.constrain(null, "computer", "allow")).toBe("ask")
  expect(AccessPolicy.constrain(null, "computer", "allow", true)).toBe("allow")
  expect(AccessPolicy.constrain("full", "computer", "allow")).toBe("allow")
  for (const mode of [null, "full", "partial", "ask", "blocked"] as const)
    expect(AccessPolicy.constrain(mode, "computer", "deny")).toBe("deny")
})

test("restrictions cap saved allows without deleting or widening explicit rules", () => {
  for (const action of ["shell", "edit", "browser", "computer", "external_directory", "unknown"])
    expect(AccessPolicy.constrain("partial", action, "allow", true)).toBe("ask")
  expect(AccessPolicy.constrain("partial", "read", "allow")).toBe("allow")
  expect(AccessPolicy.constrain("partial", "read", "ask")).toBe("ask")
  expect(AccessPolicy.constrain("full", "read", "ask")).toBe("ask")
  for (const action of ["read", "shell", "computer"]) {
    expect(AccessPolicy.constrain("ask", action, "allow", true)).toBe("ask")
    expect(AccessPolicy.constrain("blocked", action, "allow", true)).toBe("deny")
  }
})

test("profile and session selections persist independently, including inherited restrictions", async () => {
  const data = new Map<string, Schema.Json>()
  const kv = { get: (key: string) => Effect.succeed(data.get(key)) }
  const session = { id: Session.ID.make("ses_access"), parentID: Session.ID.make("ses_parent") }
  const read = () => Effect.runPromise(AccessPolicy.read(kv, session, () => Effect.succeed(undefined)))
  expect(await read()).toEqual({ profile: null, session: null, effective: null, source: "existing" })
  data.set(AccessPolicy.profileKey, "partial")
  expect((await read()).effective).toBe("partial")
  data.set(AccessPolicy.sessionKey(session.parentID), "blocked")
  expect(await read()).toMatchObject({ effective: "blocked", source: "parent" })
  data.set(AccessPolicy.sessionKey(session.id), "ask")
  expect(await read()).toMatchObject({ profile: "partial", session: "ask", effective: "ask", source: "session" })
  data.delete(AccessPolicy.sessionKey(session.id))
  expect((await read()).effective).toBe("blocked")
  data.delete(AccessPolicy.sessionKey(session.parentID))
  data.set(AccessPolicy.profileKey, "corrupt")
  expect((await read()).effective).toBe("blocked")
})

const scoped = Layer.succeed(Location.Service, Location.Service.of(location({ directory: AbsolutePath.make("/fixture") })))
const restrictedID = Session.ID.make("ses_access_unattended")
const sessions = Layer.mock(SessionStore.Service, { get: (id) => Effect.succeed(id === restrictedID
  ? { id: restrictedID, agent: Agent.ID.make("build") } as Session.Info : undefined) })
const it = testEffect(AppNodeBuilder.build(LayerNode.group([Agent.node, KV.node, Permission.node]), [Location.node.replace(scoped), SessionStore.node.replace(sessions)]))
it.effect("unattended auto-approvals cannot override a selected restrictive preset", () => Effect.gen(function* () {
  const agent = yield* Agent.Service
  const kv = yield* KV.Service
  const permission = yield* Permission.Service
  yield* agent.transform((editor) => editor.update(Agent.ID.make("build"), () => {}))
  for (const preset of ["ask", "partial", "blocked"] as const) {
    yield* kv.set(AccessPolicy.profileKey, preset)
    const result = yield* permission.ask({ sessionID: restrictedID, action: "computer", resources: ["fixture"] }).pipe(
      Effect.provideService(Permission.Unattended, [{ action: "*", resource: "*", effect: "allow" }]),
    )
    expect(result.effect).toBe("deny")
    expect(yield* permission.list()).toEqual([])
  }
}))
