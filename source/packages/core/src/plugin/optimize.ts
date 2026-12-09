export * as OptimizePlugin from "./optimize.js"

import { define, type Context } from "@opencode/plugin/effect/plugin"
import type { SessionHooks } from "@opencode/plugin/effect/session"
import { Model } from "@opencode/schema/model"
import { Effect } from "effect"
import { SessionSystemPrompt } from "../session/system-prompt.js"

import PROMPT_GPT from "./system-prompt/gpt.txt"
import PROMPT_ASTRA from "./system-prompt/gpt-astra.txt"
import PROMPT_KIMI from "./system-prompt/kimi.txt"
import PROMPT_META from "./system-prompt/meta.txt"
import PROMPT_TRINITY from "./system-prompt/trinity.txt"
import PROMPT_ANTHROPIC from "./system-prompt/anthropic.txt"

export const OpenAIPlugin = make("opencode.prompt.openai", (model) => {
  const id = model.id.toLowerCase()
  if (!id.includes("gpt")) return undefined
  return id.includes("astra") ? PROMPT_ASTRA : PROMPT_GPT
})

export const AnthropicPlugin = make(
  "opencode.prompt.anthropic",
  (model) => {
    const id = model.id.toLowerCase()
    if (!id.includes("claude")) return undefined
    return PROMPT_ANTHROPIC
  },
  "append",
)

// Both OpenAIToolsPlugin and AnthropicToolsPlugin are disabled intentionally until we can figure out a good ux for displaying
// heavy grep/glob usage done via shell or other mechanisms

export const OpenAIToolsPlugin = make("opencode.optimize.openai.tools", (model, tools) => {
  const ids = [model.id, model.modelID, model.family].join(" ").toLowerCase()
  if (!ids.includes("gpt")) return undefined
  delete tools.grep
  delete tools.glob
  return undefined
})

export const AnthropicToolsPlugin = make("opencode.optimize.anthropic.tools", (model, tools) => {
  const ids = [model.id, model.modelID, model.family].join(" ").toLowerCase()
  if (!ids.includes("claude")) return undefined
  delete tools.grep
  delete tools.glob
  return undefined
})

export const KimiPlugin = make("opencode.prompt.kimi", (model) =>
  model.id.toLowerCase().includes("kimi") ? PROMPT_KIMI : undefined,
)
export const ArceePlugin = make("opencode.prompt.arcee", (model) =>
  model.id.toLowerCase().includes("trinity") ? PROMPT_TRINITY : undefined,
)
export const MetaPlugin = make("opencode.prompt.meta", (model) => {
  if (!model.id.toLowerCase().includes("muse")) return undefined
  return PROMPT_META.replaceAll("{{MODEL_NAME}}", model.name)
})

const PROMPT_DEEPSEEK_EXECUTION = [
  "# DeepSeek Execution & Engineering Density Rules",
  "- ONE WRITE PER FILE: NEVER emit two `write` tool calls for the same file path in the same turn (a second `write` overwrites and destroys the first half). Always emit each complete file in ONE single `write` call.",
  "- HIGH-CRAFT CONCISE CODE (NO BLOAT): Deliver 100% of requested features with strong modern visual/UX polish in tight, clean, idiomatic code. For typical web apps, keep each file crisp and well-engineered (roughly ~100-180 lines HTML, ~180-320 lines CSS, ~200-350 lines JS) — ZERO giant ASCII comment banners (`/* ==== */`), ZERO verbose redundant CSS rules, ZERO 50-line repetitive `getElementById` lists (use a tiny `$ = id => document.getElementById(id)` helper). Every line must carry real functionality or visual craft.",
  "- ZERO POINTLESS SHELL / POWERSHELL: A successful `write` or `edit` call already guarantees the file is saved on disk. NEVER invoke `shell` / PowerShell (`Get-ChildItem`, `dir`, `ls`, `Select-String`, `Get-Content`, `cat`, `Test-Path`) just to confirm files exist or search strings in files you just wrote. For static HTML/CSS/JS projects with no build script, finish directly once all files are written cleanly.",
  "- PARALLEL CLEAN WRITES: When creating 2-3 independent files from scratch (e.g. `index.html`, `style.css`, `app.js`), write them cleanly in 1-2 turns max without wasted exploration or self-verification loops.",
].join("\n")

export const DeepSeekPlugin = make(
  "opencode.prompt.deepseek",
  (model) => {
    const id = `${model.id} ${model.modelID} ${model.family ?? ""}`.toLowerCase()
    if (!id.includes("deepseek")) return undefined
    return PROMPT_DEEPSEEK_EXECUTION
  },
  "append",
)

export const Plugins = [OpenAIPlugin, AnthropicPlugin, KimiPlugin, ArceePlugin, MetaPlugin, DeepSeekPlugin] as const

const models = new WeakMap<SessionHooks["context"], Model.Info>()

export const resolveModel = (ctx: Context, event: SessionHooks["context"]) =>
  Effect.gen(function* () {
    const cached = models.get(event)
    if (cached?.providerID === event.model.providerID && cached.id === event.model.id) return cached
    const model: Model.Info =
      (yield* ctx.model.list()).data.find(
        (model) => model.providerID === event.model.providerID && model.id === event.model.id,
      ) ?? Model.Info.default(event.model.providerID, event.model.id)
    models.set(event, model)
    return model
  })

function make(
  id: string,
  optimize: (model: Model.Info, tools: SessionHooks["context"]["tools"]) => string | undefined,
  mode: "override" | "append" = "override",
) {
  return define({
    id,
    effect: Effect.fn(`OptimizePlugin.${id}`)(function* (ctx) {
      const hook = (event: SessionHooks["context"]) =>
        Effect.gen(function* () {
          const model = yield* resolveModel(ctx, event)
          // Curate tools before rendering their guidance, including for agents with a custom system prompt.
          const template = optimize(model, event.tools)
          if (!template) return
          if ((yield* ctx.agent.get({ agentID: event.agent })).data.system) return
          const system = event.system[0]
          if (!system) return
          const rendered = SessionSystemPrompt.render(template, Object.keys(event.tools))
          const text = mode === "append" ? `${system.text}\n\n${rendered}` : rendered
          event.system[0] = { ...system, text }
        }).pipe(Effect.catch(() => Effect.void))
      yield* ctx.session.hook("context", hook)
      yield* ctx.session.hook("compaction", hook)
      yield* ctx.session.hook("generate", hook)
    }),
  })
}
