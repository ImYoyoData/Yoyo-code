import assert from "node:assert/strict";
import test from "node:test";
import { formatCompactSummary } from "../src/compact/prompt.js";

// 规格：docs/compact-summary-text-spec.md。

test("摘要正文里的 $&、$'、$$、$` 原样保留", () => {
  const tricky = "use $& and $' and $$ and $` literally";
  const formatted = formatCompactSummary(`<summary>${tricky}</summary>`);

  assert.equal(formatted, `Summary:\n${tricky}`);
});

test("摘要标签之后的额外文本原样保留", () => {
  const formatted = formatCompactSummary("<summary>done</summary>\ntrailing $' text");

  assert.equal(formatted, "Summary:\ndone\ntrailing $' text");
});

test("先删 analysis，再替换 summary", () => {
  const formatted = formatCompactSummary(
    "<analysis>hidden $& content</analysis><summary>visible $& summary</summary>",
  );

  assert.equal(formatted, "Summary:\nvisible $& summary");
});

test("没有 summary 标签时只 trim 并压缩连续空行（行尾空白不动）", () => {
  assert.equal(formatCompactSummary("  a $& b\n\n\n  c  "), "a $& b\n\n  c");
});

test("空输入返回空串", () => {
  assert.equal(formatCompactSummary(undefined), "");
  assert.equal(formatCompactSummary("   "), "");
});
