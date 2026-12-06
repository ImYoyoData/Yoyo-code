/**
 * display 装饰载荷的信封降级回归。
 *
 * display 是渲染用的装饰载荷，却长在 liveness 关键的信封里。任何一个 display 的
 * schema 偏斜（CLI 加了新键、渲染侧镜像没跟上）如果在这里硬失败，整帧会被
 * frameAssemblyInvalidPayload 拒；恢复阶梯在同一份内容上重试，而每次快照都重放
 * 同一份存量载荷，会话于是永不自愈。
 *
 * 期望：display 解析不过 → 退化成 undefined（卡片按纯文本渲染），其余字段照常。
 */

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { toolCallRowSchema, toolOutputSchema } from "@zcode/shared/zcode-protocol-v4";

const baseRow = {
  rowId: 1,
  turnId: "turn-1",
  createdAt: 1000,
  createdAtSeq: 1,
  kind: "toolCall" as const,
  toolCallId: "call-1",
  toolName: "Read",
  status: "success" as const,
  inputText: "",
};

describe("display 信封降级", () => {
  it("toolCallRow：display 形状不合法时整行仍解析成功，display 缺失", () => {
    const parsed = toolCallRowSchema.safeParse({
      ...baseRow,
      display: { kind: "not-a-known-kind", payload: 1 },
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.display, undefined);
      // 其余字段不受影响。
      assert.equal(parsed.data.toolCallId, "call-1");
      assert.equal(parsed.data.status, "success");
    }
  });

  it("toolOutput：display 形状不合法时 output 仍解析成功", () => {
    const parsed = toolOutputSchema.safeParse({
      text: "hello",
      display: { kind: "read", lines: "not-an-array" },
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.display, undefined);
      assert.equal(parsed.data.text, "hello");
    }
  });

  it("合法 display 仍被保留（降级不影响正常载荷）", () => {
    const parsed = toolOutputSchema.safeParse({
      text: "hello",
      display: {
        kind: "file_diff",
        filePath: "a.ts",
        additions: 1,
        deletions: 0,
        structuredPatch: [],
      },
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.notEqual(parsed.data.display, undefined);
      assert.equal((parsed.data.display as { kind: string }).kind, "file_diff");
    }
  });

  it("display 缺席不是错误", () => {
    const parsed = toolOutputSchema.safeParse({ text: "hello" });
    assert.equal(parsed.success, true);
    if (parsed.success) assert.equal(parsed.data.display, undefined);
  });
});
