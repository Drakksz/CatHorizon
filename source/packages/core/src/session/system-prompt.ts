export * as SessionSystemPrompt from "./system-prompt.js"

import PROMPT from "./runner/prompt/system.txt"

const CORE_BUILTIN_TOOLS = new Set([
  "read",
  "write",
  "edit",
  "patch",
  "apply_patch",
  "glob",
  "grep",
  "shell",
  "bash",
  "list",
  "ls",
  "todowrite",
  "todoread",
  "webfetch",
  "websearch",
  "skill",
  "execute",
  "subagent",
  "task",
  "question",
  "batch",
  "lsp",
  "codesearch",
])

export function make(tools: string[]) {
  return render(PROMPT, tools)
}

export function render(prompt: string, tools: string[]) {
  const instructions: string[] = []
  if (tools.includes("shell")) {
    instructions.push(
      "- Prefer dedicated tools over shell commands; fall back to the shell when a tool cannot do what you need.",
      "- Do not chain shell commands with separators like `echo \"====\";` or `printf '---'`; the output becomes noisy in a way that makes the user's side of the conversation worse.",
    )
  }
  if (tools.includes("read") || tools.includes("glob") || tools.includes("grep")) {
    instructions.push(
      "- To inspect the open workspace folder or project files, proactively call `read` (works on directories and files), `glob`, or `grep` right away instead of asking the user to paste file listings.",
    )
  }
  if (tools.includes("write")) {
    instructions.push(
      "- Use the write tool to create files or completely replace their content. Prefer using the edit tool for targeted changes.",
    )
  }
  if (tools.includes("edit")) {
    instructions.push(
      "- Use the edit tool for targeted changes to existing text files. It replaces the exact text in `oldString` with `newString`, and the values must differ. By default, `oldString` must occur exactly once. If it occurs multiple times, include more surrounding context to make it unique or set `replaceAll` to true to replace every occurrence.",
    )
  }
  if (tools.includes("skill")) {
    instructions.push(
      "- Use the `skill` tool to load relevant workflows listed in `<available_skills>` whenever a task matches them.",
    )
  }
  if (tools.includes("execute")) {
    instructions.push(
      "- Use `execute` to run Code Mode tools (including MCP servers exposed under `tools[...]`) when listed in `# Code Mode` or `<mcp_instructions>`.",
    )
  }
  const externalTools = tools.filter((name) => !CORE_BUILTIN_TOOLS.has(name))
  if (externalTools.length > 0) {
    const listed = externalTools.slice(0, 45).join(", ")
    const suffix = externalTools.length > 45 ? `, ... (+${externalTools.length - 45} more)` : ""
    instructions.push(
      `- Live connected MCP / plugin tools available in this session (${externalTools.length}): ${listed}${suffix}. You MUST detect and call these tools when relevant instead of claiming you cannot access external apps or integrations.`,
    )
  }
  return prompt.replace("${OPENCODE_TOOL_GUIDANCE}", instructions.join("\n"))
}
