# Compact 摘要文本契约

覆盖 `formatCompactSummary` 对模型摘要回复的清洗规则。改动前先更新本文件。

对应上游 `zai-org/ZCode` 同步提交 `a4b4445` 里的 `formatCompactSummary` 修复。

## 问题

`formatCompactSummary` 用模板字符串做 `String.prototype.replace` 的替换值：

```ts
formatted.replace(/<summary>[\s\S]*?<\/summary>/, `Summary:\n${summary.trim()}`)
```

替换串里的 `$'`、`$&`、`$$`、`` $` `` 会被当成替换模式展开。摘要正文只要含有这些字符序列
（代码里很常见，例如 shell 的 `$'...'` 或正则的 `$&`），整段摘要就会被改写甚至插入前缀，
模型下一轮看到的上下文与真实摘要不同。

## 规则

1. **替换值必须用函数返回**，原文按字面插入，不做替换模式展开。
2. `/analysis` 段与 `<summary>` 段的匹配规则保持不变：先删第一个 `<analysis>…</analysis>`，
   再把 `<summary>…</summary>` 替换成 `Summary:\n<内容>`。
3. 没有 `<summary>` 块时保持原样，只做首尾 trim 与连续空行压缩。
4. 空输入返回空串（由调用方 `formatCompactSummaryOrThrow` 决定是否报错）。

## 验收场景

- 摘要正文含 `$&`、`$'`、`$$`、`` $` `` → 输出与输入逐字一致（除标签替换）。
- 摘要正文含 `</summary>` 之后的额外文本 → 额外文本原样保留在其后。
- 没有 `<summary>` 标签 → 只 trim 与压缩空行。
- 空串 / undefined → 空串。
