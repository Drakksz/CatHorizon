import { expect } from "bun:test"
import fs from "node:fs"
import path from "node:path"
import { Global } from "@opencode/util/global"
import { CatHorizonStudioState as Studio } from "../src/cathorizon-studio-state"
import { contract, root } from "../../../../tools/test_current_integration_support"
import { withPet } from "../../../../tools/test_current_integration_pet"

const studioAsset = path.resolve(import.meta.dir, "../../v5-web/assets/_assets/cathorizon-studio.js")
const imageStudioAsset = path.resolve(import.meta.dir, "../../v5-web/assets/_assets/image-studio-C7X_PFT9.js")

contract("PET01", "UI2 mascot state keeps dog/cat selection, six settings plus scale, and disk reload", () => {
  expect(Global.Path.data.startsWith(root)).toBe(true)
  const dog = { enabled: true, primary: "dog", secondary: "cat", duo: true, position: "left", scale: 1.2, glow: false } as const
  Studio.updateState({ mascot: dog })
  expect(JSON.parse(fs.readFileSync(Studio.stateFilePath(), "utf8")).mascot).toEqual(dog)
  expect(Studio.getState().mascot).toEqual(dog)
  Studio.updateState({ theme: "nebula", hud: { enabled: true } })
  expect(Studio.getState().mascot).toEqual(dog)
  Studio.updateState({ mascot: { primary: "cat", secondary: "dog", duo: false, position: "right", scale: 1, glow: true } })
  expect(Studio.getState().mascot).toEqual({ ...dog, primary: "cat", secondary: "dog", duo: false, position: "right", scale: 1, glow: true })
})

contract("PET02", "frozen Studio overlay exposes the exact pet controls, state route and cleanup hooks", () => {
  const studio = fs.readFileSync(studioAsset, "utf8")
  const imageStudio = fs.readFileSync(imageStudioAsset, "utf8")
  for (const selector of [
    '"data-cathorizon-pet-control": "enabled"',
    '"data-cathorizon-pet-control": "duo"',
    '"data-cathorizon-pet-control": "glow"',
    '"data-cathorizon-pet-control": "primary"',
    '"data-cathorizon-pet-control": "secondary"',
    '"data-cathorizon-pet-control": "position"',
    '"data-cathorizon-pet-control": "scale"',
  ]) expect(studio).toContain(selector)
  for (const token of [
    'className: "ch-pr-mascot-dock"',
    'window.__CATHORIZON_STUDIO__',
    'getState: () => structuredClone(state)',
    'close: closeModal',
    '/_larpcode/studio/state',
    'window.dispatchEvent(new CustomEvent("cathorizon:pet-changed"))',
    'clearMascotDock()',
    'clearInterval(petTimer)',
  ]) expect(studio).toContain(token)
  expect(imageStudio).toContain("dataset.cathorizonPet = pref.primary")
  for (const token of [
    'gb-dog-pet-stage',
    'e.mode === `sleeping`',
    'e.mode === `walking`',
    'setInterval',
    '175',
    'working ? `sleeping`',
  ]) expect(imageStudio).toContain(token)
  expect(studio).toContain('"cat", label: "Gato CatHorizon"')
  expect(studio).toContain('"dog", label: "Cachorro"')
})

contract("PET03", "Studio cleanup hides the overlay and the frozen UI offers an optional prompt-enhancer surface only when present", () => {
  const studio = fs.readFileSync(studioAsset, "utf8")
  expect(studio).toContain('"aria-label": "Fechar Studio"')
  expect(studio).toContain('hidden: true')
  expect(studio).toContain('modalBackdrop.hidden = true')
  expect(studio).toContain("function promptEnhancerCard()")
  expect(studio).toContain('"Aprimorar ao enviar"')
  expect(studio).toContain("/_larpcode/studio/prompts/preview")
})

contract("PET04", "independent frozen component contracts are tied to the integrated image asset, not sprite text alone", () => {
  const componentPath = "source/packages/v5-web/assets/_assets/image-studio-C7X_PFT9.js"
  const petReportFile = path.resolve(import.meta.dir, "../../../../analysis/current-web-integration/pet-contracts.json")
  const integrationReportFile = path.resolve(import.meta.dir, "../../../../analysis/current-web-integration/report.json")
  const petReport = JSON.parse(fs.readFileSync(petReportFile, "utf8"))
  const integrationReport = JSON.parse(fs.readFileSync(integrationReportFile, "utf8"))
  const applied = integrationReport.allChangesFromBackup.find((entry: any) => entry.path === componentPath)
  expect(petReport).toMatchObject({ pass: 6, fail: 0, applicationStarted: false, serverStarted: false, personalProfileRead: false, screenshots: false })
  expect(petReport.checks).toContain("typing moves the original walker at 175 ms intervals")
  expect(petReport.checks).toContain("saved OFF hides the pet")
  expect(applied?.sha256).toBeDefined()
  expect(fs.readFileSync(imageStudioAsset).byteLength).toBe(applied.bytes)
  expect(new Bun.CryptoHasher("sha256").update(fs.readFileSync(imageStudioAsset)).digest("hex")).toBe(applied.sha256)
})

contract("PET05", "production dog component renders idle and moves its walker after typing", () => withPet(async (pet) => {
  expect(pet.node.dataset).toMatchObject({ cathorizonPet: "dog", petMode: "idle" })
  expect(pet.node.style.display).toBe("block")
  expect(pet.node.querySelectorAll("rect").length).toBeGreaterThan(100)
  pet.setTyping(true)
  await pet.flush()
  expect(pet.node.dataset.petMode).toBe("walking")
  const walker = pet.node.firstChild
  const before = walker.style.transform
  await new Promise((resolve) => setTimeout(resolve, 210))
  expect(walker.style.transform).not.toBe(before)
}))

contract("PET06", "working selects sleep and dog-to-cat preference changes placement, scale and aura", () => withPet(async (pet) => {
  pet.setWorking(true)
  await pet.flush()
  expect(pet.node.dataset.petMode).toBe("sleeping")
  expect(pet.node.querySelector(".gb-dog-pet-sprite--sleeping")).not.toBeNull()
  pet.setPreference({ primary: "cat", position: "left", scale: 1.2, glow: false })
  await pet.flush()
  expect(pet.node.dataset.cathorizonPet).toBe("cat")
  expect(pet.node.style.left).toBe("16px")
  expect(pet.node.style.transform).toBe("scale(1.2)")
  expect(pet.node.querySelector("svg").style.filter).toBe("none")
}))

contract("PET07", "Auto JB transformation remains visible and saved OFF hides the production overlay", () => withPet(async (pet) => {
  pet.setAutoJB(true)
  await pet.flush()
  expect(pet.node.querySelector(".gb-dog-pet-sprite--transforming")).not.toBeNull()
  expect(pet.node.querySelector(".gb-dog-puff")).not.toBeNull()
  pet.setPreference({ enabled: false })
  await pet.flush()
  expect(pet.node.style.display).toBe("none")
  pet.dispose()
  pet.setPreference({ enabled: true, primary: "cat" })
  await pet.flush()
  expect(pet.node.dataset.cathorizonPet).toBe("dog")
}))
