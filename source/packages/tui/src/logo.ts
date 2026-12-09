/**
 * The CatHorizon wordmark, drawn in block cells so it renders crisply
 * on any terminal that supports Unicode block elements.
 *
 * `wide` is the full 90-column CatHorizon cat art, used whenever the
 * terminal is at least 90 columns wide. Every row is padded to exactly 90
 * columns so the renderer keeps every line aligned without wrapping.
 *
 * `left` and `right` are drawn side by side on narrower terminals (< 90 cols):
 * `left` paints `CAT` in the muted foreground and `right` paints `HORIZON` in
 * the base foreground and bold.
 */
export const logo = {
  /** Drawn as one wordmark when the terminal is wide enough for the full 90-col row. */
  wide: [
    "                            /\\_/\\",
    "                           ( o.o )",
    "                            > ^ <",
    "",
    "                      C A T H O R I Z O N",
    "",
    "",
  ].map((line) => line.padEnd(90)),
  left: [
    "           ",
    "█▀▀ █▀█ ▀█▀",
    "█__ █▀█ _█_",
    "▀▀▀ ▀_▀ _▀_",
  ],
  right: [
    "                           ",
    "█_█ █▀█ █▀▄ _█_ ▀▀█ █▀█ █▀▄",
    "█▀█ █_█ █▀▄ _█_ _█_ █_█ █_█",
    "▀_▀ ▀▀▀ ▀_▀ ▀▀▀ ▀▀▀ ▀▀▀ ▀_▀",
  ],
}

export const go = {
  left: ["    ", "█▀▀▀", "█_^█", "▀▀▀▀"],
  right: ["    ", "█▀▀█", "█__█", "▀▀▀▀"],
}
