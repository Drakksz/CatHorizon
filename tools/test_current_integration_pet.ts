// Replay UI2's production pet dependency closure with disposable DOM and state.
// The Auto JB signal is a fixture; the pet and Solid/DOM runtimes are shipped code.
import fs from "node:fs"
import path from "node:path"
import { createRequire } from "node:module"
import { pathToFileURL } from "node:url"

export async function withPet(body: (fixture: any) => Promise<void>) {
  const project = path.resolve(import.meta.dir, "..")
  const assets = path.join(project, "source/packages/v5-web/assets/_assets")
  const dependencies = createRequire(fs.realpathSync(path.join(project, "source/packages/tui/node_modules/@opentui/solid/package.json")))
  const parser = dependencies("@babel/parser")
  const traverse = dependencies("@babel/traverse").default
  const generate = dependencies("@babel/generator").default
  const { Window } = await import(pathToFileURL(dependencies.resolve("happy-dom")).href)
  const window = new Window({ url: "http://127.0.0.1/" })
  const names = ["window", "document", "navigator", "HTMLElement", "SVGElement", "Element", "Node", "CustomEvent", "getComputedStyle"]
  const descriptors = new Map(names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]))
  let dispose: (() => void) | undefined
  try {
    for (const name of names) Object.defineProperty(globalThis, name, {
      configurable: true,
      value: name === "getComputedStyle" ? window.getComputedStyle.bind(window) : name === "window" ? window : window[name],
    })
    const componentFile = path.join(assets, "image-studio-C7X_PFT9.js")
    const ast = parser.parse(fs.readFileSync(componentFile, "utf8"), { sourceType: "module" })
    let scope: any
    traverse(ast, { Program(location: any) { scope = location.scope; location.stop() } })
    const selected = new Set<string>()
    const imports = new Set<string>()
    function include(name: string) {
      if (selected.has(name) || imports.has(name) || name === "v") return
      const binding = scope.getBinding(name)
      if (!binding) throw new Error(`Pet dependency missing: ${name}`)
      if (binding.path.isImportSpecifier()) { imports.add(name); return }
      selected.add(name)
      binding.path.traverse({ ReferencedIdentifier(location: any) {
        if (location.scope.getBinding(location.node.name)?.scope === scope) include(location.node.name)
      } })
    }
    include("ue")
    const statements: string[] = []
    for (const node of ast.program.body) {
      if (node.type === "ImportDeclaration") {
        const specifiers = node.specifiers.filter((specifier: any) => imports.has(specifier.local.name))
        if (!specifiers.length) continue
        if (!["./solid-DqNkeKnl.js", "./web-9Hb5TzXy.js"].includes(node.source.value))
          throw new Error(`Pet fixture refuses application import: ${node.source.value}`)
        const next = structuredClone(node)
        next.specifiers = specifiers
        next.source.value = pathToFileURL(path.resolve(assets, node.source.value)).href
        statements.push(generate(next).code)
      } else if (node.type === "FunctionDeclaration" && selected.has(node.id.name)) statements.push(generate(node).code)
      else if (node.type === "VariableDeclaration") {
        for (const declaration of node.declarations) if (selected.has(declaration.id.name))
          statements.push(`${node.kind} ${generate(declaration).code};`)
      }
    }
    statements.unshift(`import { C as createRoot, T as createSignal, f as batch } from ${JSON.stringify(pathToFileURL(path.join(assets, "solid-DqNkeKnl.js")).href)};`)
    statements.push("const [autoJB,setAutoJB]=createSignal(false); const v=()=>autoJB; export {ue as Pet,setAutoJB,createRoot,createSignal,batch};")
    const pet = await import("data:text/javascript;base64," + Buffer.from(statements.join("\n")).toString("base64"))
    let preference = { enabled: true, primary: "dog", secondary: "", duo: false, position: "right", scale: 1, glow: true }
    window.__CATHORIZON_STUDIO__ = { getState: () => ({ mascot: structuredClone(preference) }) }
    let node: any
    let setTyping: any
    let setWorking: any
    pet.createRoot((stop: () => void) => {
      dispose = stop
      const [typing, changeTyping] = pet.createSignal(false)
      const [working, changeWorking] = pet.createSignal(false)
      setTyping = (value: boolean) => pet.batch(() => changeTyping(value))
      setWorking = (value: boolean) => pet.batch(() => changeWorking(value))
      node = pet.Pet({ get typing() { return typing() }, get working() { return working() } })
      window.document.body.append(node)
    })
    const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0))
    await flush()
    await body({ node, flush, setTyping, setWorking,
      setAutoJB: (value: boolean) => pet.batch(() => pet.setAutoJB(value)),
      setPreference: (patch: any) => {
        preference = { ...preference, ...patch }
        window.dispatchEvent(new window.CustomEvent("cathorizon:pet-changed"))
      },
      dispose: () => { dispose?.(); dispose = undefined },
    })
  } finally {
    dispose?.()
    await window.happyDOM.close()
    for (const [name, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor)
      else Reflect.deleteProperty(globalThis, name)
    }
  }
}
