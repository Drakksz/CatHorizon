export const APP_NAME = "CatHorizon"

/** Applies the fork's display name to bundled UI copy, never to user or model content. */
export function brandCopy(source: string) {
  return source.replace(
    /(?:https?:\/\/|github\.com\/)[^\s<>"']+|\{\{[^{}]*\}\}|LarpCode Go|LarpCode|GambiarraInfinite/g,
    (token) => {
      if (token === "LarpCode Go") return `${APP_NAME} Go`
      if (token === "LarpCode" || token === "GambiarraInfinite") return APP_NAME
      return token
    },
  )
}

export function brandDictionary<Dictionary extends Record<string, string>>(dictionary: Dictionary) {
  // SAFETY: mapping values preserves every original dictionary key and leaves all values as strings.
  return Object.fromEntries(Object.entries(dictionary).map(([key, value]) => [key, brandCopy(value)])) as Record<
    keyof Dictionary,
    string
  >
}
