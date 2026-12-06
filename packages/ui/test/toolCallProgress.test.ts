import assert from "node:assert/strict";
import { test } from "node:test";
import { readToolCallProgress } from "../src/ToolCallBlocks/ToolCallProgressIndicator.js";

/**
 * 工具卡进度读取。
 *
 * 这一段是「渲染层不因装饰载荷畸形而崩」的边界：progress 是可选装饰，
 * 形状不对时返回 null 让卡片退化成纯文本，而不是让整条消息报错。
 */

test("读取合法进度：fraction + message", () => {
  const result = readToolCallProgress({
    progress: { fraction: 0.5, message: "正在处理", updatedAt: 1000 },
  });
  assert.equal(result?.fraction, 0.5);
  assert.equal(result?.message, "正在处理");
});

test("读取旧口径进度：只有 bytes 与预览行", () => {
  const result = readToolCallProgress({
    progress: { bytes: 2048, previewLine: "line", updatedAt: 1000 },
  });
  assert.equal(result?.bytes, 2048);
  assert.equal(result?.previewLine, "line");
  // 旧口径没有 fraction，渲染层据此走不确定扫光。
  assert.equal(result?.fraction, undefined);
});

test("raw 无 progress 时返回 null", () => {
  assert.equal(readToolCallProgress({}), null);
  assert.equal(readToolCallProgress({ rawOutput: "x" }), null);
});

test("raw 不是对象时返回 null，不抛错", () => {
  assert.equal(readToolCallProgress(null), null);
  assert.equal(readToolCallProgress(undefined), null);
  assert.equal(readToolCallProgress("text"), null);
  assert.equal(readToolCallProgress(42), null);
});

test("进度形状不合法时返回 null，不让卡片崩", () => {
  // fraction 越界不在 0..1。
  assert.equal(readToolCallProgress({ progress: { fraction: 2, updatedAt: 1000 } }), null);
  // 缺 updatedAt（必填）。
  assert.equal(readToolCallProgress({ progress: { fraction: 0.3 } }), null);
});
