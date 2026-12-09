// Dedicated real-worker contract. The application entrypoint and server are never loaded.
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { readFile, writeFile } from "node:fs/promises"
import { Effect } from "effect"
import { Photon } from "../source/packages/core/src/image/photon"

const [fixture, reportPath] = process.argv.slice(2)
assert(fixture && reportPath, "Pass a PNG fixture and a new report path")
const input = await readFile(fixture)
const content = { uri: "file:///fixture.png", content: input.toString("base64"), encoding: "base64" as const, mime: "image/png" }
const limits = { autoResize: true, maxWidth: 4, maxHeight: 4, maxBase64Bytes: 8192 }
const worker = await Effect.runPromise(Photon.spawnWorker().pipe(Effect.timeout("10 seconds")))
try {
  assert(worker.threadId > 0, "Expected a real worker thread after the Ready handshake")
  const workerThreadId = worker.threadId
  let requests = 0
  let replies = 0
  worker.on("message", (message) => { if (message?._tag === "Done") replies++ })
  const send = worker.postMessage.bind(worker)
  worker.postMessage = ((...args: Parameters<typeof worker.postMessage>) => {
    requests++
    return send(...args)
  }) as typeof worker.postMessage
  const normalize = Photon.makeWith(Effect.succeed(worker), 30_000)
  const first = await Effect.runPromise(normalize("fixture.png", content, limits).pipe(Effect.timeout("10 seconds")))
  const second = await Effect.runPromise(normalize("fixture.png", content, limits).pipe(Effect.timeout("10 seconds")))
  assert.equal(requests, 2)
  assert.equal(replies, 2)
  assert.deepEqual(first, second)
  assert.equal(first.mime, "image/png")
  const result = Buffer.from(first.content, "base64")
  assert.equal(result.subarray(0, 8).toString("hex"), "89504e470d0a1a0a")
  assert.equal(result.readUInt32BE(16), 4)
  assert.equal(result.readUInt32BE(20), 2)
  const report = {
    success: true, bun: Bun.version, workerThreadId, requests, replies,
    readyHandshakeVerified: true, productAdapterVerified: true, fallbackUsed: false,
    workerURL: Photon.workerURL().href, width: 4, height: 2,
    inputSha256: createHash("sha256").update(input).digest("hex"),
    outputSha256: createHash("sha256").update(result).digest("hex"),
    applicationEntrypointLoaded: false, remoteModelCalls: 0,
  }
  await writeFile(reportPath, JSON.stringify(report, null, 2) + "\n", { flag: "wx" })
  console.log(JSON.stringify(report))
} finally {
  await worker.terminate()
}
