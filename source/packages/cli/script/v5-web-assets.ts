import { createHash } from "node:crypto"
import { realpath, lstat } from "node:fs/promises"
import path from "node:path"
import { collectFiles } from "./files"

export async function verifiedV5Assets() {
  const packageRoot = path.resolve(import.meta.dirname, "../../v5-web")
  const root = path.join(packageRoot, "assets")
  const manifest = await Bun.file(path.join(packageRoot, "provenance.json")).json()
  if (manifest.product !== "CatHorizon V5" || manifest.version !== (process.env.OPENCODE_VERSION ?? "0.10.4") || !Array.isArray(manifest.files))
    throw new Error("Missing or incompatible V5 web provenance; refusing source UI fallback")
  const actual = (await collectFiles(root)).map((file) => file.replaceAll(path.sep, "/")).sort()
  const expected = manifest.files.map((file: { path: string }) => file.path).sort()
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error("V5 web files differ from their provenance manifest")
  const canonical = await realpath(root)
  for (const file of manifest.files as Array<{ path: string; sha256: string; bytes: number }>) {
    if (path.isAbsolute(file.path) || file.path.split("/").some((part) => part === ".." || part === "." || !part))
      throw new Error(`Invalid V5 asset name: ${file.path}`)
    const target = path.resolve(root, file.path)
    if (!(await realpath(target)).startsWith(canonical + path.sep) || (await lstat(target)).isSymbolicLink())
      throw new Error(`V5 asset escapes the versioned tree: ${file.path}`)
    const bytes = await Bun.file(target).arrayBuffer()
    if (bytes.byteLength !== file.bytes || createHash("sha256").update(new Uint8Array(bytes)).digest("hex") !== file.sha256)
      throw new Error(`V5 asset checksum mismatch: ${file.path}`)
  }
  return { root, files: actual }
}

if (import.meta.main) {
  const verified = await verifiedV5Assets()
  const destination = process.argv[2]
  if (!destination) throw new Error("Pass a new output directory for the verified V5 web assets")
  const output = path.resolve(destination)
  if (await Bun.file(path.join(output, "index.html")).exists()) throw new Error("Refusing to replace an existing web output")
  for (const file of verified.files) await Bun.write(path.join(output, file), Bun.file(path.join(verified.root, file)))
  console.log(`CatHorizon V5 web: ${verified.files.length} verified assets in ${output}`)
}
