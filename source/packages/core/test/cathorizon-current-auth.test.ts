import { expect } from "bun:test"
import { Effect, Layer, Option, Redacted } from "effect"
import { HttpApi, HttpApiBuilder, HttpApiGroup } from "effect/http-api"
import { HttpRouter, HttpServer } from "effect/http"
import { LayerNode } from "@opencode/util/effect/layer-node"
import { Authorization } from "../../protocol/src/middleware/authorization"
import { ServerGroup } from "../../protocol/src/groups/server"
import * as Gate from "../src/gambiarra-prerelease"
import { ServerAuth } from "../../server/src/auth"
import { ServerPairing } from "../../server/src/pairing"
import { authorizationLayer } from "../../server/src/middleware/authorization"
import { contract } from "../../../../tools/test_current_integration_support"

contract("AUTH01", "local execution needs no Discord entitlement and identifies its local authorization scope", async () => {
  Gate.startPrereleaseWatchdog()
  expect(Gate.isPrereleaseEnforced()).toBe(false)
  expect(Gate.isPrereleaseExecutionAllowed()).toBe(true)
  const status = await Gate.verifyPrereleaseEntitlement()
  expect(status).toMatchObject({ enforced: false, state: "disabled", code: "local_execution", requiredRoles: [], matchedRoles: [] })
  expect(status.reason).toContain("nenhuma autorização remota")
  expect("leaseExpiresAt" in status).toBe(false)
  expect("shutdownAt" in status).toBe(false)
})

contract("AUTH02", "pairing codes are random, single-use, and invalid codes fail without Discord", async () => {
  await Effect.runPromise(Effect.gen(function* () {
    const pairing = yield* ServerPairing.Service
    const first = yield* pairing.issue()
    const second = yield* pairing.issue()
    expect(first.code).not.toBe(second.code)
    expect(first.expires_in).toBe(300)
    expect(yield* pairing.consume("fixture-invalid")).toBe(false)
    expect(yield* pairing.consume(first.code)).toBe(true)
    expect(yield* pairing.consume(first.code)).toBe(false)
    expect(yield* pairing.consume(second.code)).toBe(true)
  }).pipe(Effect.provide(LayerNode.compile(ServerPairing.node)), Effect.scoped))
})

contract("AUTH03", "native Host names cannot bypass HTTP auth; signed pairing cookies still work", async () => {
  const config = { password: Option.some("isolated-fixture-password"), username: "opencode" }
  const api = HttpApi.make("current-auth-fixture")
    .add(HttpApiGroup.make("server").add(ServerGroup.endpoints["server.info"]))
    .middleware(Authorization)
  const server = HttpRouter.toWebHandler(HttpApiBuilder.layer(api).pipe(
    Layer.provide(HttpApiBuilder.group(api, "server", (handlers) => handlers.handle("server.info", () =>
      Effect.succeed({ version: "fixture", pid: 0, urls: [], paths: { tmp: "" } })))),
    Layer.provide(authorizationLayer.pipe(Layer.provide(Layer.succeed(ServerAuth.Config, config)))),
    Layer.provide(HttpServer.layerServices),
  ))
  const before = process.env.GAMBIARRA_NATIVE_RUST
  process.env.GAMBIARRA_NATIVE_RUST = "1"
  try {
    for (const host of ["localhost", "127.0.0.1", "[::1]", "127.0.0.1.evil"]) {
      const request = (headers: Record<string, string> = {}) => server.handler(new Request("http://127.0.0.1/api/info", { headers: { host, ...headers } }))
      expect((await request()).status).toBe(401)
      expect((await request({ authorization: `Basic ${btoa("opencode:wrong")}` })).status).toBe(401)
      expect((await request({ authorization: `Basic ${btoa("opencode:isolated-fixture-password")}` })).status).toBe(200)
      const token = ServerAuth.issueSession(config)!
      const cookie = ServerAuth.sessionCookieName(host)
      expect((await request({ cookie: `${cookie}=${token}` })).status).toBe(200)
      expect((await request({ cookie: `${cookie}=${token}x` })).status).toBe(401)
    }
  } finally {
    await server.dispose()
    if (before === undefined) delete process.env.GAMBIARRA_NATIVE_RUST
    else process.env.GAMBIARRA_NATIVE_RUST = before
  }
})

contract("AUTH04", "pairing sessions expire, reject tampering, and are revoked by local password rotation", () => {
  const config = { password: Option.some("fixture-password"), username: "opencode" }
  const now = Date.now()
  const token = ServerAuth.issueSession(config, now)!
  expect(ServerAuth.authorized({ username: "opencode", password: Redacted.make(token) }, config)).toBe(true)
  expect(ServerAuth.verifySession(token, config, now + ServerAuth.SESSION_TTL_SECONDS * 1000)).toBe(false)
  expect(ServerAuth.verifySession(`${token}x`, config, now)).toBe(false)
  expect(ServerAuth.verifySession(token, { ...config, password: Option.some("rotated") }, now)).toBe(false)
})
