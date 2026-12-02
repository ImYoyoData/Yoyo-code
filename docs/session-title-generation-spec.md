# 会话标题生成契约

覆盖自动标题「什么时候生成、什么时候允许写回」。改动前先更新本文件。

对应上游 `zai-org/ZCode` 同步提交 `a4b4445` 里 `GENERATED_TITLE_EXPECTED_SOURCES` 的修复。

## 问题

写回路径用 `expectedTitleSources` 做 CAS，列表里含 `"generated"`：

- 生成门槛 `runtime.turnNumber !== 0` 与 `sessionTitleGenerationAttempted` 都是**进程内**状态；
- 冷恢复时两者重建为初始值；
- compact 后 active 历史只剩摘要，不改变这两个值。

于是冷恢复 / compact 之后的第一条消息会再生成一次标题，覆盖上一次的自动标题。

## 规则

1. **标题每个会话只生成一次**，判据是持久化的 `titleSource`。
2. 写回 CAS 的期望集合是 `["default", "first_input"]`：只有标题还没被自动生成过时才允许写。
   `"generated"` 已存在说明生成过，不再覆盖。
3. `"custom"`（用户重命名）永久优先：生成门槛与写回两处都短路。
4. 生成门槛另保持 `turnNumber === 0`、`sessionTitleGenerationAttempted === false`、
   `titleGeneration.enabled !== false`、非子会话、非短输入等既有条件不变。
5. 请求前的 `shouldPersistSessionTitle` 判断与写回 CAS 共用同一个期望集合函数，两处不得分叉。

## 验收场景

- 标题 `titleSource: "default"` → 允许生成并写回，写回后为 `"generated"`。
- 标题 `titleSource: "first_input"` → 允许生成并写回。
- 标题已是 `"generated"` → **不生成**，也不覆盖。
- 标题 `"custom"` → 不生成。
- 冷恢复后 `turnNumber` 归零、`titleSource: "generated"` → 不覆盖旧标题。
