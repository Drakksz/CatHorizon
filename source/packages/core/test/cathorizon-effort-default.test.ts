import { describe, expect, test } from "bun:test"
import { applyEffortDirective } from "@opencode/core/session/model-request"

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
})
