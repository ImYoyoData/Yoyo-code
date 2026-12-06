import assert from "node:assert/strict";
import { test } from "node:test";
import { readAskUserQuestionAnswers } from "../src/lib/askUserQuestion.js";

/**
 * Claude 系 AskUserQuestion 的 `"问题"="答案"` 文本输出回归。
 *
 * 不认这段文本时，这类结果会被当作「没有回答」，工具块显示成「没有可回答的问题」，
 * 用户明明答过了却看不到答案。
 */

test("整段输出就是 `\"问题\"=\"答案\"` 文本时能解析出答案", () => {
  const answers = readAskUserQuestionAnswers({
    output: '"用哪个数据库?"="PostgreSQL"',
  });
  assert.deepEqual(answers, { "用哪个数据库?": "PostgreSQL" });
});

test("多条问答一次解析", () => {
  const answers = readAskUserQuestionAnswers({
    output: '"语言"="TypeScript" "测试框架"="vitest"',
  });
  assert.deepEqual(answers, { 语言: "TypeScript", 测试框架: "vitest" });
});

test("答案藏在 text 字段里也能解析", () => {
  const answers = readAskUserQuestionAnswers({
    output: { text: '"用哪个包管理器?"="pnpm"' },
  });
  assert.deepEqual(answers, { "用哪个包管理器?": "pnpm" });
});

test("空答案保留为空串（用户选择了跳过自由输入）", () => {
  const answers = readAskUserQuestionAnswers({
    output: '"要不要继续?"=""',
  });
  assert.deepEqual(answers, { "要不要继续?": "" });
});

test("普通 JSON 输出仍走原有路径，不被文本规则误吞", () => {
  const answers = readAskUserQuestionAnswers({
    output: JSON.stringify({ answers: { "用哪个数据库?": "MySQL" } }),
  });
  assert.deepEqual(answers, { "用哪个数据库?": "MySQL" });
});

test("不含问答对的文本不产生答案", () => {
  assert.equal(readAskUserQuestionAnswers({ output: "已完成" }), undefined);
  assert.equal(readAskUserQuestionAnswers({ output: "" }), undefined);
});
