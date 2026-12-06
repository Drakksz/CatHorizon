export const logo = {
  // V5's wide layout uses the fork's wordmark; narrower layouts retain their existing glyphs.
  wide: ["", "                 C A T H O R I Z O N", "                        V5", "", "", "", ""].map((line) => line.padEnd(90)),
  left: ["           ", "█▀▀ █▀█ ▀█▀", "█__ █▀█ _█_", "▀▀▀ ▀_▀ _▀_"],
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
