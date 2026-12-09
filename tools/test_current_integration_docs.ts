// Static inspection only. The TypeScript parser is supplied by the catalog auditor.
const stubText = "Scalar/Swagger UI assets are not bundled"

function syntax(ts: any, text: string, filename: string) {
  const tree = ts.createSourceFile(filename, text, ts.ScriptTarget.Latest, true)
  const declarations = new Map<string, any[]>()
  const unwrap = (node: any): any => node && (ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isParenthesizedExpression(node)) ? unwrap(node.expression) : node
  function collect(node: any) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
      declarations.set(node.name.text, [...(declarations.get(node.name.text) ?? []), node])
    }
    ts.forEachChild(node, collect)
  }
  collect(tree)
  function resolve(input: any, seen = new Set<string>()): any {
    const node = unwrap(input)
    if (!node || !ts.isIdentifier(node)) return node
    const choices = declarations.get(node.text)
    if (seen.has(node.text) || choices?.length !== 1) return node
    return resolve(choices[0].initializer, new Set([...seen, node.text]))
  }
  function strings(input: any): string[] {
    const node = resolve(input)
    if (!node) return []
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [node.text]
    if (ts.isConditionalExpression(node)) return [...strings(node.whenTrue), ...strings(node.whenFalse)]
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
      return strings(node.left).flatMap((left) => strings(node.right).map((right) => left + right))
    }
    return []
  }
  const name = (node: any) => node && (ts.isIdentifier(node) || ts.isStringLiteral(node)) ? node.text : undefined
  const line = (node: any) => tree.getLineAndCharacterOfPosition(node.getStart(tree)).line + 1
  return { tree, resolve, strings, name, line }
}

export function inspectDocumentationExports(ts: any, text: string, filename = "asset.js") {
  const source = syntax(ts, text, filename)
  const exports: Array<{ name: string; line: number; static_values: number; contains_stub: boolean }> = []
  const record = (name: string, node: any) => {
    if (name !== "css" && name !== "javascript") return
    const values = source.strings(node)
    exports.push({ name, line: source.line(node), static_values: values.length, contains_stub: values.some((value) => value.includes(stubText)) })
  }
  for (const statement of source.tree.statements) {
    if (ts.isVariableStatement(statement) && statement.modifiers?.some((modifier: any) => modifier.kind === ts.SyntaxKind.ExportKeyword)) {
      for (const declaration of statement.declarationList.declarations) {
        const name = source.name(declaration.name)
        if (name && declaration.initializer) record(name, declaration.initializer)
      }
    }
    if (ts.isExportDeclaration(statement) && statement.exportClause && ts.isNamedExports(statement.exportClause) && !statement.moduleSpecifier) {
      for (const item of statement.exportClause.elements) record(item.name.text, item.propertyName ?? item.name)
    }
  }
  return {
    parse_errors: (source.tree.parseDiagnostics ?? []).map((error: any) => ({ code: error.code, start: error.start })),
    exports,
    has_css_and_javascript_exports: ["css", "javascript"].every((name) => exports.some((entry) => entry.name === name)),
    contains_exported_stub: exports.some((entry) => entry.contains_stub),
  }
}

export function inspectDocumentationBuild(ts: any, text: string, filename = "build.ts") {
  const source = syntax(ts, text, filename)
  const outputs: Array<{ line: number; origin: string; static_values: number; stub_exports: string[] }> = []
  const unresolved: number[] = []
  const inspectContents = (node: any, origin: string) => {
    const values = source.strings(node)
    if (!values.length) unresolved.push(source.line(node))
    const stubs = values.flatMap((value) => inspectDocumentationExports(ts, value).exports.filter((entry) => entry.contains_stub).map((entry) => entry.name))
    outputs.push({ line: source.line(node), origin, static_values: values.length, stub_exports: [...new Set(stubs)] })
  }
  function inspectResult(input: any, assignments: any[]) {
    const raw = source.resolve(input)
    if (!raw) return
    if (ts.isConditionalExpression(raw)) {
      inspectResult(raw.whenTrue, assignments)
      inspectResult(raw.whenFalse, assignments)
    }
    if (ts.isObjectLiteralExpression(raw)) {
      for (const property of raw.properties) {
        if (ts.isPropertyAssignment(property) && source.name(property.name) === "contents") inspectContents(property.initializer, "returned_contents_property")
        if (ts.isShorthandPropertyAssignment(property) && property.name.text === "contents") inspectContents(property.name, "returned_contents_shorthand")
      }
    }
    const resultName = input && ts.isIdentifier(input) ? input.text : undefined
    for (const assignment of assignments) {
      if (resultName && assignment.receiver === resultName) inspectContents(assignment.value, "returned_contents_assignment")
    }
  }
  function visit(node: any) {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === "onLoad") {
      const callback = source.resolve(node.arguments[1])
      if (callback && (ts.isArrowFunction(callback) || ts.isFunctionExpression(callback))) {
        const results: any[] = []
        const assignments: any[] = []
        function body(input: any) {
          if (input !== callback.body && (ts.isArrowFunction(input) || ts.isFunctionExpression(input) || ts.isFunctionDeclaration(input))) return
          if (ts.isReturnStatement(input) && input.expression) results.push(input.expression)
          if (ts.isBinaryExpression(input) && input.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isPropertyAccessExpression(input.left) && input.left.name.text === "contents" && ts.isIdentifier(input.left.expression)) {
            assignments.push({ receiver: input.left.expression.text, value: input.right })
          }
          ts.forEachChild(input, body)
        }
        if (ts.isBlock(callback.body)) body(callback.body)
        else results.push(callback.body)
        for (const result of results) inspectResult(source.resolve(result) === result ? result : result, assignments)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(source.tree)
  let sizeGuard = false
  let stubRefusalGuard = false
  let recordsDocumentationInput = false
  let completeInputRecord = false
  const walk = (node: any, predicate: (candidate: any) => boolean): boolean => {
    if (predicate(node)) return true
    let found = false
    ts.forEachChild(node, (child: any) => {
      if (!found && walk(child, predicate)) found = true
    })
    return found
  }
  const isThrowingIf = (node: any) => ts.isIfStatement(node) && walk(node.thenStatement, (child) => ts.isThrowStatement(child))
  const underOnLoad = (node: any) => {
    for (let parent = node.parent; parent; parent = parent.parent) {
      if (ts.isCallExpression(parent) && ts.isPropertyAccessExpression(parent.expression) && parent.expression.name.text === "onLoad") return true
    }
    return false
  }
  const hasByteLengthLimit = (condition: any) => walk(condition, (node) =>
    ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.LessThanToken &&
    ts.isPropertyAccessExpression(node.left) && node.left.name.text === "length" &&
    ts.isNumericLiteral(node.right) && Number(node.right.text) <= 1_000_000)
  const hasStubRefusal = (condition: any) => walk(condition, (node) => {
    if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression) || node.expression.name.text !== "includes") return false
    const receiver = node.expression.expression
    const receiverIsBytes = ts.isCallExpression(receiver) && receiver.expression.getText(source.tree) === "Buffer.from" &&
      ts.isIdentifier(receiver.arguments[0]) && receiver.arguments[0].text === "bytes"
    const argumentContainsMarker = walk(node.arguments[0], (child) =>
      ts.isCallExpression(child) && child.expression.getText(source.tree) === "Buffer.from" &&
      source.strings(child.arguments[0]).includes(stubText))
    return receiverIsBytes && argumentContainsMarker
  })
  const conditionHasNamedCompletenessGuard = (condition: any) => {
    const found = new Set<string>()
    walk(condition, (node) => {
      if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression) || node.expression.name.text !== "has") return false
      if (node.expression.expression.getText(source.tree) !== "documentationInputs") return false
      const value = source.strings(node.arguments[0])[0]
      if (value === "httpApiScalar.js" || value === "httpApiSwagger.js") found.add(value)
      return false
    })
    return found.has("httpApiScalar.js") && found.has("httpApiSwagger.js")
  }
  function inspectGuards(node: any) {
    if (isThrowingIf(node)) {
      if (underOnLoad(node) && hasByteLengthLimit(node.expression) && hasStubRefusal(node.expression)) {
        sizeGuard = true
        stubRefusalGuard = true
      }
      if (conditionHasNamedCompletenessGuard(node.expression)) completeInputRecord = true
    }
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === "set" && node.expression.expression.getText(source.tree) === "documentationInputs" &&
        ts.isCallExpression(node.arguments[0]) && node.arguments[0].expression.getText(source.tree) === "path.basename" &&
        ts.isIdentifier(node.arguments[1])) recordsDocumentationInput = true
    ts.forEachChild(node, inspectGuards)
  }
  inspectGuards(source.tree)
  return {
    method: "TypeScript AST: only contents in returned onLoad results and their assignments, followed by exported css/javascript payloads",
    stub_marker_present_in_source: text.includes(stubText),
    contains_emitted_stub: outputs.some((entry) => entry.stub_exports.length > 0),
    outputs,
    integrity_guards: { minimum_asset_size_and_stub_rejection_same_onload_guard: sizeGuard && stubRefusalGuard,
      record_documentation_basename: recordsDocumentationInput, require_both_complete_documentation_assets: completeInputRecord },
    unresolved_contents_lines: [...new Set(unresolved)],
    parse_errors: (source.tree.parseDiagnostics ?? []).map((error: any) => ({ code: error.code, start: error.start })),
    limitation: "Dynamic generated contents are reported unresolved; static source inspection does not prove final bundler output",
  }
}

export function documentationInspectionFixtures(ts: any) {
  const stub = 'export const css = ""; export const javascript = ' + JSON.stringify(`document.body.textContent = "${stubText}"`)
  const cases = [
    { id: "DOC01", text: `build.onLoad({filter:/httpApi/}, async ({path}) => { const bytes = readFile(path); if (bytes.includes(${JSON.stringify(stubText)})) throw Error("Stub refused"); })`, expected: false },
    { id: "DOC02", text: `build.onLoad({filter:/httpApi/}, () => ({contents:${JSON.stringify(stub)},loader:"js"}))`, expected: true },
    { id: "DOC03", text: `const replacement = ${JSON.stringify(stub)}; build.onLoad({filter:/httpApi/}, () => { const result = {contents:replacement,loader:"js"}; return result })`, expected: true },
    { id: "DOC04", text: `const replacement = ${JSON.stringify(stub)}; build.onLoad({filter:/httpApi/}, () => { const result = {loader:"js"}; result.contents = replacement; return result })`, expected: true },
    { id: "DOC05", text: `// ${stubText}\nbuild.onLoad({filter:/httpApi/}, () => ({contents:'export const css="full css"; export const javascript="full application"',loader:"js"}))`, expected: false },
  ]
  const results = cases.map((fixture) => ({ id: fixture.id, passed: inspectDocumentationBuild(ts, fixture.text).contains_emitted_stub === fixture.expected }))
  const aliases = `const script=${JSON.stringify(stubText)}; const style=""; export {script as javascript,style as css}`
  results.push({ id: "DOC06", passed: inspectDocumentationExports(ts, aliases).contains_exported_stub })
  const guardedAssets = `const documentationInputs=new Map(); build.onLoad({filter:/httpApi/},async args=>{ const bytes=await readFile(args.path); if(bytes.length<1000000||Buffer.from(bytes).includes(Buffer.from(${JSON.stringify(stubText)}))) throw Error("incomplete"); documentationInputs.set(path.basename(relative),record); }); if(!documentationInputs.has("httpApiScalar.js")||!documentationInputs.has("httpApiSwagger.js")) throw Error("missing")`
  const guards = inspectDocumentationBuild(ts, guardedAssets).integrity_guards
  results.push({ id: "DOC07_GUARDS", passed: Object.values(guards).every(Boolean) })
  return results
}
