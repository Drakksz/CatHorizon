// Copies only verified text resources to their existing legitimate source paths.
import fs from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import { execFileSync } from "node:child_process"

const root = path.resolve(import.meta.dirname, "..")
const project = path.dirname(root)
const recovery = JSON.parse(fs.readFileSync(path.join(project, "analysis/engine-recovery.json"), "utf8"))
const files = execFileSync("git", ["ls-files", "packages"], { cwd: root }).toString().trim().split(/\r?\n/)
const hash = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex")
const records = []
for (const item of recovery.resources) {
  if (item.representation !== "stored_resource" || !/\.(?:txt|md)$/.test(item.path)) continue
  const filename = path.basename(item.path).replace(/-[a-z0-9]{8}(\.(?:txt|md))$/, "$1")
  const matches = files.filter((file) => path.basename(file) === filename)
  if (matches.length !== 1) throw new Error(`Ambiguous text resource mapping: ${item.path}`)
  const target = matches[0]
  const input = fs.readFileSync(path.join(project, "recovered/engine-sources", item.path))
  if (hash(input) !== item.sha256) throw new Error(`Text resource hash mismatch: ${item.path}`)
  const before = fs.readFileSync(path.join(root, target))
  const equal = before.toString().replaceAll("\r\n", "\n") === input.toString().replaceAll("\r\n", "\n")
  if (!equal) {
    const changed = execFileSync("git", ["diff", "--name-only", "--", target], { cwd: root }).toString().trim()
    if (changed) throw new Error(`Text resource conflicts with existing local work: ${target}`)
    fs.writeFileSync(path.join(root, target), input)
  }
  records.push({ path: target, recoveredPath: item.path, moduleIndex: item.module_index, artifactOffset: item.artifact_offset, sourceSha256: item.sha256, beforeSha256: hash(before), sha256: hash(fs.readFileSync(path.join(root, target))), action: equal ? "preserved equivalent existing source text" : "integrated exact recovered text" })
}
fs.writeFileSync(path.join(root, "packages/v5-recovery/resources.json"), JSON.stringify({ resources: records, binaryResourcesCopied: false, licenseReassigned: false }, null, 2) + "\n")
console.log(JSON.stringify({ verified: records.length, imported: records.filter((item) => item.action.startsWith("integrated")).map((item) => item.path) }, null, 2))
