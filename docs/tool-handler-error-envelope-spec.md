# 工具 handler 可预期错误的 envelope 契约

覆盖 handler 抛出的「可预期输入错误」如何进入模型可见内容。改动前先更新本文件。

对应上游 `zai-org/ZCode` 同步提交 `a4b4445` 里多条「不带 `<tool_use_error>`」的修复。

## 问题

部分 handler 的可预期输入错误直接抛出裸 error：任务不存在、任务已结束、缺少 task_id、
找不到技能、message 只有空白、目标不是普通文件。`Edit` 的同类失败一直返回带信封的 error。
模型在裸 error 上会把它当成环境故障或模型请求失败，表现为重复同一个调用或改写无关参数。

## 规则

1. **判定收在执行器一处**：`createErrorResult` 里，若错误是
   `CoreErrorType.ToolExecutionFailed` 且 `recoverable === true`、且没有现成的
   `toolHandlerFailure`，统一加 `<tool_use_error>…</tool_use_error>` 信封。
2. **handler 只表达「这是可恢复的输入错误」**：用 `createCoreError(ToolExecutionFailed, msg,
   { recoverable: true })`，文本本身不变。
3. **配置/环境错误不带信封**：端口未注入等使用其它错误类型或 `recoverable: false`。
4. **已有 `toolHandlerFailure` 契约优先**：带该字段的错误继续按原路径加信封，不重复包装。
5. 信封只影响 provider 可见内容；UI 与日志里的 `error.message` 仍是裸文本。

## 验收场景

- `TaskStop` 传不存在的 task_id → `<tool_use_error>No task found with ID: …</tool_use_error>`。
- `Skill` 找不到技能 → 带信封。
- `SendMessage` 的 message 只有空白 → 带信封。
- 端口未配置（`ConfigurationError`）→ 不带信封。
