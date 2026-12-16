import { catRows, centerLine, wordmark } from "../logo"
import { stringWidth } from "./string-width"

const reset = "\x1b[0m"
const bold = "\x1b[1m"
const dim = "\x1b[90m"

function banner(width: number) {
  const art = catRows(width, 8)
  const rows = width >= stringWidth(wordmark) ? [...art, wordmark] : art
  return rows.map((line) => centerLine(`${bold}${line}${reset}`, width))
}

export type SessionEpilogue = { readonly title: string; readonly sessionID?: string }

// Printed after the TUI closes.
export function epilogue(input: { readonly session?: SessionEpilogue; readonly updatedVersion?: string }, width = process.stdout.columns || 80) {
  if (!input.session && !input.updatedVersion) return
  const row = (label: string, value: string) => `  ${dim}${label.padEnd(10, " ")}${reset}${bold}${value}${reset}`
  return [
    ...banner(width),
    "",
    ...(input.updatedVersion
      ? [`  ${dim}Run ${reset}${bold}cathorizon${reset}${dim} to use ${reset}${bold}${input.updatedVersion}${reset}`, ""]
      : []),
    ...(input.session
      ? [row("Session", input.session.title), row("Continue", `cathorizon -s ${input.session.sessionID}`), ""]
      : []),
  ].join("\n")
}
