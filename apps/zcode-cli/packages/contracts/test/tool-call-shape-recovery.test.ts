import assert from "node:assert/strict";
import test from "node:test";
import { ReadInputSchema } from "../src/tools/read.js";
import { isUnparsedToolInput, markUnparsedToolInput } from "../src/tools/contract.js";

// 规格：docs/tool-call-shape-recovery-spec.md。

function parseRead(input: unknown) {
  const result = ReadInputSchema.safeParse(input);
  assert.ok(result.success, JSON.stringify(result.error?.issues));
  return result.data as { file_path?: string; limit?: number; offset?: number };
}

test("limit 为 0 / 负数时用默认行数，不报错", () => {
  assert.equal(parseRead({ file_path: "a.ts", limit: 0 }).limit, undefined);
  assert.equal(parseRead({ file_path: "a.ts", limit: -1 }).limit, undefined);
});

test("offset 为负数时删除", () => {
  assert.equal(parseRead({ file_path: "a.ts", offset: -5 }).offset, undefined);
});

test("数字字符串与单元素数组被修正", () => {
  const parsed = parseRead({ file_path: "a.ts", limit: "5", offset: ["2"] });
  assert.equal(parsed.limit, 5);
  assert.equal(parsed.offset, 2);
});

test("length 别名转成 limit，两者都在时保留 limit", () => {
  assert.equal(parseRead({ file_path: "a.ts", length: 20 }).limit, 20);
  assert.equal(parseRead({ file_path: "a.ts", length: 20, limit: 7 }).limit, 7);
  assert.equal("length" in parseRead({ file_path: "a.ts", length: 20 }), false);
});

test("合理的范围参数原样保留", () => {
  const parsed = parseRead({ file_path: "a.ts", limit: 50, offset: 10 });
  assert.equal(parsed.limit, 50);
  assert.equal(parsed.offset, 10);
});

test("非对象输入仍走原有校验", () => {
  assert.equal(ReadInputSchema.safeParse("not an object").success, false);
  assert.equal(ReadInputSchema.safeParse({}).success, false);
});

test("解析失败的标记不能被 JSON 序列化带出去", () => {
  const marked = markUnparsedToolInput("{bad json");
  assert.ok(isUnparsedToolInput(marked));
  assert.equal(JSON.stringify(marked), "{}");
  assert.deepEqual(Object.keys(marked), []);
});

test("普通空对象不会被误判为解析失败", () => {
  assert.equal(isUnparsedToolInput({}), false);
  assert.equal(isUnparsedToolInput(null), false);
  assert.equal(isUnparsedToolInput(markUnparsedToolInput("x")), true);
});
