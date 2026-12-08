import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { createHash } from "node:crypto"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import {
  ALLOWED_GITHUB_HOSTS,
  DEFAULT_UPDATE_REPO,
  SETUP_ASSET_NAME,
  checkForUpdate,
  compareSemver,
  crossVerifyReleaseChecksums,
  downloadUpdate,
  fetchGitHubStrict,
  getUpdateStatus,
  isAllowedGitHubUrl,
  isNewerVersion,
  isStrictVersionString,
  parseSemver,
  parseSha256Sums,
  resetUpdaterStateForTests,
  validatePe64Buffer,
  validateReleaseManifest,
  type FetchLike,
} from "../src/cathorizon-updater.js"

function syntheticPe64(size = 2048, machine = 0x8664, optionalMagic = 0x020b): Uint8Array {
  const bytes = new Uint8Array(Math.max(size, 1024))
  bytes[0] = 0x4d // M
  bytes[1] = 0x5a // Z
  const peOffset = 0x80
  const view = new DataView(bytes.buffer)
  view.setUint32(60, peOffset, true)
  bytes[peOffset] = 0x50 // P
  bytes[peOffset + 1] = 0x45 // E
  bytes[peOffset + 2] = 0x00
  bytes[peOffset + 3] = 0x00
  view.setUint16(peOffset + 4, machine, true)
  view.setUint16(peOffset + 20, 0x00f0, true)
  view.setUint16(peOffset + 24, optionalMagic, true)
  return bytes
}

function sha256Hex(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex")
}

function createReleaseMockFetch(options: {
  repo?: string
  version: string
  payload: Uint8Array
  draft?: boolean
  prerelease?: boolean
  manifestShaOverride?: string
  sumsShaOverride?: string
  manifestProductName?: string
  setupAssetUrlOverride?: string
  downloadBytesOverride?: Uint8Array
  redirectSetupTo?: string
}): FetchLike {
  const repo = options.repo ?? DEFAULT_UPDATE_REPO
  const tag = `v${options.version}`
  const actualSha = sha256Hex(options.payload)
  const manifestSha = options.manifestShaOverride ?? actualSha
  const sumsSha = options.sumsShaOverride ?? actualSha

  const latestUrl = `https://api.github.com/repos/${repo}/releases/latest`
  const manifestUrl = `https://github.com/${repo}/releases/download/${tag}/release.json`
  const sumsUrl = `https://github.com/${repo}/releases/download/${tag}/SHA256SUMS`
  const setupUrl = options.setupAssetUrlOverride ?? `https://github.com/${repo}/releases/download/${tag}/${SETUP_ASSET_NAME}`
  const redirectedCdnUrl = options.redirectSetupTo ?? `https://release-assets.githubusercontent.com/github-production-release-asset/${tag}/${SETUP_ASSET_NAME}`

  const releasePayload = {
    tag_name: tag,
    draft: options.draft ?? false,
    prerelease: options.prerelease ?? false,
    html_url: `https://github.com/${repo}/releases/tag/${tag}`,
    assets: [
      { name: "release.json", browser_download_url: manifestUrl },
      { name: "SHA256SUMS", browser_download_url: sumsUrl },
      { name: SETUP_ASSET_NAME, browser_download_url: setupUrl },
    ],
  }

  const releaseManifest = {
    name: options.manifestProductName ?? "CatHorizon",
    version: options.version,
    artifacts: [
      {
        path: `dist/release-${options.version}/${SETUP_ASSET_NAME}`,
        size: options.payload.byteLength,
        sha256: manifestSha,
      },
    ],
  }

  const shaSumsText = `${sumsSha}  ${SETUP_ASSET_NAME}\n`

  return async (input) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url
    if (url === latestUrl) {
      return new Response(JSON.stringify(releasePayload), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    }
    if (url === manifestUrl) {
      return new Response(JSON.stringify(releaseManifest), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    }
    if (url === sumsUrl) {
      return new Response(shaSumsText, {
        status: 200,
        headers: { "content-type": "text/plain" },
      })
    }
    if (url === setupUrl) {
      return new Response(null, {
        status: 302,
        headers: { location: redirectedCdnUrl },
      })
    }
    if (url === redirectedCdnUrl) {
      const body = options.downloadBytesOverride ?? options.payload
      return new Response(body, {
        status: 200,
        headers: {
          "content-type": "application/octet-stream",
          "content-length": String(body.byteLength),
        },
      })
    }
    return new Response("Not Found", { status: 404 })
  }
}

let tempDir: string

beforeEach(() => {
  resetUpdaterStateForTests()
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "cathorizon-updater-test-"))
})

afterEach(() => {
  resetUpdaterStateForTests()
  fs.rmSync(tempDir, { recursive: true, force: true })
})

describe("cathorizon-updater", () => {
  test("pins default repository strictly to Drakksz/CatHorizon", () => {
    expect(DEFAULT_UPDATE_REPO).toBe("Drakksz/CatHorizon")
    expect(DEFAULT_UPDATE_REPO).not.toContain("OpenNexus")
    expect(DEFAULT_UPDATE_REPO).not.toContain("RyanNXZ9")
    const status = getUpdateStatus({ currentVersion: "0.1.3", cacheDir: tempDir })
    expect(status.repo).toBe("Drakksz/CatHorizon")
    expect(status.ready).toBe(false)
    expect(status.available).toBe(false)
  })

  test("validates semver parsing, strict version strings, and ordering", () => {
    expect(parseSemver("0.2.0")).toEqual([0, 2, 0])
    expect(parseSemver("v1.12.3")).toEqual([1, 12, 3])
    expect(parseSemver("invalid")).toBeNull()
    expect(compareSemver("0.2.0", "0.1.3")).toBe(1)
    expect(compareSemver("0.2.0", "0.2.0")).toBe(0)
    expect(isNewerVersion("0.2.0", "0.1.3")).toBe(true)
    expect(isNewerVersion("0.1.3", "0.2.0")).toBe(false)
    expect(isStrictVersionString("0.2.0")).toBe(true)
    expect(isStrictVersionString("0.2.0-rc1")).toBe(true)
    expect(isStrictVersionString("../0.2.0")).toBe(false)
    expect(isStrictVersionString("v0.2.0")).toBe(false)
  })

  test("enforces strict HTTPS GitHub host allowlist and manual redirect checks", async () => {
    for (const host of ALLOWED_GITHUB_HOSTS) {
      expect(isAllowedGitHubUrl(`https://${host}/Drakksz/CatHorizon`)).toBe(true)
    }
    for (const bad of [
      "http://github.com/Drakksz/CatHorizon",
      "https://user:pass@github.com/Drakksz/CatHorizon",
      "https://github.com:8443/Drakksz/CatHorizon",
      "https://evil-github.com/Drakksz/CatHorizon",
      "https://example.com/CatHorizon-Setup.exe",
      "file:///C:/Windows/System32/calc.exe",
      "https://github.com/Drakksz/CatHorizon\n",
    ]) {
      expect(isAllowedGitHubUrl(bad)).toBe(false)
    }

    // Rejects redirect to non-GitHub host
    const evilRedirectFetch: FetchLike = async () =>
      new Response(null, { status: 302, headers: { location: "https://evil.example.com/setup.exe" } })
    await expect(
      fetchGitHubStrict("https://github.com/Drakksz/CatHorizon/releases/download/v0.2.0/CatHorizon-Setup.exe", {
        fetchImpl: evilRedirectFetch,
      }),
    ).rejects.toThrow(/outside allowed GitHub HTTPS hosts/i)

    // Rejects redirect chains deeper than MAX_REDIRECTS (5)
    let hops = 0
    const loopFetch: FetchLike = async () => {
      hops += 1
      return new Response(null, {
        status: 302,
        headers: { location: `https://objects.githubusercontent.com/hop/${hops}` },
      })
    }
    await expect(
      fetchGitHubStrict("https://github.com/Drakksz/CatHorizon/releases/download/v0.2.0/CatHorizon-Setup.exe", {
        fetchImpl: loopFetch,
      }),
    ).rejects.toThrow(/Too many GitHub redirects/i)
  })

  test("cross-verifies release.json and SHA256SUMS and rejects mismatches", () => {
    const sha = "a".repeat(64)
    const manifest = validateReleaseManifest(
      {
        name: "CatHorizon",
        version: "0.2.0",
        artifacts: [{ path: "dist/release-0.2.0/CatHorizon-Setup.exe", size: 4096, sha256: sha }],
      },
      "v0.2.0",
    )
    expect(manifest.version).toBe("0.2.0")
    expect(parseSha256Sums(`${sha}  CatHorizon-Setup.exe\n`).get(SETUP_ASSET_NAME)).toBe(sha)
    expect(() => crossVerifyReleaseChecksums(manifest, `${sha}  CatHorizon-Setup.exe\n`)).not.toThrow()

    // Mismatched hash between release.json and SHA256SUMS
    expect(() => crossVerifyReleaseChecksums(manifest, `${"b".repeat(64)}  CatHorizon-Setup.exe\n`)).toThrow(
      /SHA-256 mismatch/i,
    )

    // Missing setup entry in SHA256SUMS
    expect(() => crossVerifyReleaseChecksums(manifest, `${sha}  other.exe\n`)).toThrow(/missing CatHorizon-Setup\.exe/i)

    // Wrong product name or tag mismatch
    expect(() =>
      validateReleaseManifest(
        {
          name: "OpenNexus",
          version: "0.2.0",
          artifacts: [{ path: "CatHorizon-Setup.exe", size: 4096, sha256: sha }],
        },
        "v0.2.0",
      ),
    ).toThrow(/product name must be CatHorizon/i)

    expect(() =>
      validateReleaseManifest(
        {
          name: "CatHorizon",
          version: "0.2.0",
          artifacts: [{ path: "CatHorizon-Setup.exe", size: 4096, sha256: sha }],
        },
        "v0.2.1",
      ),
    ).toThrow(/does not match release tag/i)
  })

  test("validates PE32+ AMD64 binary header buffer", () => {
    expect(validatePe64Buffer(syntheticPe64(2048, 0x8664, 0x020b))).toBe(true)
    expect(validatePe64Buffer(syntheticPe64(2048, 0x014c, 0x010b))).toBe(false) // PE32 x86
    expect(validatePe64Buffer(syntheticPe64(2048, 0x8664, 0x010b))).toBe(false) // Wrong optional magic
    expect(validatePe64Buffer(new TextEncoder().encode("not a PE binary"))).toBe(false)
  })

  test("rejects draft releases, prereleases, and foreign repository asset URLs", async () => {
    const pe = syntheticPe64(2048)

    const draftStatus = await checkForUpdate({
      currentVersion: "0.1.3",
      cacheDir: tempDir,
      fetchImpl: createReleaseMockFetch({ version: "0.2.0", payload: pe, draft: true }),
    })
    expect(draftStatus.ok).toBe(false)
    expect(draftStatus.error).toMatch(/draft\/prerelease/i)

    resetUpdaterStateForTests()
    const preStatus = await checkForUpdate({
      currentVersion: "0.1.3",
      cacheDir: tempDir,
      fetchImpl: createReleaseMockFetch({ version: "0.2.0", payload: pe, prerelease: true }),
    })
    expect(preStatus.ok).toBe(false)
    expect(preStatus.error).toMatch(/draft\/prerelease/i)

    resetUpdaterStateForTests()
    const foreignAssetStatus = await checkForUpdate({
      currentVersion: "0.1.3",
      cacheDir: tempDir,
      fetchImpl: createReleaseMockFetch({
        version: "0.2.0",
        payload: pe,
        setupAssetUrlOverride: "https://github.com/RyanNXZ9/OpenNexus/releases/download/v0.2.0/CatHorizon-Setup.exe",
      }),
    })
    expect(foreignAssetStatus.ok).toBe(false)
    expect(foreignAssetStatus.error).toMatch(/does not belong to Drakksz\/CatHorizon/i)
  })

  test("checks, downloads, verifies SHA-256 + PE32+ x64, and writes verified.json cleanly", async () => {
    const pe = syntheticPe64(4096)
    const expectedSha = sha256Hex(pe)
    const mockFetch = createReleaseMockFetch({ version: "0.2.0", payload: pe })

    const checked = await checkForUpdate({
      currentVersion: "0.1.3",
      cacheDir: tempDir,
      fetchImpl: mockFetch,
    })
    expect(checked.ok).toBe(true)
    expect(checked.available).toBe(true)
    expect(checked.ready).toBe(false)
    expect(checked.latestVersion).toBe("0.2.0")
    expect(checked.setupSha256).toBe(expectedSha)

    const downloaded = await downloadUpdate({
      currentVersion: "0.1.3",
      cacheDir: tempDir,
      fetchImpl: mockFetch,
    })
    expect(downloaded.ok).toBe(true)
    expect(downloaded.ready).toBe(true)
    expect(downloaded.stagedPath).toBe(path.join(tempDir, "updates", "0.2.0", SETUP_ASSET_NAME))
    expect(downloaded.verified).toMatchObject({
      version: "0.2.0",
      file: SETUP_ASSET_NAME,
      sha256: expectedSha,
      size: pe.byteLength,
      repo: "Drakksz/CatHorizon",
    })
    expect(fs.existsSync(path.join(tempDir, "updates", "0.2.0", `${SETUP_ASSET_NAME}.part`))).toBe(false)
    expect(fs.existsSync(path.join(tempDir, "updates", "0.2.0", "verified.json"))).toBe(true)

    // Subsequent status reads verified staged file even after clearing in-memory check
    resetUpdaterStateForTests()
    const reloaded = getUpdateStatus({ currentVersion: "0.1.3", cacheDir: tempDir })
    expect(reloaded.ready).toBe(true)
    expect(reloaded.latestVersion).toBe("0.2.0")
    expect(reloaded.verified?.sha256).toBe(expectedSha)
  })

  test("rejects corrupted SHA-256 or non-PE downloads and cleans up .part files", async () => {
    const pe = syntheticPe64(4096)
    const tampered = new Uint8Array(pe)
    tampered[2048] ^= 0xff

    const badHash = await downloadUpdate({
      currentVersion: "0.1.3",
      cacheDir: tempDir,
      fetchImpl: createReleaseMockFetch({
        version: "0.2.0",
        payload: pe,
        downloadBytesOverride: tampered,
      }),
    })
    expect(badHash.ok).toBe(false)
    expect(badHash.ready).toBe(false)
    expect(badHash.error).toMatch(/SHA-256/i)
    expect(fs.existsSync(path.join(tempDir, "updates", "0.2.0", `${SETUP_ASSET_NAME}.part`))).toBe(false)
    expect(fs.existsSync(path.join(tempDir, "updates", "0.2.0", SETUP_ASSET_NAME))).toBe(false)

    resetUpdaterStateForTests()
    const nonPe = new Uint8Array(2048).fill(0x41)
    const badPe = await downloadUpdate({
      currentVersion: "0.1.3",
      cacheDir: tempDir,
      fetchImpl: createReleaseMockFetch({
        version: "0.2.1",
        payload: nonPe,
      }),
    })
    expect(badPe.ok).toBe(false)
    expect(badPe.ready).toBe(false)
    expect(badPe.error).toMatch(/PE32\+/i)
    expect(fs.existsSync(path.join(tempDir, "updates", "0.2.1", `${SETUP_ASSET_NAME}.part`))).toBe(false)
    expect(fs.existsSync(path.join(tempDir, "updates", "0.2.1", "verified.json"))).toBe(false)
  })
})
