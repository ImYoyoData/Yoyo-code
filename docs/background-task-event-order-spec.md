# 后台任务事件顺序契约

覆盖 `BackgroundTaskStarted` / `Completed` 的写入时序。改动前先更新本文件。

对应上游 `zai-org/ZCode` 同步提交 `a4b4445` 里 subagent 后台启动事件的修复。

## 问题

`BackgroundTaskTracker.trackBackgroundTask` 先 `registerRuntimeBackgroundTask`，再 `await`
发 `BackgroundTaskStarted(running)`。若 child 在这个间隙里已经结束：

1. runner 收尾把 registry 条目改成终态并**发起** `BackgroundTaskCompleted`；
2. tracker 随后发 `BackgroundTaskStarted(running)`。

event store 在**发起写入时**分配序号，所以 Started 排在 Completed 之后。投影按后到的事件
处理，任务会一直显示「运行中」。

## 规则

1. **登记后同步读一次 registry**：条目已是终态时不写 `BackgroundTaskStarted`，只保留之后的
   追踪与收尾（Completed 由提交终态的一方负责写）。
2. 判断与登记在同一段同步代码内完成，中间不得有 `await`——`await` 之后 registry 可能又被推进，
   判断就不再代表登记时刻的事实。
3. `Started` 回归后，`model_retry_scheduled` 式的「只写一次」约束仍生效：同一个 taskId 的
   Started 最多一条。
4. 非终态条目维持原有行为：照常发 Started，失败时回滚登记并抛出。

## 验收场景

- child 在 tracker 开始追踪前结束 → 不写 Started，只写 Completed，投影显示终态。
- 正常后台任务 → Started 先于 Completed。
- `BackgroundTaskStarted` 写入失败 → 仍回滚 pollers 与 registry 登记。
