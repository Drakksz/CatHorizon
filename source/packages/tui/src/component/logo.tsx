import { TextAttributes } from "@opentui/core"
import { createElement, effect, insert, insertNode, setProp, useTerminalDimensions } from "@opentui/solid"
import { createMemo } from "solid-js"
import { useTheme } from "../context/theme"
import { catRows, centerLine, wordmark } from "../logo"
import { stringWidth } from "../util/string-width"

// Home and Stats center the box, not the ink. Keep its width even so that
// every even-width row (including the caption) shares the same center.
export function Logo() {
  const theme = useTheme()
  const dimensions = useTerminalDimensions()
  const layout = createMemo(() => {
    const { width, height } = dimensions()
    const columns = Math.max(0, Math.min(40, width - (height >= 38 ? 8 : 0)))
    const available = columns - (columns % 2)
    const caption = height >= 12 && available >= stringWidth(wordmark)
    const rows = catRows(available, height - 11 - Number(caption))
    return { width: available, rows: caption ? [...rows, wordmark] : rows }
  })

  // This module is loaded as TypeScript by the CLI's transformed-source loader.
  const box = createElement("box")
  const text = createElement("text")
  insertNode(box, text)
  setProp(text, "selectable", false)
  setProp(text, "wrapMode", "none")
  setProp(text, "attributes", TextAttributes.BOLD)
  effect(() => {
    setProp(box, "width", layout().width)
    setProp(box, "height", layout().rows.length)
    setProp(text, "fg", theme.text.base)
  })
  insert(text, () => layout().rows.map((row) => centerLine(row, layout().width)).join("\n"))
  return box
}
