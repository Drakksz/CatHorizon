import fs from "node:fs"
import path from "node:path"

/** Select an additional config source without moving CatHorizon data or write targets. */
export function inheritOpenCodeConfig(env: NodeJS.ProcessEnv = process.env) {
  if (env.CATHORIZON_IMPORT_OPENCODE === "0" || env.OPENCODE_CONFIG) return
  const root = env.CATHORIZON_PROFILE_ROOT ?? (env.XDG_DATA_HOME
    ? path.dirname(env.XDG_DATA_HOME)
    : env.LOCALAPPDATA ? path.join(env.LOCALAPPDATA, "CatHorizon") : undefined)
  let configured = env.CATHORIZON_OPENCODE_CONFIG
  if (!configured && root) {
    const settings = path.join(root, "integrations.json")
    if (fs.existsSync(settings)) {
      const value = JSON.parse(fs.readFileSync(settings, "utf8").replace(/^\uFEFF/, ""))
      if (typeof value?.opencodeConfigFile === "string") configured = value.opencodeConfigFile
    }
  }
  if (!configured) return
  if (!path.isAbsolute(configured) || !/\.jsonc?$/i.test(configured) || !fs.statSync(configured).isFile())
    throw new Error("CatHorizon: the imported OpenCode configuration must be an existing absolute JSON/JSONC file")
  // The canonical loader parses JSONC, resolves relative references at the
  // original file, and watches it. Config.update still writes to our own global.
  env.OPENCODE_CONFIG = configured
  env.CATHORIZON_INHERITED_CONFIG = configured
  return configured
}

/** Only the inherited source sits below editable CatHorizon global settings. */
export function isInheritedOpenCodeConfig(file: string | undefined, env: NodeJS.ProcessEnv = process.env) {
  return Boolean(file && env.CATHORIZON_INHERITED_CONFIG &&
    path.resolve(file) === path.resolve(env.CATHORIZON_INHERITED_CONFIG))
}

inheritOpenCodeConfig()
