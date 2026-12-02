import assert from "node:assert/strict";
import test from "node:test";
import { __titleGenerationExpectedSourcesForTest } from "../src/runtime/methods/session-title.js";

// 规格：docs/session-title-generation-spec.md。
// 生成门槛与写回 CAS 共用同一份期望集合；这里锁住集合内容，防止 "generated" 被加回去。

test("写回 CAS 的期望集合只含 default 与 first_input", () => {
  assert.deepEqual([...__titleGenerationExpectedSourcesForTest], ["default", "first_input"]);
});

test("已生成过（generated）的标题不在期望集合里", () => {
  assert.ok(!__titleGenerationExpectedSourcesForTest.includes("generated"));
});

test("用户重命名（custom）永远不在期望集合里", () => {
  assert.ok(!__titleGenerationExpectedSourcesForTest.includes("custom"));
});
