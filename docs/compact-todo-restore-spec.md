# compact 后补回 todo 列表契约

覆盖完整压缩把历史替换成摘要后，待办列表如何回到模型上下文。改动前先更新本文件。

对应上游 `zai-org/ZCode` 同步提交 `a4b4445` 的 compact-task-status 修复。

## 问题

压缩后的历史只剩摘要。摘要按设计不保证写到每个运行中的任务，模型因此会遗忘待办，
重复启动同一个任务或漏掉仍在进行的工作。

## 规则

1. **compact 成功后补回一条 `todo_reminder` 附件**，内容是当前 session 的完整 todo 列表
   （序号 + 状态 + 内容）。
2. **列表为空时不补回**：没有内容就不产生一条空公告（空正文会触发
   `System reminder body cannot be empty`）。
3. **状态来源是唯一的**：`sessionStore.readTodos({ sessionID })`，与 turn-loop 的常规
   todo 提醒同源；读失败按既有 `readSessionTodosForContext` 降级为空列表并记 warn，
   不影响 compact 本身。
4. 补回顺序：plan 文件引用 → 文件读取状态 → todo 列表，都排在保留段之后。
5. 只在完整压缩后补回；microcompact 不产生摘要替换，不补。

## 验收场景

- 有 3 条 todo → compact 后摘要之后出现一条 `todo_reminder`，三条按序罗列。
- 没有 todo → 不产生该附件。
- todo 读取抛错 → compact 正常完成，日志有 warn，不补回。
- 冷恢复后条目按原文重放，不二次生成。
