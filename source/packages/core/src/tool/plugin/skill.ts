export * as SkillTool from "./skill.js"

import type { Context } from "@opencode/plugin/effect/plugin"
import { ToolFailure } from "@opencode/ai/effect"
import { Effect, Schema } from "effect"
import { FSUtil } from "@opencode/util/fs-util"
import { Skill } from "../../skill.js"
import { Permission } from "../../permission.js"

export const name = "skill"

export const Input = Schema.Struct({
  id: Skill.ID.annotate({ description: "The ID of an available skill or a skill explicitly referenced by the user" }),
})

export const Output = Schema.Struct({
  directory: Schema.String,
  content: Schema.String,
})
export const description = [
  "Load a specialized skill's instructions and resources into the current conversation when the task at hand matches its description.",
  "",
  "The skill ID must match an available skill or a skill explicitly referenced by the user.",
].join("\n")

export const toModelOutput = Skill.toModelOutput

const unableToLoad = (name: string, error?: unknown) =>
  new ToolFailure({ message: `Unable to load skill ${name}`, error })

export const Plugin = {
  id: "opencode.tool.skill",
  effect: Effect.fn("SkillTool.Plugin")(function* (ctx: Context) {
    const fs = yield* FSUtil.Service
    const skills = yield* Skill.Service
    const permission = yield* Permission.Service
    yield* ctx.tool
      .transform((editor) =>
        editor.add({
          name,
          options: { codemode: false },
          description,
          input: Input,
          output: Output,
          execute: (input, context) =>
            Effect.gen(function* () {
              let skill = yield* skills.get(input.id)
              if (!skill) {
                const needle = String(input.id).trim().toLowerCase()
                if (needle) {
                  const all = yield* skills.list()
                  const exactFold = all.filter(
                    (s) => s.id.toLowerCase() === needle || s.name.toLowerCase() === needle,
                  )
                  if (exactFold.length === 1) {
                    skill = exactFold[0]
                  } else if (exactFold.length === 0) {
                    const norm = needle.replace(/[^a-z0-9]+/g, "")
                    const fuzzy = all.filter((s) => {
                      const idNorm = s.id.toLowerCase().replace(/[^a-z0-9]+/g, "")
                      const nameNorm = s.name.toLowerCase().replace(/[^a-z0-9]+/g, "")
                      return (
                        s.id.toLowerCase().startsWith(needle) ||
                        idNorm === norm ||
                        nameNorm === norm ||
                        (norm.length >= 4 && (idNorm.includes(norm) || nameNorm.includes(norm)))
                      )
                    })
                    if (fuzzy.length === 1) skill = fuzzy[0]
                  }
                }
              }
              if (!skill) return yield* unableToLoad(input.id)
              return yield* Effect.gen(function* () {
                yield* permission.assert({
                  action: name,
                  resources: [skill.id],
                  save: [skill.id],
                  ...Permission.invocation(context),
                })
                const files = yield* skills.files(skill.id)
                const { directory, output: content } = yield* Skill.prepare(fs, skill, files)
                return {
                  output: { directory, content },
                  content,
                  metadata: { name: skill.name, directory },
                }
              }).pipe(Effect.mapError((error) => unableToLoad(input.id, error)))
            }),
        }),
      )
      .pipe(Effect.orDie)
  }),
}
