import { describe, expect, test } from "bun:test"
import { Effect } from "effect"
import { applyEffortDirective, normalizeEffortTier } from "@opencode/core/session/model-request"
import { ModelResolver } from "@opencode/core/model-resolver"
import { Model } from "@opencode/core/model"
import { Provider } from "@opencode/core/provider"
import { Variant } from "@opencode/core/variant"

describe("CatHorizon default effort preserves provider output limits", () => {
  test("an unselected or normal effort keeps the provider's full output allowance", () => {
    const system: Parameters<typeof applyEffortDirective>[1] = []
    for (const variant of [undefined, "default", "medium"]) {
      const result = applyEffortDirective(variant, system, 128_000)
      expect(result.tier).toBe("default")
      expect(result.maxTokens).toBe(128_000)
      expect(result.system).toBe(system)
    }
  })

  test("a lower configured allowance and an unspecified limit stay unchanged", () => {
    expect(applyEffortDirective(undefined, [], 2_048).maxTokens).toBe(2_048)
    expect(applyEffortDirective(undefined, [], undefined).maxTokens).toBeUndefined()
  })

  test("explicit effort choices retain their budgets and system directives", () => {
    const system: Parameters<typeof applyEffortDirective>[1] = []
    const fast = applyEffortDirective("fast", system, 128_000)
    const high = applyEffortDirective("high", system, 128_000)
    expect(fast.maxTokens).toBe(4_096)
    expect(high.maxTokens).toBe(24_576)
    expect(fast.system).toHaveLength(1)
    expect(high.system).toHaveLength(1)
    expect(system).toHaveLength(0)
    expect(applyEffortDirective("high", [], 2_048).maxTokens).toBe(2_048)
  })

  test("ultra_max prefers max over xhigh and openaiResponses exposes max by default", async () => {
    const info = Model.Info.default(Provider.ID.make("xingchi"), Model.ID.make("gpt-6.1-sol")) as Model.MutableInfo
    info.package = "@opencode/ai/providers/openai/responses"
    info.modelID = Model.ID.make("gpt-6.1-sol")
    const variants = Variant.resolve(Model.Info.make(info), [{ type: "effort" }])
    expect(variants.map((v) => String(v.id))).toContain("max")

    info.variants = variants as Model.MutableInfo["variants"]
    const resolved = await Effect.runPromise(ModelResolver.withVariant(Model.Info.make(info), Model.VariantID.make("ultra_max")))
    expect(resolved.settings?.reasoningEffort).toBe("max")

    for (const v of ["ultra_max", "max", "xhigh", "ultra", "persistent"]) {
      expect(normalizeEffortTier(v)).toBe("ultra_max")
    }
  })
})
