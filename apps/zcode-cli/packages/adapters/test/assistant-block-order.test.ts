/**
 * assistant 内容块顺序规则回归。
 *
 * Anthropic 要求 assistant 轮次里的 tool_use 出现在文本之后。历史可能因为流式到达顺序
 * 出现「文本 → tool_use → 文本」，直接回放会被 provider 拒绝。这里钉住：
 * - 按 blockIndex 重建顺序
 * - tool_use 之后还有非工具块时把 tool_use 移到末尾
 * - 「思考 → tool_use(s) → 思考」保持原顺序（移动 tool_use 不影响思考签名）
 * - blockIndex 缺失时完全不重排（旧数据不能被静默改动）
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ModelId, ModelInputMessage, ModelProviderId } from "@zcode/contracts";
import { normalizeReasoningHistory } from "../src/model/reasoning-history-normalization.js";

const target = {
  providerId: "anthropic" as ModelProviderId,
  modelId: "claude-sonnet-4-5" as ModelId,
};

function assistant(
  content: ModelInputMessage["content"],
  toolCalls?: ModelInputMessage["toolCalls"],
): ModelInputMessage {
  return {
    role: "assistant",
    content,
    ...(toolCalls ? { toolCalls } : {}),
    providerId: target.providerId,
    modelId: target.modelId,
  };
}

/**
 * 顺序由 blockIndex 编码（消息结构是 content[] + toolCalls[] 两个数组，
 * 靠数组位置无法表达「工具夹在文本中间」），因此按 blockIndex 还原交错顺序。
 */
function blockKinds(message: ModelInputMessage): string[] {
  const content = Array.isArray(message.content) ? message.content : [];
  const entries: { index: number; kind: string }[] = [
    ...content.map((block) => ({
      index: "blockIndex" in block ? (block.blockIndex ?? -1) : -1,
      kind: block.type === "text" ? "text" : block.type,
    })),
    ...(message.toolCalls ?? []).map((call) => ({
      index: call.blockIndex ?? -1,
      kind: "tool",
    })),
  ];
  return entries.sort((left, right) => left.index - right.index).map((entry) => entry.kind);
}

describe("assistant 内容块顺序", () => {
  it("tool_use 之后还有文本时，tool_use 移到末尾", () => {
    const messages: ModelInputMessage[] = [
      { role: "user", content: "q" },
      assistant(
        [
          { type: "text", text: "first", blockIndex: 0 },
          { type: "text", text: "second", blockIndex: 2 },
        ],
        [{ id: "t1", name: "Read", input: {}, blockIndex: 1 }],
      ),
    ];

    const projected = normalizeReasoningHistory(messages, target);

    assert.deepEqual(blockKinds(projected[1]!), ["text", "text", "tool"]);
  });

  it("思考 → tool_use → 思考 保持原顺序", () => {
    // 末尾留一个文本块：否则最后的思考块会被既有的「移除尾部思考」规则删掉，
    // 测不到本规则。这里只关心 tool_use 是否被错误后移。
    const messages: ModelInputMessage[] = [
      { role: "user", content: "q" },
      assistant(
        [
          { type: "reasoning", text: "r1", blockIndex: 0 },
          { type: "reasoning", text: "r2", blockIndex: 2 },
          { type: "text", text: "answer", blockIndex: 3 },
        ],
        [{ id: "t1", name: "Read", input: {}, blockIndex: 1 }],
      ),
    ];

    const projected = normalizeReasoningHistory(messages, target);

    assert.deepEqual(blockKinds(projected[1]!), ["reasoning", "tool", "reasoning", "text"]);
  });

  it("blockIndex 缺失时不重排（旧数据不被静默改动）", () => {
    const messages: ModelInputMessage[] = [
      { role: "user", content: "q" },
      assistant(
        [
          { type: "text", text: "first" },
          { type: "text", text: "second" },
        ],
        [{ id: "t1", name: "Read", input: {} }],
      ),
    ];

    const projected = normalizeReasoningHistory(messages, target);

    // 顺序不变：文本在前、工具在后（原本就是这样），关键是没有因为缺索引而被重排或丢弃。
    assert.deepEqual(blockKinds(projected[1]!), ["text", "text", "tool"]);
  });

  it("纯空白文字块被去掉", () => {
    const messages: ModelInputMessage[] = [
      { role: "user", content: "q" },
      assistant([
        { type: "text", text: "real", blockIndex: 0 },
        { type: "text", text: "   ", blockIndex: 1 },
      ]),
    ];

    const projected = normalizeReasoningHistory(messages, target);

    assert.deepEqual(blockKinds(projected[1]!), ["text"]);
  });
});
