import { stringWidth } from "./util/string-width"

// Pixel reductions of assets/cathorizon-cat.png. Two pixels per cell keep
// the ears, sunglasses, paws and horizon diamond square in a terminal.
// Store just the ink bounds; the surrounding surface owns the alignment.
const large = [
  "█▄▄        ▄▄█",
  "▄█ ▀█▄▄▄▄▄▄█▀ █▄",
  "██▄▄▄██████▄▄▄██",
  "█▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀█",
  "▄██ ▀▄  ▄██▄  ▀▄ ██▄",
  "▄████▄ ▀▄█▀▀█▄▀ ▄████▄",
  "▄█▄▄███▀████▀███▄▄█▄",
  "▄██▀█▀██▄▀██████▀▄██▀█▀██▄",
  "█▀▀ ▀ ▀▀▄█▀▀  ▀▀█▄▀▀ ▀ ▀▀█",
  "▄█▀  ▄▄███▀ ▄▄▄▄▄▄ ▀███▄▄  ▀█▄",
  "▀█▄ ▀▀█████ ▄  ▀▀  ▄ █████▀▀ ▄█▀",
  "▀█▄   ▀▀██▄▄█▄▄█▄▄██▀▀   ▄█▀",
  "▀▀████▀▀",
]

const medium = [
  "█▄▄    ▄▄█",
  "█▀ ██████ ▀█",
  "█▀▀▀▀▀▀▀▀▀▀█",
  "██ ▀▄ ██ ▀▄ ██",
  "▀████▀█▄▄█▀████▀",
  "▄▀▀ ▀▄▄▀▀▀▀▄▄▀ ▀▀▄",
  "▀▄  ▀██ ▀▀▄▄ ██▀  ▄▀",
  "▀▀██▀▀",
]

const small = ["█▄    ▄█", "▄█▄████▄█▄", "▄█ ▄ ██ ▄ █▄", "▄██▀▄▄▀██▄", "▄▀ █ ▄▄ █ ▀▄", "▀██▀"]
const tiny = ["█▄  ▄█", "█▀▀▀▀▀▀█", "▀█▄▀▀▄█▀", "▀██▀"]

export const wordmark = "CatHorizon"

export function centerLine(text: string, width: number) {
  return " ".repeat(Math.max(0, Math.floor((width - stringWidth(text)) / 2))) + text
}

export function catRows(width: number, height: number) {
  return [large, medium, small, tiny].find(
    (rows) => rows.length <= height && rows.every((row) => stringWidth(row) <= width),
  ) ?? []
}

// The CLI update footer has a fixed four-column slot, separate from Home.
export const go = {
  left: ["    ", "█▀▀▀", "█_^█", "▀▀▀▀"],
  right: ["    ", "█▄▄█", "█▀▀█", " ▀▀ "],
}
