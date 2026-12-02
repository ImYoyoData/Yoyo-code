# 工具结果 is_error 的冷恢复契约

覆盖 live 与冷恢复对 `tool_result.is_error` 的一致性。改动前先更新本文件。

对应上游 `zai-org/ZCode` 同步提交 `a4b4445` 里 `session-history-hydrator.ts` 的修复。

## 问题

live 链路用 `isErrorForToolResult(result)` 决定 `is_error`：`!success`、`output.isError` /
`output.is_error`、Bash 的 `interrupted` / provider 错误都算错误。

冷恢复时 hydrator 对 `status: "completed"` 的 tool part 固定传 `true`（即 success），
`completed` 状态里也没有任何字段记录这个判定。于是：

- Bash 非零退出、MCP `isError` 这类 `success: true` 但模型应看到 `is_error` 的结果，
  冷恢复后变成成功结果。

## 规则

1. **判定只算一次，写在产生它的地方**：`turn-tools` 写入 completed part 时，若
   `isErrorForToolResult` 为真，在 `state.metadata` 里写 `isError: true`。
2. **恢复读同一个字段**：hydrator 对 completed part 传 `metadata.isError === true` 作为
   `addToolResult` 的 `isError`。
3. 旧会话没有该字段时按 `false` 处理——与改动前的行为一致，不引入新的错误标记。
4. `status: "error"` 的 part 不受影响：它本来就按错误恢复。

## 验收场景

- Bash 非零退出 → live 与冷恢复都是 `is_error: true`。
- MCP `isError: true` → live 与冷恢复一致。
- 普通成功工具 → 冷恢复仍是 `is_error: false`。
- 旧 session（无 `metadata.isError`）→ 按成功恢复，行为与改动前相同。
