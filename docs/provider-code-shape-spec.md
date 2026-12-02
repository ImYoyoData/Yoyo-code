# Provider 业务码形状契约

覆盖从上游响应体提取 `providerCode` 的规则。改动前先更新本文件。

对应上游 `zai-org/ZCode` 同步提交 `a4b4445` 里的 `isProviderCodeShaped` 修复。

## 问题

`toProviderCode` / `normalizeProviderCode` 原先只要是非空字符串就当作业务码。某个上游在
HTTP 499 响应体里把 `code` 字段填成一段多行脚本，结果：

- 报错详情显示成 `provider_code=<整段脚本>`；
- 「非零码」被误判成业务错误，走进业务错误分类，而不是按 HTTP 状态码兜底。

## 规则

1. 业务码只可能是数字或短标识符：匹配 `/^[A-Za-z0-9_.:-]{1,64}$/`。
2. 不像码值的字符串**当作没有码**，让错误回到按 HTTP 状态码分类的通用路径。
3. 该规则在三个提取入口共用同一个函数：`model-execution.ts` 的 `toProviderCode`、
   `failure-classifier.ts` 的 `normalizeProviderCode`、`provider-finish-business-error.ts` 的同名函数。
4. `PROVIDER_BUSINESS_ERROR` 包装码仍然在形状检查之后被判为「没有真实业务码」。

## 验收场景

- `code: 3007` / `code: "insufficient_quota"` / `code: "1308"` → 保留。
- `code: "#!/bin/sh\nrm -rf /\n..."` → 丢弃，按状态码分类。
- `code: "PROVIDER_BUSINESS_ERROR"` → 丢弃。
- `code: ""` / 非字符串 → 丢弃。
- 长度超过 64 或含空格的字符串 → 丢弃。
