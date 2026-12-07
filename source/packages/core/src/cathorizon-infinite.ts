export * as CathorizonInfinite from "./cathorizon-infinite.js"

export const predefinedProviderIDs: ReadonlySet<string> = new Set([
  "opencode",
  "pollinations",
  "beaverai",
  "ovhcloud",
  "kilo-free",
  "vireonix",
  "jarvisclaw",
  "apisfreellm",
  "miklium",
])

/** Provider identity alone grants the existing built-in context behavior. */
export function isPredefinedProvider(providerID: string): boolean {
  return predefinedProviderIDs.has(providerID.toLowerCase())
}
