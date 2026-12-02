// 未注册工具的模型可见后缀：只说「没有」时模型不知道该换哪个，容易重复同一个调用。
// 判定顺序与文案见 docs/tool-call-shape-recovery-spec.md「未知 / 不可用工具的后缀」。
// 从 call-runner 拆出，避免继续撑大执行器主文件。

import { builtInTools } from "../handlers/index.js";
import type { ToolRegistry } from "../registry.js";

/** 内置工具名集合：模型调用到它们但本会话工具面没有时，按「不在本会话可用」解释。 */
const BUILT_IN_TOOL_NAMES: ReadonlySet<string> = new Set(
  builtInTools.map((entry) => entry.metadata.name),
);

/**
 * 未注册工具的后缀（以 `. ` 开头，空串表示没有可用提示）。
 * @param runtimeScope 子代理会话里内置工具不可用的原因与主代理不同。
 */
export function describeUnavailableTool(
  registry: ToolRegistry,
  toolName: string,
  runtimeScope: "main" | "subagent",
): string {
  // embedded search 不注册 Grep/Glob，但它们仍在 builtInTools 里，所以排在内置工具判定之前。
  if (toolName === "Grep" || toolName === "Glob") {
    if (!registry.has("Bash")) return `. ${toolName} is disabled for this session.`;
    return toolName === "Grep"
      ? ". Grep is not available in this session — search file contents with `grep` via the Bash tool instead."
      : ". Glob is not available in this session — find files with `find` via the Bash tool instead.";
  }
  if (BUILT_IN_TOOL_NAMES.has(toolName)) {
    return runtimeScope === "subagent"
      ? `. ${toolName} is not available inside subagents. Complete the task with the tools provided and return your findings in your final response.`
      : `. ${toolName} is not among the tools available here. Continue with the tools you have.`;
  }
  const lowerName = toolName.toLowerCase();
  const matches = registry.list().filter((name) => name.toLowerCase() === lowerName);
  return matches.length === 1 ? `. Tool names are case-sensitive: call ${matches[0]} instead.` : "";
}
