import assert from "node:assert/strict";
import test from "node:test";
import { completedToolPartMetadata } from "../src/runtime/methods/tool-part-metadata.js";

// 规格：docs/subagent-output-file-index-spec.md。

function result(overrides: Record<string, unknown>) {
  return {
    toolCallId: "call-1",
    toolName: "Agent",
    success: true,
    output: {
      status: "async_launched",
      isAsync: true,
      agentId: "agent_1",
      agentType: "general-purpose",
      description: "demo",
      prompt: "do it",
      childSessionId: "subagent_agent_1",
      backgroundTaskId: "agent_1",
      outputFile: "D:\\tmp\\agents\\agent_1\\output.txt",
      canReadOutputFile: true,
      ...overrides,
    },
  } as unknown as Parameters<typeof completedToolPartMetadata>[0];
}

test("后台启动的 Agent 结果写入结构化索引", () => {
  const metadata = completedToolPartMetadata(result({}));
  assert.deepEqual(metadata.subagent, {
    agentId: "agent_1",
    outputFile: "D:\\tmp\\agents\\agent_1\\output.txt",
    childSessionId: "subagent_agent_1",
  });
});

test("同步完成的 Agent 结果不写索引（没有 outputFile）", () => {
  const metadata = completedToolPartMetadata(
    result({ status: "completed", outputFile: undefined }),
  );
  assert.equal(metadata.subagent, undefined);
});

test("非 Agent 工具不写索引", () => {
  const base = result({});
  const metadata = completedToolPartMetadata({ ...base, toolName: "Bash" } as typeof base);
  assert.equal(metadata.subagent, undefined);
});

test("缺 agentId 或 outputFile 时不写索引", () => {
  assert.equal(completedToolPartMetadata(result({ agentId: "" })).subagent, undefined);
  assert.equal(completedToolPartMetadata(result({ outputFile: "" })).subagent, undefined);
});

test("索引可被 JSON 序列化并原样读回", () => {
  const metadata = completedToolPartMetadata(result({}));
  const roundTripped = JSON.parse(JSON.stringify(metadata)) as {
    subagent?: { agentId: string; outputFile: string };
  };
  assert.equal(roundTripped.subagent?.agentId, "agent_1");
  assert.equal(roundTripped.subagent?.outputFile, "D:\\tmp\\agents\\agent_1\\output.txt");
});
