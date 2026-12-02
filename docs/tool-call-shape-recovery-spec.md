# 工具调用输入恢复契约

覆盖模型传出的工具调用参数在进入 handler 之前的三类恢复：未知工具提示、Malformed JSON、
可修正的范围参数。改动前先更新本文件。

对应上游 `zai-org/ZCode` 同步提交 `a4b4445` 里的三条修复。

## 1. 未知 / 不可用工具的后缀

`Tool not found: X` 只说「没有」，模型不知道该换哪个。按以下顺序补后缀：

1. `Grep` / `Glob` 被 embedded search 隐藏时：提示改用 Bash 的 `grep` / `find`；连 Bash 都没有时说明该会话禁用了这个工具。
2. 名字属于内置工具但不在本会话工具面里：子代理里说明「在子代理中不可用」，主代理说明「不在本会话可用工具里」。
3. 大小写写错且 registry 里有唯一不区分大小写的匹配：`Tool names are case-sensitive: call <正确名> instead.`

## 2. Malformed tool input JSON

模型给出的参数不是合法 JSON 时：

- 不再降级成普通 `{}`（那会让**没有必填参数的工具直接拿空输入执行**）。
- 返回**带标记的空对象**，executor 据此返回「无法解析 JSON」的错误、不执行工具。
- 标记不进 JSON 序列化：provider 历史与持久化里仍是 `{}`。
- `input.trim().length === 0`（只含空白）与空串同等对待，都按「没给参数」处理。
- JSON `null` 仍按普通空对象处理，走 schema 决定结果。

## 3. Read 的范围参数修正

`limit` / `offset` 的字段校验前先修正模型常见写法：

| 输入 | 修正 |
| --- | --- |
| `limit: [50]` / `offset: [10]`（单元素数组） | 取数组元素 |
| `limit: "50"` / `offset: "-5"`（数字字符串） | 转数字 |
| `offset: -5` | 删除（从 0 开始读） |
| `limit: 0` / `limit: -1` | 删除（用默认行数） |
| `length: 20`（别名） | 转成 `limit`，并删除 `length` |

修正后仍不合法的输入照旧走 schema 报错。

## 验收场景

- 调用 `Read` 且参数为 `{"file_path":"a","limit":0}` → 按默认行数读取，不报错。
- 参数为 `{"file_path":"a","limit":"5","offset":-1}` → 读前 5 行。
- 参数为非法 JSON → 工具不执行，模型收到无法解析 JSON 的错误。
- 参数为 `"   "` → 与 `{}` 相同。
- 调用 `grep`（小写）→ 错误里带 `Tool names are case-sensitive: call Grep instead.`
- 子代理里调用 `Agent` → 错误里说明该工具在子代理中不可用。
