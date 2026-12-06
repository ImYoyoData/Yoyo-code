/**
 * 签名修复标记（`signedReasoningReset`）的历史清理回归。
 *
 * 修复前的行为：一次请求被 thinking 签名拒绝后，只在**本次请求副本**里去掉签名块并重发；
 * 历史里的块不变，于是下个请求又发出去、又 400，每一轮都先付一次失败加一次零延迟重试。
 *
 * 现在的行为：修复成功后产出的 assistant 带 `signedReasoningReset`；投影时把**最后一个**
 * 标记之前的历史按同一规则清掉，标记本身及之后的消息保持原样。
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ModelInputMessage, ModelProviderId, ModelId } from "@zcode/contracts";
import { normalizeReasoningHistory } from "../src/model/reasoning-history-normalization.js";

const target = {
  providerId: "anthropic" as ModelProviderId,
  modelId: "claude-sonnet-4-5" as ModelId,
};

function signedReasoning(text: string, signature: string) {
  return {
    type: "reasoning" as const,
    text,
    providerOptions: { anthropic: { signature } },
  };
}

function assistant(content: ModelInputMessage["content"]): ModelInputMessage {
  return { role: "assistant", content, providerId: target.providerId, modelId: target.modelId };
}

describe("signedReasoningReset 标记前的历史清理", () => {
  it("标记之前的已签名 reasoning 被清掉，标记之后的不动", () => {
    // 历史：user → assistant(签名块，被拒过) → user → assistant(标记) → user → assistant(签名块，合法)
    // 标记说明「它之前的签名都被判失效」：清理只作用于标记之前。
    const early = assistant([signedReasoning("old", "sig_1"), { type: "text", text: "answer one" }]);
    const marked: ModelInputMessage = {
      ...assistant([{ type: "text", text: "answer two" }]),
      signedReasoningReset: true,
    };
    const later = assistant([
      signedReasoning("later", "sig_2"),
      { type: "text", text: "answer three" },
    ]);
    const messages: ModelInputMessage[] = [
      { role: "user", content: "first" },
      early,
      { role: "user", content: "second" },
      marked,
      { role: "user", content: "third" },
      later,
    ];

    const projected = normalizeReasoningHistory(messages, target);

    // 标记之前：已签名 reasoning 被移除，正文保留。
    assert.deepEqual(projected[1]!.content, [{ type: "text", text: "answer one" }]);
    // 标记之后：原样保留（含签名）。
    assert.deepEqual(projected[5]!.content, [
      signedReasoning("later", "sig_2"),
      { type: "text", text: "answer three" },
    ]);
  });

  it("有多个标记时以最后一个为准", () => {
    const firstSigned = assistant([
      signedReasoning("a", "sig_a"),
      { type: "text", text: "one" },
    ]);
    const firstMarker: ModelInputMessage = {
      ...assistant([{ type: "text", text: "two" }]),
      signedReasoningReset: true,
    };
    const secondSigned = assistant([
      signedReasoning("b", "sig_b"),
      { type: "text", text: "three" },
    ]);
    const secondMarker: ModelInputMessage = {
      ...assistant([{ type: "text", text: "four" }]),
      signedReasoningReset: true,
    };
    const messages: ModelInputMessage[] = [
      { role: "user", content: "u1" },
      firstSigned,
      { role: "user", content: "u2" },
      firstMarker,
      { role: "user", content: "u3" },
      secondSigned,
      { role: "user", content: "u4" },
      secondMarker,
      { role: "user", content: "u5" },
    ];

    const projected = normalizeReasoningHistory(messages, target);

    // 两个标记之前的签名块（firstSigned、secondSigned）都被清理。
    assert.deepEqual(projected[1]!.content, [{ type: "text", text: "one" }]);
    assert.deepEqual(projected[5]!.content, [{ type: "text", text: "three" }]);
  });

  it("没有标记时行为不变", () => {
    const messages: ModelInputMessage[] = [
      { role: "user", content: "u1" },
      assistant([signedReasoning("a", "sig_a"), { type: "text", text: "one" }]),
    ];

    const projected = normalizeReasoningHistory(messages, target);

    // 没有标记：签名块按原有规则保留（同模型回放是合法的）。
    assert.deepEqual(projected[1]!.content, [
      signedReasoning("a", "sig_a"),
      { type: "text", text: "one" },
    ]);
  });
});
