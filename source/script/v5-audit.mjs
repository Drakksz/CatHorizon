// Static comparison only. This script never imports the recovered application.
import fs from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import { execFileSync } from "node:child_process"
import { createRequire } from "node:module"
import { pathToFileURL } from "node:url"

const root = path.resolve(import.meta.dirname, "..")
const project = path.dirname(root)
const report = JSON.parse(fs.readFileSync(path.join(project, "analysis/engine-recovery.json"), "utf8"))
const solidRoot = path.dirname(fs.realpathSync(path.join(root, "packages/tui/node_modules/@opentui/solid/package.json")))
const require = createRequire(path.join(solidRoot, "package.json"))
const babel = require("@babel/core")
const generate = require("@babel/generator").default
const { transformSolidSource } = await import(pathToFileURL(path.join(solidRoot, "scripts/solid-transform.js")))
const directory = path.join(root, ".cathorizon-build/v5-review")
fs.mkdirSync(directory, { recursive: true })
const ignored = new Set(["start", "end", "loc", "extra", "leadingComments", "trailingComments", "innerComments", "comments", "tokens", "errors"])
const clean = (node) => {
  if (Array.isArray(node)) return node.map(clean)
  if (!node || typeof node !== "object") return node
  return Object.fromEntries(Object.keys(node).sort().filter((key) => !ignored.has(key)).map((key) => [key, clean(node[key])]))
}
const parse = (text, filename) => babel.parseSync(text, { filename, configFile: false, babelrc: false, parserOpts: { sourceType: "module", plugins: ["typescript", "jsx", "importAttributes", "explicitResourceManagement"] } })
const digest = (value) => crypto.createHash("sha256").update(value).digest("hex")
const records = []
for (const item of report.sources) {
  if (!item.public_path?.startsWith("packages/") || item.comparison.status !== "different") continue
  const file = path.join(project, "recovered/engine-sources", item.recovered_path)
  const bytes = fs.readFileSync(file)
  if (digest(bytes) !== item.output_sha256) throw new Error(`Recovery hash mismatch: ${item.public_path}`)
  const original = execFileSync("git", ["show", `${report.public_comparison.commit}:${item.public_path}`], { cwd: root, maxBuffer: 8 * 1024 * 1024 }).toString()
  const transformed = item.public_path.endsWith(".tsx") ? await transformSolidSource(original, { filename: path.join(root, item.public_path), moduleName: "@opentui/solid" }) : original
  const left = parse(transformed, item.public_path)
  const right = parse(bytes.toString(), item.public_path)
  const equal = digest(JSON.stringify(clean(left))) === digest(JSON.stringify(clean(right)))
  const record = { path: item.public_path, representation: item.source_representation, equalAfterTrustedTransform: equal }
  if (!equal && item.public_path.endsWith(".tsx")) {
    const prefix = path.join(directory, item.public_path.replaceAll("/", "__"))
    fs.writeFileSync(`${prefix}.public.js`, generate(left, { comments: false }).code)
    fs.writeFileSync(`${prefix}.v5.js`, generate(right, { comments: false }).code)
  }
  records.push(record)
}
fs.writeFileSync(path.join(directory, "semantic-comparison.json"), JSON.stringify(records, null, 2))
console.log(JSON.stringify({ compared: records.length, equivalent: records.filter((r) => r.equalAfterTrustedTransform).length, tsxDifferences: records.filter((r) => r.path.endsWith(".tsx") && !r.equalAfterTrustedTransform), generatedBindingsExcluded: records.filter((r) => r.representation === "build_plugin_replacement_source").map((r) => r.path) }, null, 2))
