import assert from "node:assert/strict";
import test from "node:test";
import { isUnparsedToolInput } from "@zcode/contracts";
import { normalizeModelToolInput } from "../src/model/tool-input-normalization.js";

// 规格：docs/tool-call-shape-recovery-spec.md「Malformed tool input JSON」。

const OPTIONS = { source: "generateText" as const };

test("非法 JSON 返回带标记的空对象，而不是普通空对象", () => {
  const result = normalizeModelToolInput("{not json", OPTIONS);
  assert.ok(isUnparsedToolInput(result));
  assert.deepEqual(result, {});
});

test("只含空白与空串一样按「没给参数」处理", () => {
  for (const input of ["", "   ", "\n\t "]) {
    const result = normalizeModelToolInput(input, OPTIONS);
    assert.deepEqual(result, {});
    assert.equal(isUnparsedToolInput(result), false, JSON.stringify(input));
  }
});

test("JSON null 仍是普通空对象，不进标记路径", () => {
  const fromString = normalizeModelToolInput("null", OPTIONS);
  const fromNative = normalizeModelToolInput(null, OPTIONS);
  assert.deepEqual(fromString, {});
  assert.deepEqual(fromNative, {});
  assert.equal(isUnparsedToolInput(fromString), false);
  assert.equal(isUnparsedToolInput(fromNative), false);
});

test("合法 JSON 原样返回", () => {
  assert.deepEqual(normalizeModelToolInput('{"file_path":"a.ts"}', OPTIONS), {
    file_path: "a.ts",
  });
  assert.deepEqual(normalizeModelToolInput({ file_path: "a.ts" }, OPTIONS), { file_path: "a.ts" });
});
