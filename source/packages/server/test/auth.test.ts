import { expect, test } from "bun:test"
import { ServerAuth } from "@opencode/server/auth"
import { Authorization } from "@opencode/protocol/middleware/authorization"
import { ServerGroup } from "@opencode/protocol/groups/server"
import { Effect, Layer, Option, Redacted } from "effect"
import { HttpRouter, HttpServer } from "effect/http"
import { HttpApi, HttpApiBuilder, HttpApiGroup } from "effect/http-api"
import { authorizationLayer } from "../src/middleware/authorization"

test("accepts only the fixed opencode username", () => {
  const config = { password: Option.some("secret"), username: "opencode" }
  expect(ServerAuth.authorized({ username: "opencode", password: Redacted.make("secret") }, config)).toBe(true)
  expect(ServerAuth.authorized({ username: "custom", password: Redacted.make("secret") }, config)).toBe(false)
})

test("session tokens expire, resist tampering, and are revoked by changing the password", () => {
  const config = { password: Option.some("secret"), username: "opencode" }
  const now = Date.now()
  const token = ServerAuth.issueSession(config, now)
  if (!token) throw new Error("Expected a session token")
  expect(ServerAuth.verifySession(token, config, now)).toBe(true)
  expect(ServerAuth.authorized({ username: "opencode", password: Redacted.make(token) }, config)).toBe(true)
  expect(ServerAuth.verifySession(token, config, now + ServerAuth.SESSION_TTL_SECONDS * 1000)).toBe(false)
  expect(ServerAuth.verifySession(`${token}x`, config, now)).toBe(false)
  const parts = token.split(".")
  expect(ServerAuth.verifySession(`${Number(parts[0]) + 1}.${parts[1]}`, config, now)).toBe(false)
  expect(ServerAuth.verifySession(token, { ...config, password: Option.some("rotated") }, now)).toBe(false)
  expect(ServerAuth.issueSession({ ...config, password: Option.none() })).toBeUndefined()
})

test.each(["localhost", "127.0.0.1", "[::1]", "127.0.0.1.evil"])(
  "native desktop requests still require credentials with Host %s",
  async (host) => {
    const previous = process.env.GAMBIARRA_NATIVE_RUST
    process.env.GAMBIARRA_NATIVE_RUST = "1"
    const config = { password: Option.some("secret"), username: "opencode" }
    const api = HttpApi.make("native-auth-contract")
      .add(HttpApiGroup.make("server").add(ServerGroup.endpoints["server.info"]))
      .middleware(Authorization)
    const server = HttpRouter.toWebHandler(
      HttpApiBuilder.layer(api).pipe(
        Layer.provide(
          HttpApiBuilder.group(api, "server", (handlers) =>
            handlers.handle("server.info", () =>
              Effect.succeed({ version: "test", pid: 0, urls: [], paths: { tmp: "" } }),
            ),
          ),
        ),
        Layer.provide(authorizationLayer.pipe(Layer.provide(Layer.succeed(ServerAuth.Config, config)))),
        Layer.provide(HttpServer.layerServices),
      ),
    )
    const request = (headers: Record<string, string> = {}) =>
      server.handler(new Request("http://127.0.0.1/api/info", { headers: { host, ...headers } }))
    try {
      for (const headers of [{}, { authorization: `Basic ${btoa("opencode:wrong")}` }]) {
        const response = await request(headers)
        expect(response.status).toBe(401)
        expect(await response.json()).toMatchObject({ _tag: "UnauthorizedError" })
      }
      expect((await request({ authorization: `Basic ${btoa("opencode:secret")}` })).status).toBe(200)
      const token = ServerAuth.issueSession(config)
      if (!token) throw new Error("Expected a signed pairing session")
      expect((await request({ authorization: `Basic ${btoa(`opencode:${token}`)}` })).status).toBe(200)
      expect((await request({ cookie: `${ServerAuth.sessionCookieName(host)}=${token}` })).status).toBe(200)
      expect((await request({ cookie: `${ServerAuth.sessionCookieName(host)}=${token}x` })).status).toBe(401)
    } finally {
      await server.dispose()
      if (previous === undefined) delete process.env.GAMBIARRA_NATIVE_RUST
      else process.env.GAMBIARRA_NATIVE_RUST = previous
    }
  },
)
