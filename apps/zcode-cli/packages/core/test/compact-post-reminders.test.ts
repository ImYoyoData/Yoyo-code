import assert from "node:assert/strict";
import test from "node:test";
import { buildPostCompactTodoReminderEntries } from "../src/runtime/helpers/compact-post-reminders.js";

// 规格：docs/compact-todo-restore-spec.md。

test("有 todo 时生成一条 todo_reminder 附件", () => {
  const entries = buildPostCompactTodoReminderEntries([
    { content: "实现登录", status: "in_progress" },
    { content: "补测试", status: "pending" },
  ]);

  assert.equal(entries.length, 1);
  const entry = entries[0]!;
  assert.equal(entry.metadata?.source, "todo_reminder");
  assert.equal(entry.kind, "attachment");
  const text = entry.kind === "attachment" ? entry.content : "";
  assert.match(text, /1\. \[in_progress\] 实现登录/);
  assert.match(text, /2\. \[pending\] 补测试/);
});

test("没有 todo 时不产生附件（避免空正文）", () => {
  assert.deepEqual(buildPostCompactTodoReminderEntries([]), []);
});
