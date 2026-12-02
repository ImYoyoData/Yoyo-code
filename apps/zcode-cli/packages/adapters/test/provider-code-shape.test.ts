import assert from "node:assert/strict";
import test from "node:test";
import { isProviderCodeShaped } from "../src/model/model-execution.js";

// 规格：docs/provider-code-shape-spec.md。

test("数字与短标识符形状的码值通过", () => {
  for (const value of ["3007", "1113", "1308", "insufficient_quota", "invalid_api_key", "a.b:c-d_e"]) {
    assert.ok(isProviderCodeShaped(value), value);
  }
});

test("多行脚本、空串、含空格、超长的字符串被拒绝", () => {
  const script = "#!/bin/sh\nrm -rf /\n";
  for (const value of [script, "", "code with spaces", "a".repeat(65), "中文码", "3007\n"]) {
    assert.ok(!isProviderCodeShaped(value), JSON.stringify(value));
  }
});

test("64 字符以内的码值仍然通过（边界）", () => {
  assert.ok(isProviderCodeShaped("a".repeat(64)));
});
