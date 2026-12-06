// One-time source reconstruction from immutable recovered assets, without evaluating them.
import fs from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import { createRequire } from "node:module"

const root = path.resolve(import.meta.dirname, "..")
const project = path.dirname(root)
const recovery = JSON.parse(fs.readFileSync(path.join(project, "analysis/engine-recovery.json"), "utf8"))
const recovered = path.join(project, "recovered/engine-sources")
const destination = path.join(root, "packages/v5-web")
if (fs.existsSync(destination)) {
  if (!process.argv.includes("--refresh-owned")) throw new Error("V5 web destination already exists; review its manifest before rebuilding it")
  const previous = JSON.parse(fs.readFileSync(path.join(destination, "provenance.json"), "utf8"))
  for (const file of previous.files) {
    const current = fs.readFileSync(path.join(destination, "assets", file.path))
    if (crypto.createHash("sha256").update(current).digest("hex") !== file.sha256) throw new Error(`Existing web asset has unrecorded changes: ${file.path}`)
  }
}
const solidRoot = path.dirname(fs.realpathSync(path.join(root, "packages/tui/node_modules/@opentui/solid/package.json")))
const require = createRequire(path.join(solidRoot, "package.json"))
const parser = require("@babel/parser")
const generate = require("@babel/generator").default
const digest = (buffer) => crypto.createHash("sha256").update(buffer).digest("hex")
const rename = (value) => value.replace(/(?:https?:\/\/|github\.com\/)[^\s<>"']+|(?:GambiarraInfinite|Gambiarra Infinite)(?: V[45](?:\.\d+)?)?|LarpCode/g, (token) => /^(?:https?:|github\.)/.test(token) ? token : "CatHorizon")
function displayStrings(ast) {
  let changed = 0
  const visit = (node, parent) => {
    if (!node || typeof node !== "object") return
    if (node.type === "StringLiteral" && typeof node.value === "string") {
      // Paths, origins, package names, protocol tokens and module imports retain their real values.
      if (node.value !== " / LarpCode" && !/^[A-Za-z]:[\\/]/.test(node.value) && !["ImportDeclaration", "ExportNamedDeclaration", "ExportAllDeclaration"].includes(parent?.type)) {
        const value = rename(node.value)
        if (value !== node.value) {
          node.value = value
          delete node.extra
          changed++
        }
      }
    } else if (node.type === "TemplateElement" && node.value.raw !== " / LarpCode" && !/^[A-Za-z]:[\\/]/.test(node.value.raw)) {
      const value = rename(node.value.raw)
      if (value !== node.value.raw) {
        node.value.raw = value
        if (node.value.cooked !== null) node.value.cooked = rename(node.value.cooked)
        changed++
      }
    }
    for (const [key, value] of Object.entries(node)) {
      if (["loc", "extra", "comments", "leadingComments", "trailingComments", "innerComments"].includes(key)) continue
      if (Array.isArray(value)) value.forEach((child) => visit(child, node))
      else if (value && typeof value === "object") visit(value, node)
    }
  }
  visit(ast)
  return changed
}
const files = []
for (const entry of recovery.nested_app_archive.files) {
  const relative = entry.path.replace(/^web-assets\//, "")
  if (relative === entry.path || relative.includes("..") || path.isAbsolute(relative)) throw new Error(`Invalid asset path: ${entry.path}`)
  const input = fs.readFileSync(path.join(recovered, entry.path))
  if (digest(input) !== entry.output_sha256) throw new Error(`Asset source mismatch: ${entry.path}`)
  let output = input
  let transformation = "byte-preserved recovered asset"
  let replacements = 0
  if (relative.endsWith(".js")) {
    const ast = parser.parse(input.toString("utf8"), { sourceType: "unambiguous", plugins: ["importAttributes", "explicitResourceManagement"] })
    replacements = displayStrings(ast)
    output = Buffer.from(generate(ast, { comments: true, compact: false, minified: false, jsescOption: { minimal: true } }).code + "\n")
    transformation = "Readable generated JavaScript; display literals renamed; no original TSX recovered"
  } else if (relative === "index.html") {
    output = Buffer.from(input.toString("utf8").replace(/(<title\b[^>]*>)[^<]*(<\/title>)/, "$1CatHorizon$2"))
    transformation = "Recovered HTML with product title renamed"
  } else if (relative.endsWith(".webmanifest")) {
    const manifest = JSON.parse(input.toString("utf8"))
    manifest.name = "CatHorizon"
    manifest.short_name = "CatHorizon"
    output = Buffer.from(JSON.stringify(manifest, null, 2) + "\n")
    transformation = "Recovered manifest with display names renamed"
  }
  const target = path.join(destination, "assets", relative)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, output)
  files.push({ path: relative, sourcePath: entry.path, sourceSha256: entry.output_sha256, compressedSourceSha256: entry.compressed_sha256, compressedOffset: entry.compressed_offset_in_archive, sha256: digest(output), bytes: output.length, transformation, displayReplacements: replacements })
}
fs.writeFileSync(path.join(destination, "provenance.json"), JSON.stringify({ product: "CatHorizon V5", version: "5.0.0", representation: "Reconstructed deployment assets with readable generated JavaScript; original frontend TSX and sourcemaps unavailable", artifact: recovery.artifact, archiveModule: recovery.nested_app_archive.module_index, archiveSha256: recovery.nested_app_archive.archive_sha256, extractionEvidence: recovery.inventory_evidence_id, files }, null, 2) + "\n")
fs.writeFileSync(path.join(destination, "README.md"), "# CatHorizon V5 web variant\n\nThese versioned assets reconstruct the V5 web interface from its stored deployment files. JavaScript is formatted and display names are rebranded; imports, backend routes, storage identifiers and service URLs are preserved. These files are generated JavaScript, not recovered original TSX. `provenance.json` records source and output hashes for every asset. The executable and native runtime are not included.\n\nThe CLI builder selects this variant with `--web-assets=v5`. It validates the complete manifest before embedding the files. Building from this source distribution requires no access to `recovered/engine-sources`. The ordinary frontend sources remain under `packages/app`.\n\nThe public source's MIT license and existing third-party notices remain unchanged. Recovered-only code provenance does not imply a recovered license grant for every original component.\n")
console.log(JSON.stringify({ files: files.length, bytes: files.reduce((total, entry) => total + entry.bytes, 0), displayReplacements: files.reduce((total, entry) => total + entry.displayReplacements, 0), destination }, null, 2))
