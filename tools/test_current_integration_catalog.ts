// Static AST inspection only. Application modules are read, never imported.
import fs from "node:fs"
import path from "node:path"
import { createRequire } from "node:module"
import { documentationInspectionFixtures, inspectDocumentationBuild } from "./test_current_integration_docs"

const [reference, target, baseline, output] = process.argv.slice(2)
if (!reference || !target || !baseline || !output) throw new Error("Pass reference, target, baseline and output")
const workspaceRequire = createRequire(path.join(target, "package.json"))
const ts = workspaceRequire("typescript") as typeof import("typescript")
const assembly = JSON.parse(fs.readFileSync(path.join(reference, "current-recovery/assembly.json"), "utf8"))
const paths: string[] = assembly.files.map((row: any) => row.path).filter((name: string) =>
  name.startsWith("packages/core/src/plugin/provider/") && /\.[cm]?ts$/.test(name) ||
  ["packages/core/src/web-models/types.ts", "packages/core/src/gambiarra-image.ts", "packages/core/src/gambiarra-prompt-enhancer.ts"].includes(name),
)
type Entry = { kind: string; provider: string; id: string; line: number }
const literal = (node: any): string | undefined => {
  if (!node) return
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text
}
const nameOf = (node: any) => node && (ts.isIdentifier(node) || ts.isStringLiteral(node)) ? node.text : undefined
const unwrap = (node: any): any => node && (ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isParenthesizedExpression(node)) ? unwrap(node.expression) : node

function scan(root: string, relative: string) {
  const filename = path.join(root, relative)
  if (!fs.existsSync(filename)) return { missing: true, entries: [] as Entry[], dynamic_registrations: [] as any[], parse_errors: [] as any[] }
  const text = fs.readFileSync(filename, "utf8")
  const tree = ts.createSourceFile(filename, text, ts.ScriptTarget.Latest, true)
  const constants = new Map<string, string>()
  const entries: Entry[] = []
  const dynamic: any[] = []
  const line = (node: any) => tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1
  const props = (node: any) => new Map<string, any>(node.properties.filter(ts.isPropertyAssignment).map((p: any) => [nameOf(p.name), p.initializer]))
  const resolve = (node: any) => literal(unwrap(node)) ?? (node && ts.isIdentifier(node) ? constants.get(node.text) : undefined)
  function constant(node: any) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
      const value = literal(unwrap(node.initializer))
      if (value !== undefined) constants.set(node.name.text, value)
    }
    ts.forEachChild(node, constant)
  }
  constant(tree)
  function provider(node: any) {
    if (relative.includes("web-models/")) return "web-models"
    for (let parent = node.parent; parent; parent = parent.parent) {
      if (!ts.isObjectLiteralExpression(parent)) continue
      const record = props(parent)
      const id = resolve(record.get("id"))
      if (record.has("models") && id) return id
    }
    return constants.get("PROVIDER_ID") ?? relative.split("/").at(-1)!.replace(/\.ts$/, "")
  }
  function declaredModel(node: any) {
    for (let parent = node.parent; parent; parent = parent.parent) {
      if (ts.isPropertyAssignment(parent) && nameOf(parent.name) === "models") return true
      if (ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name) && /(?:^|_)(?:MODELS|MODEL_SPECS|MODEL_IDS)$/.test(parent.name.text)) return true
    }
    return false
  }
  function visit(node: any) {
    if (ts.isObjectLiteralExpression(node)) {
      const record = props(node)
      const id = resolve(record.get("id"))
      if (id && ["context", "output", "remoteModel"].some((key) => record.has(key)))
        entries.push({ kind: declaredModel(node) ? "declared_model_record" : "fallback_provider_record", provider: provider(node), id, line: line(node) })
      for (const key of ["model", "modelID", "modelId", "remoteModel"]) {
        const value = resolve(record.get(key))
        if (value) entries.push({ kind: key === "remoteModel" ? "remote_model_alias" : "request_model_literal", provider: provider(node), id: value, line: line(record.get(key)) })
      }
    }
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && /(?:^|_)(?:MODELS|MODEL_IDS)$/.test(node.name.text)) {
      const value = unwrap(node.initializer)
      if (value && ts.isArrayLiteralExpression(value)) for (const item of value.elements) {
        const id = resolve(item)
        if (id) entries.push({ kind: "model_array_literal", provider: provider(node), id, line: line(item) })
      }
    }
    if (ts.isCallExpression(node) && /(?:models\.(?:update|add)|Model\.ID\.make)$/.test(node.expression.getText(tree))) {
      const isID = node.expression.getText(tree).endsWith("ID.make")
      const id = resolve(node.arguments[isID ? 0 : 1])
      if (id) entries.push({ kind: "registration_literal", provider: isID ? provider(node) : resolve(node.arguments[0]) ?? provider(node), id, line: line(node) })
      else dynamic.push({ line: line(node), expression: node.getText(tree).slice(0, 160) })
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  const unique = new Map(entries.map((entry) => [`${entry.kind}\0${entry.provider}\0${entry.id}`, entry]))
  return {
    missing: false,
    entries: [...unique.values()].sort((a, b) => `${a.kind}/${a.provider}/${a.id}`.localeCompare(`${b.kind}/${b.provider}/${b.id}`)),
    dynamic_registrations: dynamic,
    parse_errors: ((tree as any).parseDiagnostics ?? []).map((error: any) => ({ start: error.start, code: error.code })),
  }
}
const files = [...new Set(paths)].sort().map((relative) => {
  const current = scan(reference, relative)
  const final = scan(target, relative)
  const old = scan(baseline, relative)
  const key = (entry: Entry) => `${entry.kind}\0${entry.provider}\0${entry.id}`
  const oldKeys = new Set(old.entries.map(key))
  const finalKeys = new Set(final.entries.map(key))
  return { path: relative, reference: current, target: final, baseline: old,
    missing_in_target: current.entries.filter((entry) => !finalKeys.has(key(entry))),
    added_since_scaffold: current.entries.filter((entry) => !oldKeys.has(key(entry))),
  }
})
const buildPath = path.join(target, "packages/cli/script/build.ts")
const buildText = fs.readFileSync(buildPath, "utf8")
const docsInspection = inspectDocumentationBuild(ts, buildText, buildPath)
const docsFixtures = documentationInspectionFixtures(ts)
fs.writeFileSync(output, JSON.stringify({
  schema_version: 1,
  scope: "Exact static model records, aliases, request literals and registration literals in recovered provider modules, Web Models, image and prompt-enhancer modules; no application import",
  parser_version: ts.version,
  static_audit: { documentation_build_inspection: docsInspection, documentation_inspection_fixtures: docsFixtures,
    documentation_gate_passed: docsFixtures.every((fixture) => fixture.passed) && docsInspection.parse_errors.length === 0 },
  limitations: ["Dynamic discovery results and computed IDs cannot be enumerated from source", "Request literals and aliases are reported separately from registered model records", "Module-local identifiers are preserved case-sensitively; no trimming, alias merging or provider guessing across modules"],
  files,
}, null, 2))
console.log(JSON.stringify({ files: files.length, missing: files.reduce((n, file) => n + file.missing_in_target.length, 0) }))
