// Entry and exit splash banners for direct interactive mode scrollback.
//
// Both banners become immutable terminal history. Center the cat independently
// of the variable-width directory, title and session command.
import {
  BoxRenderable,
  TextAttributes,
  TextRenderable,
  StyledText,
  fg,
  type ScrollbackRenderContext,
  type ScrollbackSnapshot,
  type ScrollbackWriter,
} from "@opentui/core"
import { Locale } from "../util/locale"
import { stringWidth } from "../util/string-width"
import { catRows, centerLine, wordmark } from "../logo"
import { monoTruncate } from "./mono"
import type { RunSplashTheme } from "./theme"

const SPLASH_TITLE_LIMIT = 50
const SPLASH_TITLE_FALLBACK = "Untitled session"

type SplashInput = {
  title: string | undefined
  session_id: string
  mono?: boolean
}

type SplashWriterInput = SplashInput & {
  theme: RunSplashTheme
  showSession?: boolean
}

export type SplashMeta = {
  title: string
  session_id: string
}

function title(text: string | undefined, mono = false): string {
  if (!text) {
    return SPLASH_TITLE_FALLBACK
  }

  let value = ""
  let gap = false
  for (const char of text.trim()) {
    if (char === " " || char === "\n" || char === "\r" || char === "\t") {
      gap = true
      continue
    }

    if (gap && value.length > 0) {
      value += " "
    }

    value += char
    gap = false
  }

  if (!value) {
    return SPLASH_TITLE_FALLBACK
  }

  return mono ? monoTruncate(value, SPLASH_TITLE_LIMIT, true) : Locale.truncate(value, SPLASH_TITLE_LIMIT)
}

// Keep the animated header and its final scrollback snapshot the same height.
// Short terminals need the input and status rows more than the full icon.
export function splashArt(width: number, mono?: boolean, terminalHeight = 24) {
  return mono ? [] : catRows(width, Math.min(8, terminalHeight - 7)).map((row) => centerLine(row, width))
}

function banner(ctx: ScrollbackRenderContext, theme: RunSplashTheme, art: string[], bodyHeight: number): ScrollbackSnapshot {
  const width = Math.max(1, ctx.width)
  const height = 1 + art.length + bodyHeight
  const root = new BoxRenderable(ctx.renderContext, {
    width,
    height,
    paddingTop: 1,
    flexDirection: "column",
    overflow: "hidden",
  })
  if (art.length) {
    root.add(new TextRenderable(ctx.renderContext, {
      width, height: art.length, wrapMode: "none", fg: theme.right,
      content: art.join("\n"),
    }))
  }
  return { root, width, height, rowColumns: width, startOnNewLine: true, trailingNewline: false }
}

function buildExit(input: SplashWriterInput, ctx: ScrollbackRenderContext): ScrollbackSnapshot {
  const width = Math.max(1, ctx.width)
  const meta = splashMeta(input)
  const label = "Continue "
  const command = `cathorizon mini -s ${meta.session_id}`
  const wide = stringWidth(label + command) <= width
  const showSession = wide && input.showSession !== false
  const commandHeight = Math.ceil(stringWidth(command) / width)
  const snapshot = banner(ctx, input.theme, splashArt(width, input.mono), Number(showSession) + commandHeight)
  if (showSession) {
    const session = "Session  "
    const title = Locale.takeWidth(meta.title, width - stringWidth(session))
    snapshot.root.add(new TextRenderable(ctx.renderContext, {
      width, height: 1, wrapMode: "none",
      content: new StyledText([fg(input.theme.left)(session), fg(input.theme.right)(title)]),
    }))
  }
  snapshot.root.add(new TextRenderable(ctx.renderContext, {
    width, height: commandHeight, wrapMode: "char",
    content: new StyledText([fg(input.theme.left)(wide ? label : ""), fg(input.theme.right)(command)]),
    attributes: TextAttributes.BOLD,
  }))
  return snapshot
}

export function splashMeta(input: SplashInput): SplashMeta {
  return {
    title: title(input.title, input.mono),
    session_id: input.session_id,
  }
}

export function entrySplash(input: {
  version: string
  detail?: string
  mono?: boolean
  terminalHeight?: number
  theme: RunSplashTheme
}): ScrollbackWriter {
  return (ctx) => {
    const width = Math.max(1, ctx.width)
    const layout = entrySplashLayout({ ...input, width })
    const snapshot = banner(ctx, input.theme, splashArt(width, input.mono, input.terminalHeight), 1)
    const left = Math.floor((width - stringWidth(layout.label + layout.metadata)) / 2)
    snapshot.root.add(
      new TextRenderable(ctx.renderContext, {
        content: new StyledText([fg(input.theme.right)(layout.label), fg(input.theme.left)(layout.metadata)]),
        marginLeft: left,
        width: width - left,
        height: 1,
        wrapMode: "none",
      }),
    )
    return snapshot
  }
}

export function entrySplashLayout(input: { width: number; version: string; detail?: string; mono?: boolean }) {
  const detail = input.detail ?? ""
  const segments = detail.split(/[/\\]/).filter(Boolean)
  const leaf = segments.at(-1) ?? detail
  const separator = input.mono ? " - " : " · "
  const ellipsis = input.mono ? "..." : "…"
  const slash = detail.includes("\\") ? "\\" : "/"
  const paths = segments
    .slice(1)
    .map((_, index) => ellipsis + slash + segments.slice(index + 1).join(slash))
    .reverse()
    .filter((path) => stringWidth(path) < stringWidth(detail))
  const name = `${wordmark} mini`
  let layout = { label: Locale.takeWidth(name, input.width), version: "", path: "", metadata: "" }
  const stages = [
    { label: `${input.mono ? "[C]" : "▪"} ${name}` },
    ...(leaf ? [{ path: leaf }] : []),
    ...(input.version ? [{ version: input.version }] : []),
    ...paths.concat(detail ? [detail] : []).map((path) => ({ path })),
  ]
  // Stop at the first non-fitting stage instead of backfilling lower-priority metadata.
  for (const stage of stages) {
    const next = { ...layout, ...stage }
    const metadata = (next.version ? ` v${next.version}` : "") + (next.path ? separator + next.path : "")
    if (stringWidth(next.label + metadata) > input.width) break
    layout = { ...next, metadata }
  }
  return layout
}

export function exitSplash(input: SplashWriterInput): ScrollbackWriter {
  return (ctx) => buildExit(input, ctx)
}
