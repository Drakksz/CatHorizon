import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import net from "node:net"
import {
  TOR_EXCLUDE_MAX,
  applyExcludedTorExits,
  clearExcludedTorExits,
  getExcludedTorExits,
  parseTorControlReply,
  recordSpentTorExit,
  resetExcludedTorExitsMemory,
  sendControlCommands,
  validateIpv4,
  type ControlSender,
} from "../src/larpcode-tor.js"

beforeEach(() => {
  resetExcludedTorExitsMemory(new Date("2026-12-08T10:00:00Z"))
})

afterEach(() => {
  resetExcludedTorExitsMemory()
})

describe("larpcode-tor control protocol & in-memory exit exclusion", () => {
  test("parses single-line, multi-line continuation (250-), data blocks (250+), and error replies", () => {
    // Single-line with remainder preserved
    const single = parseTorControlReply("250 OK\r\n250 closing connection\r\n")
    expect(single).not.toBeNull()
    expect(single!.reply).toEqual({ code: 250, lines: ["OK"], ok: true })
    expect(single!.rest).toBe("250 closing connection\r\n")

    // Incomplete reply waits for more bytes
    expect(parseTorControlReply("250-partial\r\n")).toBeNull()

    // Multi-line continuation
    const multi = parseTorControlReply("250-version=0.4.8.12\r\n250-status/bootstrap-phase=NOTICE\r\n250 OK\r\n")
    expect(multi).not.toBeNull()
    expect(multi!.reply).toEqual({
      code: 250,
      lines: ["version=0.4.8.12", "status/bootstrap-phase=NOTICE", "OK"],
      ok: true,
    })
    expect(multi!.rest).toBe("")

    // Multi-line data block with dot-unstuffing (RFC/control-spec 2.2)
    const dataBlock = parseTorControlReply(
      "250+config-text=\r\nSocksPort 127.0.0.1:9150\r\n..dot-prefixed-line\r\n.\r\n250 OK\r\n",
    )
    expect(dataBlock).not.toBeNull()
    expect(dataBlock!.reply).toEqual({
      code: 250,
      lines: ["config-text=", "SocksPort 127.0.0.1:9150", ".dot-prefixed-line", "OK"],
      ok: true,
    })

    // Non-2xx error reply
    const err = parseTorControlReply("515 Bad authentication\r\n")
    expect(err).not.toBeNull()
    expect(err!.reply).toEqual({ code: 515, lines: ["Bad authentication"], ok: false })
  })

  test("sendControlCommands talks full Tor Control protocol over TCP and rejects control characters", async () => {
    await expect(sendControlCommands(["AUTHENTICATE deadbeef\r\nSAVECONF"])).rejects.toThrow(/invalid tor control/i)
    await expect(sendControlCommands(["SIGNAL NEWNYM\0"])).rejects.toThrow(/invalid tor control/i)

    const received: string[] = []
    const server = net.createServer((socket) => {
      socket.setEncoding("utf8")
      let acc = ""
      socket.on("data", (chunk: string) => {
        acc += chunk
        while (acc.includes("\r\n")) {
          const idx = acc.indexOf("\r\n")
          const cmd = acc.slice(0, idx)
          acc = acc.slice(idx + 2)
          received.push(cmd)
          if (cmd.startsWith("AUTHENTICATE ")) {
            socket.write("250 OK\r\n")
          } else if (cmd === "GETINFO config-text") {
            socket.write("250+config-text=\r\nClientOnly 1\r\n..literal\r\n.\r\n250 OK\r\n")
          } else if (cmd === "SIGNAL NEWNYM") {
            socket.write("250 OK\r\n")
          } else if (cmd === "QUIT") {
            socket.write("250 closing connection\r\n")
            socket.end()
          } else {
            socket.write("510 Unrecognized command\r\n")
          }
        }
      })
    })

    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
    const addr = server.address() as net.AddressInfo
    try {
      const replies = await sendControlCommands(["AUTHENTICATE aabbcc", "GETINFO config-text", "SIGNAL NEWNYM", "QUIT"], {
        port: addr.port,
        timeoutMs: 3000,
      })
      expect(received).toEqual(["AUTHENTICATE aabbcc", "GETINFO config-text", "SIGNAL NEWNYM", "QUIT"])
      expect(replies.length).toBe(4)
      expect(replies[0].ok).toBe(true)
      expect(replies[1].lines).toEqual(["config-text=", "ClientOnly 1", ".literal", "OK"])
      expect(replies[2].code).toBe(250)
      expect(replies[3].code).toBe(250)
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()))
    }
  })

  test("validates strict IPv4 literals and caps spent exit tracking at 200 with UTC day rollover", () => {
    expect(validateIpv4("185.220.101.4")).toBe("185.220.101.4")
    expect(validateIpv4("0.0.0.0")).toBe("0.0.0.0")
    for (const bad of ["256.1.1.1", "01.2.3.4", "1.2.3", "2001:db8::1", "1.2.3.4/24", "1.2.3.4\r\nSAVECONF"]) {
      expect(validateIpv4(bad)).toBeNull()
    }

    const day1 = new Date("2026-12-08T12:00:00Z")
    for (let i = 0; i < TOR_EXCLUDE_MAX + 25; i++) {
      const ip = `10.0.${Math.floor(i / 256)}.${i % 256}`
      recordSpentTorExit(ip, day1)
    }
    const listDay1 = getExcludedTorExits(day1)
    expect(listDay1.length).toBe(TOR_EXCLUDE_MAX)
    expect(listDay1[0]).toBe("10.0.0.25")
    expect(listDay1[listDay1.length - 1]).toBe("10.0.0.224")

    // Next UTC day clears the in-memory set automatically
    const day2 = new Date("2026-12-09T00:00:01Z")
    expect(getExcludedTorExits(day2)).toEqual([])
  })

  test("applyExcludedTorExits uses cookie auth + SETCONF in memory, never calls SAVECONF, and resets on UTC rollover or rejection", async () => {
    const day1 = new Date("2026-12-08T14:00:00Z")
    recordSpentTorExit("185.220.101.1", day1)
    recordSpentTorExit("185.220.101.2", day1)
    recordSpentTorExit("not-an-ip", day1)

    // Without cookie, refuses cleanly
    const noCookie = await applyExcludedTorExits(undefined, { cookie: null, now: day1 })
    expect(noCookie.ok).toBe(false)
    expect(noCookie.reason).toMatch(/no control auth cookie/i)

    // Normal SETCONF ExcludeExitNodes in memory (NEVER SAVECONF)
    const sentBatches: string[][] = []
    const okSender: ControlSender = async (cmds) => {
      sentBatches.push([...cmds])
      return cmds.map(() => ({ code: 250, lines: ["OK"], ok: true }))
    }
    const applied = await applyExcludedTorExits(undefined, {
      cookie: "deadbeef01",
      send: okSender,
      now: day1,
    })
    expect(applied).toEqual({ ok: true, count: 2, reset: false })
    expect(sentBatches).toEqual([
      ["AUTHENTICATE deadbeef01", 'SETCONF ExcludeExitNodes="185.220.101.1,185.220.101.2"', "QUIT"],
    ])
    expect(sentBatches.flat().some((cmd) => /SAVECONF/i.test(cmd))).toBe(false)

    // UTC day rollover triggers RESETCONF ExcludeExitNodes (never SAVECONF)
    sentBatches.length = 0
    const day2 = new Date("2026-12-09T00:05:00Z")
    const rolled = await applyExcludedTorExits(undefined, {
      cookie: "deadbeef01",
      send: okSender,
      now: day2,
    })
    expect(rolled).toEqual({ ok: true, count: 0, reset: true })
    expect(sentBatches).toEqual([["AUTHENTICATE deadbeef01", "RESETCONF ExcludeExitNodes", "QUIT"]])
    expect(sentBatches.flat().some((cmd) => /SAVECONF/i.test(cmd))).toBe(false)

    // If Tor rejects SETCONF with 552, automatically falls back to RESETCONF (never SAVECONF)
    sentBatches.length = 0
    const rejectingSender: ControlSender = async (cmds) => {
      sentBatches.push([...cmds])
      if (cmds.some((c) => c.startsWith("SETCONF "))) {
        return [
          { code: 250, lines: ["OK"], ok: true },
          { code: 552, lines: ["Unacceptable ExcludeExitNodes"], ok: false },
          { code: 250, lines: ["closing connection"], ok: true },
        ]
      }
      return cmds.map(() => ({ code: 250, lines: ["OK"], ok: true }))
    }
    const rejected = await applyExcludedTorExits(["185.220.101.9"], {
      cookie: "deadbeef01",
      send: rejectingSender,
      now: day2,
    })
    expect(rejected.ok).toBe(false)
    expect(rejected.reset).toBe(true)
    expect(sentBatches).toEqual([
      ["AUTHENTICATE deadbeef01", 'SETCONF ExcludeExitNodes="185.220.101.9"', "QUIT"],
      ["AUTHENTICATE deadbeef01", "RESETCONF ExcludeExitNodes", "QUIT"],
    ])
    expect(sentBatches.flat().some((cmd) => /SAVECONF/i.test(cmd))).toBe(false)

    // Explicit clear empties memory and issues RESETCONF
    sentBatches.length = 0
    recordSpentTorExit("185.220.101.10", day2)
    const cleared = await clearExcludedTorExits({ cookie: "deadbeef01", send: okSender, now: day2 })
    expect(cleared).toBe(true)
    expect(getExcludedTorExits(day2)).toEqual([])
    expect(sentBatches).toEqual([["AUTHENTICATE deadbeef01", "RESETCONF ExcludeExitNodes", "QUIT"]])
  })
})
