# Subagent SendMessage 冷恢复规格

覆盖 `SendMessage` 在 `RuntimeTaskRegistry` 未命中目标子代理时的磁盘冷恢复。改动前先更新本文件。

## 问题

子代理的 `RuntimeTaskRegistry` 只存在于内存。App 重启后父模型 transcript 里仍保留 `agentId`，
但 `sendMessageToLocalAgent` 找不到 registry 条目，只能返回
`No active local_agent task found for target ...`。

## 状态所有者

- **runtime registry**：唯一活跃任务事实。恢复期间若 registry 已有同一 `agentId`，一律以 registry 为准。
- **磁盘 `metadata.json`**：由 `writeAgentMetadataFile` 写入，位于 `output.txt` 同目录；只作为冷恢复
  输入，不新增写入格式。
- **父 transcript 索引**：`ExploreSubagentPortOptions.resolveAgentOutputFile` 按 `agentId` 返回
  `outputFile`；runner 不自己推导输出目录。

## 触发与规则

1. 仅当 `registry.get(request.to)` 未命中时尝试冷恢复；`resolveAgentOutputFile` 没有路径或未注入时
   保持原有失败返回。
2. 读取 `dirname(outputFile)/metadata.json`；文件不存在或 JSON 解析失败按原失败返回，不抛异常。
3. 结构校验：`agentId === request.to`、`parentSessionId === request.sessionId`，
   `childSessionId` / `profileId` / `outputFile` / `description` 必须是非空字符串，`status` 必须是
   `running` / `completed` / `failed` / `stopped` 之一；否则失败返回，错误文本说明 `metadata mismatch`。
4. 状态映射：`completed` → `completed`，`failed` → `failed`，`stopped` → `killed`；
   `running` 不恢复（可能还有别的进程在跑），失败返回。
5. 通过校验后按 `createRuntimeTaskSnapshot` 同形状重建 snapshot（`outputFile` 用 metadata 值、
   `agentType` 用 `profileId`、`description` 用 `description`），`registry.register` 后交给原有的
   `resumeTerminalAgentInBackground`。
6. 读文件期间 registry 已被并发调用恢复时，以 registry 为准，不再注册。
7. 每次尝试写一条 info 日志：`event: "subagent.send_message.cold_restore"`，带 `agentId` 与
   `outcome` ∈ `snapshot_rebuilt` / `not_in_transcript` / `no_metadata` / `metadata_mismatch` /
   `may_be_running_elsewhere`。

## 已知限制

父 transcript（`messageHistory` 与持久化 tool part）只保留 `formatAgentOutputForModel` 生成的模型
可见文本（`agentId:` / `output_file:` 行），没有结构化的 agentId → outputFile 字段。因此
`createDefaultSubagentPort` 的 `resolveAgentOutputFile` 目前恒返回 `undefined`：冷恢复机制在 runner
层就绪并有测试覆盖，但要真正生效，需要先给 Agent tool result 增加结构化索引（例如把 `outputFile`
写入 tool part metadata）。不从文本正则猜测。

## 验收场景

- transcript 无索引 → 原失败返回，outcome=`not_in_transcript`。
- metadata.json 缺失或损坏 → 原失败返回，outcome=`no_metadata`。
- agentId / parentSessionId 不匹配，或缺 childSessionId / profileId → 失败，文本含 `metadata mismatch`。
- status=running → 不注册恢复任务，失败返回，outcome=`may_be_running_elsewhere`。
- status=completed / failed / stopped → 分别重建为 completed / failed / killed，并进入后台 resume
  （delivery=`resumed_background`）。
- 并发恢复：后到的调用读到 registry 已有条目时直接使用它。
- 日志：以上路径都带 `event=subagent.send_message.cold_restore` 与对应 outcome。
