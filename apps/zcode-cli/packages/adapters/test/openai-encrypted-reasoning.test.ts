/**
 * OpenAI Responses 加密推理的投影与拒绝修复回归。
 *
 * 密文绑定生成它的模型与服务。换模型/Provider、换组织 API Key、网关路由到别的上游账号
 * 或会话闲置后密文过期，上游都会拒绝；不处理的话后续每个请求（含 compact）都会重放
 * 同一段密文并失败。
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ModelId, ModelInputMessage, ModelProviderId } from "@zcode/contracts";
import {
  isOpenAiEncryptedReasoningRejection,
  normalizeOpenAiReasoningHistory,
  repairReasoningHistoryAfterRejection,
} from "../src/model/reasoning-history-normalization.js";

const target = {
  providerId: "openai" as ModelProviderId,
  modelId: "gpt-5.1" as ModelId,
};

function encryptedReasoning(text: string, cipher: string) {
  return {
    type: "reasoning" as const,
    text,
    providerOptions: { openai: { reasoningEncryptedContent: cipher } },
  };
}

function assistant(content: ModelInputMessage["content"], overrides: Partial<ModelInputMessage> = {}) {
  return {
    role: "assistant" as const,
    content,
    providerId: target.providerId,
    modelId: target.modelId,
    ...overrides,
  };
}

describe("OpenAI 加密推理的请求投影", () => {
  it("同模型保留密文", () => {
    const messages: ModelInputMessage[] = [
      { role: "user", content: "q" },
      assistant([encryptedReasoning("r", "cipher-1"), { type: "text", text: "a" }]),
    ];
    const projected = normalizeOpenAiReasoningHistory(messages, target);
    assert.deepEqual(projected[1]!.content, [
      encryptedReasoning("r", "cipher-1"),
      { type: "text", text: "a" },
    ]);
  });

  it("换模型后删除密文，正文保留", () => {
    const messages: ModelInputMessage[] = [
      { role: "user", content: "q" },
      assistant([encryptedReasoning("r", "cipher-1"), { type: "text", text: "a" }]),
    ];
    const otherModel = { ...target, modelId: "gpt-5.1-mini" as ModelId };
    const projected = normalizeOpenAiReasoningHistory(messages, otherModel);
    assert.deepEqual(projected[1]!.content, [{ type: "text", text: "a" }]);
  });

  it("修复标记之前的密文被删除，标记之后保留", () => {
    const early = assistant([encryptedReasoning("r1", "cipher-1"), { type: "text", text: "a" }]);
    const marked = assistant([{ type: "text", text: "b" }], { signedReasoningReset: true });
    const later = assistant([encryptedReasoning("r2", "cipher-2"), { type: "text", text: "c" }]);
    const messages: ModelInputMessage[] = [
      { role: "user", content: "q1" },
      early,
      { role: "user", content: "q2" },
      marked,
      { role: "user", content: "q3" },
      later,
    ];

    const projected = normalizeOpenAiReasoningHistory(messages, target);

    assert.deepEqual(projected[1]!.content, [{ type: "text", text: "a" }]);
    assert.deepEqual(projected[5]!.content, [
      encryptedReasoning("r2", "cipher-2"),
      { type: "text", text: "c" },
    ]);
  });
});

describe("OpenAI 加密推理拒绝识别", () => {
  it("结构化错误码命中", () => {
    const error = Object.assign(new Error("400 invalid_encrypted_content"), { status: 400 });
    assert.equal(isOpenAiEncryptedReasoningRejection(error), true);
  });

  it("无 code 的兼容网关原文命中", () => {
    const error = Object.assign(
      new Error("The encrypted content could not be verified."),
      { status: 400 },
    );
    assert.equal(isOpenAiEncryptedReasoningRejection(error), true);
  });

  it("非 400 或无关文案不命中", () => {
    assert.equal(
      isOpenAiEncryptedReasoningRejection(
        Object.assign(new Error("invalid_encrypted_content"), { status: 500 }),
      ),
      false,
    );
    assert.equal(
      isOpenAiEncryptedReasoningRejection(
        Object.assign(new Error("rate limited"), { status: 400 }),
      ),
      false,
    );
  });
});

describe("按 providerKind 分流拒绝修复", () => {
  it("openai 分支删除密文", () => {
    const messages: ModelInputMessage[] = [
      { role: "user", content: "q" },
      assistant([encryptedReasoning("r", "cipher-1"), { type: "text", text: "a" }]),
    ];
    const error = Object.assign(new Error("invalid_encrypted_content"), { status: 400 });
    const repaired = repairReasoningHistoryAfterRejection(messages, error, "openai");
    assert.deepEqual(repaired?.[1]?.content, [{ type: "text", text: "a" }]);
  });

  it("anthropic 分支不处理 OpenAI 的密文", () => {
    const messages: ModelInputMessage[] = [
      { role: "user", content: "q" },
      assistant([encryptedReasoning("r", "cipher-1"), { type: "text", text: "a" }]),
    ];
    const error = Object.assign(new Error("invalid_encrypted_content"), { status: 400 });
    assert.equal(repairReasoningHistoryAfterRejection(messages, error, "anthropic"), undefined);
  });
});
