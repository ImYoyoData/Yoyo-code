# 工具结果 part 状态契约

覆盖 completed tool part 的 `status` 与 `metadata.isError`。改动前先更新本文件。

## 问题

`turn-tools` 写 tool part 时只看 `result.success`：

- `success: true` 但 `is_error: true` 的结果（Bash 非零退出、MCP `isError`）写成
  `status: "completed"`；
- `success: false` 写成 `status: "error"`。

live 模型侧用的是 `isErrorForToolResult`（我们已经在 metadata 里持久化了 `isError`），
但 UI / 投影读的是 part 的 `status`。于是同一个结果在模型侧是错误、在 UI 上是成功，
呈现不一致。

## 规则

1. **可见状态统一取 `isError`**：`success: true` 但 `isError: true` 的 part 写
   `status: "error"`，`state.error` 用模型可见内容。
2. **`metadata.isError` 保留**：冷恢复仍靠它区分（见
   [tool-result-is-error-resume-spec.md](./tool-result-is-error-resume-spec.md)）。
3. `success: false` 的行为不变。
4. 媒体附件只在真正成功（`success === true`）时持久化，不因状态改写而变化。

## 验收场景

- Bash 非零退出 → part `status: "error"`，`metadata.isError: true`，冷恢复仍为 `is_error`。
- MCP `isError: true` → 同上。
- 普通成功 → `status: "completed"`，没有 `isError`。
- 抛异常失败 → `status: "error"`，行为与改动前一致。
