import assert from "node:assert/strict"
import { once } from "node:events"
import { Effect } from "effect"
import { Photon } from "../../src/image/photon"
import type { Reply, Request } from "../../src/image/photon-worker"

if (process.argv[2] === "invalid-handshake") {
  const script = 'import { parentPort } from "node:worker_threads"; parentPort.postMessage({ _tag: "Done" })'
  const url = new URL("data:text/javascript," + encodeURIComponent(script))
  const result = await Effect.runPromise(
    Photon.spawnWorker(url).pipe(
      Effect.match({
        onFailure: (error) => String(error.cause),
        onSuccess: (worker) => {
          void worker.terminate()
          return "accepted Done before Ready"
        },
      }),
    ),
  )
  assert.match(result, /did not send Ready/)
} else {
  // A failed direct spawn cannot silently resize on the main thread.
  const worker = await Effect.runPromise(Photon.spawnWorker())
  try {
    assert.ok(worker.threadId > 0)
    const png = process.argv[2]!
    for (const width of [4, 2]) {
      const done = once(worker, "message")
      worker.postMessage({
        content: { uri: "file:///fixture.png", encoding: "base64", mime: "image/png", content: png },
        limits: { autoResize: true, maxWidth: width, maxHeight: width, maxBase64Bytes: 1024 },
      } satisfies Request)
      const [reply] = (await done) as [Reply]
      assert.ok(reply._tag === "Done" && reply.result._tag === "Content")
      assert.equal(reply.result.content.mime, "image/png")
      console.log(reply.result.content.content)
    }
  } finally {
    await worker.terminate()
  }
}
