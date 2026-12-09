import crypto from "node:crypto"

export interface ShieldOfficialResponse {
  status: number
  ok: boolean
  headers: Record<string, string>
  bodyText: string
  json<T = Record<string, unknown>>(): T
}

const OFFICIAL_HOSTS = new Set(["gambiarraapi.cloud", "downloads.gambiarraapi.cloud"])

export function isOfficialGambiarraUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl)
    return parsed.protocol === "https:" && OFFICIAL_HOSTS.has(parsed.hostname.toLowerCase())
  } catch {
    return false
  }
}

export function isNativeShieldActive(): boolean {
  const url = process.env.GAMBIARRA_NATIVE_BRIDGE_URL?.trim()
  const secret = process.env.GAMBIARRA_NATIVE_BRIDGE_SECRET?.trim()
  return Boolean(url && secret && url.startsWith("http://127.0.0.1:"))
}

export function isNativeShieldRequired(): boolean {
  return process.env.GAMBIARRA_NATIVE_RUST === "1"
}

function timingSafeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a.trim().toLowerCase(), "utf8")
  const bufB = Buffer.from(b.trim().toLowerCase(), "utf8")
  if (bufA.length === 0 || bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

function computeHmacSha256Hex(secret: string, data: string): string {
  return crypto.createHmac("sha256", secret).update(data, "utf8").digest("hex").toLowerCase()
}

function normalizeHeaders(input?: HeadersInit): Record<string, string> {
  const out: Record<string, string> = {}
  if (!input) return out
  if (input instanceof Headers) {
    input.forEach((v, k) => {
      out[k] = v
    })
    return out
  }
  if (Array.isArray(input)) {
    for (const [k, v] of input) {
      if (k && v !== undefined) out[k] = String(v)
    }
    return out
  }
  for (const [k, v] of Object.entries(input)) {
    if (k && v !== undefined) out[k] = String(v)
  }
  return out
}

/**
 * Execute an HTTPS request to official Gambiarra infrastructure (`gambiarraapi.cloud` /
 * `downloads.gambiarraapi.cloud`) through the parent `GambiarraInfinite.exe` VMProtect-Ultra
 * Native Shield Bridge (`WINHTTP_ACCESS_TYPE_NO_PROXY`, anti-debug guarded, HMAC-SHA256 verified).
 *
 * Fail-closed whenever running under the production Rust host (`GAMBIARRA_NATIVE_RUST=1`):
 * official traffic NEVER falls back to unprotected Bun `fetch()`.
 */
export async function shieldOfficialFetch(
  url: string,
  init?: {
    method?: string
    headers?: HeadersInit
    body?: string | Uint8Array | null
    timeoutMs?: number
  },
): Promise<ShieldOfficialResponse> {
  const method = (init?.method ?? "GET").toUpperCase()
  const headersObj = normalizeHeaders(init?.headers)
  const timeoutMs = init?.timeoutMs ?? 20_000

  const useNativeBridge = isOfficialGambiarraUrl(url) && (isNativeShieldActive() || isNativeShieldRequired())
  if (useNativeBridge) {
    const bridgeUrl = process.env.GAMBIARRA_NATIVE_BRIDGE_URL?.trim()
    const bridgeSecret = process.env.GAMBIARRA_NATIVE_BRIDGE_SECRET?.trim()
    if (!bridgeUrl || !bridgeSecret || !bridgeUrl.startsWith("http://127.0.0.1:")) {
      throw new Error("Native VMProtect Shield Bridge ausente em modo produção (fail-closed).")
    }

    const bodyBase64 =
      typeof init?.body === "string"
        ? Buffer.from(init.body, "utf8").toString("base64")
        : init?.body instanceof Uint8Array
          ? Buffer.from(init.body).toString("base64")
          : ""

    const bridgeRes = await fetch(`${bridgeUrl}/shield/official-http`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-shield-secret": bridgeSecret,
      },
      body: JSON.stringify({
        method,
        url,
        headers: headersObj,
        bodyBase64,
        timeoutMs,
      }),
      signal: AbortSignal.timeout(timeoutMs + 5_000),
    })

    const payload = (await bridgeRes.json().catch(() => null)) as {
      ok?: boolean
      status?: number
      headers?: Record<string, string>
      bodyBase64?: string
      mac?: string
      error?: string
    } | null

    if (!bridgeRes.ok || !payload?.ok || typeof payload.status !== "number" || typeof payload.mac !== "string") {
      throw new Error(payload?.error || `Falha no VMProtect Shield Bridge (HTTP ${bridgeRes.status}).`)
    }

    const b64 = typeof payload.bodyBase64 === "string" ? payload.bodyBase64 : ""
    const expectedMac = computeHmacSha256Hex(bridgeSecret, `${payload.status}|${url.trim()}|${b64}`)
    if (!timingSafeHexEqual(payload.mac, expectedMac)) {
      throw new Error("Assinatura HMAC-SHA256 do VMProtect Shield Bridge inválida (possível adulteração).")
    }

    const bodyText = Buffer.from(b64, "base64").toString("utf8")
    const respHeaders: Record<string, string> = {}
    if (payload.headers && typeof payload.headers === "object") {
      for (const [k, v] of Object.entries(payload.headers)) {
        if (typeof v === "string") respHeaders[k.toLowerCase()] = v
      }
    }

    return {
      status: payload.status,
      ok: payload.status >= 200 && payload.status < 300,
      headers: respHeaders,
      bodyText,
      json<T = Record<string, unknown>>(): T {
        try {
          return JSON.parse(bodyText) as T
        } catch {
          return {} as T
        }
      },
    }
  }

  // Non-production / unit-test fallback (e.g. localhost mock servers in `bun test`)
  const res = await fetch(url, {
    method,
    headers: headersObj,
    body: init?.body ?? undefined,
    signal: AbortSignal.timeout(timeoutMs),
  })
  const bodyText = await res.text()
  const respHeaders: Record<string, string> = {}
  res.headers.forEach((v, k) => {
    respHeaders[k.toLowerCase()] = v
  })
  return {
    status: res.status,
    ok: res.ok,
    headers: respHeaders,
    bodyText,
    json<T = Record<string, unknown>>(): T {
      try {
        return JSON.parse(bodyText) as T
      } catch {
        return {} as T
      }
    },
  }
}

/**
 * Download an official release binary strictly through `GambiarraInfinite.exe`'s
 * VMProtect-Ultra WinHTTP `NO_PROXY` bridge, verifying official host, PE `MZ`, exact size,
 * exact SHA-256, and HMAC-SHA256 bridge response authentication.
 */
export async function shieldOfficialDownload(opts: {
  url: string
  destPath: string
  expectedSha256: string
  expectedSize?: number
  requireMz?: boolean
}): Promise<{ bytes: number }> {
  const bridgeUrl = process.env.GAMBIARRA_NATIVE_BRIDGE_URL?.trim()
  const bridgeSecret = process.env.GAMBIARRA_NATIVE_BRIDGE_SECRET?.trim()
  if (!bridgeUrl || !bridgeSecret || !bridgeUrl.startsWith("http://127.0.0.1:")) {
    throw new Error("Native VMProtect Shield Bridge indisponível para download oficial.")
  }

  const bridgeRes = await fetch(`${bridgeUrl}/shield/official-download`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-shield-secret": bridgeSecret,
    },
    body: JSON.stringify({
      url: opts.url,
      destPath: opts.destPath,
      expectedSha256: opts.expectedSha256,
      expectedSize: opts.expectedSize ?? 0,
      requireMz: opts.requireMz ?? true,
    }),
    signal: AbortSignal.timeout(610_000),
  })

  const payload = (await bridgeRes.json().catch(() => null)) as {
    ok?: boolean
    bytes?: number
    mac?: string
    error?: string
  } | null

  if (!bridgeRes.ok || !payload?.ok || typeof payload.bytes !== "number" || typeof payload.mac !== "string") {
    throw new Error(payload?.error || `Falha no download via VMProtect Shield Bridge (HTTP ${bridgeRes.status}).`)
  }

  const expectedMac = computeHmacSha256Hex(
    bridgeSecret,
    `dl|${payload.bytes}|${opts.url.trim()}|${opts.expectedSha256.trim().toLowerCase()}`,
  )
  if (!timingSafeHexEqual(payload.mac, expectedMac)) {
    throw new Error("Assinatura HMAC-SHA256 de download do Shield Bridge inválida.")
  }

  return { bytes: payload.bytes }
}
