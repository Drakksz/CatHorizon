import { afterAll, beforeAll, expect, test } from "bun:test"
import photon from "@silvia-odwyer/photon-node"
import { spawnSync } from "node:child_process"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "../../..")
let directory: string
let executable: string

beforeAll(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "cathorizon-photon-"))
  executable = path.join(directory, process.platform === "win32" ? "photon-test.exe" : "photon-test")
  const build = await Bun.build({
    root,
    entrypoints: [
      path.join(import.meta.dirname, "fixture/photon-standalone.ts"),
      path.join(root, "packages/cli/src/photon-worker.ts"),
    ],
    compile: { outfile: executable, autoloadBunfig: false, autoloadDotenv: false },
    format: "esm",
    splitting: true,
    bytecode: true,
    minify: true,
    define: { OPENCODE_PHOTON_WORKER_PATH: JSON.stringify("./packages/cli/src/photon-worker.js") },
    // spawnWorker does not call the main-thread resizer. Exclude its three
    // application service errors so this probe only builds the worker and WASM.
    plugins: [
      {
        name: "photon-only",
        setup(builder) {
          builder.onLoad({ filter: /[/\\]core[/\\]src[/\\]image\.ts$/ }, () => ({
            contents: "const Err = Error; export { Err as DecodeError, Err as ResizerUnavailableError, Err as SizeError }",
            loader: "js",
          }))
        },
      },
    ],
  })
  if (!build.success) throw new AggregateError(build.logs, "Isolated Photon compilation failed")
}, 60_000)

afterAll(async () => {
  if (directory) await rm(directory, { recursive: true, force: true })
})

function run(arg: string) {
  const child = spawnSync(executable, [arg], { cwd: directory, encoding: "utf8", timeout: 15_000, windowsHide: true })
  if (child.error) throw child.error
  if (child.status !== 0) throw new Error(child.stderr || `Photon probe exited with ${child.status}`)
  return child.stdout.trim()
}

test("rejects a first message other than Ready", () => {
  run("invalid-handshake")
})

test("resizes two PNGs in the embedded worker", () => {
  const color = [255, 32, 16, 255]
  const pixels = (count: number) => Uint8Array.from({ length: 4 * count }, (_, index) => color[index % 4]!)
  const fixture = new photon.PhotonImage(pixels(8 * 4), 8, 4)
  try {
    const output = run(Buffer.from(fixture.get_bytes()).toString("base64")).split(/\r?\n/)
    expect(output).toHaveLength(2)
    for (const [index, width] of [4, 2].entries()) {
      const decoded = photon.PhotonImage.new_from_byteslice(Buffer.from(output[index]!, "base64"))
      try {
        expect([decoded.get_width(), decoded.get_height()]).toEqual([width, width / 2])
        expect(decoded.get_raw_pixels()).toEqual(pixels(width * width / 2))
      } finally {
        decoded.free()
      }
    }
  } finally {
    fixture.free()
  }
})
