// Offline interoperability test: use the real desktop updater's parser on a finished distribution.
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { createReadStream, readFileSync, statSync } from "node:fs"
import path from "node:path"
import {
  CHECKSUMS_ASSET_NAME,
  RELEASE_MANIFEST_NAME,
  SETUP_ASSET_NAME,
  crossVerifyReleaseChecksums,
  validatePe64File,
  validateReleaseManifest,
} from "../source/packages/core/src/cathorizon-updater"

const directory = process.argv[2]
if (!directory) throw new Error("Supply the directory containing the final CatHorizon 0.9.0 distribution")
const manifest = path.join(directory, RELEASE_MANIFEST_NAME)
const sums = path.join(directory, CHECKSUMS_ASSET_NAME)
const setup = path.join(directory, SETUP_ASSET_NAME)
assert.ok(statSync(manifest).size <= 1024 * 1024)
assert.ok(statSync(sums).size <= 128 * 1024)
const result = validateReleaseManifest(JSON.parse(readFileSync(manifest, "utf8")), "v0.9.0")
crossVerifyReleaseChecksums(result, readFileSync(sums, "utf8"))
assert.equal(statSync(setup).size, result.setupSize)
assert.ok(validatePe64File(setup), "Expected a Windows x64 installer")
const digest = createHash("sha256")
for await (const chunk of createReadStream(setup)) digest.update(chunk)
assert.equal(digest.digest("hex"), result.setupSha256)
console.log(JSON.stringify({ ...result, offline: true, success: true }))
