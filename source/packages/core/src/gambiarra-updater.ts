/** Compatibility adapter for recovered update clients; all artifacts come from CatHorizon. */
import {
  CatHorizonUpdater,
  type UpdateStatus,
  type UpdaterOptions,
} from "./cathorizon-updater.js"

export const CURRENT_APP_VERSION = CatHorizonUpdater.resolveCurrentProductVersion()
export const CURRENT_BUILD_SEQ = 0
export const PRIMARY_UPDATE_MANIFEST_URL =
  "https://github.com/Drakksz/CatHorizon/releases/latest/download/release.json"
export const FALLBACK_UPDATE_MANIFEST_URL = PRIMARY_UPDATE_MANIFEST_URL

export interface ChangelogRelease {
  version: string
  title: string
  releasedAt?: string
  notes: string[]
}

export type UpdateInstallPhase = "idle" | "checking" | "downloading" | "verifying" | "ready" | "error"
export type InstallerAction = {
  method: "launchVerifiedInstaller"
  params: { version: string }
}
export type UpdateStatusPayload = UpdateStatus & {
  currentBuildSeq: number
  manifestUrl: string
  manifestSource: "github"
  phase: UpdateInstallPhase
  updateAvailable: boolean
  mandatory: false
  signatureVerified: false
  verificationMethod: "release-manifest-sha256-pe64"
  checks: {
    signatureOk: false
    hostAllowed: boolean
    antiDowngradeOk: boolean
    sha256Verified: boolean
  }
  latestTitle?: string
  latestFileName: string
  downloadedBytes: number
  totalBytes: number
  percent: number
  speedBytesPerSec: number
  changelog: ChangelogRelease[]
  installationStarted: false
  ipcRequired: true
  installAction: InstallerAction | null
}

export const LOCAL_CHANGELOG: ChangelogRelease[] = []

function pinnedOptions(options: UpdaterOptions = {}): UpdaterOptions {
  return { ...options, repo: CatHorizonUpdater.DEFAULT_UPDATE_REPO }
}

export function toUpdateStatus(status: UpdateStatus): UpdateStatusPayload {
  const verified = status.ready && status.verified !== null && status.stagedPath !== null
  return {
    ...status,
    currentBuildSeq: CURRENT_BUILD_SEQ,
    manifestUrl: PRIMARY_UPDATE_MANIFEST_URL,
    manifestSource: "github",
    phase: status.error ? "error" : status.busy ? "downloading" : verified ? "ready" : "idle",
    updateAvailable: status.available,
    mandatory: false,
    // CatHorizon verifies independent release hashes and PE architecture; it does not claim an Ed25519 signature.
    signatureVerified: false,
    verificationMethod: "release-manifest-sha256-pe64",
    checks: {
      signatureOk: false,
      hostAllowed: status.repo === CatHorizonUpdater.DEFAULT_UPDATE_REPO,
      antiDowngradeOk: status.latestVersion !== null &&
        CatHorizonUpdater.isNewerVersion(status.latestVersion, status.currentVersion),
      sha256Verified: verified,
    },
    ...(status.latestVersion ? { latestTitle: `CatHorizon v${status.latestVersion}` } : {}),
    latestFileName: CatHorizonUpdater.SETUP_ASSET_NAME,
    downloadedBytes: verified ? status.setupSize ?? 0 : 0,
    totalBytes: status.setupSize ?? 0,
    percent: verified ? 100 : 0,
    speedBytesPerSec: 0,
    changelog: [],
    installationStarted: false,
    ipcRequired: true,
    installAction: verified ? {
      method: "launchVerifiedInstaller",
      params: { version: status.verified!.version },
    } : null,
  }
}

export function getUpdateStatus(options: UpdaterOptions = {}): UpdateStatusPayload {
  return toUpdateStatus(CatHorizonUpdater.getUpdateStatus(pinnedOptions(options)))
}

export async function checkForUpdates(options: UpdaterOptions = {}): Promise<UpdateStatusPayload> {
  return toUpdateStatus(await CatHorizonUpdater.checkForUpdate(pinnedOptions(options)))
}

/** Stages a verified installer. Only the desktop's verified IPC action may launch it. */
export async function startUpdateInstall(options: UpdaterOptions = {}): Promise<UpdateStatusPayload> {
  return toUpdateStatus(await CatHorizonUpdater.downloadUpdate(pinnedOptions(options)))
}

export function resetUpdateStateForTesting(): void {
  CatHorizonUpdater.resetUpdaterStateForTests()
}
