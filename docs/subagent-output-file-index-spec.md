# 子代理 outputFile 结构化索引契约

覆盖 `SendMessage` 冷恢复如何找回目标子代理的输出目录。改动前先更新本文件。

前置：[subagent-cold-restore-spec.md](./subagent-cold-restore-spec.md)（恢复机制本身）。

## 问题

冷恢复需要一个 `agentId → outputFile` 的查表。父 transcript 里只有
`formatAgentOutputForModel` 生成的模型可见文本（`agentId:` / `output_file:` 行），
没有结构化字段；持久化的 `ToolPart.state.output` 也是同一段文本。于是
`resolveAgentOutputFile` 恒返回 `undefined`，冷恢复机制就绪但永不触发。

不从文本正则猜测：路径可能含空格、换行或被截断。

## 规则

1. **写入侧**：`Agent` 工具成功返回 `status: "async_launched"` 时，在该 tool part 的
   completed metadata 里持久化结构化索引：
   `metadata.subagent = { agentId, outputFile, childSessionId? }`。
   只写这三个字段，不写 prompt、不写 output。
2. **读取侧**：父会话 resume 时，从已读出的**全部消息**（不是 active 分支）里的
   completed tool part 收集该索引，建内存 Map（`agentId → outputFile`）。
   用全部消息而非 active 分支：compact 之前、rewind 掉的 agent 也要能找到。
3. **只读一次**：索引在 resume 的第一轮之前建好，`SendMessage` 不会先于索引执行。
4. **不推算路径**：索引只来自 transcript 记录，用户之后改过存储配置也能找到。
5. 没有索引的旧会话按原失败返回（`not_in_transcript`），不猜。

## 状态所有者

| 状态 | 所有者 |
| --- | --- |
| `agentId → outputFile` 事实 | 父会话 tool part 的 `metadata.subagent`（持久化事实） |
| 索引 Map | runtime 内存，resume 时重建 |
| 消费方 | `createDefaultSubagentPort` 的 `resolveAgentOutputFile` |

## 验收场景

- 后台启动 Agent → tool part metadata 含 `subagent.agentId` 与 `subagent.outputFile`。
- 重启后 `SendMessage` 该 agentId → 索引命中，走冷恢复。
- 索引缺失（旧会话）→ 返回原来的失败，不报错。
- compact 前派出的 agent，compact 后仍能被索引找到。
