import {
  COMPLETED_TOOL_PART_METADATA_SCHEMA_VERSION,
  type CompletedToolPartMetadata,
  type ToolExecutionResult,
} from "../deps.js";
import { createMcpToolDisplay } from "../../tool/executor/result-display.js";

export function mcpToolPartMetadata(
  presentation:
    | { serverName: string; toolName: string; description?: string }
    | undefined,
): CompletedToolPartMetadata | undefined {
  const display = createMcpToolDisplay(presentation);
  return display
    ? { schemaVersion: COMPLETED_TOOL_PART_METADATA_SCHEMA_VERSION, display }
    : undefined;
}

export function completedToolPartMetadata(
  result: ToolExecutionResult,
): CompletedToolPartMetadata {
  const serialization = result.serialization
    ? {
        truncated: result.serialization.truncated,
        originalBytes: result.serialization.originalBytes,
        returnedBytes: result.serialization.returnedBytes,
        budgetStrategy: result.serialization.budgetStrategy,
        ...(result.serialization.artifactPath
          ? { artifactPath: result.serialization.artifactPath }
          : {}),
      }
    : undefined;
  return {
    schemaVersion: COMPLETED_TOOL_PART_METADATA_SCHEMA_VERSION,
    ...(result.display ? { display: result.display } : {}),
    ...(serialization ? { serialization } : {}),
    // resume 需要恢复模型当时真实读到的文件快照；只依赖 tool_result 文本
    // 会把主路径绑死在 provider 展示格式上，所以新 session 结构化持久化 read-state。
    ...(result.readFileStateMetadata ? { readFileState: result.readFileStateMetadata } : {}),
    ...subagentIndexMetadata(result),
  };
}

/**
 * 后台子代理的结构化索引：`SendMessage` 冷恢复据此把 agentId 解析回 outputFile。
 * 原先父 transcript 只有模型可见文本（`agentId:` / `output_file:` 行），runner 的
 * `resolveAgentOutputFile` 因此恒返回 undefined，冷恢复机制永不触发。
 * 规格：docs/subagent-output-file-index-spec.md。
 */
function subagentIndexMetadata(
  result: ToolExecutionResult,
): Pick<CompletedToolPartMetadata, "subagent"> | Record<string, never> {
  if (result.toolName !== "Agent") return {};
  const output = result.output;
  if (typeof output !== "object" || output === null || Array.isArray(output)) return {};
  const record = output as Record<string, unknown>;
  if (record.status !== "async_launched") return {};
  const agentId = record.agentId;
  const outputFile = record.outputFile;
  if (typeof agentId !== "string" || agentId.length === 0) return {};
  if (typeof outputFile !== "string" || outputFile.length === 0) return {};
  const childSessionId = record.childSessionId;
  return {
    subagent: {
      agentId,
      outputFile,
      ...(typeof childSessionId === "string" && childSessionId.length > 0
        ? { childSessionId }
        : {}),
    },
  };
}
