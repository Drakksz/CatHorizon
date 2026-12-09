import { expect } from "bun:test"
import { Effect } from "effect"
import { it } from "../../core/test/lib/effect"
import { ServerFetch } from "../src/fetch"

it.live("access presets persist and constrain canonical permission requests without rewriting manual rules", () =>
  Effect.gen(function* () {
    const handler = yield* ServerFetch.make({ app: { version: "test" }, database: { path: ":memory:" },
      fs: { filewatcher: false }, models: { fetch: false } })
    const request = (route: string, method = "GET", body?: unknown) => Effect.promise(async () => {
      const response = await handler(new Request(`http://opencode.local${route}`, {
        method, headers: { "content-type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }))
      return { status: response.status, body: response.status === 204 ? undefined : await response.json() }
    })
    const rules = [{ action: "shell", resource: "blocked", effect: "deny" }]
    const created = yield* request("/api/session", "POST", { permissions: rules })
    expect(created.status).toBe(200)
    const id = created.body.data.id
    const update = (scope: string, preset: string | null) => request("/api/permission/access", "PATCH", { scope, preset, sessionID: id, confirmed: true })
    const ask = (action: string, resource = "fixture") => request(`/api/session/${id}/permission`, "POST", { action, resources: [resource], save: [resource] })
    expect((yield* request("/api/permission/access")).body.data.effective).toBeNull()
    expect((yield* request("/api/permission/access", "PATCH", { scope: "profile", preset: "full" })).status).toBe(400)
    expect((yield* request("/api/permission/access", "PATCH", { scope: "session", preset: "full", confirmed: true })).status).toBe(400)
    expect((yield* update("profile", "full")).body.data.effective).toBe("full")
    expect((yield* ask("computer")).body.data.effect).toBe("allow")
    expect((yield* ask("shell", "blocked")).body.data.effect).toBe("deny")
    yield* update("session", "ask")
    const saved = yield* ask("computer")
    expect(saved.body.data.effect).toBe("ask")
    yield* request(`/api/session/${id}/permission/${saved.body.data.id}/reply`, "POST", { decision: "always" })
    const pending = yield* ask("computer")
    expect(pending.body.data.effect).toBe("ask")
    const savedBefore = (yield* request("/api/permission/saved")).body
    yield* update("session", "blocked")
    expect((yield* ask("read")).body.data.effect).toBe("deny")
    expect((yield* request(`/api/session/${id}/permission/${pending.body.data.id}/reply`, "POST", { decision: "always" })).status).toBe(204)
    expect((yield* request(`/api/session/${id}/permission`)).body.data).toEqual([])
    yield* update("session", "partial")
    expect((yield* ask("shell")).body.data.effect).toBe("ask")
    expect((yield* ask("read")).body.data.effect).toBe("allow")
    yield* update("session", null)
    expect((yield* request(`/api/permission/access?sessionID=${id}`)).body.data).toMatchObject({ profile: "full", session: null, effective: "full" })
    expect((yield* request(`/api/session/${id}`)).body.data.permissions).toEqual(rules)
    expect((yield* request("/api/permission/saved")).body).toEqual(savedBefore)
    expect((yield* request("/api/permission/access?sessionID=ses_missing_access")).status).toBe(404)
    expect((yield* request("/api/permission/access", "PATCH", { scope: "session", sessionID: "ses_missing_access", preset: "full", confirmed: true })).status).toBe(404)
  }).pipe(Effect.scoped),
)
