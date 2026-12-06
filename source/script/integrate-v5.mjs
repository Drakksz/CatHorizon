// Integrates verified stored source text. Recovered application modules are never executed here.
import fs from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import { execFileSync, spawnSync } from "node:child_process"
import { createRequire } from "node:module"

const root = path.resolve(import.meta.dirname, "..")
const project = path.dirname(root)
const recoveryRoot = path.join(project, "recovered/engine-sources")
const recovery = JSON.parse(fs.readFileSync(path.join(project, "analysis/engine-recovery.json"), "utf8"))
const comparison = JSON.parse(fs.readFileSync(path.join(root, ".cathorizon-build/v5-review/semantic-comparison.json"), "utf8"))
const semantic = new Map(comparison.map((item) => [item.path, item]))
const solidRoot = path.dirname(fs.realpathSync(path.join(root, "packages/tui/node_modules/@opentui/solid/package.json")))
const require = createRequire(path.join(solidRoot, "package.json"))
const parser = require("@babel/parser")
const directory = path.join(root, "packages/v5-recovery")
const review = path.join(root, ".cathorizon-build/v5-review/merge")
fs.mkdirSync(review, { recursive: true })
if (fs.existsSync(path.join(directory, "provenance.json"))) throw new Error("V5 integration already recorded; do not overwrite its provenance")
const hash = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex")
const normalized = (value) => value.replaceAll("\r\n", "\n")
const parse = (source, filename) => parser.parse(source, { sourceType: "module", plugins: ["typescript", "jsx", "importAttributes", "explicitResourceManagement"] })
const git = (...args) => execFileSync("git", ["-c", "core.safecrlf=false", ...args], { cwd: root, maxBuffer: 16 * 1024 * 1024 })
const brand = (value) => value.replace(/(?:https?:\/\/|github\.com\/)[^\s<>"']+|(?:GambiarraInfinite(?: V[45](?:\.\d+)?)?|Gambiarra Infinite(?: V[45](?:\.\d+)?)?|LarpCode)/g, (token) => /^(?:https?:|github\.)/.test(token) ? token : "CatHorizon").replace(/\bgambiarra (?=stats|usage|serve|auth|upgrade)/g, "cathorizon ")
function rebrandLiterals(text, filename) {
  const ast = parse(text, filename)
  const edits = []
  const visit = (node, parent) => {
    if (!node || typeof node !== "object") return
    if (node.type === "StringLiteral" || node.type === "TemplateElement") {
      const raw = text.slice(node.start, node.end)
      // Installation paths, imports, URLs and internal package/asset names retain their identity.
      const display = !/[\\/]/.test(raw) && !["ImportDeclaration", "ExportNamedDeclaration", "ExportAllDeclaration"].includes(parent?.type)
      if (display && /LarpCode|GambiarraInfinite|Gambiarra Infinite|\bgambiarra\b/.test(raw)) {
        let next = brand(raw)
        if (filename.startsWith("packages/cli/src/") && /^['"]gambiarra['"]$/.test(next)) next = next.replace("gambiarra", "cathorizon")
        if (next !== raw) edits.push({ start: node.start, end: node.end, text: next })
      }
    }
    for (const [key, value] of Object.entries(node)) {
      if (["loc", "extra", "comments", "leadingComments", "trailingComments", "innerComments"].includes(key)) continue
      if (Array.isArray(value)) value.forEach((child) => visit(child, node))
      else if (value && typeof value === "object") visit(value, node)
    }
  }
  visit(ast, undefined)
  return edits.sort((a, b) => b.start - a.start).reduce((out, edit) => out.slice(0, edit.start) + edit.text + out.slice(edit.end), text)
}
const changes = []
const excluded = []
const conflicts = []
for (const item of recovery.sources) {
  const relative = item.public_path
  if (!relative?.startsWith("packages/") || !["different", "absent_from_public_head"].includes(item.comparison.status)) continue
  if (item.source_representation !== "stored_source_text" || semantic.get(relative)?.equalAfterTrustedTransform) {
    excluded.push({ path: relative, representation: item.source_representation, reason: semantic.get(relative)?.equalAfterTrustedTransform ? "equivalent after trusted source transform" : "generated or transformed representation; adapt original source separately" })
    continue
  }
  if (relative.endsWith(".tsx")) throw new Error(`Refuse copying transformed TSX: ${relative}`)
  if (relative === "packages/tui/src/logo.ts") {
    excluded.push({ path: relative, representation: item.source_representation, reason: "Manually retain CatHorizon glyphs and adapt V5 wide layout" })
    continue
  }
  const bytes = fs.readFileSync(path.join(recoveryRoot, item.recovered_path))
  if (hash(bytes) !== item.output_sha256) throw new Error(`Recovered source hash mismatch: ${relative}`)
  const incoming = rebrandLiterals(normalized(bytes.toString("utf8")), relative)
  const destination = path.join(root, relative)
  const current = fs.existsSync(destination) ? normalized(fs.readFileSync(destination, "utf8")) : ""
  const isNew = item.comparison.status === "absent_from_public_head"
  if (isNew && current) throw new Error(`New recovered module collides with existing work: ${relative}`)
  let merged = incoming
  if (!isNew) {
    const base = normalized(git("show", `${recovery.public_comparison.commit}:${relative}`).toString())
    if (current !== base) {
      const prefix = path.join(review, relative.replaceAll("/", "__"))
      fs.writeFileSync(`${prefix}.current`, current)
      fs.writeFileSync(`${prefix}.base`, base)
      fs.writeFileSync(`${prefix}.v5`, incoming)
      const result = spawnSync("git", ["merge-file", "-p", `${prefix}.current`, `${prefix}.base`, `${prefix}.v5`], { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 })
      if (result.status !== 0) {
        fs.writeFileSync(`${prefix}.conflict`, result.stdout ?? "")
        conflicts.push(relative)
        continue
      }
      merged = result.stdout
    }
  }
  const ast = parse(merged, relative)
  changes.push({ path: relative, recoveredPath: item.recovered_path, moduleIndex: item.module_index, sourceMapOccurrence: item.sourcemap_occurrence_id, sourceMapExecutableOffset: item.sourcemap_executable_offset, recoveredSha256: item.output_sha256, beforeSha256Normalized: hash(current), integratedSha256: hash(merged), sourceRepresentation: item.source_representation, isNew, imports: ast.program.body.filter((node) => node.type === "ImportDeclaration").map((node) => node.source.value), topLevelKinds: ast.program.body.map((node) => node.type), text: merged })
}
// Validate the whole selected set before mutating any application source file.
if (conflicts.length) throw new Error(`Three-way merges require review: ${conflicts.join(", ")}`)
for (const change of changes) {
  const destination = path.join(root, change.path)
  fs.mkdirSync(path.dirname(destination), { recursive: true })
  fs.writeFileSync(destination, change.text)
  delete change.text
}
fs.mkdirSync(directory, { recursive: true })
fs.writeFileSync(path.join(directory, "provenance.json"), JSON.stringify({ product: "CatHorizon V5", productVersion: "5.0.0", baseCommit: recovery.public_comparison.commit, artifact: recovery.artifact, extractionEvidence: recovery.inventory_evidence_id, recoveryManifestSha256: hash(fs.readFileSync(path.join(project, "analysis/engine-recovery.json"))), sourceMapFidelity: "Stored texts; no claim to original frontend TSX or native source recovery", licenses: "Public source MIT remains applicable to the public source; recovered-only provenance is recorded without assigning a new license", changes, excluded }, null, 2) + "\n")
console.log(JSON.stringify({ integrated: changes.length, newModules: changes.filter((item) => item.isNew).length, existingModules: changes.filter((item) => !item.isNew).length, excluded: excluded.length, provenance: path.join(directory, "provenance.json") }, null, 2))
