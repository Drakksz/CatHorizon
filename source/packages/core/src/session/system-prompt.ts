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
  if (tools.includes("shell") || tools.includes("bash")) {
    instructions.push(
      "- STRICT SPEED RULE: NEVER use `shell` / PowerShell (`Get-Content`, `Set-Content`, `Out-File`, `Get-ChildItem`, `ls`, `dir`, `cat`, `type`, `Select-String`, `New-Item`, `echo >`) to read, list, search, create, or edit files. ALWAYS use native filesystem tools (`read`, `glob`, `grep`, `write`, `edit`) directly — they access the PC in <2ms without spawning PowerShell. Reserve `shell` ONLY for builds, tests, git, package managers, or running executables.",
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
      "- ONLY call the `skill` tool when the user explicitly requests a matching specialized workflow from `<available_skills>`. NEVER load unrelated skills during ordinary coding, debugging, or script edits.",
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
      `- Optional external MCP / plugin tools (${externalTools.length}): ${listed}${suffix}. ONLY invoke an external MCP tool when the user's task specifically targets that external app/integration (e.g. Roblox Studio, Blender, REA/binary analysis, ChatCut). For regular local files, scripts, and debugging, use core tools (read/write/edit/glob/grep/shell) directly and NEVER probe unrelated MCP servers.`,
    )
  }
  return prompt.replace("${OPENCODE_TOOL_GUIDANCE}", instructions.join("\n"))
}
