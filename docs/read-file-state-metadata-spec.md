# Read 文件快照的持久化契约

覆盖 `readFileState` 在 tool part metadata 里存什么。改动前先更新本文件。

对应上游 `zai-org/ZCode` 同步提交 `a4b4445` 里 read-file-state-resume 的修复。

## 问题

冷恢复要把 Read 的「读过这份文件」状态带回内存，`Edit` 才能判断是否允许写入、
是否 stale。当前实现把**文件正文全文**存进 tool part 的 metadata：

- `ReadFileStateEntry.content` 是整份读取结果（最多 1GB 上限内的全部文本）；
- `createReadFileStateMetadataFromEntry` 原样写进 `metadata.readFileState.content`；
- 冷恢复时 `parseReadFileStateMetadata` 要求该字段存在，否则整条状态被丢弃。

后果：长会话里每次 Read / Edit 都往 tool part 里写一份正文副本，会话库体积随
「读文件次数 × 文件大小」增长；打开长会话时要把这些副本全部读出来再丢弃。

## 规则

1. **快照不存正文**。`metadata.readFileState` 只保留判断新鲜度与定位所需的事实：
   `path`、`contentSha256`、`offset`、`limit`、`isPartialView`、`readAtMs`、`revisionId`、
   `mtimeMs`、`sizeBytes`。
2. **`contentSha256` 按 UTF-16LE 编码计算**（JS 字符串的码元原样参与哈希）。不用 UTF-8：
   UTF-8 会把孤立代理字符都换成 U+FFFD，只差一个孤立代理字符的两份正文会得到相同哈希。
3. **恢复后的记录 `content` 为空串、`contentSha256` 保留**。Edit 的 stale 判断在
   mtime 前进时改用哈希比较；有正文的 live 记录仍按正文比较，判断结果等价。
4. **旧会话兼容**：带 `content`、没有 `contentSha256` 的旧快照原样恢复为带正文的记录；
   两个字段都没有时不恢复。不升 `schemaVersion`，按 `contentSha256` 是否存在区分新旧。

## 验收场景

- 新 Read → metadata 里没有 `content`，其余字段齐全。
- 冷恢复 → `ReadFileStateEntry` 的 `path`/`revisionId`/`mtimeMs`/`sizeBytes` 与 live 一致。
- 旧会话（metadata 带 `content`）→ 解析成功，`content` 被忽略。
- Edit 在冷恢复后对同一文件写入 → 新鲜度判断与改动前一致。
